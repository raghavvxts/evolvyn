# LifeOS handoff

Updated: 2026-12-20, Asia/Kolkata.

## Current checkpoint: follow-on Phase 0 and architecture consolidation

The user supplied additive six-system/shared-intelligence requirements and mandatory personal development memory. Inspected the stable e5047ce code/history, all original module registrations, auth/queue/data contracts, migrations, tests and prior docs before reporting findings and proposing changes. No source code or SQL was changed. Original master requirements remain binding; this is consolidation, not a restart.

Canonical remote is now https://github.com/raghavvxts/evolvyn.git. GitHub metadata and git ls-remote confirmed the remote initially had no commits. The connector had read-only access, but existing local gh authentication had push/admin access. Added origin and normally pushed preserved f4c3633/e5047ce history to main, setting upstream. No force push. Consolidation documentation was published as da2f961; remote main and local HEAD were verified equal. Subsequent documentation updates use the same tracked main with normal pushes. Branding remains configurable LifeOS; repository naming alone is not a rename.

New documentation: docs/CONSOLIDATION.md (state/report/debt/additive migration plan), PRODUCT-SYSTEMS.md (six-system scope, all eleven mappings and exact supplied preferences), PERSONAL-MEMORY.md (evidence-based development memory), INTELLIGENCE-SERVICES.md (ten shared boundaries and event flows). Updated AGENTS.md, README.md, CHANGELOG.md, ARCHITECTURE.md, DATABASE.md, MODULES.md, AI.md, NOTIFICATIONS.md, DEPLOYMENT.md, DECISIONS.md, ROADMAP.md and this handoff. No dependencies or migrations added. Some architecture prose incorrectly implied future notifications/webhooks/Retry-After were implemented; clarified target versus current state.

