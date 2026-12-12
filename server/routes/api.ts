import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, uid } from '../db.ts';
import { canAccessChannel } from '../ws.ts';
import {
  ADMIN_ROLES,
  clearRefreshCookie,
  extractCookie,
  hashPassword,
  hashRefreshToken,
  issueRefreshToken,
  logAudit,
  optionalAuth,
  rateLimit,
  requireAuth,
  requireRole,
  setRefreshCookie,
  signAccessToken,
  verifyPassword,
  type AuthedRequest,
  type UserRole,
} from '../auth.ts';
import {
  broadcastToUsers,
  createNotification,
  registerSseClient,
  transitionRequestStatus,
  type RequestStatus,
} from '../workflow.ts';

export const apiRouter = Router();

const REVIEWS_UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'uploads', 'reviews');
fs.mkdirSync(REVIEWS_UPLOAD_DIR, { recursive: true });

function detectSafeImageExt(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  return null;
}

function saveReviewPhotoDataUrl(dataUrl: string): { ok: true; url: string } | { ok: false; error: string } {
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    return { ok: false, error: 'Unsupported photo format. Upload JPEG, PNG, or WEBP images.' };
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length === 0 || buf.length > 2 * 1024 * 1024) {
    return { ok: false, error: 'Each photo must be under 2 MB.' };
  }
  const safeExt = detectSafeImageExt(buf);
  if (!safeExt) {
    return { ok: false, error: 'Invalid image file signature.' };
  }
  const filename = `rev-${crypto.randomUUID()}.${safeExt}`;
  const target = path.resolve(REVIEWS_UPLOAD_DIR, filename);
  if (!target.startsWith(REVIEWS_UPLOAD_DIR + path.sep)) {
    return { ok: false, error: 'Invalid upload path.' };
  }
  fs.writeFileSync(target, buf);
  return { ok: true, url: `/api/v1/uploads/reviews/${filename}` };
}

function formatUserResponse(row: {
  id: string;
  full_name: string;
  email: string | null;
  phone: string;
  role: UserRole;
  is_verified: number;
}) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isVerified: Boolean(row.is_verified),
  };
}

// ==========================================
// HEALTH CHECK
// ==========================================
apiRouter.get('/health', (_req, res) => {
  const dbCheck = db.prepare('SELECT 1 as ok').get() as { ok: number };
  res.json({
    status: dbCheck?.ok === 1 ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    service: 'sal7lyy-api-v1',
  });
});

// ==========================================
// AUTHENTICATION & RBAC
// ==========================================
apiRouter.get('/auth/admin-status', (_req, res) => {
  const adminCount = (
    db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'SuperAdmin'`).get() as { c: number }
  ).c;
  const envPasscodeSet = Boolean(process.env.SAL7LYY_ADMIN_PASSCODE?.trim());
  res.json({
    claimed: adminCount > 0 || envPasscodeSet,
    hasDatabaseAdmin: adminCount > 0,
    envPasscodeConfigured: envPasscodeSet,
  });
});

apiRouter.post('/auth/claim-admin', rateLimit(10, 60_000), (req, res) => {
  const envPasscode = process.env.SAL7LYY_ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    res.status(403).json({
      error: 'Admin passcode is configured via environment secret; claim is locked.',
      code: 'ADMIN_LOCKED_BY_ENV',
    });
    return;
  }

  const existing = db.prepare(`SELECT id FROM users WHERE role = 'SuperAdmin'`).get();
  if (existing) {
    res.status(409).json({
      error: 'SuperAdmin account has already been claimed.',
      code: 'ADMIN_ALREADY_CLAIMED',
    });
    return;
  }

  const { fullName, email, phone, password } = req.body as Record<string, string>;
  if (!fullName?.trim() || !phone?.trim() || !password || password.length < 8) {
    res.status(400).json({ error: 'Full name, phone, and password (min 8 chars) are required.' });
    return;
  }

  const id = uid('usr');
  const now = new Date().toISOString();
  const pwHash = hashPassword(password);

  try {
    db.prepare(
      `INSERT INTO users (id, full_name, email, phone, password_hash, role, is_verified, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'SuperAdmin', 1, 1, ?, ?)`
    ).run(id, fullName.trim(), email?.trim() || null, phone.trim(), pwHash, now, now);
  } catch {
    res.status(409).json({ error: 'Phone or email already registered.' });
    return;
  }

  const user = {
    id,
    fullName: fullName.trim(),
    email: email?.trim() || null,
    phone: phone.trim(),
    role: 'SuperAdmin' as UserRole,
    isVerified: true,
  };
  const accessToken = signAccessToken(user);
  const { rawToken } = issueRefreshToken(id);
  setRefreshCookie(res, rawToken);
  logAudit(id, 'SuperAdmin', 'ADMIN_CLAIMED', 'user', id);

  res.status(201).json({ accessToken, user });
});

apiRouter.post('/auth/register', rateLimit(20, 60_000), (req, res) => {
  const { fullName, email, phone, password, role, gender, specialtyCategoryId, branchId, experienceYears, bio } =
    req.body as Record<string, string | number | undefined>;

  const nameStr = String(fullName ?? '').trim();
  const phoneStr = String(phone ?? '').trim();
  const pwStr = String(password ?? '');
  const requestedRole = role === 'Technician' ? 'Technician' : 'Customer';

  if (nameStr.length < 2 || !/^01[0125][0-9]{8}$/.test(phoneStr) || pwStr.length < 8) {
    res.status(400).json({
      error: 'Valid full name, Egyptian mobile number (01xxxxxxxxx), and password (min 8 characters) are required.',
    });
    return;
  }

  const id = uid('usr');
  const now = new Date().toISOString();
  const pwHash = hashPassword(pwStr);

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO users (id, full_name, email, phone, password_hash, role, gender, is_verified, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`
    ).run(
      id,
      nameStr,
      email ? String(email).trim() : null,
      phoneStr,
      pwHash,
      requestedRole,
      gender === 'female' ? 'female' : 'male',
      now,
      now
    );

    if (requestedRole === 'Technician') {
      db.prepare(
        `INSERT INTO technicians (id, user_id, branch_id, specialty_category_id, experience_years, bio_ar, bio_en, approval_status, is_available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 1, ?, ?)`
      ).run(
        uid('tech'),
        id,
        branchId ? String(branchId) : 'br-asyut',
        specialtyCategoryId ? String(specialtyCategoryId) : 'cat-electricity',
        Number(experienceYears ?? 2) || 2,
        bio ? String(bio) : null,
        bio ? String(bio) : null,
        now,
        now
      );
    }
    db.exec('COMMIT');
  } catch (err: unknown) {
    db.exec('ROLLBACK');
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE')) {
      res.status(409).json({ error: 'Phone number or email is already registered.' });
      return;
    }
    res.status(500).json({ error: 'Registration failed.' });
    return;
  }

  const user = {
    id,
    fullName: nameStr,
    email: email ? String(email).trim() : null,
    phone: phoneStr,
    role: requestedRole as UserRole,
    isVerified: false,
  };
  const accessToken = signAccessToken(user);
  const { rawToken } = issueRefreshToken(id);
  setRefreshCookie(res, rawToken);
  logAudit(id, requestedRole, 'USER_REGISTERED', 'user', id);

  res.status(201).json({ accessToken, user });
});

