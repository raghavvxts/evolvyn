# Architectural decisions

1. Modular monolith with eleven registered modules. Keeps shared security and delivery rules together while adapters remain extractable.
2. Supabase PostgreSQL owns durable queue state. Avoid a second managed queue initially; implement leases and transactional outbox rather than treating cron as queue. Supabase Cron proposed frequent clock because Vercel Hobby daily cron cannot support uptime intervals. Infrastructure is not configured.
3. Initial email adapter proposal is Resend: API and idempotency support, sufficient small personal quota; Brevo offers higher daily allowance but different integration/branding constraints. No provider activated. Domain ownership and free-plan restrictions must be checked during setup.
4. Website/bot/email share services and identity. Bot is webhook-only in production; no personal-device workers.
5. Strict TypeScript/Zod and Node test runner minimize dependencies. Next.js API runtime now implemented; no visual UI before explicit skill selection.
6. Cloud AI stays optional, metered, schema-validated and provider-independent. Provider selection deferred until actual model availability and free quota verification.
7. Free-first means constrained reliability, not guaranteed always-on service. Supabase inactivity pauses and service quotas must remain visible. Paid upgrades require explicit approval.

8. Existing-user-only PKCE email-link authentication uses Supabase SSR HttpOnly cookies and getUser verification. Avoid an unrequested public signup flow; bootstrap users in Supabase and disable open registration there. A browser SDK/proxy is deferred until selected UI needs it.
9. Embedded PGlite provides reproducible real PostgreSQL migration/RLS tests without cloud credentials; it cannot verify hosted Auth, pg_net/Cron, quotas or concurrent independent database sessions. Production still requires disposable Supabase validation.
10. Durable job retries use linked child jobs with a stable effect_key, immutable configuration snapshots and expiry-fenced completion. Setup-required is blocked; it is never successful module work. Optional one-minute cloud activation is explicit, not registered automatically.

11. Canonical source repository is raghavvxts/evolvyn; retain local foundation history and configurable Evolvyn branding. No reinitialization, force push or repository regeneration.
12. Six intelligence systems are product/domain boundaries in the existing monolith. Every original module ID and shared auth/queue/notification requirement remains. Additive implementation avoids destructive schema consolidation.
13. Personal development memory is required shared Personal Context with Growth-owned assessment semantics. Exposure is not demonstrated capability; approved evidence, scope, provenance, recency and correction/deletion controls precede AI personalization. Relational storage first, no new memory SaaS/vector infrastructure.
14. Career defaults retain worldwide, all three work arrangements, international/unpaid inclusion and minimumStipend:0. Shopping retains all seven supplied categories and balanced notifications. Migration fills absent fields without replacing user choices.
15. Domain events coordinate systems with idempotent consumers; notification_events remains the shared user alert center. Commit results/events/alerts atomically under a job lease, consolidate connected alerts and keep consequential external actions approval-gated.

16. Personal memory starts with manual user-approved records/evidence and scoped user-attested claims, rather than automatic ingestion or AI-inferred mastery. All verification labels/assessors explicitly reflect this trust level.
17. Same-owner profile locks plus optimistic versions/epochs protect corrections, consent and erase from stale replay; minimal control metadata persists across reset. Existing service-role dispatcher has no new memory grants, preventing accidental importer bypass.
18. Public owner RPCs use invoker wrappers with explicit private definer functions for atomic operations; no raw user table mutation grants. The profile view is invoker-security and computes current readiness from evidence/review expiry. Evidence correction invalidates old dependent claims.
19. Export is paginated, owner-scoped JSON with one epoch carried across collections. Abort/restart if the profile changes, avoiding an unbounded response or persistent export containing stale private data.

20. Producer result/event/consumer-work and consumer alert/source/channel-work each commit under one current lease. Keep asynchronous boundaries durable rather than calling providers inside a SQL transaction. Legacy completion delegates to the same implementation.
21. Correlation deduplicates one website alert while each channel uses only its authorizing source's content. Related modules cannot opt a disabled source into another channel. Later sources do not rewrite/resend existing deliveries; incident/escalation versions need explicit correlation policy.
22. Specialized consumer/delivery leases share PostgreSQL retry policy and the existing cloud clock. A bounded rotating dispatcher avoids fixed queue starvation; no new cron service or paid broker. Provider maps stay empty until real integrations are configured/tested.
23. Accepting a provider response and receiving final delivery are distinct. Stable delivery keys, partial success isolation and lease fences provide database dedupe; external exactly-once and ambiguous network outcomes require provider-specific reconciliation, never a blanket guarantee.

## 2026-12-20: explicit recipient and digest policy

Operational channels require global opt-in plus current module authorization and a server-verified destination. Bind only confirmed Auth email; Telegram uses hashed expiring single-use codes consumed by authenticated private-chat webhooks. Owner-supplied addresses/usernames are insufficient. Retain monotonic destination tombstones so old deliveries cannot silently retarget.

