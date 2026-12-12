import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { markAlertSeen, notifyRealtimeEvent } from '../lib/alerts';
import type { ChatChannelSummary, ChatMessage, OnlineParticipant } from '../types/domain';

export type WsConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export function useLiveChat(enabled: boolean) {
  const { user, accessToken, apiFetch, pushToast } = useAuth();
  const [channels, setChannels] = useState<ChatChannelSummary[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [messagesByChannel, setMessagesByChannel] = useState<Record<string, ChatMessage[]>>({});
  const [onlineByChannel, setOnlineByChannel] = useState<Record<string, OnlineParticipant[]>>({});
  const [typingByChannel, setTypingByChannel] = useState<Record<string, { userId: string; userName: string } | null>>({});
  const [unreadByChannel, setUnreadByChannel] = useState<Record<string, number>>({});
  const [connectionState, setConnectionState] = useState<WsConnectionState>('disconnected');

  const wsRef = useRef<WebSocket | null>(null);
  const activeChannelRef = useRef<string | null>(null);
  const enabledRef = useRef<boolean>(enabled);
  const reconnectTimerRef = useRef<number | null>(null);
  const retryDelayRef = useRef<number>(1000);
  const typingTimeoutsRef = useRef<Record<string, number>>({});

  useEffect(() => {
    activeChannelRef.current = activeChannelId;
  }, [activeChannelId]);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const loadChannels = useCallback(async () => {
    if (!accessToken || !user) return;
    try {
      const res = await apiFetch<{ channels: ChatChannelSummary[] }>('/api/v1/chat/channels');
      const list = res.channels || [];
      setChannels(list);
      if (!activeChannelRef.current && list.length > 0) {
        setActiveChannelId(list[0].channelId);
      }
    } catch {
      // ignore transient errors
    }
  }, [accessToken, user, apiFetch]);

  const syncHistory = useCallback(
    async (channelId: string) => {
      if (!accessToken || !channelId) return;
      try {
        const res = await apiFetch<{ messages: ChatMessage[] }>(
          `/api/v1/chat/channels/${encodeURIComponent(channelId)}/messages`
        );
        setMessagesByChannel((prev) => ({
          ...prev,
          [channelId]: res.messages || [],
        }));
      } catch {
        // ignore if unauthorized
      }
    },
    [accessToken, apiFetch]
  );

  const joinRoomOverWs = useCallback((channelId: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && channelId) {
      ws.send(JSON.stringify({ type: 'channel:join', channelId }));
    }
  }, []);

  const selectChannel = useCallback(
    (nextChannelId: string) => {
      const prevId = activeChannelRef.current;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && prevId && prevId !== nextChannelId) {
        ws.send(JSON.stringify({ type: 'channel:leave', channelId: prevId }));
      }
      setActiveChannelId(nextChannelId);
      setUnreadByChannel((prev) => ({ ...prev, [nextChannelId]: 0 }));
      joinRoomOverWs(nextChannelId);
      syncHistory(nextChannelId);
    },
    [joinRoomOverWs, syncHistory]
  );

  // Connect & auto-reconnect WebSocket
  useEffect(() => {
    if (!accessToken || !user) {
      setChannels([]);
      setActiveChannelId(null);
      setConnectionState('disconnected');
      return;
    }

    let disposed = false;
    loadChannels();

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(accessToken)}`;
      setConnectionState((prev) => (prev === 'disconnected' ? 'connecting' : 'reconnecting'));

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        retryDelayRef.current = 1000;
        setConnectionState('connected');
        const currentCh = activeChannelRef.current;
        if (currentCh) {
          ws.send(JSON.stringify({ type: 'channel:join', channelId: currentCh }));
          syncHistory(currentCh);
        }
      };

      ws.onmessage = (evt) => {
        let frame: Record<string, unknown>;
        try {
          frame = JSON.parse(String(evt.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = String(frame.type || '');
        const chId = typeof frame.channelId === 'string' ? frame.channelId : '';

        if (type === 'presence:update' && chId) {
          const users = Array.isArray(frame.onlineUsers) ? (frame.onlineUsers as OnlineParticipant[]) : [];
          setOnlineByChannel((prev) => ({ ...prev, [chId]: users }));
          return;
        }

        if (type === 'chat:typing' && chId) {
          const typingUid = String(frame.userId || '');
          const typingName = String(frame.userName || '');
          const isTyping = Boolean(frame.isTyping);
          if (typingTimeoutsRef.current[chId]) {
            window.clearTimeout(typingTimeoutsRef.current[chId]);
          }
          if (!isTyping) {
            setTypingByChannel((prev) => ({ ...prev, [chId]: null }));
          } else {
            setTypingByChannel((prev) => ({ ...prev, [chId]: { userId: typingUid, userName: typingName } }));
            typingTimeoutsRef.current[chId] = window.setTimeout(() => {
              setTypingByChannel((prev) => ({ ...prev, [chId]: null }));
            }, 3000);
          }
          return;
        }

        if ((type === 'chat:message' || type === 'chat:ack') && chId && frame.message) {
          const incoming = frame.message as ChatMessage;
          setMessagesByChannel((prev) => {
            const existing = prev[chId] || [];
            if (existing.some((m) => m.id === incoming.id)) return prev;
            return { ...prev, [chId]: [...existing, incoming] };
          });
          setTypingByChannel((prev) => ({ ...prev, [chId]: null }));

          // Refresh channel metadata so brand-new dispatch threads appear immediately for admins
          setChannels((prev) => {
            const idx = prev.findIndex((c) => c.channelId === chId);
            if (idx === -1) {
              loadChannels();
              return prev;
            }
            const next = [...prev];
            next[idx] = {
              ...next[idx],
              lastMessage: incoming.body,
              lastMessageAt: incoming.created_at,
              lastSenderName: incoming.sender_name,
            };
            return next;
          });

          const isCurrentOpen = enabledRef.current && activeChannelRef.current === chId;
          const isTabFocused =
            typeof document !== 'undefined' && document.visibilityState === 'visible' && document.hasFocus();
          if (incoming.sender_id !== user.id) {
            if (!isCurrentOpen) {
              setUnreadByChannel((prev) => ({ ...prev, [chId]: (prev[chId] || 0) + 1 }));
            }
            if (!isCurrentOpen || !isTabFocused) {
              const isAr = typeof document !== 'undefined' && document.documentElement.lang === 'ar';
              const title = isAr
                ? `رسالة جديدة من ${incoming.sender_name}`
                : `New message from ${incoming.sender_name}`;
              notifyRealtimeEvent({
                dedupKey: `chat:${incoming.id}`,
                kind: 'chat',
                title,
                body: incoming.body.slice(0, 140),
                tag: `chat:${chId}`,
                onClick: () => {
                  window.dispatchEvent(new CustomEvent('sal7lyy:open-chat', { detail: { channelId: chId } }));
                },
              });
              if (!isCurrentOpen && markAlertSeen(`chat-toast:${incoming.id}`)) {
                pushToast('info', `${title}: ${incoming.body.slice(0, 60)}`);
              }
            }
          }
        }
      };

      ws.onerror = () => {
        // Handled cleanly via onclose reconnect loop
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnectionState('reconnecting');
        const delay = retryDelayRef.current;
        retryDelayRef.current = Math.min(10_000, delay * 2);
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };
    };

    connect();

    const onRt = () => loadChannels();
    window.addEventListener('sal7lyy:realtime', onRt);

    return () => {
      disposed = true;
      window.removeEventListener('sal7lyy:realtime', onRt);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        const currentWs = wsRef.current;
        currentWs.onclose = null;
        if (currentWs.readyState === WebSocket.OPEN) {
          currentWs.close();
        }
        wsRef.current = null;
      }
    };
  }, [accessToken, user, loadChannels, syncHistory, pushToast]);

  // Ensure active channel gets joined & synced when activeChannelId resolves
  useEffect(() => {
    if (!activeChannelId || !accessToken) return;
    joinRoomOverWs(activeChannelId);
    syncHistory(activeChannelId);
    if (enabled) {
      setUnreadByChannel((prev) => ({ ...prev, [activeChannelId]: 0 }));
    }
  }, [activeChannelId, enabled, accessToken, joinRoomOverWs, syncHistory]);

  const sendMessage = useCallback(
    (channelId: string, body: string): boolean => {
      const trimmed = body.trim();
      if (!trimmed || !channelId || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        return false;
      }
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `cmsg-${crypto.randomUUID().slice(0, 12)}`
          : `cmsg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      wsRef.current.send(
        JSON.stringify({
          type: 'chat:send',
          id,
          channelId,
          body: trimmed,
        })
      );
      return true;
    },
    []
  );

  const sendTyping = useCallback((channelId: string, isTyping: boolean) => {
    if (!channelId || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'chat:typing', channelId, isTyping }));
  }, []);

  const totalUnread = Object.values(unreadByChannel).reduce((a, b) => a + b, 0);

  return {
    channels,
    activeChannelId,
    selectChannel,
    loadChannels,
    messagesByChannel,
    onlineByChannel,
    typingByChannel,
    unreadByChannel,
    totalUnread,
    connectionState,
    sendMessage,
    sendTyping,
  };
}