apiRouter.post('/auth/login', rateLimit(20, 60_000), (req, res) => {
  const { identifier, password } = req.body as Record<string, string>;
  const ident = String(identifier ?? '').trim();
  const pw = String(password ?? '');

  if (!ident || !pw) {
    res.status(400).json({ error: 'Phone/email and password are required.' });
    return;
  }

  // Check optional env admin passcode override
  const envPasscode = process.env.SAL7LYY_ADMIN_PASSCODE?.trim();
  if (envPasscode && ident.toLowerCase() === 'admin' && pw === envPasscode) {
    let adminRow = db.prepare(`SELECT * FROM users WHERE role = 'SuperAdmin' LIMIT 1`).get() as
      | { id: string; full_name: string; email: string | null; phone: string; role: UserRole; is_verified: number }
      | undefined;
    if (!adminRow) {
      const id = uid('usr');
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO users (id, full_name, email, phone, password_hash, role, is_verified, is_active, created_at, updated_at)
         VALUES (?, 'Operations Super Admin', 'admin@sal7lyy.net', '01505820795', ?, 'SuperAdmin', 1, 1, ?, ?)`
      ).run(id, hashPassword(envPasscode), now, now);
      adminRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as typeof adminRow;
    }
    if (adminRow) {
      const user = formatUserResponse(adminRow);
      const accessToken = signAccessToken(user);
      const { rawToken } = issueRefreshToken(user.id);
      setRefreshCookie(res, rawToken);
      res.json({ accessToken, user });
      return;
    }
  }

  const row = db
    .prepare(`SELECT * FROM users WHERE phone = ? OR lower(email) = lower(?) LIMIT 1`)
    .get(ident, ident) as
    | {
        id: string;
        full_name: string;
        email: string | null;
        phone: string;
        password_hash: string;
        role: UserRole;
        is_verified: number;
        is_active: number;
        failed_attempts: number;
        locked_until: string | null;
      }
    | undefined;

  if (!row) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    res.status(423).json({ error: 'Account temporarily locked due to failed sign-in attempts.' });
    return;
  }

  if (!verifyPassword(pw, row.password_hash)) {
    const attempts = row.failed_attempts + 1;
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 10 * 60_000).toISOString() : null;
    db.prepare(`UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?`).run(attempts, lockUntil, row.id);
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  if (!row.is_active) {
    res.status(403).json({ error: 'Account is suspended.' });
    return;
  }

  db.prepare(`UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?`).run(row.id);

  const user = formatUserResponse(row);
  const accessToken = signAccessToken(user);
  const { rawToken } = issueRefreshToken(user.id);
  setRefreshCookie(res, rawToken);
  logAudit(user.id, user.role, 'USER_LOGIN', 'user', user.id);

  res.json({ accessToken, user });
});

apiRouter.post('/auth/refresh', (req, res) => {
  const raw = extractCookie(req, 'sal7lyy_rt');
  if (!raw) {
    res.status(401).json({ error: 'No refresh token' });
    return;
  }
  const tokenHash = hashRefreshToken(raw);
  const rtRow = db
    .prepare(`SELECT * FROM refresh_tokens WHERE token_hash = ?`)
    .get(tokenHash) as
    | { id: string; user_id: string; expires_at: string; revoked_at: string | null }
    | undefined;

  if (!rtRow || rtRow.revoked_at || new Date(rtRow.expires_at).getTime() <= Date.now()) {
    clearRefreshCookie(res);
    res.status(401).json({ error: 'Refresh token expired or revoked' });
    return;
  }

  const userRow = db.prepare(`SELECT * FROM users WHERE id = ? AND is_active = 1`).get(rtRow.user_id) as
    | { id: string; full_name: string; email: string | null; phone: string; role: UserRole; is_verified: number }
    | undefined;

  if (!userRow) {
    clearRefreshCookie(res);
    res.status(401).json({ error: 'User no longer active' });
    return;
  }

  // Rotate refresh token
  const now = new Date().toISOString();
  db.prepare(`UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?`).run(now, rtRow.id);
  const { rawToken: nextRaw } = issueRefreshToken(userRow.id);
  setRefreshCookie(res, nextRaw);

  const user = formatUserResponse(userRow);
  const accessToken = signAccessToken(user);
  res.json({ accessToken, user });
});

apiRouter.post('/auth/logout', (req, res) => {
  const raw = extractCookie(req, 'sal7lyy_rt');
  if (raw) {
    const tokenHash = hashRefreshToken(raw);
    db.prepare(`UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ?`).run(
      new Date().toISOString(),
      tokenHash
    );
  }
  clearRefreshCookie(res);
  res.json({ ok: true });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const row = db
    .prepare(`SELECT id, full_name, email, phone, role, is_verified, gender, created_at FROM users WHERE id = ?`)
    .get(req.user!.id);
  if (!row) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user: row });
});

apiRouter.post('/auth/request-verification', requireAuth, rateLimit(5, 60_000), (req: AuthedRequest, res) => {
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = hashRefreshToken(code);
  const now = new Date();
  const expires = new Date(now.getTime() + 10 * 60_000).toISOString();
  db.prepare(
    `INSERT INTO verification_codes (id, target, code_hash, purpose, expires_at, created_at) VALUES (?, ?, ?, 'phone_verify', ?, ?)`
  ).run(uid('ver'), req.user!.phone, codeHash, expires, now.toISOString());

  // SMS provider abstraction: log preview OTP in development / return sandbox hint only when SMS gateway is unconfigured
  res.json({
    sent: true,
    channel: 'sms_preview',
    expiresAt: expires,
    previewCode: process.env.NODE_ENV === 'production' ? undefined : code,
  });
});

apiRouter.post('/auth/verify-code', requireAuth, (req: AuthedRequest, res) => {
  const code = String(req.body?.code ?? '').trim();
  const codeHash = hashRefreshToken(code);
  const row = db
    .prepare(
      `SELECT * FROM verification_codes WHERE target = ? AND code_hash = ? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`
    )
    .get(req.user!.phone, codeHash) as { id: string; expires_at: string } | undefined;

  if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
    res.status(400).json({ error: 'Invalid or expired verification code' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE verification_codes SET consumed_at = ? WHERE id = ?`).run(now, row.id);
  db.prepare(`UPDATE users SET is_verified = 1, updated_at = ? WHERE id = ?`).run(now, req.user!.id);
  res.json({ verified: true });
});

apiRouter.delete('/auth/account', requireAuth, (req: AuthedRequest, res) => {
  const now = new Date().toISOString();
  db.prepare(`UPDATE users SET is_active = 0, updated_at = ? WHERE id = ?`).run(now, req.user!.id);
  db.prepare(`UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ?`).run(now, req.user!.id);
  clearRefreshCookie(res);
  logAudit(req.user!.id, req.user!.role, 'ACCOUNT_DEACTIVATED', 'user', req.user!.id);
  res.json({ deactivated: true });
});

// ==========================================
// PUBLIC CATALOG, COVERAGE, FAQS & SETTINGS
// ==========================================
apiRouter.get('/catalog/categories', (_req, res) => {
  const categories = db
    .prepare(`SELECT * FROM service_categories WHERE is_active = 1 ORDER BY sort_order ASC`)
    .all();
  res.json({ categories });
});

apiRouter.get('/catalog/services', (req, res) => {
  const categorySlug = req.query.category ? String(req.query.category) : null;
  let services;
  if (categorySlug) {
    services = db
      .prepare(
        `SELECT s.*, c.slug as category_slug, c.name_ar as category_name_ar, c.name_en as category_name_en, c.image_url
         FROM services s
         JOIN service_categories c ON c.id = s.category_id
         WHERE s.is_active = 1 AND c.slug = ?`
      )
      .all(categorySlug);
  } else {
    services = db
      .prepare(
        `SELECT s.*, c.slug as category_slug, c.name_ar as category_name_ar, c.name_en as category_name_en, c.image_url
         FROM services s
         JOIN service_categories c ON c.id = s.category_id
         WHERE s.is_active = 1`
      )
      .all();
  }
  res.json({ services });
});

apiRouter.get('/catalog/categories/:slug', (req, res) => {
  const category = db
    .prepare(`SELECT * FROM service_categories WHERE slug = ? AND is_active = 1`)
    .get(req.params.slug) as { id: string } | undefined;
  if (!category) {
    res.status(404).json({ error: 'Category not found' });
    return;
  }
  const services = db
    .prepare(`SELECT * FROM services WHERE category_id = ? AND is_active = 1`)
    .all(category.id);
  res.json({ category, services });
});

apiRouter.get('/catalog/coverage', (_req, res) => {
  const branches = db.prepare(`SELECT * FROM branches ORDER BY status ASC, code ASC`).all();
  const coverageAreas = db.prepare(`SELECT * FROM coverage_areas ORDER BY status ASC`).all();
  res.json({ branches, coverageAreas });
});

apiRouter.get('/catalog/faqs', (_req, res) => {
  const faqs = db.prepare(`SELECT * FROM faqs WHERE is_active = 1 ORDER BY sort_order ASC`).all();
  res.json({ faqs });
});

apiRouter.get('/catalog/public-settings', (_req, res) => {
  const rows = db.prepare(`SELECT key, value FROM system_settings`).all() as { key: string; value: string }[];
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

// ==========================================
// REAL-TIME SSE STREAM
// ==========================================
apiRouter.get('/events', (req: AuthedRequest, res) => {
  const tokenParam = req.query.token ? String(req.query.token) : '';
  const authHeader = req.headers.authorization;
  const rawToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : tokenParam;

  // Verify token via auth helper
  import('../auth.ts').then(({ verifyAccessToken }) => {
    const user = verifyAccessToken(rawToken);
    if (!user) {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ userId: user.id })}\n\n`);
    const unregister = registerSseClient(user.id, res);
    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // ignore
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unregister();
    });
  });
});

// ==========================================
// MAINTENANCE REQUESTS WORKFLOW
// ==========================================
apiRouter.post('/requests', requireAuth, (req: AuthedRequest, res) => {
  const {
    categoryId,
    serviceId,
    propertyType,
    commercialSegment,
    governorate,
    city,
    streetAddress,
    lat,
    lng,
    issueDescription,
    preferredDate,
    preferredTimeSlot,
    urgency,
    notes,
  } = req.body as Record<string, unknown>;

  if (!categoryId || !governorate || !city || !streetAddress || !issueDescription || !preferredDate || !preferredTimeSlot) {
    res.status(400).json({ error: 'Missing required maintenance request fields.' });
    return;
  }

  const cat = db.prepare(`SELECT id, name_ar, name_en FROM service_categories WHERE id = ?`).get(String(categoryId)) as
    | { id: string; name_ar: string; name_en: string }
    | undefined;
  if (!cat) {
    res.status(400).json({ error: 'Invalid service category.' });
    return;
  }

  let basePrice: number | null = null;
  if (serviceId) {
    const svc = db.prepare(`SELECT base_price_egp FROM services WHERE id = ?`).get(String(serviceId)) as
      | { base_price_egp: number }
      | undefined;
    if (svc) basePrice = svc.base_price_egp;
  }

  // Match branch by governorate
  const branch = db
    .prepare(`SELECT id FROM branches WHERE (governorate_en = ? OR governorate_ar = ?) AND status = 'active' LIMIT 1`)
    .get(String(governorate), String(governorate)) as { id: string } | undefined;

  const wfSetting = db
    .prepare(`SELECT value FROM system_settings WHERE key = 'workflow_mode'`)
    .get() as { value: string } | undefined;
  const pricingMode = wfSetting?.value === 'quotation_enabled' ? 'quotation' : 'fixed_dispatch';

  const id = uid('req');
  const referenceCode = `REQ-${Math.floor(100000 + Math.random() * 900000)}`;
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO maintenance_requests (
        id, reference_code, customer_id, category_id, service_id, branch_id,
        property_type, commercial_segment, governorate, city, street_address,
        lat, lng, issue_description, preferred_date, preferred_time_slot,
        urgency, pricing_mode, status, agreed_price_egp, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?, ?, ?)`
    ).run(
      id,
      referenceCode,
      req.user!.id,
      String(categoryId),
      serviceId ? String(serviceId) : null,
      branch?.id ?? 'br-asyut',
      propertyType === 'commercial' ? 'commercial' : 'residential',
      commercialSegment ? String(commercialSegment) : null,
      String(governorate),
      String(city),
      String(streetAddress),
      lat != null ? Number(lat) : null,
      lng != null ? Number(lng) : null,
      String(issueDescription),
      String(preferredDate),
      String(preferredTimeSlot),
      urgency === 'urgent' ? 'urgent' : 'standard',
      pricingMode,
      basePrice,
      notes ? String(notes) : null,
      now,
      now
    );

    db.prepare(
      `INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_user_id, actor_role, reason, created_at)
       VALUES (?, ?, NULL, 'submitted', ?, ?, 'Customer submitted maintenance request', ?)`
    ).run(uid('rsh'), id, req.user!.id, req.user!.role, now);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  createNotification(
    req.user!.id,
    `تم استلام طلب الصيانة ${referenceCode}`,
    `Maintenance Request ${referenceCode} Received`,
    `تم تسجيل طلبك وجاري مراجعته وتحديد الفني المختص.`,
    `Your maintenance request has been logged and is under dispatch review.`,
    '/my-requests'
  );

  const normalizedUrgency = urgency === 'urgent' ? 'urgent' : 'standard';
  const normalizedProperty = propertyType === 'commercial' ? 'commercial' : 'residential';
  const admins = db
    .prepare(
      `SELECT id FROM users WHERE is_active = 1 AND role IN ('SuperAdmin','OperationsManager','Dispatcher','BranchManager','CustomerSupport')`
    )
    .all() as { id: string }[];

  const ntfStmt = db.prepare(
    `INSERT INTO notifications (id, user_id, title_ar, title_en, body_ar, body_en, link, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
  );
  for (const a of admins) {
    ntfStmt.run(
      uid('ntf'),
      a.id,
      `${normalizedUrgency === 'urgent' ? 'طلب عاجل ' : 'طلب صيانة جديد '}${referenceCode}`,
      `${normalizedUrgency === 'urgent' ? 'URGENT Dispatch ' : 'New Dispatch Order '}${referenceCode}`,
      `${cat.name_ar} — ${String(governorate)} (${String(city)}) · ${req.user!.fullName}`,
      `${cat.name_en} — ${String(governorate)} (${String(city)}) · ${req.user!.fullName}`,
      '/admin?section=requests',
      now
    );
  }

  broadcastToUsers(
    admins.map((a) => a.id),
    'request_created',
    {
      id,
      referenceCode,
      governorate: String(governorate),
      city: String(city),
      urgency: normalizedUrgency,
      propertyType: normalizedProperty,
      categoryNameAr: cat.name_ar,
      categoryNameEn: cat.name_en,
      customerName: req.user!.fullName,
      createdAt: now,
    }
  );
  logAudit(req.user!.id, req.user!.role, 'REQUEST_CREATED', 'maintenance_request', id, { referenceCode, urgency: normalizedUrgency });

  res.status(201).json({ id, referenceCode, status: 'submitted', pricingMode });
});

apiRouter.get('/requests', requireAuth, (req: AuthedRequest, res) => {
  const role = req.user!.role;
  const statusFilter = req.query.status ? String(req.query.status) : null;

  let query = `
    SELECT mr.*,
      c.name_ar AS category_name_ar, c.name_en AS category_name_en,
      s.name_ar AS service_name_ar, s.name_en AS service_name_en,
      cu.full_name AS customer_name, cu.phone AS customer_phone,
      tu.full_name AS technician_name, tu.phone AS technician_phone,
      t.user_id AS technician_user_id,
      tr.id AS review_id, tr.rating AS review_rating
    FROM maintenance_requests mr
    JOIN service_categories c ON c.id = mr.category_id
    LEFT JOIN services s ON s.id = mr.service_id
    JOIN users cu ON cu.id = mr.customer_id
    LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
    LEFT JOIN users tu ON tu.id = t.user_id
    LEFT JOIN technician_reviews tr ON tr.request_id = mr.id
  `;

  const params: string[] = [];
  const clauses: string[] = [];

  if (role === 'Customer') {
    clauses.push('mr.customer_id = ?');
    params.push(req.user!.id);
  } else if (role === 'Technician') {
    const tech = db.prepare(`SELECT id, specialty_category_id FROM technicians WHERE user_id = ?`).get(req.user!.id) as
      | { id: string; specialty_category_id: string | null }
      | undefined;
    if (!tech) {
      res.json({ requests: [] });
      return;
    }
    clauses.push(`(mr.assigned_technician_id = ? OR mr.status = 'waiting_quotation')`);
    params.push(tech.id);
  } else if (!ADMIN_ROLES.includes(role)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  if (statusFilter) {
    clauses.push('mr.status = ?');
    params.push(statusFilter);
  }

  if (clauses.length > 0) {
    query += ' WHERE ' + clauses.join(' AND ');
  }
  query += ' ORDER BY mr.created_at DESC';

  const rows = db.prepare(query).all(...params) as Array<Record<string, unknown>>;

  // Privacy control: mask customer phone and exact street address if Technician is not assigned to the job
  const sanitized = rows.map((r) => {
    if (role === 'Technician' && r.technician_user_id !== req.user!.id) {
      return {
        ...r,
        customer_phone: 'Masked until assigned',
        street_address: `${String(r.city)} (Exact street revealed after assignment)`,
      };
    }
    return r;
  });

  res.json({ requests: sanitized });
});

apiRouter.get('/requests/:id', requireAuth, (req: AuthedRequest, res) => {
  const row = db
    .prepare(
      `SELECT mr.*,
        c.name_ar AS category_name_ar, c.name_en AS category_name_en,
        s.name_ar AS service_name_ar, s.name_en AS service_name_en,
        cu.full_name AS customer_name, cu.phone AS customer_phone,
        tu.full_name AS technician_name, tu.phone AS technician_phone,
        t.user_id AS technician_user_id,
        tr.id AS review_id, tr.rating AS review_rating
       FROM maintenance_requests mr
       JOIN service_categories c ON c.id = mr.category_id
       LEFT JOIN services s ON s.id = mr.service_id
       JOIN users cu ON cu.id = mr.customer_id
       LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
       LEFT JOIN users tu ON tu.id = t.user_id
       LEFT JOIN technician_reviews tr ON tr.request_id = mr.id
       WHERE mr.id = ?`
    )
    .get(req.params.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Request not found' });
    return;
  }

  const isAdmin = ADMIN_ROLES.includes(req.user!.role);
  const isOwner = row.customer_id === req.user!.id;
  const isAssignedTech = row.technician_user_id === req.user!.id;
  const isQuotingTech = req.user!.role === 'Technician' && row.status === 'waiting_quotation';

  if (!isAdmin && !isOwner && !isAssignedTech && !isQuotingTech) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const history = db
    .prepare(`SELECT * FROM request_status_history WHERE request_id = ? ORDER BY created_at ASC`)
    .all(req.params.id);

  const quotations = db
    .prepare(
      `SELECT q.*, u.full_name AS technician_name, t.rating_avg, t.completed_jobs_count, t.experience_years
       FROM quotations q
       JOIN technicians t ON t.id = q.technician_id
       JOIN users u ON u.id = t.user_id
       WHERE q.request_id = ?
       ORDER BY q.created_at DESC`
    )
    .all(req.params.id);

  const report = db.prepare(`SELECT * FROM job_reports WHERE request_id = ?`).get(req.params.id);
  const reviewRow = db.prepare(`SELECT * FROM technician_reviews WHERE request_id = ?`).get(req.params.id) as
    | (Record<string, unknown> & { photos_json?: string })
    | undefined;
  const review = reviewRow
    ? {
        ...reviewRow,
        photos: JSON.parse(String(reviewRow.photos_json || '[]')),
      }
    : null;

  const safeRow =
    isQuotingTech && !isAssignedTech
      ? {
          ...row,
          customer_phone: 'Masked until assigned',
          street_address: `${String(row.city)} (Exact street revealed after assignment)`,
        }
      : row;

  res.json({ request: safeRow, history, quotations, report, review });
});

apiRouter.post('/requests/:id/transition', requireAuth, (req: AuthedRequest, res) => {
  const { toStatus, reason } = req.body as { toStatus?: RequestStatus; reason?: string };
  if (!toStatus) {
    res.status(400).json({ error: 'toStatus is required' });
    return;
  }
  const result = transitionRequestStatus({
    requestId: String(req.params.id),
    toStatus,
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    reason,
  });
  if (!result.ok) {
    res.status(result.code).json({ error: result.error });
    return;
  }
  res.json(result);
});

apiRouter.post(
  '/requests/:id/assign',
  requireAuth,
  requireRole('SuperAdmin', 'OperationsManager', 'Dispatcher', 'BranchManager'),
  (req: AuthedRequest, res) => {
    const { technicianId, agreedPriceEgp } = req.body as { technicianId?: string; agreedPriceEgp?: number };
    if (!technicianId) {
      res.status(400).json({ error: 'technicianId is required' });
      return;
    }

    const tech = db
      .prepare(`SELECT id, user_id, approval_status FROM technicians WHERE id = ?`)
      .get(technicianId) as { id: string; user_id: string; approval_status: string } | undefined;
    if (!tech || tech.approval_status !== 'approved') {
      res.status(400).json({ error: 'Technician must be approved before assignment' });
      return;
    }

    const reqRow = db.prepare(`SELECT * FROM maintenance_requests WHERE id = ?`).get(req.params.id) as
      | { id: string; reference_code: string; status: RequestStatus }
      | undefined;
    if (!reqRow) {
      res.status(404).json({ error: 'Request not found' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE maintenance_requests
       SET assigned_technician_id = ?, agreed_price_egp = COALESCE(?, agreed_price_egp), updated_at = ?
       WHERE id = ?`
    ).run(technicianId, agreedPriceEgp ?? null, now, req.params.id);

    const transition = transitionRequestStatus({
      requestId: String(req.params.id),
      toStatus: 'technician_assigned',
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      reason: `Assigned technician ${technicianId}`,
    });

    if (!transition.ok) {
      res.status(transition.code).json({ error: transition.error });
      return;
    }

    createNotification(
      tech.user_id,
      `تم إسناد مهمة جديدة ${reqRow.reference_code}`,
      `New Job Assigned: ${reqRow.reference_code}`,
      `لديك مهمة صيانة جديدة مسندة إليك من مركز العمليات.`,
      `Operations assigned a new maintenance job to you.`,
      '/technician'
    );

    res.json({ assigned: true, technicianId, status: 'technician_assigned' });
  }
);

// Quotations (when workflowMode allows or custom commercial requests)
apiRouter.post('/requests/:id/quotations', requireAuth, requireRole('Technician'), (req: AuthedRequest, res) => {
  const { amountEgp, estimatedHours, notes } = req.body as {
    amountEgp?: number;
    estimatedHours?: number;
    notes?: string;
  };
  if (!amountEgp || Number(amountEgp) <= 0) {
    res.status(400).json({ error: 'Valid amountEgp is required' });
    return;
  }

  const tech = db.prepare(`SELECT id, approval_status FROM technicians WHERE user_id = ?`).get(req.user!.id) as
    | { id: string; approval_status: string }
    | undefined;
  if (!tech || tech.approval_status !== 'approved') {
    res.status(403).json({ error: 'Only approved technicians can submit quotations' });
    return;
  }

  const reqRow = db.prepare(`SELECT * FROM maintenance_requests WHERE id = ?`).get(req.params.id) as
    | { id: string; customer_id: string; reference_code: string; status: RequestStatus }
    | undefined;
  if (!reqRow) {
    res.status(404).json({ error: 'Request not found' });
    return;
  }

  const qId = uid('quo');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO quotations (id, request_id, technician_id, amount_egp, estimated_hours, notes, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
  ).run(qId, reqRow.id, tech.id, Number(amountEgp), Number(estimatedHours ?? 1.5), notes ?? null, now);

  if (reqRow.status === 'waiting_quotation') {
    transitionRequestStatus({
      requestId: reqRow.id,
      toStatus: 'quotation_received',
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      reason: 'Technician submitted quotation',
    });
  }

  createNotification(
    reqRow.customer_id,
    `عرض سعر جديد للطلب ${reqRow.reference_code}`,
    `New Quotation for ${reqRow.reference_code}`,
    `تم استلام عرض سعر بقيمة ${amountEgp} ج.م.`,
    `A quotation of ${amountEgp} EGP was submitted for your request.`,
    '/my-requests'
  );

  res.status(201).json({ id: qId, amountEgp: Number(amountEgp), status: 'pending' });
});

apiRouter.post('/requests/:id/quotations/:quotationId/accept', requireAuth, (req: AuthedRequest, res) => {
  const reqRow = db.prepare(`SELECT * FROM maintenance_requests WHERE id = ?`).get(req.params.id) as
    | { id: string; customer_id: string; status: RequestStatus }
    | undefined;
  if (!reqRow) {
    res.status(404).json({ error: 'Request not found' });
    return;
  }
  if (reqRow.customer_id !== req.user!.id && !ADMIN_ROLES.includes(req.user!.role)) {
    res.status(403).json({ error: 'Only the request owner or admin can accept quotations' });
    return;
  }

  const quote = db
    .prepare(`SELECT * FROM quotations WHERE id = ? AND request_id = ?`)
    .get(req.params.quotationId, req.params.id) as
    | { id: string; technician_id: string; amount_egp: number }
    | undefined;
  if (!quote) {
    res.status(404).json({ error: 'Quotation not found' });
    return;
  }

  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE quotations SET status = 'accepted' WHERE id = ?`).run(quote.id);
    db.prepare(`UPDATE quotations SET status = 'rejected' WHERE request_id = ? AND id != ?`).run(req.params.id, quote.id);
    db.prepare(
      `UPDATE maintenance_requests SET assigned_technician_id = ?, agreed_price_egp = ?, updated_at = ? WHERE id = ?`
    ).run(quote.technician_id, quote.amount_egp, now, req.params.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const tr = transitionRequestStatus({
    requestId: String(req.params.id),
    toStatus: 'technician_assigned',
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    reason: 'Quotation accepted by customer',
  });
  if (!tr.ok) {
    res.status(tr.code).json({ error: tr.error });
    return;
  }

  res.json({ accepted: true, quotationId: quote.id, agreedPriceEgp: quote.amount_egp });
});

// Job Inspection & Completion Report
apiRouter.post('/requests/:id/job-report', requireAuth, requireRole('Technician', 'SuperAdmin', 'OperationsManager'), (req: AuthedRequest, res) => {
  const { inspectionNotes, diagnosis, spareParts, laborFeeEgp, completionNotes, customerSignatureName } =
    req.body as {
      inspectionNotes?: string;
      diagnosis?: string;
      spareParts?: Array<{ name: string; qty: number; unitPrice: number }>;
      laborFeeEgp?: number;
      completionNotes?: string;
      customerSignatureName?: string;
    };

  if (!inspectionNotes || !diagnosis) {
    res.status(400).json({ error: 'Inspection notes and diagnosis are required.' });
    return;
  }

  const reqRow = db
    .prepare(
      `SELECT mr.*, t.user_id AS tech_user_id
       FROM maintenance_requests mr
       LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
       WHERE mr.id = ?`
    )
    .get(req.params.id) as
    | { id: string; customer_id: string; assigned_technician_id: string | null; tech_user_id: string | null; reference_code: string }
    | undefined;

  if (!reqRow) {
    res.status(404).json({ error: 'Request not found' });
    return;
  }

  if (req.user!.role === 'Technician' && reqRow.tech_user_id !== req.user!.id) {
    res.status(403).json({ error: 'Not assigned to this job' });
    return;
  }

  const partsList = Array.isArray(spareParts) ? spareParts : [];
  const partsTotal = partsList.reduce((acc, p) => acc + Number(p.qty || 1) * Number(p.unitPrice || 0), 0);
  const labor = Number(laborFeeEgp || 0);
  const totalEstimate = labor + partsTotal;
  const now = new Date().toISOString();

  const existing = db.prepare(`SELECT id FROM job_reports WHERE request_id = ?`).get(reqRow.id) as { id: string } | undefined;
  if (existing) {
    db.prepare(
      `UPDATE job_reports
       SET inspection_notes = ?, diagnosis = ?, spare_parts_json = ?, labor_fee_egp = ?, parts_total_egp = ?, total_estimate_egp = ?, completion_notes = ?, customer_signature_name = ?, updated_at = ?
       WHERE request_id = ?`
    ).run(
      inspectionNotes,
      diagnosis,
      JSON.stringify(partsList),
      labor,
      partsTotal,
      totalEstimate,
      completionNotes ?? null,
      customerSignatureName ?? null,
      now,
      reqRow.id
    );
  } else {
    db.prepare(
      `INSERT INTO job_reports (id, request_id, technician_id, inspection_notes, diagnosis, spare_parts_json, labor_fee_egp, parts_total_egp, total_estimate_egp, completion_notes, customer_signature_name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      uid('rep'),
      reqRow.id,
      reqRow.assigned_technician_id || 'admin',
      inspectionNotes,
      diagnosis,
      JSON.stringify(partsList),
      labor,
      partsTotal,
      totalEstimate,
      completionNotes ?? null,
      customerSignatureName ?? null,
      now,
      now
    );
  }

  db.prepare(`UPDATE maintenance_requests SET agreed_price_egp = ?, updated_at = ? WHERE id = ?`).run(
    totalEstimate,
    now,
    reqRow.id
  );

  res.json({ saved: true, totalEstimateEgp: totalEstimate, partsTotalEgp: partsTotal });
});

// ==========================================
// CUSTOMER PORTAL ROUTES
// ==========================================
apiRouter.get('/customer/addresses', requireAuth, (req: AuthedRequest, res) => {
  const addresses = db
    .prepare(`SELECT * FROM customer_addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC`)
    .all(req.user!.id);
  res.json({ addresses });
});

apiRouter.post('/customer/addresses', requireAuth, (req: AuthedRequest, res) => {
  const { label, propertyType, organizationType, governorate, city, streetAddress, buildingFloor, lat, lng, isDefault } =
    req.body as Record<string, unknown>;
  if (!label || !governorate || !city || !streetAddress) {
    res.status(400).json({ error: 'Label, governorate, city, and street address are required' });
    return;
  }
  const id = uid('addr');
  const now = new Date().toISOString();
  if (isDefault) {
    db.prepare(`UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?`).run(req.user!.id);
  }
  db.prepare(
    `INSERT INTO customer_addresses (id, user_id, label, property_type, organization_type, governorate, city, street_address, building_floor, lat, lng, is_default, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    String(label),
    propertyType === 'commercial' ? 'commercial' : 'residential',
    organizationType ? String(organizationType) : null,
    String(governorate),
    String(city),
    String(streetAddress),
    buildingFloor ? String(buildingFloor) : null,
    lat != null ? Number(lat) : null,
    lng != null ? Number(lng) : null,
    isDefault ? 1 : 0,
    now
  );
  res.status(201).json({ id });
});

apiRouter.delete('/customer/addresses/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare(`DELETE FROM customer_addresses WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  res.json({ deleted: true });
});

apiRouter.get('/customer/invoices', requireAuth, (req: AuthedRequest, res) => {
  const invoices = db
    .prepare(
      `SELECT i.*, mr.reference_code, c.name_ar AS category_name_ar, c.name_en AS category_name_en
       FROM invoices i
       JOIN maintenance_requests mr ON mr.id = i.request_id
       JOIN service_categories c ON c.id = mr.category_id
       WHERE i.customer_id = ?
       ORDER BY i.issued_at DESC`
    )
    .all(req.user!.id);
  res.json({ invoices });
});

apiRouter.post('/customer/invoices/:id/pay', requireAuth, (req: AuthedRequest, res) => {
  const { method, idempotencyKey } = req.body as { method?: string; idempotencyKey?: string };
  const inv = db
    .prepare(`SELECT * FROM invoices WHERE id = ? AND customer_id = ?`)
    .get(req.params.id, req.user!.id) as { id: string; total_egp: number; status: string; invoice_number: string } | undefined;

  if (!inv) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }
  if (inv.status === 'paid') {
    res.json({ alreadyPaid: true, status: 'paid' });
    return;
  }

  const idem = idempotencyKey?.trim() || uid('idem');
  const existingPay = db.prepare(`SELECT * FROM payments WHERE idempotency_key = ?`).get(idem);
  if (existingPay) {
    res.json({ payment: existingPay, idempotentReplay: true });
    return;
  }

  const chosenMethod = method === 'card' || method === 'wallet' || method === 'bank_transfer' ? method : 'cash';
  const payProviderMode =
    (db.prepare(`SELECT value FROM system_settings WHERE key = 'payment_provider_mode'`).get() as { value: string } | undefined)
      ?.value || 'cash_only';

  if (chosenMethod !== 'cash' && payProviderMode === 'cash_only') {
    // Still record payment intent cleanly as pending gateway verification if online gateway isn't configured
    const payId = uid('pay');
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO payments (id, invoice_id, idempotency_key, method, provider, provider_ref, amount_egp, status, created_at)
       VALUES (?, ?, ?, ?, 'gateway_pending_config', ?, ?, 'pending', ?)`
    ).run(payId, inv.id, idem, chosenMethod, `INTENT-${payId}`, inv.total_egp, now);

    res.status(202).json({
      status: 'pending_gateway_confirmation',
      message: 'Online payment gateway credentials are not configured yet; payment intent logged or switch to Cash on Completion.',
      paymentId: payId,
    });
    return;
  }

  const payId = uid('pay');
  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO payments (id, invoice_id, idempotency_key, method, provider, provider_ref, amount_egp, status, created_at, confirmed_at)
       VALUES (?, ?, ?, ?, 'cash_on_completion', ?, ?, 'confirmed', ?, ?)`
    ).run(payId, inv.id, idem, chosenMethod, `CASH-${inv.invoice_number}`, inv.total_egp, now, now);
    db.prepare(`UPDATE invoices SET status = 'paid', paid_at = ? WHERE id = ?`).run(now, inv.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  logAudit(req.user!.id, req.user!.role, 'INVOICE_PAID', 'invoice', inv.id, { method: chosenMethod, amount: inv.total_egp });
  res.json({ paid: true, paymentId: payId, status: 'confirmed' });
});

apiRouter.get('/customer/warranties', requireAuth, (req: AuthedRequest, res) => {
  const warranties = db
    .prepare(
      `SELECT w.*, mr.reference_code
       FROM warranties w
       JOIN maintenance_requests mr ON mr.id = w.request_id
       WHERE w.customer_id = ?
       ORDER BY w.created_at DESC`
    )
    .all(req.user!.id);
  const claims = db
    .prepare(
      `SELECT wc.*, w.warranty_code
       FROM warranty_claims wc
       JOIN warranties w ON w.id = wc.warranty_id
       WHERE wc.customer_id = ?
       ORDER BY wc.created_at DESC`
    )
    .all(req.user!.id);
  res.json({ warranties, claims });
});

apiRouter.post('/customer/warranties/:id/claim', requireAuth, (req: AuthedRequest, res) => {
  const { description } = req.body as { description?: string };
  if (!description?.trim()) {
    res.status(400).json({ error: 'Claim description is required' });
    return;
  }
  const war = db
    .prepare(`SELECT * FROM warranties WHERE id = ? AND customer_id = ?`)
    .get(req.params.id, req.user!.id) as { id: string; ends_at: string; warranty_code: string } | undefined;
  if (!war) {
    res.status(404).json({ error: 'Warranty not found' });
    return;
  }
  const now = new Date().toISOString();
  const claimId = uid('wcl');
  db.prepare(
    `INSERT INTO warranty_claims (id, warranty_id, customer_id, description, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'submitted', ?, ?)`
  ).run(claimId, war.id, req.user!.id, description.trim(), now, now);
  db.prepare(`UPDATE warranties SET status = 'claimed' WHERE id = ?`).run(war.id);

  logAudit(req.user!.id, req.user!.role, 'WARRANTY_CLAIM_SUBMITTED', 'warranty_claim', claimId);
  res.status(201).json({ id: claimId, status: 'submitted' });
});

apiRouter.get('/support/tickets', requireAuth, (req: AuthedRequest, res) => {
  const isAdmin = ADMIN_ROLES.includes(req.user!.role);
  const tickets = isAdmin
    ? db
        .prepare(
          `SELECT st.*, u.full_name AS user_name, u.phone AS user_phone
           FROM support_tickets st
           JOIN users u ON u.id = st.user_id
           ORDER BY st.updated_at DESC`
        )
        .all()
    : db
        .prepare(`SELECT * FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC`)
        .all(req.user!.id);
  res.json({ tickets });
});

apiRouter.post('/support/tickets', requireAuth, (req: AuthedRequest, res) => {
  const { category, subject, message, requestId, priority } = req.body as Record<string, string>;
  if (!subject?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Subject and initial message are required' });
    return;
  }
  const ticketId = uid('tkt');
  const ticketCode = `TKT-${Math.floor(10000 + Math.random() * 90000)}`;
  const now = new Date().toISOString();
  const allowedCats = ['complaint', 'inquiry', 'billing', 'warranty', 'technical'];
  const cat = allowedCats.includes(category) ? category : 'inquiry';

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO support_tickets (id, ticket_code, user_id, request_id, category, subject, status, priority, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`
    ).run(
      ticketId,
      ticketCode,
      req.user!.id,
      requestId || null,
      cat,
      subject.trim(),
      priority === 'high' ? 'high' : 'normal',
      now,
      now
    );
    db.prepare(
      `INSERT INTO support_messages (id, ticket_id, sender_id, sender_role, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(uid('msg'), ticketId, req.user!.id, req.user!.role, message.trim(), now);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.status(201).json({ id: ticketId, ticketCode });
});

apiRouter.get('/support/tickets/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const ticket = db.prepare(`SELECT * FROM support_tickets WHERE id = ?`).get(req.params.id) as
    | { id: string; user_id: string }
    | undefined;
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }
  if (ticket.user_id !== req.user!.id && !ADMIN_ROLES.includes(req.user!.role)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  const messages = db
    .prepare(
      `SELECT m.*, u.full_name AS sender_name
       FROM support_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.ticket_id = ?
       ORDER BY m.created_at ASC`
    )
    .all(req.params.id);
  res.json({ ticket, messages });
});

apiRouter.post('/support/tickets/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const { message, status } = req.body as { message?: string; status?: string };
  if (!message?.trim()) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }
  const ticket = db.prepare(`SELECT * FROM support_tickets WHERE id = ?`).get(req.params.id) as
    | { id: string; user_id: string; ticket_code: string }
    | undefined;
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }
  const isAdmin = ADMIN_ROLES.includes(req.user!.role);
  if (ticket.user_id !== req.user!.id && !isAdmin) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO support_messages (id, ticket_id, sender_id, sender_role, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(uid('msg'), ticket.id, req.user!.id, req.user!.role, message.trim(), now);

  const nextStatus = isAdmin && status ? status : isAdmin ? 'in_progress' : 'open';
  db.prepare(`UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?`).run(nextStatus, now, ticket.id);

  if (isAdmin && ticket.user_id !== req.user!.id) {
    createNotification(
      ticket.user_id,
      `رد جديد على التذكرة ${ticket.ticket_code}`,
      `Support Reply on ${ticket.ticket_code}`,
      `قام فريق الدعم بالرد على استفسارك.`,
      `Support replied to your ticket.`,
      '/support'
    );
  }
  res.status(201).json({ sent: true });
});

// Notifications
apiRouter.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
  const notifications = db
    .prepare(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`)
    .all(req.user!.id);
  res.json({ notifications });
});

apiRouter.post('/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`).run(req.user!.id);
  res.json({ ok: true });
});

