# Sal7lyy — Security & Deployment Guide

## Security Controls
- **Passwords**: Server-side `crypto.scryptSync` with per-user 16-byte random salt and `crypto.timingSafeEqual`.
- **Sessions**: Short-lived (15 min) HMAC-SHA256 access tokens held exclusively in React memory (never `localStorage`/`sessionStorage`), paired with `HttpOnly; SameSite=None; Secure; Partitioned` refresh cookies rotated on every refresh.
- **First-Run Admin Claim**: When `SAL7LYY_ADMIN_PASSCODE` is unset and no SuperAdmin exists, `/auth/claim-admin` allows one-time atomic admin setup and locks permanently afterward.
- **Privacy & RBAC**: Every protected route enforces server-side role and ownership validation; unassigned technicians receive masked customer phone numbers and street addresses.
- **SQL & Upload Safety**: All queries use parameterized prepared statements; account lockout and sliding-window rate limiting protect auth endpoints.

## Running & Building
- Development: `npm run dev` (Express + Vite on Port `3000`)
- Tests: `npm test` (Vitest end-to-end API & workflow suite)
- Type Check: `npm run lint`
- Production Build: `npm run build` followed by `NODE_ENV=production npm start`
