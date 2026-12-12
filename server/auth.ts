import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, uid } from './db.ts';

const configuredJwtSecret = process.env.SAL7LYY_JWT_SECRET?.trim();
if (process.env.NODE_ENV === 'production' && (!configuredJwtSecret || configuredJwtSecret.length < 32)) {
  throw new Error('SAL7LYY_JWT_SECRET must be configured with at least 32 characters in production.');
}
const JWT_SECRET = configuredJwtSecret || crypto.randomBytes(32).toString('hex');
const ACCESS_TTL_SEC = 15 * 60; // 15 minutes
const REFRESH_TTL_DAYS = 7;

export type UserRole =
  | 'Customer'
  | 'Technician'
  | 'SuperAdmin'
  | 'OperationsManager'
  | 'Dispatcher'
  | 'CustomerSupport'
  | 'BranchManager';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string;
  role: UserRole;
  isVerified: boolean;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signAccessToken(user: AuthUser): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      role: user.role,
      name: user.fullName,
      phone: user.phone,
      email: user.email,
      ver: user.isVerified,
      iat: now,
      exp: now + ACCESS_TTL_SEC,
    })
  );
  const sig = base64UrlEncode(crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest());
  return `${header}.${payload}.${sig}`;
}

export function verifyAccessToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expected = base64UrlEncode(crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest());
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as {
      sub: string;
      role: UserRole;
      name: string;
      phone: string;
      email: string | null;
      ver: boolean;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      id: parsed.sub,
      role: parsed.role,
      fullName: parsed.name,
      phone: parsed.phone,
      email: parsed.email ?? null,
      isVerified: Boolean(parsed.ver),
    };
  } catch {
    return null;
  }
}

export function hashRefreshToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function issueRefreshToken(userId: string): { rawToken: string; expiresAt: string } {
  const rawToken = crypto.randomBytes(40).toString('hex');
  const tokenHash = hashRefreshToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + REFRESH_TTL_DAYS * 86400_000).toISOString();
  db.prepare(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(uid('rt'), userId, tokenHash, expires, now.toISOString());
  return { rawToken, expiresAt: expires };
}

export function setRefreshCookie(res: Response, rawToken: string): void {
  const isHttps = Boolean(res.req?.secure || res.req?.headers['x-forwarded-proto'] === 'https');
  const parts = [
    `sal7lyy_rt=${encodeURIComponent(rawToken)}`,
    'Path=/api/v1/auth',
    'HttpOnly',
    `Max-Age=${REFRESH_TTL_DAYS * 86400}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearRefreshCookie(res: Response): void {
  const isHttps = Boolean(res.req?.secure || res.req?.headers['x-forwarded-proto'] === 'https');
  const parts = ['sal7lyy_rt=', 'Path=/api/v1/auth', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function extractCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = verifyAccessToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired access token', code: 'TOKEN_INVALID' });
    return;
  }
  req.user = user;
  next();
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const user = verifyAccessToken(authHeader.slice(7).trim());
    if (user) req.user = user;
  }
  next();
}

export const ADMIN_ROLES: UserRole[] = [
  'SuperAdmin',
  'OperationsManager',
  'Dispatcher',
  'CustomerSupport',
  'BranchManager',
];

export function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient role permissions', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
}

// Simple in-memory sliding-window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests, please wait briefly.', code: 'RATE_LIMITED' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

export function logAudit(
  actorId: string | null,
  actorRole: string,
  action: string,
  entityType: string,
  entityId: string | null,
  details?: Record<string, unknown>
): void {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    uid('aud'),
    actorId,
    actorRole,
    action,
    entityType,
    entityId,
    details ? JSON.stringify(details) : null,
    new Date().toISOString()
  );
}