// ==========================================
// TECHNICIAN PORTAL ROUTES
// ==========================================
apiRouter.get('/technician/profile', requireAuth, requireRole('Technician'), (req: AuthedRequest, res) => {
  const tech = db
    .prepare(
      `SELECT t.*, c.name_ar AS specialty_ar, c.name_en AS specialty_en, b.name_ar AS branch_ar, b.name_en AS branch_en
       FROM technicians t
       LEFT JOIN service_categories c ON c.id = t.specialty_category_id
       LEFT JOIN branches b ON b.id = t.branch_id
       WHERE t.user_id = ?`
    )
    .get(req.user!.id) as { id: string; commission_rate: number } | undefined;
  if (!tech) {
    res.status(404).json({ error: 'Technician profile not found' });
    return;
  }

  const earningsRows = db
    .prepare(
      `SELECT COALESCE(SUM(i.total_egp), 0) AS gross_egp, COUNT(*) AS completed_invoices
       FROM invoices i
       JOIN maintenance_requests mr ON mr.id = i.request_id
       WHERE mr.assigned_technician_id = ?`
    )
    .get(tech.id) as { gross_egp: number; completed_invoices: number };

  const gross = Number(earningsRows.gross_egp || 0);
  const commission = gross * Number(tech.commission_rate || 0.2);
  const net = gross - commission;

  res.json({
    technician: tech,
    earnings: {
      grossEgp: gross,
      commissionEgp: commission,
      netPayoutEgp: net,
      completedInvoices: earningsRows.completed_invoices,
    },
  });
});

