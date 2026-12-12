# Deployment

## Runtime requirements

- Node.js 24 LTS runtime (Node 22.13+ is the minimum supported by this project configuration).
- Bun for reproducible dependency installation from the committed `bun.lock`.
- A persistent writable volume mounted at `/app/data` when using SQLite.
- A reverse proxy or hosting ingress that terminates HTTPS and forwards WebSocket upgrades.

The application is a long-running Node process. Do not deploy this configuration as a static-only site or a short-lived serverless function: the API owns a SQLite connection and serves WebSocket/SSE traffic.

## Local production verification

```bash
bun install --frozen-lockfile
bun run lint
bun run test
bun run build
NODE_ENV=production SAL7LYY_JWT_SECRET="<at-least-32-random-characters>" bun run start
```

The production build creates:

- `dist/` — Vite frontend output.
- `dist-server/server.js` — bundled Node API entry point.

The server exposes:

- `GET /health/live` — process liveness.
- `GET /health/ready` — readiness check including a SQLite query.

## Docker

Build and run:

```bash
docker build -t sal7lyy:local .
docker run --rm -p 3000:3000 \
  -e SAL7LYY_JWT_SECRET="<at-least-32-random-characters>" \
  -e APP_URL="https://your-domain.example" \
  -v sal7lyy-data:/app/data \
  sal7lyy:local
```

Use a secret manager for production secrets. Configure `APP_URL` to the exact public origin. Configure a persistent volume for `/app/data`; container-local storage is ephemeral.

## SQLite limitations

SQLite is acceptable for a single-instance pilot when the database directory is on durable storage and backups are tested. Do not run multiple application replicas against the same SQLite database file. The current process-local rate limiter, WebSocket rooms, and presence state also do not coordinate between replicas.

Before horizontal scaling or high-concurrency production use:

1. Migrate to managed PostgreSQL.
2. Introduce versioned database migrations and a tested rollback/restore procedure.
3. Move uploads to private object storage.
4. Add shared pub/sub for real-time fan-out and a distributed rate-limit store.
5. Run load, concurrency, and recovery tests.

## Deployment checklist

- [ ] Set `NODE_ENV=production`.
- [ ] Set a stable `SAL7LYY_JWT_SECRET` (32+ characters).
- [ ] Set exact `APP_URL` and configure HTTPS.
- [ ] Restrict Google Maps browser key by referrer and enabled APIs.
- [ ] Mount durable storage at `/app/data` and verify backup/restore.
- [ ] Configure actual payment, SMS, email, and storage providers before enabling those user journeys.
- [ ] Configure logs, monitoring, alerting, and retention.
- [ ] Verify `/health/live`, `/health/ready`, API routes, SPA deep links, and WebSocket upgrade through the ingress.
- [ ] Confirm staging smoke tests and restore drill before production cutover.
