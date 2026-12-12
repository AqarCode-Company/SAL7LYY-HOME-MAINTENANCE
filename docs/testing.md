# Testing Guide

## Current test setup

- Runner: Vitest.
- Main integration suite: `tests/platform.test.ts`.
- The suite starts the app against a test SQLite database and exercises HTTP requests and WebSocket connections.
- The scenario covers catalog/health, initial admin claim, customer and technician registration, technician approval, request creation/assignment, status transitions, job report, invoice/payment recording, warranty claim, review upload validation, and chat lifecycle.

This is an end-to-end integration scenario, not complete unit coverage for every route or business rule.

## Run checks

```bash
bun install --frozen-lockfile
bun run lint
bun run test
bun run build
```

Run the integration suite directly:

```bash
bunx vitest run tests/platform.test.ts
```

## Test data isolation

The suite sets `SAL7LYY_DB_PATH` to `data/test-sal7lyy.db` and cleans up the database and uploaded review images.

- Never point tests at a production database.
- Never commit test DB files, WAL/SHM artifacts, or uploaded test images.
- Tests must run from a clean checkout without developer-specific secrets.
- If parallel test files are introduced, isolate database and upload paths per worker.

## Recommended coverage expansion

1. Unit-test password/token helpers, expiration, refresh rotation, and revocation.
2. Test valid and invalid request transitions for each role.
3. Add IDOR tests for addresses, requests, invoices, warranties, support tickets, and chat channels.
4. Test invalid image signatures, oversized uploads, path traversal, and unauthorized retrieval.
5. Test WebSocket Origin, authentication, channel access, payload size, and rate limits.
6. Verify production startup fails without a valid JWT secret.
7. Smoke-test health endpoints and SPA deep links against the compiled production server.
8. Add fresh-database and schema-upgrade migration tests.
9. Add sandbox tests for payment, SMS, email, and storage providers when adapters exist.

## Pull request acceptance

Do not treat a PR as release-ready until typecheck, tests, and frontend/backend production build pass. Add tests for every bug fix and business-critical behavior change.
