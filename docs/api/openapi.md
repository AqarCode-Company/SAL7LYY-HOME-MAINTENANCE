# Sal7lyy — API v1 Reference

Base Path: `/api/v1`

- `GET /health` — Service & database health check
- `GET /auth/admin-status` | `POST /auth/claim-admin` — First-run Super Admin bootstrap
- `POST /auth/register` | `POST /auth/login` | `POST /auth/refresh` | `POST /auth/logout` | `GET /auth/me`
- `POST /auth/request-verification` | `POST /auth/verify-code` | `DELETE /auth/account`
- `GET /catalog/categories` | `GET /catalog/categories/:slug` | `GET /catalog/services` | `GET /catalog/coverage` | `GET /catalog/faqs` | `GET /catalog/public-settings`
- `GET /events` — Authenticated Server-Sent Events (SSE) stream
- `POST /requests` | `GET /requests` | `GET /requests/:id` | `POST /requests/:id/transition` | `POST /requests/:id/assign`
- `POST /requests/:id/quotations` | `POST /requests/:id/quotations/:quotationId/accept` | `POST /requests/:id/job-report`
- `GET/POST/DELETE /customer/addresses` | `GET /customer/invoices` | `POST /customer/invoices/:id/pay` | `GET /customer/warranties` | `POST /customer/warranties/:id/claim`
- `GET/POST /support/tickets` | `GET/POST /support/tickets/:id/messages`
- `GET /notifications` | `POST /notifications/read-all`
- `GET /technician/profile` | `PATCH /technician/availability`
- `GET /academy/courses` | `POST /academy/enroll`
- `GET /admin/overview` | `GET /admin/technicians` | `PATCH /admin/technicians/:id/approval` | `GET /admin/customers` | `GET /admin/finance` | `GET /admin/warranties` | `PATCH /admin/warranty-claims/:id` | `GET /admin/academy-enrollments` | `PATCH /admin/academy-enrollments/:id` | `POST /admin/services` | `PATCH /admin/coverage/:id` | `PUT /admin/settings` | `GET /admin/audit-logs` | `GET /admin/export/requests.csv`