Use PostgreSQL IANA calculations and existing cloud worker, without another scheduler/broker. Freeze <=10-item digest envelopes, policy/recipient revisions, source-authorized plain text and unique member identities before leasing. Reject changed-policy frozen replay rather than edit content under a stable provider key. Separate lease history from provider-authorized attempts so quiet delays do not exhaust send budgets. Per-owner/channel guards serialize routing and recipient edits; final lease fences protect atomic member acceptance. This conservative design may leave old blocked batches requiring explicit reconciliation; no automatic reissue or exactly-once network promise. Hosted concurrency still needs verification.

## 2026-12-20: verify access before activating transports

No hosted project or secure provider credentials were available; organization/region selection is required before free-first project creation. Added an explicitly disposable, URL/reference-matched Auth/PostgREST verification runner and read-only catalog report instead of pretending PGlite proves hosted RLS. Fixture cleanup revokes sessions then deletes only run-created accounts, with sanitized failure reporting.

Implemented native-fetch Telegram and replaceable Resend plain-text transports without registering them. Explicit 429 responses can retry; uncertain acceptance blocks, and owner retry now fails closed. Resend's finite idempotency window and Telegram's missing send idempotency mean credentials alone are insufficient: durable request journaling, provider-wide quota reservations, unsubscribe/callbacks and real recipient tests precede activation. No HTML design or new dependency.

## 2026-12-20: disposable hosted database verified

User selected Raghavvxts's Org/Mumbai/free-only; get_cost quoted $0/month. Created qwssgukypaxlnqdvqtsf, applied immutable migrations and moved the original three owner definers into app_private after hosted advisor findings. Public signatures remain invoker wrappers; no schema rewrite or changed ownership behavior. Reconciled only fresh MCP history version identifiers with canonical repository versions to avoid duplicate future pushes.

Used rollback-only native-role fixtures to verify actual hosted RLS without requiring a server secret key or external sends. Explicitly retain authenticated JWT/Auth and multi-session testing as unverified. Retain intentional default-deny tables and query-driven indexes despite informational advisors; do not silence findings by adding permissive policies or speculative indexes. Full evidence and remaining risks: HOSTED-RESULTS.md.

## 2026-12-21: actual Auth evidence without widening worker access

Added a publishable-key Auth runner for protected, pre-provisioned disposable users; real sessions/JWT/SSR/owner-RLS and refresh/sign-out pass. No admin key or public worker/test backdoor is required. Native SQL fixture bootstrap was restricted to the inspected empty test schema and established password-verifier tooling; all credentials and accounts were removed afterward. Prefer official admin provisioning when securely available.

The connector attempt did not prove overlapping sessions, so queue concurrency is deliberately not marked complete. Require independent CLI/database sessions and observed backend/lock evidence; keep worker grants unchanged rather than introduce a temporary exposed privileged endpoint.

## 2026-12-21: independent CLI race harness

Use separate authorized CLI processes after the connector could not establish session overlap. Require real backend/marker/wait/job evidence, not simultaneous-looking logs or saved fixtures. A reusable runner creates only password-free native ownership fixtures, follows the finite scenario order and cleans exact generated UUIDs in finally, even on scenario failure. Await both paired children before cleanup and retain no secret in output. Filter inherited npm exec call/package options to avoid nested command failures. No schema migration or permission widening was required; all four targeted hosted scenarios passed.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.

## First website and Briefing slice — 2026-12-24

Root now renders the workspace; only Briefing has a manual-source handler registered in the existing dispatcher. Owner resources/APIs, bounded deterministic results, native dialog forms, responsive navigation, history and module library are implemented. No migration or provider activation. HTML CSP now uses per-request script nonces; API/Auth CSP stays default-deny. Deployment/auth/dispatcher and real channels are still pending. See [BRIEFING-WEBSITE.md](BRIEFING-WEBSITE.md) for behavior, verification, dependencies and limits.

## Evolvyn product identity

User confirmed Evolvyn as final project/website name and rejected the prior sage/leaf styling. Defaults, metadata, module labels, npm metadata, environment example, docs and memory-export filenames now use Evolvyn. UI uses cool neutrals, blue accents, Helvetica Neue/Arial typography and an e monogram. Keep APP_NAME configurable. Applied migrations, original module IDs, test-only SQL GUCs/reserved fixture namespaces and disabled scheduler/vault identifiers retain their existing internal names for compatibility; they are not product branding. Do not rewrite migration history or rename the physical checkout as part of a visual rebrand.

## Approved Orbit website

User selected Orbit as the actual interface. The root uses open layout, large typography, asymmetric tiles and floating Today/Focus/Modules/History/Preferences navigation. Existing owner API/session/queue contracts retained; no schema/grant/provider changes. Prototype route/data/picker removed. Production cloud/Auth/dispatcher/delivery setup remains pending. See [UI-DIRECTIONS.md](UI-DIRECTIONS.md) and DESIGN.md.

## Appearance refinement

Orbit now supports System-default Light/Dark appearance, browser-local override, same-origin tab/device synchronization and nonce-authorized pre-paint setup. Apple-inspired controls/materials retain reduced-motion/transparency/contrast fallbacks. Existing backend/session/RLS/job/channel contracts unchanged; production setup remains separate. No new env/dependency/migration. See [APPEARANCE.md](APPEARANCE.md) for semantics, reference attribution and exact test coverage.
