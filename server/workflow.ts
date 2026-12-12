import type { Response } from 'express';
import { db, uid } from './db.ts';
import type { UserRole } from './auth.ts';
import { ADMIN_ROLES, logAudit } from './auth.ts';

export type RequestStatus =
  | 'submitted'
  | 'pending_review'
  | 'waiting_quotation'
  | 'quotation_received'
  | 'waiting_approval'
  | 'scheduled'
  | 'technician_assigned'
  | 'on_the_way'
  | 'inspection'
  | 'waiting_parts'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export const ALLOWED_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  submitted: ['pending_review', 'waiting_quotation', 'technician_assigned', 'scheduled', 'cancelled'],
  pending_review: ['waiting_quotation', 'scheduled', 'technician_assigned', 'cancelled'],
  waiting_quotation: ['quotation_received', 'cancelled'],
  quotation_received: ['waiting_approval', 'scheduled', 'technician_assigned', 'cancelled'],
  waiting_approval: ['scheduled', 'technician_assigned', 'in_progress', 'cancelled'],
  scheduled: ['technician_assigned', 'on_the_way', 'cancelled'],
  technician_assigned: ['on_the_way', 'inspection', 'cancelled'],
  on_the_way: ['inspection', 'in_progress', 'cancelled'],
  inspection: ['waiting_approval', 'waiting_parts', 'in_progress', 'completed', 'cancelled'],
  waiting_parts: ['in_progress', 'cancelled'],
  in_progress: ['waiting_parts', 'completed', 'disputed'],
  completed: ['disputed'],
  cancelled: [],
  disputed: ['in_progress', 'completed', 'cancelled'],
};

const STATUS_LABELS: Record<RequestStatus, { ar: string; en: string }> = {
  submitted: { ar: 'تم إرسال الطلب', en: 'Request Submitted' },
  pending_review: { ar: 'قيد المراجعة', en: 'Pending Review' },
  waiting_quotation: { ar: 'في انتظار عروض الأسعار', en: 'Waiting for Quotation' },
  quotation_received: { ar: 'تم استلام عرض السعر', en: 'Quotation Received' },
  waiting_approval: { ar: 'في انتظار موافقة العميل', en: 'Waiting for Customer Approval' },
  scheduled: { ar: 'تمت جدولة الزيارة', en: 'Scheduled' },
  technician_assigned: { ar: 'تم تعيين الفني', en: 'Technician Assigned' },
  on_the_way: { ar: 'الفني في الطريق', en: 'Technician on the Way' },
  inspection: { ar: 'جاري المعاينة المجانية', en: 'Free Inspection' },
  waiting_parts: { ar: 'في انتظار قطع الغيار', en: 'Waiting for Spare Parts' },
  in_progress: { ar: 'جاري التنفيذ', en: 'In Progress' },
  completed: { ar: 'مكتمل', en: 'Completed' },
  cancelled: { ar: 'ملغي', en: 'Cancelled' },
  disputed: { ar: 'تحت المراجعة / نزاع', en: 'Disputed' },
};

// Real-time SSE connections keyed by userId
const sseClients = new Map<string, Set<Response>>();

export function registerSseClient(userId: string, res: Response): () => void {
  let set = sseClients.get(userId);
  if (!set) {
    set = new Set();
    sseClients.set(userId, set);
  }
  set.add(res);
  return () => {
    set?.delete(res);
    if (set && set.size === 0) sseClients.delete(userId);
  };
}

export function broadcastToUsers(userIds: string[], event: string, payload: Record<string, unknown>): void {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  const serialized = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const userId of uniqueIds) {
    const clients = sseClients.get(userId);
    if (!clients) continue;
    for (const res of clients) {
      try {
        res.write(serialized);
      } catch {
        // Ignore broken pipes; cleanup happens on close
      }
    }
  }
}