apiRouter.patch('/technician/availability', requireAuth, requireRole('Technician'), (req: AuthedRequest, res) => {
  const { isAvailable, workingHours, bio, payoutMethod } = req.body as {
    isAvailable?: boolean;
    workingHours?: string;
    bio?: string;
    payoutMethod?: string;
  };
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE technicians
     SET is_available = COALESCE(?, is_available),
         working_hours = COALESCE(?, working_hours),
         bio_ar = COALESCE(?, bio_ar),
         bio_en = COALESCE(?, bio_en),
         payout_method = COALESCE(?, payout_method),
         updated_at = ?
     WHERE user_id = ?`
  ).run(
    isAvailable === undefined ? null : isAvailable ? 1 : 0,
    workingHours ?? null,
    bio ?? null,
    bio ?? null,
    payoutMethod ?? null,
    now,
    req.user!.id
  );
  res.json({ updated: true });
});

// ==========================================
// SAL7LYY ACADEMY ROUTES
// ==========================================
apiRouter.get('/academy/courses', (_req, res) => {
  const courses = db.prepare(`SELECT * FROM academy_courses WHERE is_active = 1`).all();
  res.json({ courses });
});

apiRouter.post('/academy/enroll', optionalAuth, rateLimit(15, 60_000), (req: AuthedRequest, res) => {
  const { courseId, applicantName, phone, governorate, experienceLevel, notes } = req.body as Record<string, string>;
  if (!courseId || !applicantName?.trim() || !phone?.trim() || !governorate?.trim()) {
    res.status(400).json({ error: 'Course, applicant name, phone, and governorate are required' });
    return;
  }
  const course = db.prepare(`SELECT id FROM academy_courses WHERE id = ?`).get(courseId);
  if (!course) {
    res.status(404).json({ error: 'Academy course not found' });
    return;
  }
  const id = uid('enr');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO academy_enrollments (id, course_id, applicant_name, phone, governorate, experience_level, notes, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'applied', ?)`
  ).run(
    id,
    courseId,
    applicantName.trim(),
    phone.trim(),
    governorate.trim(),
    experienceLevel || 'beginner',
    notes || null,
    now
  );
  logAudit(req.user?.id ?? null, req.user?.role ?? 'Guest', 'ACADEMY_ENROLLMENT_APPLIED', 'academy_enrollment', id);
  res.status(201).json({ id, status: 'applied' });
});

