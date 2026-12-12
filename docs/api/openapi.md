# API Reference — Version 1

> This file is a human-maintained endpoint inventory, **not** a machine-readable OpenAPI specification. It lists routes found in `server/routes/api.ts`. Update it whenever route definitions change.

## Base URL

Local development: `http://localhost:3000/api/v1`

Production: same-origin `https://<your-domain>/api/v1`, unless the hosting ingress is configured differently.

Most protected endpoints require:

```http
Authorization: Bearer <access-token>
Content-Type: application/json
```

Refresh tokens are carried in the HttpOnly `sal7lyy_rt` cookie scoped to `/api/v1/auth`.

## Health

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API and database health response. |

The process also exposes `GET /health/live` and `GET /health/ready` outside the API prefix for hosting probes.

## Authentication

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/auth/admin-status` | Public | Check first-run admin claim state. |
| POST | `/auth/claim-admin` | Public, rate-limited | Claim initial Super Admin when allowed. |
| POST | `/auth/register` | Public, rate-limited | Register a customer or technician. |
| POST | `/auth/login` | Public, rate-limited | Authenticate using phone/email and password. |
| POST | `/auth/refresh` | Refresh cookie | Rotate refresh token and issue a new access token. |
| POST | `/auth/logout` | Refresh cookie optional | Revoke refresh token and clear cookie. |
| GET | `/auth/me` | Authenticated | Return current user. |
| POST | `/auth/request-verification` | Authenticated, rate-limited | Create a phone verification code. |
| POST | `/auth/verify-code` | Authenticated | Verify submitted code. |
| DELETE | `/auth/account` | Authenticated | Deactivate current account and revoke refresh tokens. |

**Important:** the current verification endpoint creates an OTP record and returns a development preview code outside production. A production SMS gateway delivery implementation is still required; see [Integrations](../integrations.md).

## Catalog and coverage

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/catalog/categories` | Public | Active service categories. |
| GET | `/catalog/categories/:slug` | Public | Category and its active services. |
| GET | `/catalog/services` | Public | Active services; optional `category` query. |
| GET | `/catalog/coverage` | Public | Branches and coverage areas. |
| GET | `/catalog/faqs` | Public | Active FAQs. |
| GET | `/catalog/public-settings` | Public | Publicly exposed settings. |

## Maintenance requests and execution

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/requests` | Authenticated | Create a maintenance request. |
| GET | `/requests` | Authenticated | List requests visible to current user/role. |
| GET | `/requests/:id` | Authenticated | Read request details subject to authorization. |
| POST | `/requests/:id/transition` | Authenticated, workflow rules | Transition request status. |
| POST | `/requests/:id/assign` | Authorized operations role | Assign technician. |
| POST | `/requests/:id/quotations` | Authenticated, workflow rules | Submit quotation. |
| POST | `/requests/:id/quotations/:quotationId/accept` | Authorized customer | Accept quotation. |
| POST | `/requests/:id/job-report` | Authorized technician | Submit inspection/completion report. |
| POST | `/requests/:id/review` | Authorized customer | Submit technician review and optional photos. |
| GET | `/requests/:id/review` | Authorized | Read request review. |

## Customer

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/customer/addresses` | Customer | List saved addresses. |
| POST | `/customer/addresses` | Customer | Create saved address. |
| DELETE | `/customer/addresses/:id` | Customer, ownership checked | Delete saved address. |
| GET | `/customer/invoices` | Customer | List own invoices. |
| POST | `/customer/invoices/:id/pay` | Customer, ownership checked | Record supported payment method. |
| GET | `/customer/warranties` | Customer | List own warranties. |
| POST | `/customer/warranties/:id/claim` | Customer, ownership checked | Submit warranty claim. |

## Technician

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/technician/profile` | Technician | Read technician profile. |
| PATCH | `/technician/availability` | Technician | Update availability. |
| GET | `/technician/reviews` | Technician | Read technician reviews. |

## Support, notifications, academy

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/support/tickets` | Authenticated | List visible support tickets. |
| POST | `/support/tickets` | Authenticated | Create support ticket. |
| GET | `/support/tickets/:id/messages` | Authorized | List ticket messages. |
| POST | `/support/tickets/:id/messages` | Authorized | Add ticket message. |
| GET | `/notifications` | Authenticated | List current user's notifications. |
| POST | `/notifications/read-all` | Authenticated | Mark notifications as read. |
| GET | `/academy/courses` | Public | List active courses. |
| POST | `/academy/enroll` | Public | Submit course enrollment application. |

## Administration

All admin routes require an allowed operations/admin role; individual handlers may impose additional authorization rules.

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/overview` | Operations overview. |
| GET | `/admin/technicians` | List technicians. |
| PATCH | `/admin/technicians/:id/approval` | Approve/update technician status. |
| GET | `/admin/customers` | List customers. |
| GET | `/admin/finance` | Finance overview. |
| PATCH | `/admin/invoices/:id` | Update invoice. |
| GET | `/admin/warranties` | List warranties. |
| PATCH | `/admin/warranty-claims/:id` | Update warranty claim. |
| GET | `/admin/academy-enrollments` | List academy applications. |
| PATCH | `/admin/academy-enrollments/:id` | Update academy application. |
| GET | `/admin/services` | List/manage service catalog. |
| POST | `/admin/services` | Create service. |
| PATCH | `/admin/services/:id` | Update service. |
| PATCH | `/admin/coverage/:id` | Update coverage record. |
| PUT | `/admin/settings` | Update system settings. |
| GET | `/admin/audit-logs` | Read audit history. |
| GET | `/admin/export/requests.csv` | Export request records as CSV. |
| GET | `/admin/reviews` | Review moderation/listing. |

## Uploads

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/uploads/reviews/:filename` | Route-defined | Retrieve a review image from local upload storage. |

Review uploads currently use local disk under `data/uploads/reviews`. Use private object storage before multi-instance deployment.

## Real-time connections

### Server-Sent Events

- URL: `GET /api/v1/events`
- Authentication: current implementation accepts a Bearer token or a `token` query parameter.
- Event stream includes connection and notification/status updates.

Avoid query-string credentials where possible: URLs can be captured in proxy/access logs and browser diagnostics. Prefer an authorization mechanism that does not expose bearer tokens in URLs.

### WebSocket

- URL: `ws(s)://<host>/ws?token=<access-token>`
- Authentication: access token currently supplied as query parameter.
- Channel formats: `dispatch:<userId>` and `req:<requestId>`.
- Message types include `ping`, `channel:join`, `channel:leave`, `chat:typing`, and `chat:send`.
- Server events include `ws:ready`, `channel:joined`, `presence:update`, `chat:ack`, `chat:message`, and `error`.

The WebSocket server checks channel access against the request/customer/assigned-technician relationship. Origin validation and safer token transport should be addressed before production exposure.

## Error and compatibility notes

- Response shapes are currently defined by route handlers; there is no generated OpenAPI contract yet.
- Do not infer request schemas from this route inventory. Confirm validation and response bodies in the implementation before integrating a new client.
- Keep this inventory synchronized with `server/routes/api.ts`.
