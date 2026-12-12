# External Integrations

This document distinguishes code/configuration already present from production integrations that still require implementation and credentials.

| Capability | Current repository state | Production action |
|---|---|---|
| Google Maps | Google Maps React package and browser key configuration are present; map experience is not yet a complete address/coverage workflow in every picker. | Restrict the browser key by HTTP referrer and API; complete place search, geocoding, user pin selection, and server-side coverage validation. |
| Payments | Cash-only is the configured default. Pending provider modes are not a live gateway integration. | Implement a provider adapter (e.g. Paymob or Fawry), payment-intent lifecycle, signed webhook verification, idempotency, reconciliation, and refund handling. Never mark an order paid from a client callback alone. |
| SMS / OTP | Verification-code data flow exists, but production delivery needs a real SMS gateway adapter and operational credentials. | Add delivery status, retry/backoff, abuse controls, expiration, and provider callbacks. |
| Transactional email | No production email delivery provider is configured by this deployment baseline. | Select a provider, verify sending domain/DKIM/SPF, add bilingual templates, and handle retries/bounces. |
| File storage | Review uploads are stored on local disk. | Move to private Azure Blob Storage or S3-compatible storage; use short-lived signed URLs, content validation, size limits, and malware scanning where required. |
| Real-time | WebSocket/SSE run in-process. | For multiple replicas, add a shared pub/sub or event bus and shared presence strategy; otherwise keep one app instance. |
| AI / Gemini | Gemini SDK and `GEMINI_API_KEY` configuration exist. | Confirm the exact AI features and calls are enabled, set quotas/budgets, redact personal data, and add timeout/error handling before production use. |
| Monitoring | No production error-monitoring integration is included in this baseline. | Add Sentry or an equivalent service, structured logs, request IDs, alerting, and retention policy. |

## Secrets and configuration

- Store secrets in the hosting platform's secret manager, not in Git or frontend variables.
- `VITE_GOOGLE_MAPS_API_KEY` is public in the browser bundle by design; restrict it by referrer and API scope. Never place server credentials in a `VITE_*` variable.
- `SAL7LYY_JWT_SECRET` must be stable across restarts and at least 32 characters in production.
- Keep payment provider credentials and webhook signing secrets server-side only.
- Use separate credentials and callback URLs for development, staging, and production.

## Go-live blockers

Do not advertise card/wallet payments, SMS delivery, transactional email, or horizontally scaled real-time as production-ready until the corresponding provider adapter, webhook/callback verification, integration tests, and operational monitoring have been completed.