export function createNotification(
  userId: string,
  titleAr: string,
  titleEn: string,
  bodyAr: string,
  bodyEn: string,
  link?: string
): void {
  const id = uid('ntf');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO notifications (id, user_id, title_ar, title_en, body_ar, body_en, link, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(id, userId, titleAr, titleEn, bodyAr, bodyEn, link ?? null, now);

  broadcastToUsers([userId], 'notification', {
    id,
    titleAr,
    titleEn,
    bodyAr,
    bodyEn,
    link: link ?? null,
    createdAt: now,
  });
}

export function transitionRequestStatus(params: {
  requestId: string;
  toStatus: RequestStatus;
  actorUserId: string;
  actorRole: UserRole;
  reason?: string;
}): { ok: true; fromStatus: RequestStatus; toStatus: RequestStatus } | { ok: false; error: string; code: number } {
  const reqRow = db
    .prepare(
      `SELECT mr.*, t.user_id AS tech_user_id
       FROM maintenance_requests mr
       LEFT JOIN technicians t ON t.id = mr.assigned_technician_id
       WHERE mr.id = ?`
    )
    .get(params.requestId) as
    | {
        id: string;
        reference_code: string;
        customer_id: string;
        assigned_technician_id: string | null;
        tech_user_id: string | null;
        status: RequestStatus;
        service_id: string | null;
        category_id: string;
        agreed_price_egp: number | null;
      }
    | undefined;

  if (!reqRow) {
    return { ok: false, error: 'Maintenance request not found', code: 404 };
  }

  const fromStatus = reqRow.status;
  if (fromStatus === params.toStatus) {
    return { ok: true, fromStatus, toStatus: params.toStatus };
  }

  const allowed = ALLOWED_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(params.toStatus)) {
    return {
      ok: false,
      error: `Invalid status transition from '${fromStatus}' to '${params.toStatus}'`,
      code: 400,
    };
  }

  const isAdmin = ADMIN_ROLES.includes(params.actorRole);
  const isOwnerCustomer = params.actorRole === 'Customer' && reqRow.customer_id === params.actorUserId;
  const isAssignedTech = params.actorRole === 'Technician' && reqRow.tech_user_id === params.actorUserId;

  if (!isAdmin) {
    if (isOwnerCustomer) {
      const customerAllowed: RequestStatus[] = ['waiting_approval', 'scheduled', 'in_progress', 'cancelled', 'disputed'];
      if (!customerAllowed.includes(params.toStatus)) {
        return { ok: false, error: 'Customers cannot transition request to this status', code: 403 };
      }
    } else if (isAssignedTech) {
      const techAllowed: RequestStatus[] = ['on_the_way', 'inspection', 'waiting_parts', 'waiting_approval', 'in_progress', 'completed'];
      if (!techAllowed.includes(params.toStatus)) {
        return { ok: false, error: 'Technicians cannot transition request to this status', code: 403 };
      }
    } else {
      return { ok: false, error: 'Not authorized to update this maintenance request', code: 403 };
    }
  }

  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE maintenance_requests SET status = ?, updated_at = ? WHERE id = ?`).run(
      params.toStatus,
      now,
      params.requestId
    );

    db.prepare(
      `INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_user_id, actor_role, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      uid('rsh'),
      params.requestId,
      fromStatus,
      params.toStatus,
      params.actorUserId,
      params.actorRole,
      params.reason ?? null,
      now
    );

    if (params.toStatus === 'completed') {
      finalizeCompletedJob(reqRow, now);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const label = STATUS_LABELS[params.toStatus];
  createNotification(
    reqRow.customer_id,
    `تحديث الطلب ${reqRow.reference_code}: ${label.ar}`,
    `Request ${reqRow.reference_code}: ${label.en}`,
    `تم تحديث حالة طلب الصيانة إلى "${label.ar}".`,
    `Your maintenance request status is now "${label.en}".`,
    '/my-requests'
  );

  if (reqRow.tech_user_id && reqRow.tech_user_id !== params.actorUserId) {
    createNotification(
      reqRow.tech_user_id,
      `تحديث المهمة ${reqRow.reference_code}: ${label.ar}`,
      `Job ${reqRow.reference_code}: ${label.en}`,
      `تم تغيير حالة المهمة إلى "${label.ar}".`,
      `Job status updated to "${label.en}".`,
      '/technician'
    );
  }

  const adminUsers = db
    .prepare(`SELECT id FROM users WHERE role IN ('SuperAdmin','OperationsManager','Dispatcher')`)
    .all() as { id: string }[];
  broadcastToUsers(
    [reqRow.customer_id, reqRow.tech_user_id ?? '', ...adminUsers.map((u) => u.id)],
    'request_updated',
    {
      requestId: params.requestId,
      referenceCode: reqRow.reference_code,
      fromStatus,
      toStatus: params.toStatus,
      updatedAt: now,
    }
  );

  logAudit(params.actorUserId, params.actorRole, 'REQUEST_STATUS_CHANGED', 'maintenance_request', params.requestId, {
    fromStatus,
    toStatus: params.toStatus,
    reason: params.reason ?? null,
  });

  return { ok: true, fromStatus, toStatus: params.toStatus };
}