// ==========================================
// ADMIN & OPERATIONS DASHBOARD ROUTES
// ==========================================
apiRouter.get('/admin/overview', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const totalRequests = (db.prepare(`SELECT COUNT(*) as c FROM maintenance_requests`).get() as { c: number }).c;
  const pendingRequests = (
    db
      .prepare(`SELECT COUNT(*) as c FROM maintenance_requests WHERE status IN ('submitted','pending_review','waiting_quotation','waiting_approval')`)
      .get() as { c: number }
  ).c;
  const activeJobs = (
    db
      .prepare(`SELECT COUNT(*) as c FROM maintenance_requests WHERE status IN ('scheduled','technician_assigned','on_the_way','inspection','waiting_parts','in_progress')`)
      .get() as { c: number }
  ).c;
  const completedJobs = (
    db.prepare(`SELECT COUNT(*) as c FROM maintenance_requests WHERE status = 'completed'`).get() as { c: number }
  ).c;
  const cancelledJobs = (
    db.prepare(`SELECT COUNT(*) as c FROM maintenance_requests WHERE status = 'cancelled'`).get() as { c: number }
  ).c;
  const totalRevenueEgp = (
    db.prepare(`SELECT COALESCE(SUM(total_egp), 0) as s FROM invoices WHERE status != 'void' AND status != 'refunded'`).get() as {
      s: number;
    }
  ).s;
  const paidRevenueEgp = (
    db.prepare(`SELECT COALESCE(SUM(total_egp), 0) as s FROM invoices WHERE status = 'paid'`).get() as { s: number }
  ).s;
  const totalCustomers = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'Customer'`).get() as { c: number }).c;
  const approvedTechs = (
    db.prepare(`SELECT COUNT(*) as c FROM technicians WHERE approval_status = 'approved'`).get() as { c: number }
  ).c;
  const pendingTechs = (
    db.prepare(`SELECT COUNT(*) as c FROM technicians WHERE approval_status IN ('pending','under_review')`).get() as { c: number }
  ).c;

  const byCategory = db
    .prepare(
      `SELECT c.slug, c.name_ar, c.name_en, COUNT(mr.id) AS request_count
       FROM service_categories c
       LEFT JOIN maintenance_requests mr ON mr.category_id = c.id
       GROUP BY c.id
       ORDER BY request_count DESC`
    )
    .all();

  const byBranch = db
    .prepare(
      `SELECT b.code, b.name_ar, b.name_en, b.status, COUNT(mr.id) AS request_count
       FROM branches b
       LEFT JOIN maintenance_requests mr ON mr.branch_id = b.id
       GROUP BY b.id`
    )
    .all();

  const urgentPending = (
    db
      .prepare(`SELECT COUNT(*) as c FROM maintenance_requests WHERE urgency = 'urgent' AND status IN ('submitted','pending_review','waiting_quotation','waiting_approval')`)
      .get() as { c: number }
  ).c;
  const revStats = db
    .prepare(`SELECT COUNT(*) as totalReviews, COALESCE(ROUND(AVG(rating), 2), 0) as avgRating FROM technician_reviews`)
    .get() as { totalReviews: number; avgRating: number };

  res.json({
    kpis: {
      totalRequests,
      pendingRequests,
      urgentPending,
      activeJobs,
      completedJobs,
      cancelledJobs,
      totalRevenueEgp,
      paidRevenueEgp,
      totalCustomers,
      approvedTechs,
      pendingTechs,
      totalReviews: revStats.totalReviews,
      avgRating: revStats.avgRating,
    },
    byCategory,
    byBranch,
  });
});

apiRouter.get('/admin/technicians', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const technicians = db
    .prepare(
      `SELECT t.*, u.full_name, u.phone, u.email, u.is_verified,
        c.name_ar AS specialty_ar, c.name_en AS specialty_en,
        b.name_ar AS branch_ar, b.name_en AS branch_en
       FROM technicians t
       JOIN users u ON u.id = t.user_id
       LEFT JOIN service_categories c ON c.id = t.specialty_category_id
       LEFT JOIN branches b ON b.id = t.branch_id
       ORDER BY t.created_at DESC`
    )
    .all();
  res.json({ technicians });
});

apiRouter.patch('/admin/technicians/:id/approval', requireAuth, requireRole(...ADMIN_ROLES), (req: AuthedRequest, res) => {
  const { approvalStatus, commissionRate, branchId } = req.body as {
    approvalStatus?: string;
    commissionRate?: number;
    branchId?: string;
  };
  const valid = ['pending', 'under_review', 'approved', 'rejected', 'suspended'];
  if (!approvalStatus || !valid.includes(approvalStatus)) {
    res.status(400).json({ error: 'Invalid approvalStatus' });
    return;
  }

  const tech = db.prepare(`SELECT id, user_id FROM technicians WHERE id = ?`).get(req.params.id) as
    | { id: string; user_id: string }
    | undefined;
  if (!tech) {
    res.status(404).json({ error: 'Technician not found' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE technicians
     SET approval_status = ?, commission_rate = COALESCE(?, commission_rate), branch_id = COALESCE(?, branch_id), updated_at = ?
     WHERE id = ?`
  ).run(approvalStatus, commissionRate ?? null, branchId ?? null, now, req.params.id);

  if (approvalStatus === 'approved') {
    db.prepare(`UPDATE users SET is_verified = 1, updated_at = ? WHERE id = ?`).run(now, tech.user_id);
  }

  createNotification(
    tech.user_id,
    `تحديث حالة حساب الفني: ${approvalStatus}`,
    `Technician Account Status: ${approvalStatus}`,
    `تم تحديث حالة مراجعة ملفك الفني إلى ${approvalStatus}.`,
    `Your technician verification status is now ${approvalStatus}.`,
    '/technician'
  );
  logAudit(req.user!.id, req.user!.role, 'TECHNICIAN_APPROVAL_UPDATED', 'technician', tech.id, { approvalStatus });
  res.json({ updated: true, approvalStatus });
});

