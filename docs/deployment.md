# Deployment Guide

## Deployment model

Sal7lyy is a long-running Node.js application that serves the React SPA, REST API, SSE, and WebSocket traffic from the same process. The current implementation owns a SQLite database connection and uses process-local rate-limit and real-time state.

**Do not deploy this configuration as a static-only website or a short-lived serverless function. Do not run multiple replicas against one SQLite file.**

## Runtime requirements

- Node.js 24 LTS recommended; package engine minimum is 22.13+.
- Bun 1.x for reproducible installation from `bun.lock`.
- Durable writable storage mounted at `/app/data` when using SQLite.
- HTTPS ingress/reverse proxy with WebSocket upgrade support.
- A stable production secret for `SAL7LYY_JWT_SECRET`.

## Build and verify

```bash
bun install --frozen-lockfile
bun run lint
bun run test
bun run build
```

Expected artifacts:

- `dist/` — optimized Vite frontend.
- `dist-server/server.js` — bundled server entry point.

Start:

```bash
NODE_ENV=production \
SAL7LYY_JWT_SECRET="<stable-secret-at-least-32-characters>" \
APP_URL="https://your-domain.example" \
bun run start
```

The production server serves static frontend assets and API routes from one origin.

## Docker

```bash
docker build -t sal7lyy:local .
docker run --rm -p 3000:3000 \
  -e NODE_ENV=production \
  -e SAL7LYY_JWT_SECRET="<stable-secret-at-least-32-characters>" \
  -e APP_URL="https://your-domain.example" \
  -v sal7lyy-data:/app/data \
  sal7lyy:local
```

The container declares `/app/data` as a volume. Use durable storage and a tested backup process. Container-local storage is not a backup.

## Hosting configuration

1. Set `NODE_ENV=production`.
2. Store `SAL7LYY_JWT_SECRET` and any provider credentials in the hosting secret manager.
3. Set `APP_URL` to the exact public origin.
4. Configure HTTPS and forward WebSocket upgrades to `/ws`.
5. Configure health probes:
   - `GET /health/live` — process liveness.
   - `GET /health/ready` — database readiness.
6. Mount durable storage at `/app/data`.
7. Restrict the Google Maps browser key by production HTTP referrer and enabled APIs.
8. Configure logs, alerts, retention, backup, and restore procedures.

## SQLite deployment limits

SQLite is suitable for a controlled single-instance pilot when the database is on durable storage and backups are verified. The current rate limiter, WebSocket rooms, and presence maps are also in process memory.

Before horizontal scaling or high-concurrency production use:

- Migrate to managed PostgreSQL with versioned migrations.
- Move uploads to private object storage.
- Add shared pub/sub for WebSocket/SSE fan-out.
- Use a distributed rate-limit store.
- Add background job processing where asynchronous workflows require it.
- Run concurrency, load, backup, and restore tests.

## Release checklist

- [ ] Pull request checks pass.
- [ ] Production build starts from a clean checkout.
- [ ] Stable JWT secret configured; no secrets committed.
- [ ] Correct public origin and HTTPS configured.
- [ ] Persistent database/upload storage attached.
- [ ] Backup and restore tested.
- [ ] Health endpoints pass through the real ingress.
- [ ] SPA deep links work after refresh.
- [ ] WebSocket upgrade works through the ingress.
- [ ] Payment, SMS, email, and storage features are enabled only if their real providers are integrated and tested.
- [ ] Monitoring, alerting, and rollback procedure are ready.

See [Operations Runbook](operations/runbook.md) for operational checks and recovery guidance.