function finalizeCompletedJob(
  reqRow: {
    id: string;
    reference_code: string;
    customer_id: string;
    assigned_technician_id: string | null;
    service_id: string | null;
    category_id: string;
    agreed_price_egp: number | null;
  },
  now: string
): void {
  // Update technician completed jobs count
  if (reqRow.assigned_technician_id) {
    db.prepare(
      `UPDATE technicians SET completed_jobs_count = completed_jobs_count + 1, updated_at = ? WHERE id = ?`
    ).run(now, reqRow.assigned_technician_id);
  }

  // Determine totals from job_reports if available, else agreed_price_egp, else service base_price_egp
  const report = db
    .prepare(`SELECT labor_fee_egp, parts_total_egp, total_estimate_egp FROM job_reports WHERE request_id = ?`)
    .get(reqRow.id) as { labor_fee_egp: number; parts_total_egp: number; total_estimate_egp: number } | undefined;

  const svc = reqRow.service_id
    ? (db
        .prepare(`SELECT name_ar, name_en, base_price_egp, warranty_days FROM services WHERE id = ?`)
        .get(reqRow.service_id) as
        | { name_ar: string; name_en: string; base_price_egp: number; warranty_days: number }
        | undefined)
    : undefined;

  const cat = db
    .prepare(`SELECT name_ar, name_en FROM service_categories WHERE id = ?`)
    .get(reqRow.category_id) as { name_ar: string; name_en: string } | undefined;

  const subtotal = report?.labor_fee_egp ?? reqRow.agreed_price_egp ?? svc?.base_price_egp ?? 250;
  const parts = report?.parts_total_egp ?? 0;
  const total = subtotal + parts;

  // Issue Invoice if not yet issued
  const existingInv = db.prepare(`SELECT id FROM invoices WHERE request_id = ?`).get(reqRow.id);
  if (!existingInv) {
    const invNum = `INV-${reqRow.reference_code.replace('REQ-', '')}`;
    db.prepare(
      `INSERT INTO invoices (id, invoice_number, request_id, customer_id, subtotal_egp, parts_egp, tax_egp, total_egp, status, issued_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'issued', ?)`
    ).run(uid('inv'), invNum, reqRow.id, reqRow.customer_id, subtotal, parts, total, now);
  }

  // Create Warranty if not yet created
  const existingWar = db.prepare(`SELECT id FROM warranties WHERE request_id = ?`).get(reqRow.id);
  if (!existingWar) {
    const settingRow = db
      .prepare(`SELECT value FROM system_settings WHERE key = 'default_warranty_days'`)
      .get() as { value: string } | undefined;
    const durationDays = Number(svc?.warranty_days ?? settingRow?.value ?? 30) || 30;
    const endsAt = new Date(Date.now() + durationDays * 86400_000).toISOString();
    const warCode = `WAR-${reqRow.reference_code.replace('REQ-', '')}`;
    db.prepare(
      `INSERT INTO warranties (id, warranty_code, request_id, customer_id, service_name_ar, service_name_en, duration_days, starts_at, ends_at, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
    ).run(
      uid('war'),
      warCode,
      reqRow.id,
      reqRow.customer_id,
      svc?.name_ar ?? cat?.name_ar ?? 'صيانة عامة',
      svc?.name_en ?? cat?.name_en ?? 'General Maintenance',
      durationDays,
      now,
      endsAt,
      now
    );
  }
}
