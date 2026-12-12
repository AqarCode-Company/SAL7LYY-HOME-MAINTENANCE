# Architecture

## Current runtime

Sal7lyy is currently a modular-monolith candidate implemented as one deployable Node.js process:

- **Web client:** React 19, TypeScript, Vite 8, React Router, Tailwind CSS 4.
- **HTTP API:** Express 4, TypeScript, currently mounted under `/api/v1`.
- **Real-time:** WebSocket and Server-Sent Events endpoints hosted by the same process.
- **Persistence:** SQLite through Node's built-in `node:sqlite` API.
- **Static delivery:** the production Express process serves `dist/` and the `public/` directory.

The existing API routes and database access are still concentrated in shared server modules. This change deliberately does not perform a risky bulk move of route handlers or SQL statements without a full dependency and regression-test pass.

## Target backend boundaries

Keep a modular monolith until independent deployment or scaling is justified. Extract business capabilities incrementally:

| Module | Owns |
|---|---|
| Identity & Access | users, authentication, refresh tokens, roles, verification |
| Customer & Address Book | customer profiles, saved addresses |
| Catalog & Pricing | service categories, services, price rules |
| Branches & Coverage | branches, service areas, coverage checks |
| Maintenance Requests | request lifecycle, status history, customer intake |
| Technician Operations | technician profiles, verification, availability, job reports |
| Dispatch & Scheduling | assignment, scheduling, operational queues |
| Quotations & Invoices | estimates, invoice lifecycle, financial records |
| Payments | payment intents, provider adapters, webhook processing, refunds |
| Warranties & Reviews | warranty lifecycle, claims, technician reviews |
| Support | tickets, support messages |
| Academy | courses and enrollments |
| Notifications & Chat | notification delivery, chat history, real-time fan-out |

Each extracted module should own its routes, request validation, application service/use cases, persistence access, and tests. Shared infrastructure should be limited to cross-cutting concerns such as configuration, database connection, logging, authentication middleware, error mapping, and provider interfaces.

## Target directory shape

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

## Architecture guardrails

1. HTTP controllers/adapters validate input and translate HTTP concerns; they do not own business workflows.
2. Business rules live in application/domain services and are testable without Express.
3. Persistence queries stay behind module-owned repositories or query services.
4. Cross-module calls use explicit application interfaces; avoid importing another module's database internals.
5. External providers are wrapped by adapters and selected through configuration.
6. Keep money values in integer minor units (piastres) or a decimal-safe representation before expanding payment/accounting workflows. Do not use binary floating point for financial calculations.
7. Introduce PostgreSQL before multi-instance production deployment; do not put multiple app replicas over one SQLite file.
8. Add schema migrations before changing production database structure. Do not rely on seed functions as a migration mechanism.

## Immediate architecture risks

- `server/routes/api.ts` is a large route module with direct SQL access.
- SQLite schema initialization is embedded in application startup and needs a versioned migration process.
- Rate-limit buckets and WebSocket rooms are process-local; they are not shared across replicas.
- File uploads are local-disk based and need private object storage for horizontally scaled deployments.

These are documented follow-up work items, not silently represented as completed by the deployment scaffolding.
