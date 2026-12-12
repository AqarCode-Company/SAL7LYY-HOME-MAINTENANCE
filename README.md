# Sal7lyy (صلحلي) — Home & Commercial Maintenance Platform

Sal7lyy is a bilingual Arabic RTL / English LTR home and commercial maintenance platform. It includes customer, technician, and operations workflows for service discovery, maintenance requests, dispatch, quotations, invoices, warranties, support, technician reviews, academy enrollment, notifications, and live chat.

## Technology

- **Frontend:** React 19, TypeScript, Vite 8, React Router, Tailwind CSS 4.
- **Backend:** Node.js, TypeScript, Express 4.
- **Real-time:** WebSocket and Server-Sent Events.
- **Database:** SQLite using Node's built-in `node:sqlite` module.
- **Tests:** Vitest.
- **Package manager:** Bun with the committed `bun.lock`.

## Requirements

- Node.js 24 LTS is recommended. Minimum configured runtime: Node.js 22.13+.
- Bun 1.x for locked dependency installation.

## Development

```bash
bun install --frozen-lockfile
bun run dev
```

The development server starts the API and Vite middleware on port 3000 by default.

## Quality checks and production build

```bash
bun run lint
bun run test
bun run build
```

The production build outputs:

- `dist/` — optimized frontend assets.
- `dist-server/server.js` — bundled Node.js API entry point.

Start the production server with:

```bash
NODE_ENV=production SAL7LYY_JWT_SECRET="<at-least-32-random-characters>" bun run start
```

The production server serves the SPA and API from one origin and supports WebSocket connections. Health endpoints are available at `/health/live` and `/health/ready`.

## Environment configuration

Copy `.env.example` to `.env` for local development and configure only the values needed for the features being tested.

Important production settings:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Must be `production` in production. |
| `PORT` | HTTP listening port; defaults to 3000. |
| `APP_URL` | Exact public application origin used by the CORS allowlist. |
| `SAL7LYY_JWT_SECRET` | Required stable secret, minimum 32 characters. |
| `SAL7LYY_DB_PATH` | SQLite database path; keep it on persistent storage. |
| `VITE_GOOGLE_MAPS_API_KEY` | Public browser Maps key; restrict by HTTP referrer and APIs. |
| `GEMINI_API_KEY` | Server-side Gemini key, only if the AI features are enabled. |

Never commit real secrets or production database files. The API now fails fast in production if the JWT secret is missing or too short.

## Deployment

A multi-stage `Dockerfile` is included. The container runs the compiled API and serves the built SPA. Mount durable storage at `/app/data` when using SQLite.

```bash
docker build -t sal7lyy:local .
docker run --rm -p 3000:3000 \
  -e SAL7LYY_JWT_SECRET="<at-least-32-random-characters>" \
  -e APP_URL="https://your-domain.example" \
  -v sal7lyy-data:/app/data \
  sal7lyy:local
```

See [Deployment Guide](docs/deployment.md), [Architecture](docs/architecture/README.md), and [Integration Readiness](docs/integrations.md) before a production rollout.

## CI

GitHub Actions runs type-checking, Vitest, and both frontend/backend production builds for pull requests targeting `main` and pushes to `main`.

## Important production limitations

- SQLite is suitable only for a single application instance with durable storage and tested backups. Do not run multiple replicas against the same SQLite file.
- Rate limiting and WebSocket presence are process-local and need shared infrastructure before horizontal scaling.
- Payment configuration defaults to cash-only. Pending provider modes are not live payment integrations.
- SMS, transactional email, and external object storage still require provider implementation and credentials.
- Google Maps keys must be restricted, and the address/coverage workflow requires production verification.

Do not enable or market a payment, messaging, or storage capability as live until its provider adapter, callbacks/webhooks, security checks, and integration tests are complete.
