import type { Server as HttpServer, IncomingMessage } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { db, uid } from './db.ts';
import { ADMIN_ROLES, verifyAccessToken, type AuthUser } from './auth.ts';

interface ClientConn {
  ws: WebSocket;
  user: AuthUser;
  channels: Set<string>;
  isAlive: boolean;
}

export interface StoredChatMessage {
  id: string;
  channel_id: string;
  request_id: string | null;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  body: string;
  created_at: string;
}

export function canAccessChannel(user: AuthUser, channelId: string): boolean {
  if (!channelId || typeof channelId !== 'string') return false;
  const isAdmin = ADMIN_ROLES.includes(user.role);

  if (channelId.startsWith('dispatch:')) {
    const targetUserId = channelId.slice('dispatch:'.length);
    if (!targetUserId) return false;
    return isAdmin || user.id === targetUserId;
  }

  if (channelId.startsWith('req:')) {
    const reqId = channelId.slice('req:'.length);
    if (!reqId) return false;
    const row = db
      .prepare(
        `SELECT mr.customer_id, t.user_id AS tech_user_id
         FROM maintenance_requests mr
         LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
         WHERE mr.id = ?`
      )
      .get(reqId) as { customer_id: string; tech_user_id: string | null } | undefined;

    if (!row) return false;
    if (isAdmin) return true;
    if (row.customer_id === user.id) return true;
    if (user.role === 'Technician' && row.tech_user_id === user.id) return true;
    return false;
  }

  return false;
}

