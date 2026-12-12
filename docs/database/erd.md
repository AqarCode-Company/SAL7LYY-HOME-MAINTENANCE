# Database Reference

## Engine and lifecycle

- Engine: SQLite through Node's built-in `node:sqlite` `DatabaseSync` API.
- Schema bootstrap and initial catalog seeding are implemented in `server/db.ts`.
- The current project does not yet use a versioned migration framework.
- SQLite synchronous calls block the Node.js event loop while queries execute; keep queries bounded and monitor latency.
- Foreign-key relationships are declared in the schema. Verify enforcement and backup behavior in the deployed runtime.

## Entity inventory

The following table names are declared in the current schema. This is a logical inventory, not a replacement for the authoritative SQL definitions in `server/db.ts`.

| Domain | Tables | Purpose |
|---|---|---|
| Identity | `users`, `refresh_tokens`, `verification_codes` | Accounts, refresh-token lifecycle, verification challenges. |
| Geography | `branches`, `coverage_areas` | Branch locations and service coverage. |
| Catalog | `service_categories`, `services`, `faqs` | Service catalog and public FAQs. |
| Customer | `customer_addresses` | Saved residential/commercial addresses. |
| Technician | `technicians`, `technician_reviews` | Technician profile, approval, availability, ratings. |
| Work management | `maintenance_requests`, `request_status_history`, `quotations`, `job_reports` | Request lifecycle, dispatch history, quotes, work reports. |
| Billing | `invoices`, `payments` | Invoice records and payment attempts/records. |
| Warranty | `warranties`, `warranty_claims` | Warranty coverage and customer claims. |
| Support | `support_tickets`, `support_messages` | Customer support conversations. |
| Academy | `academy_courses`, `academy_enrollments` | Training catalog and applications. |
| Engagement | `notifications`, `chat_messages` | User notifications and persisted chat messages. |
| Governance | `system_settings`, `audit_logs` | Runtime settings and audit history. |

## Core relationships

```mermaid
erDiagram
  USERS ||--o{ REFRESH_TOKENS : owns
  USERS ||--o{ CUSTOMER_ADDRESSES : saves
  USERS ||--o| TECHNICIANS : technician_profile
  BRANCHES ||--o{ COVERAGE_AREAS : covers
  BRANCHES ||--o{ TECHNICIANS : assigned_to
  SERVICE_CATEGORIES ||--o{ SERVICES : groups
  SERVICE_CATEGORIES ||--o{ TECHNICIANS : specialty
  USERS ||--o{ MAINTENANCE_REQUESTS : creates
  SERVICE_CATEGORIES ||--o{ MAINTENANCE_REQUESTS : classifies
  TECHNICIANS ||--o{ MAINTENANCE_REQUESTS : assigned
  MAINTENANCE_REQUESTS ||--o{ REQUEST_STATUS_HISTORY : tracks
  MAINTENANCE_REQUESTS ||--o{ QUOTATIONS : receives
  MAINTENANCE_REQUESTS ||--o| JOB_REPORTS : documents
  MAINTENANCE_REQUESTS ||--o| INVOICES : billed_by
  INVOICES ||--o{ PAYMENTS : records
  MAINTENANCE_REQUESTS ||--o| WARRANTIES : covered_by
  WARRANTIES ||--o{ WARRANTY_CLAIMS : receives
  USERS ||--o{ SUPPORT_TICKETS : opens
  SUPPORT_TICKETS ||--o{ SUPPORT_MESSAGES : contains
  ACADEMY_COURSES ||--o{ ACADEMY_ENROLLMENTS : receives
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ TECHNICIAN_REVIEWS : writes
```

## Important schema considerations

- Monetary columns currently include SQLite `REAL` values suffixed with `_egp`. Plan a safe migration to integer piastres or a decimal-safe representation before implementing complex payment reconciliation.
- `payments` includes an idempotency key, provider reference, method, amount, and status; this alone does not mean an external gateway is integrated.
- Review images and other uploads are stored outside the relational database on local disk.
- Chat and real-time presence are split: messages are persisted in `chat_messages`; live rooms and socket presence are process memory.
- Initial seed logic is not a migration mechanism. Never modify production tables by relying on a seed function that only runs when a catalog is empty.

## Required database evolution

Before production schema changes:

1. Adopt a versioned migration tool compatible with the chosen database.
2. Back up the database and verify restore in a non-production environment.
3. Make migrations repeatable/safe and record applied versions.
4. Add integration tests against a clean database and an upgraded database.
5. Plan SQLite-to-PostgreSQL type and data conversion explicitly.