apiRouter.get('/admin/customers', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const customers = db
    .prepare(
      `SELECT u.id, u.full_name, u.phone, u.email, u.is_verified, u.is_active, u.created_at,
        COUNT(mr.id) AS request_count
       FROM users u
       LEFT JOIN maintenance_requests mr ON mr.customer_id = u.id
       WHERE u.role = 'Customer'
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    )
    .all();
  res.json({ customers });
});

apiRouter.get('/admin/finance', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const invoices = db
    .prepare(
      `SELECT i.*, mr.reference_code, u.full_name AS customer_name
       FROM invoices i
       JOIN maintenance_requests mr ON mr.id = i.request_id
       JOIN users u ON u.id = i.customer_id
       ORDER BY i.issued_at DESC`
    )
    .all();
  const payments = db.prepare(`SELECT * FROM payments ORDER BY created_at DESC`).all();
  res.json({ invoices, payments });
});

apiRouter.patch('/admin/invoices/:id', requireAuth, requireRole(...ADMIN_ROLES), (req: AuthedRequest, res) => {
  const { status, method } = req.body as { status?: string; method?: string };
  if (!status || !['paid', 'void'].includes(status)) {
    res.status(400).json({ error: 'Invalid invoice status' });
    return;
  }
  const inv = db.prepare(`SELECT * FROM invoices WHERE id = ?`).get(req.params.id) as
    | { id: string; invoice_number: string; total_egp: number; status: string }
    | undefined;
  if (!inv) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    if (status === 'paid' && inv.status !== 'paid') {
      const payMethod = method === 'bank_transfer' || method === 'card' || method === 'wallet' ? method : 'cash';
      db.prepare(
        `INSERT INTO payments (id, invoice_id, idempotency_key, method, provider, provider_ref, amount_egp, status, created_at, confirmed_at)
         VALUES (?, ?, ?, ?, 'admin_settled', ?, ?, 'confirmed', ?, ?)`
      ).run(uid('pay'), inv.id, uid('adm-pay'), payMethod, `ADMIN-${inv.invoice_number}`, inv.total_egp, now, now);
      db.prepare(`UPDATE invoices SET status = 'paid', paid_at = ? WHERE id = ?`).run(now, inv.id);
    } else {
      db.prepare(`UPDATE invoices SET status = ? WHERE id = ?`).run(status, inv.id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  logAudit(req.user!.id, req.user!.role, 'INVOICE_STATUS_UPDATED', 'invoice', inv.id, { status });
  res.json({ updated: true, status });
});

apiRouter.get('/admin/warranties', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const warranties = db
    .prepare(
      `SELECT w.*, mr.reference_code, u.full_name AS customer_name
       FROM warranties w
       JOIN maintenance_requests mr ON mr.id = w.request_id
       JOIN users u ON u.id = w.customer_id
       ORDER BY w.created_at DESC`
    )
    .all();
  const claims = db
    .prepare(
      `SELECT wc.*, w.warranty_code, u.full_name AS customer_name
       FROM warranty_claims wc
       JOIN warranties w ON w.id = wc.warranty_id
       JOIN users u ON u.id = wc.customer_id
       ORDER BY wc.created_at DESC`
    )
    .all();
  res.json({ warranties, claims });
});

apiRouter.patch('/admin/warranty-claims/:id', requireAuth, requireRole(...ADMIN_ROLES), (req: AuthedRequest, res) => {
  const { status, resolutionNotes } = req.body as { status?: string; resolutionNotes?: string };
  const valid = ['submitted', 'under_review', 'approved', 'resolved', 'rejected'];
  if (!status || !valid.includes(status)) {
    res.status(400).json({ error: 'Invalid claim status' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE warranty_claims SET status = ?, resolution_notes = COALESCE(?, resolution_notes), updated_at = ? WHERE id = ?`
  ).run(status, resolutionNotes ?? null, now, req.params.id);
  logAudit(req.user!.id, req.user!.role, 'WARRANTY_CLAIM_UPDATED', 'warranty_claim', String(req.params.id), { status });
  res.json({ updated: true });
});

apiRouter.get('/admin/academy-enrollments', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const enrollments = db
    .prepare(
      `SELECT ae.*, ac.title_ar, ac.title_en
       FROM academy_enrollments ae
       JOIN academy_courses ac ON ac.id = ae.course_id
       ORDER BY ae.created_at DESC`
    )
    .all();
  res.json({ enrollments });
});

apiRouter.patch('/admin/academy-enrollments/:id', requireAuth, requireRole(...ADMIN_ROLES), (req: AuthedRequest, res) => {
  const { status } = req.body as { status?: string };
  const valid = ['applied', 'interview', 'enrolled', 'graduated', 'rejected'];
  if (!status || !valid.includes(status)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  db.prepare(`UPDATE academy_enrollments SET status = ? WHERE id = ?`).run(status, req.params.id);
  logAudit(req.user!.id, req.user!.role, 'ACADEMY_ENROLLMENT_UPDATED', 'academy_enrollment', String(req.params.id), { status });
  res.json({ updated: true });
});

apiRouter.get('/admin/services', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const services = db
    .prepare(
      `SELECT s.*, c.slug AS category_slug, c.name_ar AS category_name_ar, c.name_en AS category_name_en
       FROM services s
       JOIN service_categories c ON c.id = s.category_id
       ORDER BY c.sort_order ASC, s.base_price_egp ASC`
    )
    .all();
  res.json({ services });
});

