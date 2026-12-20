# LifeOS handoff

Updated: 2026-12-20, Asia/Kolkata.

## Current phase and verified status

Shared-services backend: global notification preferences, verified channel destinations, IANA quiet hours and bounded daily/weekly digest processing added to the lease-fenced event/outbox system. Existing manual evidence/memory/preferences, Supabase SSR Auth, all eleven module IDs, durable jobs and source isolation retained. No UI design, hosted project, outbound provider adapter or deployment activated.

Canonical repository: https://github.com/raghavvxts/evolvyn.git, tracked main, normal non-force pushes. Previous checkpoint 9ac9a16 documents event/outbox implementation 78a2994 and successful CI run 50549510039. Read AGENTS.md, docs/NOTIFICATION-POLICY.md, EVENTS-OUTBOX.md and DATABASE.md before editing coordination; MEMORY-API.md/PERSONAL-MEMORY.md remain authoritative for private context.

## Completed this milestone

- Strict global settings/defaults and full replacement with expectedVersion, verified owner identity, exact Origin, database validation, monotonic versions, audit and rate limits. Global channel opt-in, pause, severity threshold, time zone, quiet window, explicit critical bypass and independent immediate/daily/weekly frequency. Website alert history stays independent of external opt-in. Career/shopping and memory preferences are untouched.
- Owner destination inspection, confirmed Supabase Auth email binding and unlink. Email cannot be arbitrary or unconfirmed; pre-send authorization checks the current account email again. Destination revisions/tombstones prevent automatic retargeting of previously bound work, even on manual retry.
- Server-generated 256-bit Telegram linking codes, hashed storage, ten-minute expiry, single-use/current-revision consumption and update dedupe. Production webhook authenticates the secret before parsing and accepts only matching private-chat, non-bot numeric actors. No username linking, outbound confirmation or polling. Other bot commands are acknowledged/ignored, not claimed implemented.
- Global/module/source policy is evaluated at claim and immediately before provider access. Pause, quiet hours and digest timing defer without consuming provider/failure budgets. Disabled/excluded individual work is suppressed; missing/revoked destinations block. Already in-flight requests cannot be recalled.
- IANA quiet windows handle midnight and actual UTC-minute/DST transitions. Daily/weekly slots derive from source creation, so late wakeups can catch up. Equal start/end rejected. Explicit local-zone setup required; defaults use UTC with quiet disabled and both channels off.
- At most ten eligible source-authorized items form one frozen plain-text digest (<=3500 characters), with fixed policy, recipient revision, membership and stable key. Separate digest envelopes avoid fake website alerts. Unique membership prevents duplicate grouping; batched members cannot individually retry. Success propagates atomically through the final envelope lease fence. Frozen policy/member/recipient changes block replay rather than mutate content under the same key.
- attempts remains lease/history sequence; send_attempts counts unique provider authorization; failure_attempts independently bounds failed/expired attempts, including pre-provider failures. Deferrals consume neither budget. Automatic retry starts at five; owner retry extends up to twenty. Expiry recovery, Retry-After, stable keys and independent channel success retained. Direct accepted/delivered completion needs an authorized attempt and provider message ID.
- Owner API history for digests/members and paginated delivery attempts. Delivery detail includes digest reference and moreAttempts. New service structured authorization supports send/defer/block/suppress; provider message includes the verified destination and alert/digest kind. Empty provider map still records provider_not_configured; verification alone never activates sends.

## Files and migration

CLI-created immutable supabase/migrations/20261220064633_notification_policy.sql; previous migrations unchanged. Adds public notification_preferences, notification_destinations, notification_digests and notification_digest_items plus private Telegram token/update tables. Extends delivery envelopes/counters/recipient binding and attempt history; replaces existing private claim/authorize/finish/reap/retry implementations behind compatible public signatures. Adds narrow owner settings/destination RPCs and service link-consumption/structured-authorization RPCs. UTC filename is CLI-generated; user-facing session date remains Asia/Kolkata.

Code: src/domains/notifications/{schemas,telegram}.ts; core/services.ts; notifications/worker.ts; server/{outbox-store,event-pages,http}.ts; API routes under notification-preferences, notification-destinations, notification-digests, notification-deliveries and webhooks/telegram. No dependency, environment variable, visual component or paid service added.

Tests: new notification-policy.test.ts, extended event-workers.test.ts, events-outbox.test.ts, api.smoke.ts and auth.users fixture columns in helpers/database.ts. Prior fixtures now explicitly opt in and verify destinations through RPCs instead of assuming global channels enabled. Docs: NOTIFICATION-POLICY.md plus AGENTS.md, README.md, CHANGELOG.md, API/architecture/database/decisions/deployment/events/jobs/notifications/roadmap and this handoff.

## Persistence/security conventions

Every new table has RLS, including private token/update storage. Public tables expose owner SELECT only, no direct API-role DML. Service role has no direct recipient/policy/digest table reads; private narrow RPCs return only needed verified lease content. Private token/hash/update tables cannot be read by authenticated/service roles. Public RPCs remain invoker wrappers, private definers use fixed search_path and explicit EXECUTE grants. Owner functions derive auth.uid. Composite owner FKs prevent foreign-tenant recipient/member/batch references.