function resolveTargetUserIds(channelId: string): string[] {
  const admins = db
    .prepare(`SELECT id FROM users WHERE is_active = 1 AND role IN ('SuperAdmin','OperationsManager','Dispatcher','CustomerSupport','BranchManager')`)
    .all() as { id: string }[];
  const adminIds = admins.map((a) => a.id);

  if (channelId.startsWith('dispatch:')) {
    const targetUserId = channelId.slice('dispatch:'.length);
    return [...new Set([targetUserId, ...adminIds])];
  }

  if (channelId.startsWith('req:')) {
    const reqId = channelId.slice('req:'.length);
    const row = db
      .prepare(
        `SELECT mr.customer_id, t.user_id AS tech_user_id
         FROM maintenance_requests mr
         LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
         WHERE mr.id = ?`
      )
      .get(reqId) as { customer_id: string; tech_user_id: string | null } | undefined;
    if (!row) return adminIds;
    return [...new Set([row.customer_id, row.tech_user_id ?? '', ...adminIds].filter(Boolean))];
  }

  return [];
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function attachWebSocketServer(httpServer: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map<string, Set<ClientConn>>();
  const userSockets = new Map<string, Set<ClientConn>>();

  const broadcastPresence = (channelId: string) => {
    const room = rooms.get(channelId);
    if (!room) return;
    const seen = new Map<string, { id: string; fullName: string; role: string }>();
    for (const conn of room) {
      seen.set(conn.user.id, {
        id: conn.user.id,
        fullName: conn.user.fullName,
        role: conn.user.role,
      });
    }
    const onlineUsers = [...seen.values()];
    for (const conn of room) {
      sendJson(conn.ws, {
        type: 'presence:update',
        channelId,
        onlineUsers,
      });
    }
  };

  const joinChannel = (conn: ClientConn, channelId: string) => {
    if (!canAccessChannel(conn.user, channelId)) {
      sendJson(conn.ws, { type: 'error', error: 'Access denied to chat channel', channelId });
      return false;
    }
    let room = rooms.get(channelId);
    if (!room) {
      room = new Set();
      rooms.set(channelId, room);
    }
    room.add(conn);
    conn.channels.add(channelId);
    sendJson(conn.ws, { type: 'channel:joined', channelId });
    broadcastPresence(channelId);
    return true;
  };

  const leaveChannel = (conn: ClientConn, channelId: string) => {
    conn.channels.delete(channelId);
    const room = rooms.get(channelId);
    if (room) {
      room.delete(conn);
      if (room.size === 0) {
        rooms.delete(channelId);
      } else {
        broadcastPresence(channelId);
      }
    }
  };

  httpServer.on('upgrade', (req: IncomingMessage, socket, head) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    if (reqUrl.pathname !== '/ws') {
      return;
    }

    const token = reqUrl.searchParams.get('token') || '';
    const authUser = verifyAccessToken(token);
    if (!authUser) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const activeRow = db.prepare(`SELECT id FROM users WHERE id = ? AND is_active = 1`).get(authUser.id);
    if (!activeRow) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, authUser);
    });
  });

  wss.on('connection', (ws: WebSocket, user: AuthUser) => {
    const conn: ClientConn = {
      ws,
      user,
      channels: new Set(),
      isAlive: true,
    };

    let uSet = userSockets.get(user.id);
    if (!uSet) {
      uSet = new Set();
      userSockets.set(user.id, uSet);
    }
    uSet.add(conn);

    sendJson(ws, {
      type: 'ws:ready',
      user: { id: user.id, fullName: user.fullName, role: user.role },
    });

    ws.on('pong', () => {
      conn.isAlive = true;
    });

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawData)) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', error: 'Invalid JSON frame' });
        return;
      }

      const type = String(msg.type || '');
      const channelId = typeof msg.channelId === 'string' ? msg.channelId.trim() : '';

      if (type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (type === 'channel:join') {
        joinChannel(conn, channelId);
        return;
      }

      if (type === 'channel:leave') {
        leaveChannel(conn, channelId);
        return;
      }

      if (type === 'chat:typing') {
        if (!canAccessChannel(conn.user, channelId)) return;
        const room = rooms.get(channelId);
        if (!room) return;
        const isTyping = Boolean(msg.isTyping);
        for (const peer of room) {
          if (peer.user.id !== conn.user.id) {
            sendJson(peer.ws, {
              type: 'chat:typing',
              channelId,
              userId: conn.user.id,
              userName: conn.user.fullName,
              role: conn.user.role,
              isTyping,
            });
          }
        }
        return;
      }

      if (type === 'chat:send') {
        if (!canAccessChannel(conn.user, channelId)) {
          sendJson(ws, { type: 'error', error: 'Access denied to channel', channelId });
          return;
        }
        if (!conn.channels.has(channelId)) {
          joinChannel(conn, channelId);
        }

        const rawBody = typeof msg.body === 'string' ? msg.body.trim() : '';
        if (!rawBody || rawBody.length > 2000) {
          sendJson(ws, { type: 'error', error: 'Message body must be between 1 and 2000 characters' });
          return;
        }

        const clientMsgId =
          typeof msg.id === 'string' && msg.id.trim().length > 0 && msg.id.trim().length <= 64
            ? msg.id.trim()
            : uid('cmsg');

        // Idempotency check
        const existing = db.prepare(`SELECT * FROM chat_messages WHERE id = ?`).get(clientMsgId) as
          | StoredChatMessage
          | undefined;
        if (existing) {
          sendJson(ws, {
            type: 'chat:ack',
            id: clientMsgId,
            channelId: existing.channel_id,
            message: existing,
            deduplicated: true,
          });
          return;
        }

        const requestId = channelId.startsWith('req:') ? channelId.slice(4) : null;
        const now = new Date().toISOString();

        const saved: StoredChatMessage = {
          id: clientMsgId,
          channel_id: channelId,
          request_id: requestId,
          sender_id: conn.user.id,
          sender_name: conn.user.fullName,
          sender_role: conn.user.role,
          body: rawBody,
          created_at: now,
        };

        db.prepare(
          `INSERT INTO chat_messages (id, channel_id, request_id, sender_id, sender_name, sender_role, body, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          saved.id,
          saved.channel_id,
          saved.request_id,
          saved.sender_id,
          saved.sender_name,
          saved.sender_role,
          saved.body,
          saved.created_at
        );

        const recipients = new Set<ClientConn>();
        const room = rooms.get(channelId);
        if (room) {
          for (const peer of room) recipients.add(peer);
        }
        for (const targetUid of resolveTargetUserIds(channelId)) {
          const sockets = userSockets.get(targetUid);
          if (sockets) {
            for (const s of sockets) recipients.add(s);
          }
        }

        for (const recipient of recipients) {
          sendJson(recipient.ws, {
            type: 'chat:message',
            channelId,
            message: saved,
          });
        }
        return;
      }
    });

    ws.on('close', () => {
      for (const ch of [...conn.channels]) {
        leaveChannel(conn, ch);
      }
      const set = userSockets.get(user.id);
      if (set) {
        set.delete(conn);
        if (set.size === 0) userSockets.delete(user.id);
      }
    });
  });

  const heartbeat = setInterval(() => {
    for (const set of userSockets.values()) {
      for (const conn of set) {
        if (!conn.isAlive) {
          conn.ws.terminate();
          continue;
        }
        conn.isAlive = false;
        conn.ws.ping();
      }
    }
  }, 30_000);
  heartbeat.unref();

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  return wss;
}
