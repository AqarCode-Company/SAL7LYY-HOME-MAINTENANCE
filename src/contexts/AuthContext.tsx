import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AuthUser, NotificationItem } from '../types/domain';
import { initAudioUnlock, notifyRealtimeEvent } from '../lib/alerts';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  loading: boolean;
  sseConnected: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  apiFetch: <T = unknown>(url: string, options?: RequestInit) => Promise<T>;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    initAudioUnlock();
  }, []);

  useEffect(() => {
    tokenRef.current = accessToken;
  }, [accessToken]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const setSession = useCallback((token: string, nextUser: AuthUser) => {
    tokenRef.current = token;
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        tokenRef.current = null;
        setAccessToken(null);
        setUser(null);
        return null;
      }
      const data = (await res.json()) as { accessToken: string; user: AuthUser };
      tokenRef.current = data.accessToken;
      setAccessToken(data.accessToken);
      setUser(data.user);
      return data.accessToken;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    refreshAccessToken().finally(() => setLoading(false));
  }, [refreshAccessToken]);

  const apiFetch = useCallback(
    async <T = unknown,>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }
      if (tokenRef.current) {
        headers.set('Authorization', `Bearer ${tokenRef.current}`);
      }

      let res = await fetch(url, { ...options, headers, credentials: 'include' });
      if (res.status === 401 && tokenRef.current) {
        const nextToken = await refreshAccessToken();
        if (nextToken) {
          headers.set('Authorization', `Bearer ${nextToken}`);
          res = await fetch(url, { ...options, headers, credentials: 'include' });
        }
      }

      const contentType = res.headers.get('content-type') || '';
      const payload = contentType.includes('application/json') ? await res.json() : await res.text();
      if (!res.ok) {
        const errMsg =
          typeof payload === 'object' && payload && 'error' in payload
            ? String((payload as { error: unknown }).error)
            : `Request failed (${res.status})`;
        throw new Error(errMsg);
      }
      return payload as T;
    },
    [refreshAccessToken]
  );

  const refreshNotifications = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const data = await apiFetch<{ notifications: NotificationItem[] }>('/api/v1/notifications');
      setNotifications(data.notifications || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  const markAllNotificationsRead = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      await apiFetch('/api/v1/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    if (!accessToken) {
      setNotifications([]);
      setSseConnected(false);
      return;
    }
    refreshNotifications();

    const es = new EventSource(`/api/v1/events?token=${encodeURIComponent(accessToken)}`);

    es.addEventListener('connected', () => {
      setSseConnected(true);
    });

    es.onerror = () => {
      setSseConnected(false);
    };

    es.addEventListener('notification', (evt: MessageEvent) => {
      refreshNotifications();
      try {
        const data = JSON.parse(String(evt.data)) as {
          id?: string;
          titleAr?: string;
          titleEn?: string;
          bodyAr?: string;
          bodyEn?: string;
          link?: string | null;
        };
        const isAr = document.documentElement.lang === 'ar';
        const title = (isAr ? data.titleAr : data.titleEn) || data.titleEn || data.titleAr || '';
        const body = (isAr ? data.bodyAr : data.bodyEn) || data.bodyEn || data.bodyAr || '';
        if (title) {
          notifyRealtimeEvent({
            dedupKey: `ntf:${data.id || Date.now()}`,
            kind: 'dispatch',
            title,
            body,
            tag: `ntf:${data.id || 'update'}`,
            onClick: () => {
              if (data.link) window.location.assign(data.link);
            },
          });
          pushToast('info', title);
        }
      } catch {
        // ignore parse issues
      }
    });

    es.addEventListener('request_updated', () => {
      window.dispatchEvent(new CustomEvent('sal7lyy:realtime'));
    });

    es.addEventListener('request_created', (evt: MessageEvent) => {
      refreshNotifications();
      window.dispatchEvent(new CustomEvent('sal7lyy:realtime'));
      try {
        const data = JSON.parse(String(evt.data)) as {
          id?: string;
          referenceCode?: string;
          governorate?: string;
          city?: string;
          urgency?: 'urgent' | 'standard';
          categoryNameAr?: string;
          categoryNameEn?: string;
          customerName?: string;
        };
        const isAr = document.documentElement.lang === 'ar';
        const isUrgent = data.urgency === 'urgent';
        const cat = isAr ? data.categoryNameAr : data.categoryNameEn;
        const title = isAr
          ? `${isUrgent ? 'طلب عاجل جديد: ' : 'طلب صيانة وارد: '}${data.referenceCode || ''}`
          : `${isUrgent ? 'URGENT Dispatch Order: ' : 'Incoming Dispatch Order: '}${data.referenceCode || ''}`;
        const body = [cat, data.governorate, data.city, data.customerName].filter(Boolean).join(' · ');

        notifyRealtimeEvent({
          dedupKey: `dispatch:${data.id || data.referenceCode || Date.now()}`,
          kind: isUrgent ? 'urgent' : 'dispatch',
          title,
          body,
          tag: `dispatch:${data.id || 'new'}`,
          onClick: () => {
            window.location.assign('/admin?section=requests');
          },
        });
        pushToast('info', `${title}${body ? ` — ${body}` : ''}`);
      } catch {
        // ignore parse issues
      }
    });

    return () => {
      setSseConnected(false);
      es.close();
    };
  }, [accessToken, refreshNotifications, pushToast]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // ignore
    }
    tokenRef.current = null;
    setAccessToken(null);
    setUser(null);
    setNotifications([]);
    setSseConnected(false);
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        loading,
        sseConnected,
        notifications,
        unreadCount,
        toasts,
        pushToast,
        dismissToast,
        apiFetch,
        setSession,
        logout,
        refreshNotifications,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
