# Operations Runbook

## Health checks

| Endpoint | Expected result | Meaning |
|---|---|---|
| `GET /health/live` | HTTP 200 | Process is responding. |
| `GET /health/ready` | HTTP 200 | Application can execute a SQLite readiness query. |
| `GET /api/v1/health` | Healthy JSON | API route and database check. |

A healthy API does not prove external providers, uploads, or real-time delivery are healthy.

## First-response triage

1. Check deployment status and the release commit.
2. Request liveness and readiness through the public ingress.
3. Inspect application logs for startup, DB, permission, and uncaught errors.
4. Verify `/app/data` is mounted, writable, and has free space.
5. Check ingress routing for API paths, SPA fallback, and WebSocket upgrades.
6. Check each external provider independently.

## SQLite backup

The database must live on durable storage. Do not copy only the main DB file while SQLite is actively writing in WAL mode; the WAL may contain committed transactions.

1. Use SQLite's online backup API or a coordinated procedure that creates a consistent snapshot.
2. Store backups outside the application container and outside the same failure domain.
3. Encrypt backups and restrict access.
4. Record backup timestamp, app release, and schema version.
5. Perform periodic restore drills in an isolated environment.

A volume snapshot is not a verified backup until restore has been tested.

## Restore procedure

1. Stop writes or place the service into maintenance mode.
2. Restore the latest verified consistent snapshot to the configured DB path.
3. Verify file ownership and permissions for the container runtime user.
4. Start one application instance.
5. Verify readiness, login, catalog, request reads, and a controlled staging write.
6. Record the restore point and data-loss window before reopening traffic.

## Common incidents

| Symptom | Checks |
|---|---|
| Production startup fails | Verify Node runtime, `NODE_ENV`, stable JWT secret, DB path, and file permissions. |
| Users are logged out after restart | Confirm JWT secret is stable and identical across instances. |
| DB is locked or slow | Inspect synchronous queries, disk health, WAL growth, and concurrent writers. Keep one instance until architecture changes. |
| Uploads disappear after redeploy | Verify durable `/app/data` mount and backup coverage. |
| WebSocket fails | Verify ingress forwards upgrades to `/ws`; inspect authentication and Origin policy. |
| SPA deep link returns 404 | Verify `dist/index.html` exists and production fallback is active. |
| Realtime differs between instances | Current fan-out is process-local; shared pub/sub is required before multiple replicas. |

## Rollback

- Keep the previous known-good image/deployment artifact.
- Roll back code and schema changes as a coordinated operation.
- Never roll back across an irreversible schema migration without a tested compatibility or restore plan.
- After rollback, verify health, authentication, request reads, and real-time connections.

## Scaling constraint

Current SQLite persistence, in-memory rate limiting, and in-memory WebSocket rooms are single-instance constraints. Before scaling, migrate to PostgreSQL, move uploads to object storage, and introduce shared rate limiting and real-time pub/sub.
