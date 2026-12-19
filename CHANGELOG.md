# Changelog

## 2026-12-20

- Created repository foundation and architectural documentation.
- Registered eleven modules with shared validated configuration and injected execution/status/history services.
- Added cloud service contracts, environment validation, bounded retry backoff and foundation tests.
- Drafted tenant-isolated PostgreSQL foundation migration; cloud verification pending.
- Inventoried installed UI skills; no UI designed or implemented.

## 2026-12-20 — Server, authentication and jobs

- Added Next.js App Router server/API runtime, security headers, no-store responses, request validation and safe error IDs; no visual UI.
- Added Supabase SSR PKCE sign-in, callback, verified sessions and sign-out with secure HttpOnly cookies, CSRF checks and durable auth rate limits.
- Added owner-scoped module configuration, manual runs, cursor-paginated job/execution history and idempotent manual retries.
- Added migration 0002 with service-only scheduling/claims, config snapshots, stable effect keys, expiry-fenced completion, retry backoff, dead letters and lease recovery.
- Added bounded cloud dispatcher and opt-in Supabase Cron/Vault activation script; no infrastructure activated.
- Added real PostgreSQL SQL/RLS tests via PGlite, mocked Supabase SDK authentication tests, worker/security tests and production-build HTTP smoke tests.
