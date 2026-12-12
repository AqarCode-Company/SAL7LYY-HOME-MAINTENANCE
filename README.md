<div align="center">

# صلحلي · Sal7lyy

### Home & Commercial Maintenance Platform

**A bilingual service marketplace connecting customers, verified technicians, and operations teams.**

[![CI](https://github.com/AqarCode-Company/SAL7LYY-HOME-MAINTENANCE/actions/workflows/ci.yml/badge.svg)](https://github.com/AqarCode-Company/SAL7LYY-HOME-MAINTENANCE/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5%2B-3178c6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/Database-SQLite-003b57?logo=sqlite&logoColor=white)
![License](https://img.shields.io/badge/Status-Private%20Repository-lightgrey)

[Product Overview](#product-overview) · [Getting Started](#getting-started) · [Architecture](docs/architecture/README.md) · [Documentation](docs/README.md)

</div>

---

## Product Overview

Sal7lyy supports residential and commercial maintenance journeys, from discovering a service and submitting a request to dispatch, job completion, invoicing, warranty claims, and customer feedback.

| Workspace | Main capabilities |
|---|---|
| Customer | Browse services, manage addresses, create and track requests, review quotations, invoices, warranties, support tickets, and technicians. |
| Technician | Manage profile and availability, receive assigned jobs, submit job reports, and communicate through request chat. |
| Operations & Admin | Manage technicians, requests, service catalog, coverage, invoices, warranties, academy applications, reviews, settings, and audit history. |
| Academy | Browse training courses and submit enrollment applications. |

**Business workflow:** the seeded default is fixed-price dispatch with a free inspection and a configurable warranty period. A quotation workflow is also represented in the application. Confirm the active commercial settings in the Admin workspace before describing a customer-facing policy as universally enabled.

## Product capabilities

- Arabic RTL and English LTR interface.
- Residential and commercial maintenance requests.
- Six seeded service categories: electrical, plumbing, air conditioning, carpentry, alumetal, and satellite/appliances.
- Branch and service-coverage data.
- Customer, technician, and operations workflows.
- Request status history, dispatch, quotations, and job reports.
- Invoices, cash payment recording, and warranty claims.
- Technician reviews with image uploads.
- Support tickets, notifications, SSE updates, and WebSocket chat.
- Academy courses and enrollment applications.
- Role-based access checks and audit records.

## Technology

| Layer | Implementation |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, React Router, Tailwind CSS 4 |
| API | Node.js, TypeScript, Express 4 |
| Real-time | WebSocket (`ws`) and Server-Sent Events |
| Persistence | SQLite through Node's built-in `node:sqlite` |
| Tests | Vitest, HTTP workflow tests, WebSocket lifecycle coverage |
| Build | Vite + esbuild |
| Package manager | Bun, locked by `bun.lock` |

## Getting Started

### Prerequisites

- Node.js 24 LTS recommended; the package currently declares Node.js 22.13+ as its minimum.
- Bun 1.x.
- Git.

### Install and run

```bash
bun install --frozen-lockfile
cp .env.example .env
bun run dev
```

The development server starts the Express API and Vite middleware on port `3000` by default. The SQLite database is created under `data/` unless `SAL7LYY_DB_PATH` overrides it.

### Quality checks

```bash
bun run lint
bun run test
bun run build
```

### Production output

```text
dist/                  # Vite frontend
dist-server/server.js  # Bundled Node.js server entry point
```

Start the compiled server with:

```bash
NODE_ENV=production SAL7LYY_JWT_SECRET="<stable-secret-at-least-32-characters>" bun run start
```

## Configuration

Copy `.env.example` and configure only the values required by the environment.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Set to `production` for production runtime behavior. |
| `PORT` | HTTP port; defaults to `3000`. |
| `APP_URL` | Public application origin used by the current CORS allowlist. |
| `SAL7LYY_JWT_SECRET` | Stable server-side signing secret; mandatory in production and at least 32 characters. |
| `SAL7LYY_ADMIN_PASSCODE` | Optional server-side initial admin credential override. |
| `SAL7LYY_DB_PATH` | SQLite file location; mount durable storage in production. |
| `SAL7LYY_PAYMENT_PROVIDER` | Currently defaults to `cash_only`; not a live card/wallet gateway. |
| `VITE_GOOGLE_MAPS_API_KEY` | Browser Maps key; public by design and must be referrer/API restricted. |
| `GEMINI_API_KEY` | Optional server-side AI credential; configure only for features that actually call Gemini. |

Never commit real secrets, local database files, uploads, or environment files.

## Deployment

A Dockerfile and deployment guide are provided. The app is a long-running Node.js process that owns a SQLite connection and serves WebSocket/SSE traffic; it is not a static-only deployment.

- Use a persistent volume at `/app/data` for SQLite and local uploads.
- Run a single application instance while SQLite and in-memory real-time state are in use.
- Terminate HTTPS at the hosting ingress and forward WebSocket upgrades.
- Configure health probes at `/health/live` and `/health/ready`.

See [Deployment Guide](docs/deployment.md) and [Operations Runbook](docs/operations/runbook.md).

## Documentation

The [documentation index](docs/README.md) is the source of truth for the available guides, including API routes, data model, architecture, security, testing, integrations, and business context.

## Current production boundaries

This repository contains a functional application baseline, but some external capabilities still need production provider implementations:

- Online card/wallet payment gateway and signed provider webhooks.
- Real SMS delivery for verification codes.
- Transactional email delivery.
- Durable private object storage for uploaded images.
- Shared pub/sub and distributed rate limiting before multiple replicas.
- Versioned database migrations and a PostgreSQL migration before horizontal scaling.

Do not represent these integrations as live until their adapters, secrets, callback verification, automated tests, and operational monitoring are complete. See [Integration Readiness](docs/integrations.md).

## Contributing

Use focused branches and pull requests. Run type-checking, tests, and production builds before requesting review. See [Contributing](CONTRIBUTING.md).

---

<div align="center">

**Sal7lyy — صلحلي**

<sub>Project documentation describes the current repository implementation and explicitly labels planned work.</sub>

</div>
