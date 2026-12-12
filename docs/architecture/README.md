# System Architecture

## 1. Architecture at a glance

Sal7lyy is currently a **modular-monolith candidate** deployed as one Node.js process. It is not yet implemented as independently deployable services or as a fully separated Clean Architecture backend.

```text
Browser (React SPA)
       |
       | HTTP / REST / SSE / WebSocket
       v
Express 4 application (server.ts)
       |
       +-- API routes (server/routes/api.ts)
       +-- Authentication / RBAC (server/auth.ts)
       +-- Workflow and notifications (server/workflow.ts)
       +-- WebSocket chat and presence (server/ws.ts)
       |
       v
SQLite (node:sqlite / DatabaseSync)
       |
       +-- Local review image uploads (data/uploads/reviews)
```

### Runtime stack

| Concern | Current implementation |
|---|---|
| Web client | React 19, TypeScript, Vite 8, React Router, Tailwind CSS 4 |
| HTTP API | Express 4, TypeScript, route prefix `/api/v1` |
| Real-time | WebSocket endpoint `/ws`; authenticated SSE endpoint `/api/v1/events` |
| Database | SQLite using Node's built-in `node:sqlite` and synchronous `DatabaseSync` |
| Authentication | HMAC-SHA256 access tokens, refresh-token records, HttpOnly refresh cookie |
| Password storage | Node.js scrypt with per-password random salt |
| Test runner | Vitest |
| Build | Vite frontend plus esbuild server bundle |

## 2. Product domains

The current application includes these business capabilities:

| Domain | Responsibilities |
|---|---|
| Identity & Access | Customer/technician registration, login, refresh, verification, role checks, admin bootstrap |
| Catalog & Coverage | Service categories, services, branches, coverage areas, FAQs, public settings |
| Customer | Addresses, maintenance requests, invoices, payments, warranties, warranty claims |
| Technician | Technician profile, availability, assigned work, job reports, reviews |
| Dispatch & Workflow | Assignment, request state transitions, status history, notifications |
| Billing | Quotations, invoices, payment records |
| Support | Support tickets and messages |
| Academy | Courses and enrollment applications |
| Reviews | Technician ratings, comments, and review photos |
| Chat & Notifications | Persisted chat messages, WebSocket presence, notifications, SSE updates |
| Administration | Operations overview, technician approvals, customers, finance, settings, audit logs, exports |

## 3. Current backend boundaries and technical debt

The application is functional, but several responsibilities are still concentrated:

- `server/routes/api.ts` contains many route handlers and direct SQL statements.
- `server/db.ts` owns schema creation and catalog seeding; schema changes are not yet managed through a versioned migration framework.
- `server/auth.ts` contains authentication, token, role, audit, and in-memory rate-limit helpers.
- `server/workflow.ts` coordinates workflow transitions and notification fan-out.
- `server/ws.ts` owns WebSocket authentication, channel authorization, chat persistence, and in-process presence.

Do not claim the target module layout below already exists. It is the incremental refactoring destination.

## 4. Target modular-monolith boundaries

```text
server/
  app.ts
  bootstrap/
  modules/
    identity/
    customers/
    catalog/
    branches/
    maintenance-requests/
    technicians/
    dispatch/
    billing/
    payments/
    warranties/
    support/
    academy/
    reviews/
    notifications/
    chat/
  shared/
    config/
    database/
    errors/
    http/
    logging/
    security/
    validation/
  infrastructure/
    email/
    sms/
    payments/
    storage/
    realtime/
  tests/

src/
  app/
  features/
    auth/
    customer/
    technician/
    admin/
    maintenance/
    dispatch/
    billing/
    support/
    academy/
  shared/
    components/
    hooks/
    services/
    types/
    utils/
```

For each backend module, prefer the following internal separation as complexity grows:

1. **HTTP adapter:** routes, request parsing, response mapping.
2. **Application:** use cases and orchestration.
3. **Domain:** business rules and invariants.
4. **Persistence port:** repository/query interfaces.
5. **Infrastructure adapter:** SQLite/PostgreSQL implementation and external providers.
6. **Tests:** unit tests for rules and integration tests for persistence/HTTP behavior.

Avoid introducing abstractions that simply wrap one line of SQL without a domain or testing benefit.

## 5. Architecture guardrails

- Keep business workflows independent from Express request/response objects.
- Validate all external input at the API boundary.
- Keep authorization checks server-side and verify resource ownership, not only role names.
- Use explicit module interfaces; do not import another module's private database implementation.
- Wrap external providers behind adapters and configuration.
- Use integer minor units or decimal-safe arithmetic for money before extending financial workflows; current schema includes SQLite `REAL` monetary columns that need migration planning.
- Introduce versioned migrations before production schema evolution.
- Move to managed PostgreSQL before multi-instance deployment.
- Add shared pub/sub and distributed rate limiting before scaling real-time and API traffic horizontally.
- Keep secrets server-side; browser-exposed `VITE_*` values are public.

## 6. Scaling path

| Stage | Recommended direction | Exit condition |
|---|---|---|
| Current pilot | Single Node process, SQLite on durable volume, local uploads, in-process real-time. | Functional pilot with verified backups and monitored health. |
| Production hardening | Migration framework, PostgreSQL, private object storage, provider adapters, structured logs, security review. | Recovery, concurrency, and integration tests pass. |
| Horizontal scale | Multiple stateless API instances, Redis/pub-sub, distributed rate limiting, shared job processing. | Load tests and cross-instance real-time tests pass. |
| Service extraction | Extract a domain only when independent scaling/release/ownership justifies it. | Clear operational and business boundary exists. |

## Related documents

- [API Reference](../api/openapi.md)
- [Database ERD](../database/erd.md)
- [Security Guide](../security.md)
- [Deployment Guide](../deployment.md)