apiRouter.post('/admin/services', requireAuth, requireRole(...ADMIN_ROLES), (req: AuthedRequest, res) => {
  const { categoryId, nameAr, nameEn, descriptionAr, descriptionEn, basePriceEgp, estimatedMinutes } =
    req.body as Record<string, string | number>;
  if (!categoryId || !nameAr || !nameEn || !basePriceEgp) {
    res.status(400).json({ error: 'categoryId, nameAr, nameEn, and basePriceEgp are required' });
    return;
  }
  const id = uid('svc');
  const slug = `${String(nameEn).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id.slice(-4)}`;
  db.prepare(
    `INSERT INTO services (id, category_id, slug, name_ar, name_en, description_ar, description_en, base_price_egp, inspection_fee_egp, estimated_minutes, warranty_days, supports_commercial, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 30, 1, 1)`
  ).run(
    id,
    String(categoryId),
    slug,
    String(nameAr),
    String(nameEn),
    String(descriptionAr || nameAr),
    String(descriptionEn || nameEn),
    Number(basePriceEgp),
    Number(estimatedMinutes || 60)
  );
  logAudit(req.user!.id, req.user!.role, 'SERVICE_CREATED', 'service', id);
  res.status(201).json({ id, slug });
});

apiRouter.patch('/admin/services/:id', requireAuth, requireRole(...ADMIN_ROLES), (req: AuthedRequest, res) => {
  const { basePriceEgp, isActive } = req.body as { basePriceEgp?: number; isActive?: boolean };
  const svc = db.prepare(`SELECT id FROM services WHERE id = ?`).get(req.params.id);
  if (!svc) {
    res.status(404).json({ error: 'Service not found' });
    return;
  }
  db.prepare(
    `UPDATE services
     SET base_price_egp = COALESCE(?, base_price_egp),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    basePriceEgp != null && Number(basePriceEgp) > 0 ? Number(basePriceEgp) : null,
    isActive === undefined ? null : isActive ? 1 : 0,
    req.params.id
  );
  logAudit(req.user!.id, req.user!.role, 'SERVICE_UPDATED', 'service', String(req.params.id), { basePriceEgp, isActive });
  res.json({ updated: true });
});

apiRouter.patch('/admin/coverage/:id', requireAuth, requireRole(...ADMIN_ROLES), (req: AuthedRequest, res) => {
  const { status } = req.body as { status?: string };
  if (!status || !['active', 'planned', 'suspended'].includes(status)) {
    res.status(400).json({ error: 'Invalid coverage status' });
    return;
  }
  db.prepare(`UPDATE coverage_areas SET status = ? WHERE id = ?`).run(status, req.params.id);
  logAudit(req.user!.id, req.user!.role, 'COVERAGE_UPDATED', 'coverage_area', String(req.params.id), { status });
  res.json({ updated: true });
});

apiRouter.put('/admin/settings', requireAuth, requireRole('SuperAdmin', 'OperationsManager'), (req: AuthedRequest, res) => {
  const updates = req.body as Record<string, string>;
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  );
  for (const [k, v] of Object.entries(updates)) {
    stmt.run(k, String(v), now);
  }
  logAudit(req.user!.id, req.user!.role, 'SETTINGS_UPDATED', 'system_settings', null, updates);
  res.json({ updated: true });
});

apiRouter.get('/admin/audit-logs', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const logs = db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`).all();
  res.json({ logs });
});

apiRouter.get('/admin/export/requests.csv', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT mr.reference_code, mr.status, mr.property_type, mr.governorate, mr.city, mr.preferred_date, mr.agreed_price_egp, mr.created_at,
        c.name_en AS category, cu.full_name AS customer_name
       FROM maintenance_requests mr
       JOIN service_categories c ON c.id = mr.category_id
       JOIN users cu ON cu.id = mr.customer_id
       ORDER BY mr.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const headers = ['reference_code', 'status', 'property_type', 'governorate', 'city', 'preferred_date', 'agreed_price_egp', 'category', 'customer_name', 'created_at'];
  const csvLines = [
    headers.join(','),
    ...rows.map((r) =>
      headers
        .map((h) => `"${String(r[h] ?? '').replaceAll('"', '""')}"`)
        .join(',')
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sal7lyy-requests.csv"');
  res.send(csvLines.join('\n'));
});

// ==========================================
// REVIEW PHOTOS SERVING (SAFE CONFINEMENT)
// ==========================================
apiRouter.get('/uploads/reviews/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^rev-[a-f0-9-]+\.(jpg|png|webp)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid photo filename' });
    return;
  }
  const target = path.resolve(REVIEWS_UPLOAD_DIR, filename);
  if (!target.startsWith(REVIEWS_UPLOAD_DIR + path.sep) || !fs.existsSync(target)) {
    res.status(404).json({ error: 'Photo not found' });
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(target);
});

