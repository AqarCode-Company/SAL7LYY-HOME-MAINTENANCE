# Security Guide

## Controls currently implemented

| Area | Repository implementation |
|---|---|
| Password storage | Node.js scrypt with random per-password salt and timing-safe comparison. |
| Access tokens | HMAC-SHA256 signed access tokens with expiration. |
| Refresh tokens | Random tokens stored as SHA-256 hashes; rotation and revocation. |
| Refresh cookie | HttpOnly cookie scoped to `/api/v1/auth`; Secure/SameSite behavior depends on HTTPS detection. |
| Authorization | Role checks and resource-specific checks in API and WebSocket handlers. |
| SQL | Parameterized prepared statements. |
| Uploads | Review image allowlist, size limit, and file-signature checks. |
| Audit | Selected actions recorded in `audit_logs`. |
| Rate limiting | In-memory sliding-window helper. |

These observations are not a claim that the application has passed an independent security audit.

## Production configuration

- Set a stable `SAL7LYY_JWT_SECRET` of at least 32 characters.
- Keep admin passcodes, provider credentials, and private values in a secret manager.
- Enforce HTTPS and configure the trusted proxy correctly.
- Restrict Google Maps browser keys by HTTP referrer and enabled APIs.
- Never place private credentials in `VITE_*` variables.
- Never commit `.env`, SQLite databases, WAL/SHM files, logs, or user uploads.

## Known risks and required remediation

### Credentials in real-time URLs
The SSE and WebSocket handlers accept access tokens in query parameters. URLs can be retained in proxy/access logs and browser diagnostics. Replace this transport with a safer mechanism and redact query strings at every ingress/logging layer until replaced.

### WebSocket origin validation
The inspected WebSocket upgrade handler authenticates users and checks channel access, but does not implement an explicit Origin allowlist. Add a configured trusted-origin check and tests.

### In-memory rate limiting
Buckets are process-local, reset on restart, and do not coordinate across replicas. Add bounded cleanup and a shared store before horizontal scaling.

### Cookie and CSRF policy
Review SameSite behavior, trusted proxy configuration, cookie domain/path, CORS, and CSRF protections against the final frontend/API origin topology.

### Input validation and uploads
Review every mutating endpoint for schema validation, field allowlists, size limits, and consistent errors. Retain image signature and size checks; add authorization, retention/deletion, and private object storage.

### Financial data
SQLite monetary columns currently use REAL. Plan a migration to integer minor units or decimal-safe representation before implementing gateway settlement/refunds.

## Security review checklist

- [ ] Verify authentication, role, and ownership on every protected route.
- [ ] Test IDOR cases across customer, technician, and admin resources.
- [ ] Validate WebSocket Origin, message size, and message rate.
- [ ] Remove query-string token transport and redact sensitive logs.
- [ ] Add distributed rate limiting and abuse monitoring.
- [ ] Review cookie, CORS, and CSRF policy.
- [ ] Validate upload authorization, content, storage, and deletion.
- [ ] Verify payment webhook signatures and idempotency before enabling online payments.
- [ ] Add dependency and secret scanning to CI.
- [ ] Run a pre-release security assessment.

Report security issues privately to repository maintainers.
