# Sal7lyy (صلحلي) — System Architecture

## Active Runtime Architecture
- **Frontend SPA**: React 19 + TypeScript + Vite + Tailwind CSS v4 (`@tailwindcss/vite`), bilingual Arabic (RTL) / English (LTR), Light/Dark/System themes, theme-aware custom scrollbar.
- **API & Real-Time Server**: Express (`server.ts`) exposing versioned REST endpoints under `/api/v1/*` and authenticated Server-Sent Events (`/api/v1/events`) for live status & notification updates.
- **Database**: Relational SQLite (`node:sqlite` `DatabaseSync`) with WAL mode, foreign keys enforced, normalized schema (`users`, `refresh_tokens`, `branches`, `coverage_areas`, `service_categories`, `services`, `technicians`, `maintenance_requests`, `request_status_history`, `quotations`, `job_reports`, `invoices`, `payments`, `warranties`, `warranty_claims`, `support_tickets`, `academy_courses`, `academy_enrollments`, `audit_logs`, `system_settings`).

## Core Domain Workflows
1. **Verified Dispatch + Fixed Pricing (`fixed_dispatch`)**: Default workflow grounded in `sal7lyy.net`. Customers book a slot -> Operations dispatches an approved technician -> Free inspection -> Centralized fixed rate + original parts -> Digital invoice + 30-day warranty.
2. **Configurable Quotation Mode (`quotation_enabled`)**: Toggleable in Admin Settings without code changes when commercial contracts require technician bidding.
3. **Enterprise Scale-Out Path**: Controllers, state machine (`server/workflow.ts`), and schema map 1:1 to an ASP.NET Core (.NET 10) + PostgreSQL + Redis + SignalR deployment topology.
