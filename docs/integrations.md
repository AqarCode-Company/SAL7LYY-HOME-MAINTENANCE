# Integration Readiness

This guide separates libraries/configuration found in the repository from complete, production-connected integrations. An SDK dependency or environment variable is not proof of a live provider connection.

## Integration matrix

| Capability | Current repository evidence | Production work still required |
|---|---|---|
| Google Maps | Google Maps React package and `VITE_GOOGLE_MAPS_API_KEY` configuration exist; map components are present. | Verify every address picker and coverage flow, implement/verify geocoding and place selection, validate coverage server-side, restrict key by referrer and APIs. |
| Payments | Cash payment recording and payment database records exist. Default provider setting is `cash_only`. | Implement Paymob/Fawry (or selected gateway) adapter, payment-intent lifecycle, signed webhooks, idempotency, reconciliation, refund flow, and integration tests. |
| SMS / OTP | Verification-code creation and verification logic exist. The request route returns a development preview code; no live SMS delivery adapter is confirmed. | Add an SMS provider, secure delivery, retries, delivery status, callback handling, abuse controls, and production tests. |
| Transactional email | No production email provider integration is confirmed in the inspected application code. | Select provider, verify sending domain and DNS records, create Arabic/English templates, process bounces, and add retries/observability. |
| File storage | Review images are validated and written to `data/uploads/reviews`. | Move to private Azure Blob Storage or S3-compatible storage, use short-lived access URLs, enforce size/type limits, and define retention/deletion. |
| Real-time | WebSocket and SSE are implemented in the Node process; messages are stored in SQLite. | Add shared pub/sub and distributed presence if multiple app instances are introduced. |
| AI / Gemini | `@google/genai` dependency and `GEMINI_API_KEY` setting are present. | Confirm active feature call sites and user-facing behavior; add quotas, budgets, timeouts, privacy controls, and tests before enabling. |
| Monitoring | No production error-monitoring provider is configured in this baseline. | Add Sentry or equivalent, structured logs, request IDs, alerting, and retention rules. |

## Secret handling

- Store private credentials in the hosting provider's secret manager.
- `VITE_*` values are embedded into browser assets and must never contain server secrets.
- Google Maps browser keys are public; restrict them by HTTP referrer and enabled APIs.
- Keep JWT, payment, SMS, email, and AI credentials server-side.
- Use distinct development, staging, and production credentials and callback URLs.
- Rotate exposed credentials and document rotation ownership.

## Integration implementation standards

Every provider adapter should define:

1. A provider-neutral interface owned by the relevant application module.
2. Typed request/response contracts and explicit timeout behavior.
3. Idempotency for retried operations.
4. Signature/authentication verification for inbound webhooks.
5. Retry policy with bounded backoff and dead-letter/manual recovery where applicable.
6. Structured logs with secrets and personal data redacted.
7. Unit tests plus sandbox integration tests.
8. Operational dashboards, alerts, and reconciliation procedures.

## Go-live blockers

Do not advertise card/wallet payment, SMS delivery, transactional email, cloud file storage, AI capabilities, or horizontally scaled real-time as live until the relevant implementation, credentials, security checks, tests, and operational monitoring are complete.
