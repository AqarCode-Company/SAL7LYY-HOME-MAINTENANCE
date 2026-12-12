# Contributing

Keep changes focused, testable, and aligned with customer, technician, and operations workflows.

## Before starting

1. Read the [project README](README.md).
2. Review [architecture](docs/architecture/README.md) and the [API reference](docs/api/openapi.md).
3. Check existing issues and pull requests to avoid duplicate work.
4. Confirm acceptance criteria before changing business rules.

## Branch naming

- `feat/<scope>-<summary>`
- `fix/<scope>-<summary>`
- `chore/<scope>-<summary>`
- `docs/<scope>-<summary>`
- `test/<scope>-<summary>`

Do not commit directly to `main`.

## Local setup

```bash
bun install --frozen-lockfile
cp .env.example .env
bun run dev
```

Use local/test data only. Never use production secrets or production databases during development.

## Engineering standards

- Use precise TypeScript contracts; avoid broad `any`.
- Validate input and enforce authorization on the server.
- Check resource ownership as well as role.
- Use parameterized SQL.
- Keep business workflows out of React components and Express route handlers as refactoring progresses.
- Use decimal-safe money calculations.
- Preserve Arabic RTL and English LTR behavior.
- Implement loading, empty, error, and success states.
- Maintain accessibility, semantic HTML, and keyboard focus.
- Keep secrets out of logs, URLs, screenshots, commits, and browser bundles.
- Update docs when routes, DB entities, env variables, scripts, integrations, or deployment behavior change.

## Required checks

```bash
bun run lint
bun run test
bun run build
```

## Pull request checklist

- [ ] One clear purpose; related issue linked.
- [ ] No build output, local databases, uploads, secrets, or unrelated files.
- [ ] Typecheck, tests, and production build pass.
- [ ] Authorization and ownership cases covered.
- [ ] RTL/LTR behavior preserved.
- [ ] API, DB, config, and user-facing changes documented.
- [ ] UI screenshots/reproduction steps included when relevant.
- [ ] Migration and deployment impact explained.
- [ ] No unrelated formatting or broad refactor included.

Review correctness, security, data integrity, accessibility, performance, maintainability, and regression risk. Do not approve production-impacting changes while required checks are failing or missing.
