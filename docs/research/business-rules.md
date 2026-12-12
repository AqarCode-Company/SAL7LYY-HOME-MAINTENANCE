# Product Rules & Business Context

This document records business behavior represented in the application and distinguishes defaults/configuration from confirmed external company policy. For source provenance and company facts, see [Company Profile](company-profile.md).

## Implemented product behavior

### Service catalog

The initial seed defines six service categories:

1. Electrical.
2. Plumbing.
3. Air conditioning.
4. Carpentry.
5. Alumetal.
6. Satellite and electrical appliances.

Catalog entries are seeded in `server/db.ts`. Admin routes allow service management.

### Maintenance lifecycle

The application supports customer request creation, request listing/details, technician assignment, status transitions, quotations, job reports, invoice generation, warranty records, customer reviews, and support workflows.

The server-side workflow implementation in `server/workflow.ts` and route authorization in `server/routes/api.ts` are authoritative for allowed transitions and actor permissions. Do not infer that every role can perform every transition.

### Pricing and dispatch

- The seeded/default pricing mode is fixed dispatch.
- The application also supports a quotation workflow.
- The business workflow represented in the product research is free inspection followed by centralized pricing.
- Active behavior can depend on system settings and request state. Verify Admin settings before presenting a particular pricing mode as active for every customer.

### Warranty

The seed defaults service warranty duration to 30 days. Warranty duration is stored on service/warranty records and can be configurable. Do not hardcode 30 days in frontend logic; read the relevant API data.

### Payments

The current application records cash payment and payment state. The environment default is `SAL7LYY_PAYMENT_PROVIDER=cash_only`. Card/wallet provider modes are not confirmed as production integrations.

### Technician privacy and authorization

The API and WebSocket layer implement role/resource checks. Request-level access, assignment state, and user role must be respected. Security behavior must be verified against the actual handler when adding a new endpoint.

## Configurable or unverified assumptions

- Technician commission/payout percentages must be read from current configuration/data; do not treat a documented default as a contractual promise.
- Branch availability and coverage can change; seeded records are not a guarantee of current operational coverage.
- Live technician headcount and customer/service statistics must be calculated from current data and must not reuse historical marketing counters as current metrics.
- Payment gateway availability depends on provider implementation, merchant credentials, and verified callbacks.
- SMS and email delivery are not complete until real providers are configured and tested.

## Engineering rule

If a business rule affects price, customer eligibility, assignment, warranty, refund, or financial state, enforce it on the server and cover it with tests. Frontend visibility is not authorization.