// ==========================================
// TECHNICIAN REVIEWS & PHOTO EVALUATIONS
// ==========================================
apiRouter.post('/requests/:id/review', requireAuth, (req: AuthedRequest, res) => {
  const reqRow = db
    .prepare(
      `SELECT mr.id, mr.reference_code, mr.customer_id, mr.assigned_technician_id, mr.status, t.user_id AS tech_user_id
       FROM maintenance_requests mr
       LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
       WHERE mr.id = ?`
    )
    .get(req.params.id) as
    | {
        id: string;
        reference_code: string;
        customer_id: string;
        assigned_technician_id: string | null;
        status: string;
        tech_user_id: string | null;
      }
    | undefined;

  if (!reqRow) {
    res.status(404).json({ error: 'Maintenance request not found' });
    return;
  }
  if (reqRow.customer_id !== req.user!.id) {
    res.status(403).json({ error: 'Only the request owner can evaluate this service' });
    return;
  }
  if (reqRow.status !== 'completed') {
    res.status(400).json({ error: 'Technician can only be reviewed after the job is completed' });
    return;
  }
  if (!reqRow.assigned_technician_id) {
    res.status(400).json({ error: 'No technician was assigned to this request' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM technician_reviews WHERE request_id = ?`).get(reqRow.id);
  if (existing) {
    res.status(409).json({ error: 'A review has already been submitted for this request' });
    return;
  }

  const { rating, punctualityRating, qualityRating, comment, photos } = req.body as {
    rating?: number;
    punctualityRating?: number;
    qualityRating?: number;
    comment?: string;
    photos?: string[];
  };

  const overall = Math.round(Number(rating));
  const punctuality = Math.round(Number(punctualityRating ?? overall));
  const quality = Math.round(Number(qualityRating ?? overall));

  if (
    !Number.isInteger(overall) ||
    overall < 1 ||
    overall > 5 ||
    !Number.isInteger(punctuality) ||
    punctuality < 1 ||
    punctuality > 5 ||
    !Number.isInteger(quality) ||
    quality < 1 ||
    quality > 5
  ) {
    res.status(400).json({ error: 'Ratings must be whole numbers between 1 and 5' });
    return;
  }

  const cleanComment = typeof comment === 'string' ? comment.trim().slice(0, 1000) : '';
  const rawPhotos = Array.isArray(photos) ? photos : [];
  if (rawPhotos.length > 4) {
    res.status(400).json({ error: 'A maximum of 4 photos can be attached to a review' });
    return;
  }

  const savedUrls: string[] = [];
  for (const rawDataUrl of rawPhotos) {
    if (typeof rawDataUrl !== 'string') {
      res.status(400).json({ error: 'Invalid photo payload' });
      return;
    }
    const saved = saveReviewPhotoDataUrl(rawDataUrl);
    if (!saved.ok) {
      for (const createdUrl of savedUrls) {
        const fname = path.basename(createdUrl);
        const fpath = path.resolve(REVIEWS_UPLOAD_DIR, fname);
        if (fpath.startsWith(REVIEWS_UPLOAD_DIR + path.sep) && fs.existsSync(fpath)) fs.unlinkSync(fpath);
      }
      res.status(400).json({ error: saved.error });
      return;
    }
    savedUrls.push(saved.url);
  }

  const reviewId = uid('rev');
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO technician_reviews (id, request_id, customer_id, technician_id, rating, punctuality_rating, quality_rating, comment, photos_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      reviewId,
      reqRow.id,
      req.user!.id,
      reqRow.assigned_technician_id,
      overall,
      punctuality,
      quality,
      cleanComment || null,
      JSON.stringify(savedUrls),
      now
    );

    const avgRow = db
      .prepare(`SELECT ROUND(AVG(rating), 2) AS avg_rating FROM technician_reviews WHERE technician_id = ?`)
      .get(reqRow.assigned_technician_id) as { avg_rating: number } | undefined;

    db.prepare(`UPDATE technicians SET rating_avg = ?, updated_at = ? WHERE id = ?`).run(
      avgRow?.avg_rating ?? overall,
      now,
      reqRow.assigned_technician_id
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  if (reqRow.tech_user_id) {
    createNotification(
      reqRow.tech_user_id,
      `تقييم جديد (${overall}/5) للطلب ${reqRow.reference_code}`,
      `New ${overall}/5 Review for ${reqRow.reference_code}`,
      `قام العميل بتقييم خدمتك وإرسال تقييم ${overall} نجوم.`,
      `The customer evaluated your completed service with ${overall} stars.`,
      '/technician'
    );
  }

  logAudit(req.user!.id, req.user!.role, 'TECHNICIAN_REVIEW_SUBMITTED', 'technician_review', reviewId, {
    requestId: reqRow.id,
    rating: overall,
    photoCount: savedUrls.length,
  });

  res.status(201).json({
    review: {
      id: reviewId,
      request_id: reqRow.id,
      customer_id: req.user!.id,
      technician_id: reqRow.assigned_technician_id,
      rating: overall,
      punctuality_rating: punctuality,
      quality_rating: quality,
      comment: cleanComment || null,
      photos: savedUrls,
      created_at: now,
    },
  });
});

apiRouter.get('/requests/:id/review', requireAuth, (req: AuthedRequest, res) => {
  const reqRow = db
    .prepare(
      `SELECT mr.customer_id, t.user_id AS tech_user_id
       FROM maintenance_requests mr
       LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
       WHERE mr.id = ?`
    )
    .get(req.params.id) as { customer_id: string; tech_user_id: string | null } | undefined;
  if (!reqRow) {
    res.status(404).json({ error: 'Request not found' });
    return;
  }
  const isAllowed =
    ADMIN_ROLES.includes(req.user!.role) ||
    reqRow.customer_id === req.user!.id ||
    reqRow.tech_user_id === req.user!.id;
  if (!isAllowed) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const row = db
    .prepare(
      `SELECT tr.*, cu.full_name AS customer_name, tu.full_name AS technician_name
       FROM technician_reviews tr
       JOIN users cu ON cu.id = tr.customer_id
       JOIN technicians t ON t.id = tr.technician_id
       JOIN users tu ON tu.id = t.user_id
       WHERE tr.request_id = ?`
    )
    .get(req.params.id) as (Record<string, unknown> & { photos_json?: string }) | undefined;

  res.json({
    review: row ? { ...row, photos: JSON.parse(String(row.photos_json || '[]')) } : null,
  });
});

apiRouter.get('/technician/reviews', requireAuth, requireRole('Technician'), (req: AuthedRequest, res) => {
  const tech = db.prepare(`SELECT id FROM technicians WHERE user_id = ?`).get(req.user!.id) as { id: string } | undefined;
  if (!tech) {
    res.json({ reviews: [] });
    return;
  }
  const rows = db
    .prepare(
      `SELECT tr.*, cu.full_name AS customer_name, mr.reference_code,
        c.name_ar AS category_name_ar, c.name_en AS category_name_en
       FROM technician_reviews tr
       JOIN users cu ON cu.id = tr.customer_id
       JOIN maintenance_requests mr ON mr.id = tr.request_id
       JOIN service_categories c ON c.id = mr.category_id
       WHERE tr.technician_id = ?
       ORDER BY tr.created_at DESC`
    )
    .all(tech.id) as Array<Record<string, unknown> & { photos_json?: string }>;

  res.json({
    reviews: rows.map((r) => ({ ...r, photos: JSON.parse(String(r.photos_json || '[]')) })),
  });
});

apiRouter.get('/admin/reviews', requireAuth, requireRole(...ADMIN_ROLES), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT tr.*, cu.full_name AS customer_name, tu.full_name AS technician_name, mr.reference_code,
        c.name_ar AS category_name_ar, c.name_en AS category_name_en
       FROM technician_reviews tr
       JOIN users cu ON cu.id = tr.customer_id
       JOIN technicians t ON t.id = tr.technician_id
       JOIN users tu ON tu.id = t.user_id
       JOIN maintenance_requests mr ON mr.id = tr.request_id
       JOIN service_categories c ON c.id = mr.category_id
       ORDER BY tr.created_at DESC
       LIMIT 100`
    )
    .all() as Array<Record<string, unknown> & { photos_json?: string }>;

  res.json({
    reviews: rows.map((r) => ({ ...r, photos: JSON.parse(String(r.photos_json || '[]')) })),
  });
});

// ==========================================
// REAL-TIME LIVE CHAT REST CHANNELS & HISTORY
// ==========================================
apiRouter.get('/chat/channels', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const isAdmin = ADMIN_ROLES.includes(user.role);

  interface ChannelSummary {
    channelId: string;
    kind: 'dispatch' | 'request';
    titleAr: string;
    titleEn: string;
    subtitle: string;
    requestId: string | null;
    referenceCode: string | null;
    status: string | null;
    lastMessage: string | null;
    lastMessageAt: string | null;
    lastSenderName: string | null;
  }

  const channels: ChannelSummary[] = [];
  const seen = new Set<string>();

  const lastMsgStmt = db.prepare(
    `SELECT body, created_at, sender_name FROM chat_messages WHERE channel_id = ? ORDER BY created_at DESC LIMIT 1`
  );

  if (!isAdmin) {
    const dispatchId = `dispatch:${user.id}`;
    const last = lastMsgStmt.get(dispatchId) as { body: string; created_at: string; sender_name: string } | undefined;
    channels.push({
      channelId: dispatchId,
      kind: 'dispatch',
      titleAr: 'غرفة العمليات والتوجيه الفوري',
      titleEn: 'Operations Dispatch Desk',
      subtitle: '01505820795 · Live Operations',
      requestId: null,
      referenceCode: null,
      status: 'active',
      lastMessage: last?.body ?? null,
      lastMessageAt: last?.created_at ?? null,
      lastSenderName: last?.sender_name ?? null,
    });
    seen.add(dispatchId);
  }

  if (user.role === 'Customer') {
    const reqs = db
      .prepare(
        `SELECT mr.id, mr.reference_code, mr.status, c.name_ar AS category_ar, c.name_en AS category_en,
          tu.full_name AS tech_name
         FROM maintenance_requests mr
         JOIN service_categories c ON c.id = mr.category_id
         LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
         LEFT JOIN users tu ON tu.id = t.user_id
         WHERE mr.customer_id = ? AND mr.assigned_technician_id IS NOT NULL
         ORDER BY mr.updated_at DESC`
      )
      .all(user.id) as Array<{
        id: string;
        reference_code: string;
        status: string;
        category_ar: string;
        category_en: string;
        tech_name: string | null;
      }>;

    for (const r of reqs) {
      const chId = `req:${r.id}`;
      const last = lastMsgStmt.get(chId) as { body: string; created_at: string; sender_name: string } | undefined;
      channels.push({
        channelId: chId,
        kind: 'request',
        titleAr: `${r.tech_name || 'الفني المختص'} — ${r.reference_code}`,
        titleEn: `${r.tech_name || 'Assigned Technician'} — ${r.reference_code}`,
        subtitle: `${r.category_ar} / ${r.category_en}`,
        requestId: r.id,
        referenceCode: r.reference_code,
        status: r.status,
        lastMessage: last?.body ?? null,
        lastMessageAt: last?.created_at ?? null,
        lastSenderName: last?.sender_name ?? null,
      });
      seen.add(chId);
    }
  } else if (user.role === 'Technician') {
    const tech = db.prepare(`SELECT id FROM technicians WHERE user_id = ?`).get(user.id) as { id: string } | undefined;
    if (tech) {
      const reqs = db
        .prepare(
          `SELECT mr.id, mr.reference_code, mr.status, mr.city, cu.full_name AS customer_name
           FROM maintenance_requests mr
           JOIN users cu ON cu.id = mr.customer_id
           WHERE mr.assigned_technician_id = ?
           ORDER BY mr.updated_at DESC`
        )
        .all(tech.id) as Array<{
          id: string;
          reference_code: string;
          status: string;
          city: string;
          customer_name: string;
        }>;
      for (const r of reqs) {
        const chId = `req:${r.id}`;
        const last = lastMsgStmt.get(chId) as { body: string; created_at: string; sender_name: string } | undefined;
        channels.push({
          channelId: chId,
          kind: 'request',
          titleAr: `${r.customer_name} — ${r.reference_code}`,
          titleEn: `${r.customer_name} — ${r.reference_code}`,
          subtitle: r.city,
          requestId: r.id,
          referenceCode: r.reference_code,
          status: r.status,
          lastMessage: last?.body ?? null,
          lastMessageAt: last?.created_at ?? null,
          lastSenderName: last?.sender_name ?? null,
        });
        seen.add(chId);
      }
    }
  } else if (isAdmin) {
    // 1. All dispatch channels with messages or active customer/tech accounts
    const dispatchRows = db
      .prepare(
        `SELECT cm.channel_id, u.full_name, u.phone, u.role,
          MAX(cm.created_at) AS last_at
         FROM chat_messages cm
         JOIN users u ON u.id = SUBSTR(cm.channel_id, 10)
         WHERE cm.channel_id LIKE 'dispatch:%'
         GROUP BY cm.channel_id
         ORDER BY last_at DESC`
      )
      .all() as Array<{ channel_id: string; full_name: string; phone: string; role: string }>;

    for (const d of dispatchRows) {
      if (seen.has(d.channel_id)) continue;
      const last = lastMsgStmt.get(d.channel_id) as { body: string; created_at: string; sender_name: string } | undefined;
      channels.push({
        channelId: d.channel_id,
        kind: 'dispatch',
        titleAr: `${d.full_name} (${d.role === 'Technician' ? 'فني' : 'عميل'})`,
        titleEn: `${d.full_name} (${d.role})`,
        subtitle: d.phone,
        requestId: null,
        referenceCode: null,
        status: 'active',
        lastMessage: last?.body ?? null,
        lastMessageAt: last?.created_at ?? null,
        lastSenderName: last?.sender_name ?? null,
      });
      seen.add(d.channel_id);
    }

    // 2. Active request channels
    const reqs = db
      .prepare(
        `SELECT mr.id, mr.reference_code, mr.status, cu.full_name AS customer_name, tu.full_name AS tech_name
         FROM maintenance_requests mr
         JOIN users cu ON cu.id = mr.customer_id
         LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
         LEFT JOIN users tu ON tu.id = t.user_id
         WHERE mr.assigned_technician_id IS NOT NULL
         ORDER BY mr.updated_at DESC
         LIMIT 50`
      )
      .all() as Array<{
        id: string;
        reference_code: string;
        status: string;
        customer_name: string;
        tech_name: string | null;
      }>;

    for (const r of reqs) {
      const chId = `req:${r.id}`;
      if (seen.has(chId)) continue;
      const last = lastMsgStmt.get(chId) as { body: string; created_at: string; sender_name: string } | undefined;
      channels.push({
        channelId: chId,
        kind: 'request',
        titleAr: `${r.reference_code} · ${r.customer_name}`,
        titleEn: `${r.reference_code} · ${r.customer_name}`,
        subtitle: r.tech_name || 'Assigned Tech',
        requestId: r.id,
        referenceCode: r.reference_code,
        status: r.status,
        lastMessage: last?.body ?? null,
        lastMessageAt: last?.created_at ?? null,
        lastSenderName: last?.sender_name ?? null,
      });
      seen.add(chId);
    }
  }

  res.json({ channels });
});

apiRouter.get('/chat/channels/:channelId/messages', requireAuth, (req: AuthedRequest, res) => {
  const channelId = decodeURIComponent(String(req.params.channelId || ''));
  if (!canAccessChannel(req.user!, channelId)) {
    res.status(403).json({ error: 'Access denied to chat channel' });
    return;
  }
  const messages = db
    .prepare(`SELECT * FROM chat_messages WHERE channel_id = ? ORDER BY created_at ASC LIMIT 200`)
    .all(channelId);
  res.json({ channelId, messages });
});
