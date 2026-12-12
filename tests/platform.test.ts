import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http, { type Server } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';

const testDbPath = path.resolve(process.cwd(), 'data', 'test-sal7lyy.db');
process.env.SAL7LYY_DB_PATH = testDbPath;

// 1x1 transparent PNG bytes
const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('Sal7lyy End-to-End Marketplace, Reviews & WebSocket Chat Lifecycle', () => {
  let server: Server;
  let baseUrl = '';
  let wsUrlBase = '';
  const createdUploadFiles: string[] = [];

  beforeAll(async () => {
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    const { createApp, attachWebSocketServer } = await import('../server.ts');
    const app = createApp();
    server = http.createServer(app);
    attachWebSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
          wsUrlBase = `ws://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    for (const file of createdUploadFiles) {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  });

  it('serves verified Sal7lyy catalog, coverage, and health check', async () => {
    const health = await fetch(`${baseUrl}/api/v1/health`).then((r) => r.json());
    expect(health.status).toBe('healthy');

    const cats = await fetch(`${baseUrl}/api/v1/catalog/categories`).then((r) => r.json());
    expect(cats.categories.length).toBe(6);

    const cov = await fetch(`${baseUrl}/api/v1/catalog/coverage`).then((r) => r.json());
    expect(cov.branches.some((b: { governorate_en: string }) => b.governorate_en === 'Asyut')).toBe(true);
  });

  it('executes full lifecycle: Request -> Dispatch -> Completion -> Review & Photo Upload -> Real-Time WebSocket Chat', async () => {
    // 1. Admin status & claim
    const statusRes = await fetch(`${baseUrl}/api/v1/auth/admin-status`).then((r) => r.json());
    expect(statusRes.claimed).toBe(false);

    const claimRes = await fetch(`${baseUrl}/api/v1/auth/claim-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Ops Admin',
        email: 'ops@sal7lyy.net',
        phone: '01000000001',
        password: 'AdminPassword123',
      }),
    });
    expect(claimRes.status).toBe(201);
    const adminAuth = await claimRes.json();
    const adminToken = adminAuth.accessToken as string;

    // 2. Register Customer
    const custRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Sara Ali',
        phone: '01012345678',
        password: 'CustomerPass123',
        role: 'Customer',
      }),
    });
    expect(custRes.status).toBe(201);
    const custAuth = await custRes.json();
    const custToken = custAuth.accessToken as string;
    const custId = custAuth.user.id as string;

    // 3. Register Technician
    const techRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Mahmoud Hassan',
        phone: '01112345678',
        password: 'TechPass123',
        role: 'Technician',
        specialtyCategoryId: 'cat-plumbing',
        branchId: 'br-asyut',
      }),
    });
    expect(techRes.status).toBe(201);
    const techToken = (await techRes.json()).accessToken as string;

    // 4. Admin approves technician
    const techList = await fetch(`${baseUrl}/api/v1/admin/technicians`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    const techId = techList.technicians[0].id as string;

    const approveRes = await fetch(`${baseUrl}/api/v1/admin/technicians/${techId}/approval`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ approvalStatus: 'approved' }),
    });
    expect(approveRes.status).toBe(200);

    // 5. Customer submits maintenance request
    const reqRes = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        categoryId: 'cat-plumbing',
        serviceId: 'svc-plumb-mixer',
        propertyType: 'residential',
        governorate: 'أسيوط',
        city: 'مدينة أسيوط',
        streetAddress: 'شارع الجمهورية 15',
        issueDescription: 'Leaking kitchen mixer tap',
        preferredDate: '2026-12-15',
        preferredTimeSlot: '12:00 - 15:00',
      }),
    });
    expect(reqRes.status).toBe(201);
    const createdReq = await reqRes.json();

    // 6. Admin assigns technician
    const assignRes = await fetch(`${baseUrl}/api/v1/requests/${createdReq.id}/assign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ technicianId: techId }),
    });
    expect(assignRes.status).toBe(200);

    // 7. Technician executes job -> report -> complete
    for (const st of ['on_the_way', 'inspection', 'in_progress']) {
      const tr = await fetch(`${baseUrl}/api/v1/requests/${createdReq.id}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${techToken}` },
        body: JSON.stringify({ toStatus: st }),
      });
      expect(tr.status).toBe(200);
    }

    const repRes = await fetch(`${baseUrl}/api/v1/requests/${createdReq.id}/job-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${techToken}` },
      body: JSON.stringify({
        inspectionNotes: 'Cartridge worn out',
        diagnosis: 'Replaced mixer cartridge',
        spareParts: [{ name: 'Original Ceramic Cartridge', qty: 1, unitPrice: 120 }],
        laborFeeEgp: 200,
        completionNotes: 'Tested zero leaks',
        customerSignatureName: 'Sara Ali',
      }),
    });
    expect(repRes.status).toBe(200);
    expect((await repRes.json()).totalEstimateEgp).toBe(320);

    const completeRes = await fetch(`${baseUrl}/api/v1/requests/${createdReq.id}/transition`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${techToken}` },
      body: JSON.stringify({ toStatus: 'completed' }),
    });
    expect(completeRes.status).toBe(200);

    // 8. Verify Invoice & Warranty created automatically + pay idempotently
    const invRes = await fetch(`${baseUrl}/api/v1/customer/invoices`, {
      headers: { Authorization: `Bearer ${custToken}` },
    }).then((r) => r.json());
    expect(invRes.invoices.length).toBe(1);
    expect(invRes.invoices[0].total_egp).toBe(320);

    const payRes = await fetch(`${baseUrl}/api/v1/customer/invoices/${invRes.invoices[0].id}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({ method: 'cash', idempotencyKey: 'test-idem-1' }),
    });
    expect(payRes.status).toBe(200);

    const warRes = await fetch(`${baseUrl}/api/v1/customer/warranties`, {
      headers: { Authorization: `Bearer ${custToken}` },
    }).then((r) => r.json());
    expect(warRes.warranties.length).toBe(1);
    expect(warRes.warranties[0].duration_days).toBe(30);

    // 9. Customer submits warranty claim
    const claimWar = await fetch(`${baseUrl}/api/v1/customer/warranties/${warRes.warranties[0].id}/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({ description: 'Minor drip returned' }),
    });
    expect(claimWar.status).toBe(201);

    // 10. Reject forged/invalid image magic bytes on review upload
    const badReviewRes = await fetch(`${baseUrl}/api/v1/requests/${createdReq.id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        rating: 5,
        comment: 'Fake payload',
        photos: ['data:image/png;base64,bm90LWEtcmVhbC1wbmc='],
      }),
    });
    expect(badReviewRes.status).toBe(400);

    // 11. Submit valid review with verified PNG completion photo
    const reviewRes = await fetch(`${baseUrl}/api/v1/requests/${createdReq.id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        rating: 5,
        punctualityRating: 5,
        qualityRating: 4,
        comment: 'Prompt and very neat installation!',
        photos: [VALID_PNG_DATA_URL],
      }),
    });
    expect(reviewRes.status).toBe(201);
    const createdReview = (await reviewRes.json()).review;
    expect(createdReview.photos.length).toBe(1);
    const uploadedFilename = path.basename(createdReview.photos[0]);
    createdUploadFiles.push(path.resolve(process.cwd(), 'data', 'uploads', 'reviews', uploadedFilename));

    const photoFetch = await fetch(`${baseUrl}${createdReview.photos[0]}`);
    expect(photoFetch.status).toBe(200);
    expect(photoFetch.headers.get('content-type')).toBe('image/png');

    // Technician & Admin see review + recalculated rating_avg = 5
    const techReviews = await fetch(`${baseUrl}/api/v1/technician/reviews`, {
      headers: { Authorization: `Bearer ${techToken}` },
    }).then((r) => r.json());
    expect(techReviews.reviews.length).toBe(1);

    const techProf = await fetch(`${baseUrl}/api/v1/technician/profile`, {
      headers: { Authorization: `Bearer ${techToken}` },
    }).then((r) => r.json());
    expect(techProf.technician.rating_avg).toBe(5);

    // 12. Real-time WebSocket Chat between Customer, Operations Dispatch, and Assigned Technician
    const connectWs = (token: string) =>
      new Promise<WebSocket>((resolve, reject) => {
        const ws = new WebSocket(`${wsUrlBase}/ws?token=${encodeURIComponent(token)}`);
        ws.once('open', () => resolve(ws));
        ws.once('error', reject);
      });

    // Reject invalid token
    await expect(connectWs('invalid-jwt')).rejects.toBeTruthy();

    const custWs = await connectWs(custToken);
    const techWs = await connectWs(techToken);
    const adminWs = await connectWs(adminToken);

    const reqChannel = `req:${createdReq.id}`;
    const dispatchChannel = `dispatch:${custId}`;

    const receivedByTech: Array<Record<string, unknown>> = [];
    const receivedByAdmin: Array<Record<string, unknown>> = [];
    techWs.on('message', (d) => receivedByTech.push(JSON.parse(String(d))));
    adminWs.on('message', (d) => receivedByAdmin.push(JSON.parse(String(d))));

    custWs.send(JSON.stringify({ type: 'channel:join', channelId: reqChannel }));
    techWs.send(JSON.stringify({ type: 'channel:join', channelId: reqChannel }));
    adminWs.send(JSON.stringify({ type: 'channel:join', channelId: dispatchChannel }));

    await new Promise((r) => setTimeout(r, 80));

    // Customer sends idempotent message twice to job channel
    custWs.send(
      JSON.stringify({
        type: 'chat:send',
        id: 'cmsg-idem-1',
        channelId: reqChannel,
        body: 'Hello engineer, gate code is 4412.',
      })
    );
    custWs.send(
      JSON.stringify({
        type: 'chat:send',
        id: 'cmsg-idem-1',
        channelId: reqChannel,
        body: 'Hello engineer, gate code is 4412.',
      })
    );

    // Customer sends message to dispatch channel
    custWs.send(
      JSON.stringify({
        type: 'chat:send',
        id: 'cmsg-disp-1',
        channelId: dispatchChannel,
        body: 'Confirming invoice warranty coverage with Dispatch.',
      })
    );

    await new Promise((r) => setTimeout(r, 120));

    const techChatMsgs = receivedByTech.filter(
      (f) => f.type === 'chat:message' && f.channelId === reqChannel
    );
    expect(techChatMsgs.length).toBe(1);

    const adminDispatchMsgs = receivedByAdmin.filter(
      (f) => f.type === 'chat:message' && f.channelId === dispatchChannel
    );
    expect(adminDispatchMsgs.length).toBe(1);

    // Verify REST history sync
    const historyRes = await fetch(
      `${baseUrl}/api/v1/chat/channels/${encodeURIComponent(reqChannel)}/messages`,
      { headers: { Authorization: `Bearer ${techToken}` } }
    ).then((r) => r.json());
    expect(historyRes.messages.length).toBe(1);
    expect(historyRes.messages[0].body).toContain('4412');

    // Verify Admin persistent notifications & overview KPIs
    const adminNotifs = await fetch(`${baseUrl}/api/v1/notifications`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    expect(adminNotifs.notifications.length).toBeGreaterThanOrEqual(1);

    const overviewRes = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    expect(overviewRes.kpis.totalReviews).toBe(1);
    expect(overviewRes.kpis.avgRating).toBe(5);
    expect(typeof overviewRes.kpis.urgentPending).toBe('number');

    // Verify Admin service catalog toggle + admin invoice settlement
    const adminSvcs = await fetch(`${baseUrl}/api/v1/admin/services`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    const targetSvcId = adminSvcs.services[0].id as string;

    const toggleOff = await fetch(`${baseUrl}/api/v1/admin/services/${targetSvcId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ isActive: false }),
    });
    expect(toggleOff.status).toBe(200);

    const afterToggle = await fetch(`${baseUrl}/api/v1/admin/services`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    const toggledSvc = afterToggle.services.find((s: { id: string }) => s.id === targetSvcId);
    expect(toggledSvc.is_active).toBe(0);

    const adminInvPatch = await fetch(`${baseUrl}/api/v1/admin/invoices/${invRes.invoices[0].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'paid', method: 'cash' }),
    });
    expect(adminInvPatch.status).toBe(200);

    custWs.close();
    techWs.close();
    adminWs.close();
  });
});