Per-owner/channel advisory guard precedes routing/recipient row locks; claim uses try-lock and bounded candidate scans. Preference edits lock email then Telegram. Hash collisions only serialize, never authorize. Policy/helper functions are not directly executable by API roles. No memory-derived content may enter events/digests until consent/epoch/deletion invalidation exists end to end.

Query-driven indexes: owner digest timestamp/id cursor, owner delivery started_at/id attempt cursor, owner/recipient reverse FK, owner/batch members, unique verified channel/address and unique envelope/member identities. Existing partial due/expiry indexes retained; no settings JSON index. Frozen member-count mismatch blocks replay after source/member deletion. Retention must coordinate frozen text, source identities, dedupe and provider ambiguity; no cleanup worker is implemented.

## Checks actually executed

Final npm run check passed on Node 24: route generation/strict typecheck, **82 unit/SDK/PostgreSQL/security tests**, ESLint, Prettier, Next production build and **2 production HTTP smoke tests**. npm audit --audit-level=high reports zero vulnerabilities; git diff --check passed. Earlier targeted SQL/worker runs also passed. Commit/push and GitHub CI verification are recorded below after execution.

Tests cover strict settings/default parity, expected-version conflicts, global opt-in/pause/severity/current module rules, confirmed email/revision fencing, invalid/expired/used Telegram codes, actor/secret checks and duplicate updates, per-chat ownership, quiet midnight/DST/weekly slots, explicit critical bypass, size-bounded frozen digest retry, member invalidation/deletion, pre-provider failure budgets and idempotent authorization, RLS/role denial/composite owner FKs/invoker wrappers, late authorization marker rollback, and atomic member rollback when the envelope expires during propagation. Existing result/event/consumer/job/memory suites remain green. HTTP smoke adds owner auth/Origin boundaries and Telegram secret-before-parse/ignored-command paths with synthetic credentials; no real provider operation is claimed.

Development checks initially caught old implicit channel opt-in fixtures and a test SQL parameter typed both UUID/text; corrected and rerun successfully. No known unresolved failing test. PGlite runs real embedded PostgreSQL with simulated Supabase roles/auth.uid; it does not prove hosted Auth/PostgREST behavior or independent-session concurrency.

## Cloud/provider setup and remaining limits

No hosted Supabase project or Vercel deployment configured; no migrations applied remotely, no cloud scheduling or multi-session race tests, no bot registered, no real inbox delivery. Supabase connector previously listed no projects. Existing TELEGRAM_BOT_TOKEN/TELEGRAM_WEBHOOK_SECRET and email provider variables remain server-only optional setup. CLI created this migration without starting a local server. Production remains cloud-only and independent of personal devices. No paid infrastructure enabled. Cloudflare protection is unconfigured; final specialized audit remains after UI/implementation/hardening.

Outbound registries remain empty. Remaining channel work: real replaceable adapters, readable HTML/plain-text templates, signed delivery/bounce callbacks, unsubscribe, full commands/inline acknowledgement, quotas/reconciliation and real delivery tests. Supabase Auth SMTP is separate from operational email preferences. Only confirmed account email is supported; alternate address challenges are not implemented.

Frozen batches conservatively block after any global policy revision change. Bound deliveries never move to a new recipient. Automatic reissue/reconciliation is not implemented. Changing schedules/time zone may retain an existing notBefore delay until the old due time; no immediate mass replay. Digest slots use PostgreSQL gap/fold resolution; quiet hours can defer further. Batches are bounded catch-up chunks, not guaranteed one giant message per day or a delivery SLA. Paused work rechecks every five minutes. No retention/backlog heartbeat monitor exists; token/update cleanup is pending.

All eleven source handlers still report setup_required without actual adapters. Personal memory remains manual/user-attested; reading never proves demonstrated ability. No automatic ingestion, growth recommendations or memory-derived channel payloads. Stable internal dedupe cannot guarantee exactly-once network delivery or recall in-flight sends. No UI implementation begun.

## Exact next tasks

1. Provision a disposable Supabase project after region/setup selection. Apply all migrations in order; verify actual auth.users columns, invoker/private grants and PostgREST composite/JSON responses. Test two-session claims, advisory guards, concurrent settings/linking, destination changes, digest batching/member acceptance and late leases. Run hosted advisors and inspect plans before production.
2. Implement and test real Telegram/email adapters, concise source/time/action templates, signed provider callbacks, unsubscribe and ambiguous acceptance reconciliation. Configure webhook via documented HTTPS secret-token setup; test a real link/unlink plus real recipient send/delivery before readiness claims. Keep missing provider states honest.
3. Add explicit reconciliation/reissue controls for frozen policy/destination changes without mutating stable keys or duplicating accepted work. Add bounded link-token/update and coordinated source/digest/delivery retention, backlog/expired-lease monitoring and quota benchmarking.
4. Implement safe first source handlers (manual subscription reminders, SSRF-safe uptime), buffering findings through complete_job. Preserve all module IDs and source-authorized notifications.
5. Add personal-context consumers only after consent/epoch and deletion invalidation covers all copies; keep exposure/practice/self-report/demonstration distinct.
6. Keep UI paused until manual installed-skill selection. Preserve final security-audit and deployment sequence; no destructive schema rewrite or paid upgrade is needed for this backend milestone.