Reran full npm run check on Node 24.24.0: **25 unit/SDK/PostgreSQL/security tests + 2 HTTP smoke tests passed**, route types/typecheck/lint/format/build passed. These are baseline tests, not tests of unimplemented memory/intelligence. Documentation formatting/diff checks run before commit. Supabase project inventory again returned no projects; no live schema/cloud state exists to inspect. Real auth/concurrency/schedules/channels remain unverified. GitHub Actions baseline run 50535608475 passed for e5047ce (https://github.com/raghavvxts/evolvyn/actions/runs/50535608475), after its initial push. Documentation checkpoint da2f961 also passed GitHub Actions run 50535821711 (https://github.com/raghavvxts/evolvyn/actions/runs/50535821711), including clean npm ci, full checks and dependency audit. CI warned that actions/checkout@v4 and actions/setup-node@v4 target deprecated Node 20; schedule a small verified workflow upgrade later. Application runtime/tests use Node 24. Documentation file-link validation, formatting and diff checks passed.

### New requirements retained, not implemented

Six systems: Growth & Learning; Career & Opportunity; Innovation & Technology; Finance & Savings; Developer & Digital Operations; Personal Life & Productivity. Preserve original eleven module IDs and shared website/Telegram/email, auth and durable queue. Growth has no actual handlers; Innovation's existing feed/scout have no external adapters. Do not call either a completed engine.

Memory must remember learned concepts, struggles, projects/completions, explored technologies, demonstrated skills, pursued opportunities and future goals. Exposure, assisted practice, self-report and demonstrated ability remain separate. Reading alone never upgrades proficiency; evidence needs scope, provenance, assessment/conditions, recency and uncertainty. Users must inspect/correct/export/delete and revoke collection/use. Use shared Personal Context/evidence, relational storage and deterministic prerequisite rules before optional cloud AI. No vector/memory SaaS dependency introduced.

Retain career defaults worldwide, remote/onsite/hybrid, includeInternational:true, minimumStipend:0, includeUnpaid:true and balanced notifications. Retain all seven shopping categories and balanced mode exactly as recorded in PRODUCT-SYSTEMS.md. Future idempotent backfills fill missing fields without replacing saved choices. No preference persistence exists yet.

### Exact next tasks after this checkpoint

1. Implement the smallest shared evidence + approved context/memory + versioned preference backend slice: concrete schema/FKs/RLS/index design, validation and inspect/correct/export/delete/consent APIs. Read PERSONAL-MEMORY.md and PRODUCT-SYSTEMS.md first. Test that reading does not become proficiency, independent demonstrated basics avoid repeated intros, assistance/conflicts/staleness stay qualified, tenant boundaries hold and retries cannot resurrect revoked/deleted memory.
2. Extend existing completion with a lease-fenced result/domain-event/notification transaction and consumer receipts. Keep coordination events distinct from notification_events; consolidate connected alerts. Add group gates without rewriting child settings or breaking original module IDs.
3. Implement unified notification policies/preferences and Telegram/email adapters alongside backend, with actual configured tests before readiness claims. Align TypeScript sent versus SQL accepted/delivered states before delivery adapters.
4. Add shared integration registry/discovery/ranking/AI orchestration incrementally, then vertical domain flows. Replace hardcoded exact-eleven listing assumptions only when registering additional real handlers; preserve original-ID membership. Plan versioned per-module schema changes in TypeScript and SQL together.
5. Provision a disposable Supabase project once region/setup is chosen; validate live Auth/RLS/PostgREST and independent-session queue races before production. No paid plan authorized.
6. Keep UI design paused until explicit installed-skill selections. Final specialized Cloudflare audit still follows implementation/UI/hardening. No destructive consolidation is proposed and no blocking architectural choice needs immediate approval.

## Prior backend milestone: phase and verified status

Phase 1 foundation implemented; Phase 2 backend infrastructure in progress. Next.js App Router server APIs, Supabase SSR authentication and durable PostgreSQL job lifecycle are implemented and locally verified. No visual UI was designed. No production resources are configured or deployed.

Previous milestone: `f4c3633` established the empty repository foundation. This milestone adds server/auth/jobs. Read AGENTS.md, docs/API.md, AUTH.md, JOBS.md and DATABASE.md before continuing.

## Completed this milestone

- Next.js 16.5.3 / React runtime, API-only root, environment setup health, secure headers, no-store responses, bounded JSON input, sanitized errors/request IDs, cursor pagination and server-only secrets boundaries.
- Supabase SSR email-link sign-in for existing users, PKCE callback, verified session endpoint and local sign-out. Secure/HttpOnly/SameSite=Lax cookies; protected requests call Auth getUser. Mutations enforce exact Origin; no browser auth SDK/UI yet.
- Owner module configuration through a validated SQL RPC, all-eleven-module listing, idempotent manual enqueue, owner job/execution history, and idempotent linked manual retry. Explicit RLS plus owner filters; user endpoints do not use the admin key for their data.
- Migration 0002: immutable job config snapshots, stable effect keys across retries, parent linkage, blocked/cancelled states, durable rate-limit buckets, schedule/enqueue/claim/finish/reap/retry RPCs. Definer functions have fixed empty search_path and explicit role grants.
- Claims use SKIP LOCKED, token/expiry fencing, bounded leases, per-attempt history, exponential jitter, dead letters and recovery. Disable cancels queued jobs; worker rechecks before running. Scheduler coalesces missed intervals.
- Bounded authenticated POST dispatcher, one-job-at-a-time claiming, cancellation/timeouts, sanitized failure codes. Enabled modules currently block/setup-required because real adapter handlers are not implemented; no fabricated success.
- Opt-in cloud Supabase Cron/Vault/pg_net activation sample, not activated. Production architecture has no laptop/browser dependency.
- PGlite migration/RLS/lifecycle tests, Supabase SSR SDK tests with mocked transport, worker/security tests and real HTTP smoke tests against the Next production build. Node 24 target verified.

## Existing foundation retained

Eleven module directories and registry, strict TypeScript/Zod, ESLint/Prettier, AI/notification/integration contracts, all requested architecture docs, free-tier research and installed UI skill inventory. Module import extensions changed for Next bundler resolution. Existing migration 0001 is unchanged.

## Files changed

Runtime: next.config.ts, tsconfig.json, package.json/lock, eslint.config.mjs, ignore files, src/app/** Route Handlers, src/server/{auth,cookie-client,env,http,job-store,module-routes,pagination,session,supabase,verified-user}.ts, src/jobs/worker.ts. Shared changes: src/core/module.ts (execution effect identity and narrower executor dependency), module imports/registry and foundation tests.

Database: supabase/migrations/0002_auth_and_jobs.sql and supabase/cron.sql. Tests: auth.test.ts, database.test.ts, http.test.ts, worker.test.ts and api.smoke.ts. Documentation: AGENTS.md, HANDOFF.md, README.md, CHANGELOG.md, docs/{API,AUTH,JOBS,ARCHITECTURE,DATABASE,DEPLOYMENT,DECISIONS,ROADMAP,MODULES,NOTIFICATIONS}.md. .env.example still contains all required names, no new secret required.

## Migrations and verification limits

0001 and 0002 execute successfully in in-memory PGlite PostgreSQL tests, including real RLS/role/function checks with simulated Supabase auth.users/auth.uid. No migration applied to a cloud database. Embedded tests do not prove independent-session SKIP LOCKED behavior or Supabase Auth/PostgREST/Cron/Vault behavior. Docker CLI exists but its daemon was unavailable; no local persistent database created.

## Tests actually executed

- Full `npm run check` passed on Node v24.24.0 (invoked through npm exec's Node 24 package): generated route types, strict TypeScript, **25 unit/SDK/PostgreSQL/security tests**, ESLint, Prettier check, Next.js production build, then **2 production HTTP smoke tests**.
- Earlier checks also passed on host Node v26.13.0. @types/node now targets 24; CI already targets 24. At that prior backend checkpoint no remote CI run had been performed; this consolidation checkpoint verified the initial GitHub Actions run passed.
- SQL tests cover owner RLS/direct-write denial/service RPC denial, config validation, idempotency and snapshots, due-slot dedupe, claim exclusivity in successive calls, stale/expired leases, retry/dead letters, linked manual retry identity, setup blocking, disable cancellation and durable rate limits.
- SDK tests use real Supabase SSR library and mocked HTTPS transport: PKCE, cookie flags, getUser verification/rejection, missing verifier. No real email, account or Supabase network request in these tests.
- HTTP tests spawn and stop temporary loopback Next production servers using synthetic environment values and .invalid Supabase domain. Test servers are not production infrastructure. Checks cover JSON root/headers, configured vs missing-setup health, missing auth, CSRF, dispatcher auth/method, bad input and invalid callback/no open redirect.
- All executed tests passed. No outstanding test failure. `npm audit --audit-level=high` reported zero vulnerabilities. Final `git diff --check` and `npm run format:check` passed.

## Integration and deployment status

Supabase connector became available at session end; read-only list_projects returned an empty project list. No Supabase/Vercel/Cloudflare project is configured for LifeOS. No deployment or production URL. No cloud cron, Vault secrets, database migrations or dispatcher activated. Telegram bot/email delivery/AI/GitHub adapters unconfigured and untested live. Resend remains proposed notification provider, with Supabase Auth custom SMTP a separate setup. Cloudflare protection is not active; final security audit remains deferred until implementation/UI/hardening stages are complete.

## Required environment and bootstrap

.env.example: APP_NAME, APP_URL (canonical HTTPS origin), SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, CRON_SECRET. Optional paired TELEGRAM_BOT_TOKEN/TELEGRAM_WEBHOOK_SECRET and RESEND_API_KEY/EMAIL_FROM; EMAIL_REPLY_TO optional. No actual credentials supplied or stored.

For cloud activation: configure verified-domain custom SMTP, confirmed users and exact APP_URL/auth/callback allowlist; bootstrap existing users via Supabase Dashboard and disable public Auth registration. Sign-in does not create users. PKCE callback requires the initiating browser. Vault secrets lifeos_dispatch_url and lifeos_cron_secret are needed only to activate supabase/cron.sql after live verification. No paid tier authorized.

## Pending work and material limitations

- Live disposable Supabase verification of Auth, refresh/logout, PostgREST grants, RLS, concurrent claims/retries and disable/enqueue races; real scheduling and production invocation quotas.
- Transactional lease-fenced artifact/result + notification outbox writes before real effectful handlers. Current completion persists job/attempt state only. Provider-specific Retry-After and external effect reconciliation remain.
- Shared notification policies, per-channel destinations/quiet hours/digests, Telegram secure linking/webhook/update dedupe, Resend delivery and signed status webhooks. No channel production readiness claim.
- Module-specific validated schemas, real permitted source adapters, integration token protection, AI routing/budget reservations and cloud provider configuration.
- Calendar/time-of-day schedules: current schedules are relative intervals. Already-running effects may finish after disabling a module. Handlers must honor AbortSignal/effect_key; cancellation cannot undo external side effects.
- Cloud dispatcher heartbeat/alerting, retention/archive jobs, load/query-plan tests and quota enforcement. Free Supabase pause/quotas constrain uptime; one-minute wakeups can consume free compute/invocations. No always-on SLA promised.
- UI selection pending. No user choice blocks backend work now. Choose project region/domain/test recipient/providers and resource scope during cloud/integration setup. No silent upgrade.

## Prior backend follow-ups (superseded in order by current checkpoint)

1. Verify migrations and auth in a disposable cloud Supabase project after provisioning a disposable project (connected Supabase account currently has no projects). Run two-session queue concurrency tests; validate real PKCE email, refresh, logout, RLS and RPC permissions before production.
2. Add notification preferences/destinations/linking/update-dedupe schema and transactional lease-fenced result/outbox completion. Test lost-lease writes and partial channel delivery.
3. Implement shared notification policy service, Telegram webhook/linking/commands and Resend adapter alongside backend; live delivery tests require credentials/domain/test recipient.
4. Add first real module handlers (subscription reminders and SSRF-safe uptime), module-specific schema/persistence and tests, then remaining permitted integrations.
5. Activate cloud scheduling only after deployed dispatcher and quota verification. Configure Vault and inspect cron/pg_net results plus backlog/expired leases.
6. Keep UI paused. After backend/module stages, present docs/UI-SKILLS.md for explicit selection before design. Final Cloudflare audit follows completed implementation/UI/hardening.
