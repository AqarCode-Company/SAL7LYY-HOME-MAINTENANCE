# Sal7lyy Documentation

This directory is the canonical technical and product documentation for the repository. Each guide has one owner and a distinct purpose; avoid copying full sections between files.

## Start here

| Document | Purpose | Audience |
|---|---|---|
| [System Architecture](architecture/README.md) | Current runtime, module boundaries, design constraints, and target structure. | Developers, architects |
| [API Reference](api/openapi.md) | Implemented REST routes and real-time connection entry points. | Frontend/backend developers |
| [Database ERD](database/erd.md) | Current SQLite entities and key relationships. | Backend developers, analysts |
| [Deployment Guide](deployment.md) | Build, Docker, runtime, persistent storage, and release checklist. | DevOps, maintainers |
| [Security Guide](security.md) | Implemented controls, known risks, and security requirements. | Developers, security reviewers |
| [Integration Readiness](integrations.md) | Existing integrations versus provider work still required. | Product, backend, DevOps |
| [Testing Guide](testing.md) | Test layout, commands, coverage boundaries, and test data handling. | Developers, QA |
| [Operations Runbook](operations/runbook.md) | Health checks, backup, restore, incident triage, and operational limits. | Operations, DevOps |
| [Brand Tokens](design/brand-tokens.md) | UI color, typography, and visual system reference. | Frontend, design |
| [Business Rules](research/business-rules.md) | Product rules and configurable behavior represented in code. | Product, engineering |
| [Company Profile](research/company-profile.md) | Company facts and source provenance used by the product. | Product, content |

## Repository-level guides

- [README](../README.md) — product introduction and quick start.
- [Contributing](../CONTRIBUTING.md) — branch, coding, and pull-request workflow.

## Documentation rules

1. Describe the implementation that exists today; label planned capabilities as **planned**.
2. Do not claim an integration is live based only on an SDK dependency or environment variable.
3. Keep endpoint names, database entities, scripts, and environment variables synchronized with source code.
4. Keep detailed deployment steps in `deployment.md`; operational recovery procedures belong in `operations/runbook.md`.
5. Keep architecture boundaries in `architecture/README.md`; do not create a second architecture overview.
6. Keep company/source facts in `research/`; do not duplicate the entire company profile in the README.
7. Update this index whenever a guide is added, moved, or removed.
