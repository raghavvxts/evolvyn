# LifeOS handoff

Updated: 2026-12-20, Asia/Kolkata.

## Current phase and verified status

Shared-services foundation: lease-fenced operational domain events and transactional notification outbox implemented and locally verified. Existing manual memory/preferences, Supabase SSR Auth, module registry and durable jobs retained. All original eleven module IDs remain unchanged. No UI design, real source/provider integration, hosted project or deployment activated.

Canonical repository: https://github.com/raghavvxts/evolvyn.git, tracked main, normal non-force pushes. Previous checkpoint a791357 records verified manual-memory implementation 1c66d12; earlier e5047ce established server/auth/jobs. Read AGENTS.md, docs/EVENTS-OUTBOX.md and DATABASE.md before changing coordination; MEMORY-API.md/PERSONAL-MEMORY.md remain authoritative for private context.

## Completed this milestone

- Successful handlers buffer bounded data plus module.finding/v1 events. complete_job derives ownership from the leased job, locks configuration before job, checks current enablement/token/expiry and atomically writes module_results, domain_events, consumer receipts and job/execution completion.
- Final conditional state writes fence current database leases. Lease loss during producer or consumer persistence rolls back effects through a subtransaction. Invalid later events roll back earlier events/results and completion. Legacy finish_job is now a compatible invoker wrapper over the same path, with empty effects; its private state helper is not directly callable by API roles.
- Canonical (owner,module,effect), (owner,result,event-key), (owner,event,consumer/version), correlation and alert/channel identities deduplicate independently. Equal replay preserves original rows/consumer state; conflicting replay fails rather than overwriting. Data/events on non-success outcomes are rejected.
- One explicit notification-center/v1 consumer atomically creates/links a consolidated website alert, source links, channel outbox and completed receipt under its lease. notify:false remains internal. One connected correlation creates at most one alert and one delivery per channel.
- Channel messages use only the source that authorized their channel. A related source cannot leak another module's email-disabled content into email. Current module/channel settings are checked during consumption, claim and immediately before sending. Already-in-flight requests cannot be recalled.
- Consumer and delivery leases, per-attempt history, exponential jitter, bounded Retry-After, expiry recovery, dead/failed states and owner retry. Successful channels remain accepted/delivered while another retries. Delivery keys persist across automatic/manual retry; owner retry grants up to five more attempts, total cap 20.
- Missing providers become blocked/provider_not_configured; wrong-channel adapters block before sending. Real provider map remains empty. Acceptance requires provider message ID and is distinct from delivered. No live send/delivery claim.
- prepare_dispatch reaps/schedules in one bounded call; the existing authenticated dispatcher rotates module/event/delivery stages within a 45-second soft budget, max two attempts per stage and 60-second function maximum. No new cron service or paid queue.
- Supabase PostgREST clients explicitly use a 5-second timeout and retry:false. Installed SDK defaults had automatic GET retries/Retry-After sleeps, which could exceed the dispatcher budget; a real-SDK mocked transport test verifies one failing request. Durable queues own retries.
- Owner-only paginated result/event/alert APIs, event/consumer/source/delivery detail/history and explicit retry endpoints. Public publishing/completion/sending is not exposed. Mutation endpoints enforce verified identity and exact Origin.

## Files and migrations changed

CLI-created supabase/migrations/20261219205803_domain_events_outbox.sql; earlier migrations unchanged. UTC timestamp is tool-generated; session/user-facing date is Asia/Kolkata. It adds module_results, domain_events, domain_event_consumptions, domain_event_attempts, notification_event_sources and notification_delivery_attempts; augments notification_deliveries with source identity/keys/leases/budget; and moves old finish_job state implementation into a private helper with stricter final-write fencing. Legacy sending rows without leases become blocked/legacy_delivery_uncertain for reconciliation; accepted/delivered are preserved.

Code: src/core/events.ts, core/module.ts optional effects, core/services.ts accepted/delivered semantics; src/jobs/worker.ts, jobs/dispatch.ts; src/notifications/worker.ts; server/{job-store,outbox-store,event-pages,http,cookie-client,supabase}.ts; internal dispatch route and API routes under domain-events, domain-consumptions, module-results, notifications and notification-deliveries. No UI component or new package/env variable.

Tests: tests/events-outbox.test.ts, event-workers.test.ts, auth.test.ts and expanded api.smoke.ts. All SQL suites continue loading all migrations through tests/helpers/database.ts. Documentation: new EVENTS-OUTBOX.md plus AGENTS.md, HANDOFF.md, README.md, CHANGELOG.md and API/architecture/database/notifications/jobs/module/shared-service/decision/deployment/roadmap updates.

## Database and permission conventions

New exposed tables have owner RLS and explicit SELECT grants only; direct DML is revoked from anon/authenticated/service_role, including existing notification tables. Worker RPCs are service-only invoker wrappers backed by app_private fixed-search-path implementations; tenant comes from leased rows. Owner retry wrappers additionally require auth.uid and use rate limits/audit IDs. Granting service_role schema usage does not grant access to existing personal-memory tables/functions; those permissions remain restricted and regression-tested.

Worker RPCs: complete_job, prepare_dispatch, claim_domain_consumptions, finish_domain_consumption, claim_notification_deliveries, authorize_notification_delivery, finish_notification_delivery and both specialized reapers. Owner RPCs: retry_domain_consumption/retry_notification_delivery. Old finish_job still works through fenced completion. New output/event types and consumer registrations require explicit schema/handler tests, not arbitrary commands from imported content.

Due and expiry scans use partial indexes with a stable time cutoff; final writes compare current token/status/clock. History uses owner/timestamp/id; same-owner FKs and reverse source/attempt indexes support joins/cascades. No payload JSON index or unbounded notification body aggregation.

## Checks actually executed

Full npm run check passed on Node v24.24.0: route type generation, strict typecheck, **65 unit/SDK/PostgreSQL/security tests**, ESLint, Prettier, Next production build and **2 production HTTP smoke tests**. npm audit --audit-level=high reported zero vulnerabilities. Documentation links and diff whitespace checked. Implementation 78a2994 was normally pushed to evolvyn/main and remote/local equality verified. GitHub Actions run 50549510039 passed (https://github.com/raghavvxts/evolvyn/actions/runs/50549510039), including clean install, full checks and dependency audit. The final consumption timestamp trigger also passed the targeted 16-test PostgreSQL event/outbox suite before commit. No force push.

New SQL tests verify all-or-nothing output/event persistence; invalid second event rollback; stale/superseded and late-revoked producer/consumer leases; equal/conflicting effect replay; consolidated alerts/source isolation; consumer/delivery retry, dead letters, Retry-After, expiry recovery and owner retry; partial channel acceptance without resending success; disable suppression; current authorization; internal-only events; real RLS/role grants/composite FKs and private helper denial. Test triggers simulate late revocation without inventing passing concurrency results.

Worker tests verify bounded typed effects, unknown action/owner-key rejection, failed-effect suppression, consumer failure finalization, missing/mismatched providers, send authorization, stable delivery keys, sanitized outage/deadline behavior, acceptance versus delivery and rotating deadline budgets. HTTP smoke tests cover new route authentication/Origin/method boundaries, not authenticated hosted PostgREST happy paths.

A development test caught the consumer's cached final expiry check; fixed to a conditional final database state write and verified rollback of alert/source/delivery rows. The original job state helper and delivery completion were similarly tightened. Initial and final regression checks pass; no unresolved failing test remains.

## Deployment and tooling status

Supabase connector again lists no projects. No hosted migrations, PostgREST/Auth, independent-session locks, provider delivery or live scheduling verified. SQL tests use actual PGlite PostgreSQL with simulated Supabase roles/auth.uid; they do not prove hosted concurrency or quotas. Hosted advisors/db pull cannot run without a project.

Supabase CLI help inspected and migration new created the filename. migration list failed on its default local stack with ECONNREFUSED at 127.0.0.1:54322; no stack/server was started, and production never depends on it. Embedded SQL verification passed. Cloudflare protection is not configured and final specialized audit remains deferred until implementation/UI/hardening are complete. No paid infrastructure, credentials or provider account configured.

## Important limits and retained behavior

This is one operational event/consumer implementation, not every six-system workflow. All source handlers still report setup_required until real adapters are added. Personal memory remains manual, user-approved and separate from reading/proficiency inference. No personal-context consumer is registered and no memory body should enter operational result/event JSON. Adding memory-derived work requires scoped IDs, consent/epoch validation and deletion/revocation cleanup across downstream copies. Generic result JSON is not permission to bypass that policy.

Current channel policy covers module enablement/toggles only. Global preferences/destinations, quiet hours/digests, linking, templates, signed delivery webhooks, quotas and real provider adapters remain pending before external activation. Stable keys and database uniqueness do not promise exactly-once external delivery: provider idempotency windows, ambiguous acceptance and cancellation require adapter-specific reconciliation.

The first correlated alert stays canonical; later sources are linked without rewriting/resending accepted messages. Use an explicit incident/escalation version when a new notification is appropriate. Suppressed work does not replay automatically after re-enable. Retry does not override preferences or setup. Counts in dispatch response are finalized attempts, not successful work/delivery. Response is now {prepared,stages}.

No retention worker exists. Source job deletion cascades results/events/receipts/source-linked deliveries, so retain/atomically archive source identities and dedupe tombstones through delivery/history/retry retention. Do not implement a standalone 30-day job purge that deletes longer-lived delivery evidence. Legacy uncertain sends require reconciliation, not blind retry. No cached memory profiles/importers/AI recommendations or live bot/email commands were added.

## Exact next tasks

1. Provision a disposable Supabase project once region/setup is chosen. Apply all migrations in order; verify hosted RPC responses/grants, private schema exposure, independent-session queue races, late leases, concurrent correlation consolidation, module-disable races and runtime timeout/quotas. Run hosted advisors before production.
2. Add global channel preferences/destinations/quiet hours/digests and real Telegram linking/webhook plus replaceable email adapters. Bind only validated providers; preserve per-source policy isolation and use/reconcile stable provider keys. Test real sends and signed delivery/bounce events before readiness claims.
3. Implement first safe real source handlers (manual subscription reminders and SSRF-safe uptime), returning buffered findings through complete_job. Never write results/notifications before the fence or invent observations when setup is missing.
4. Add explicit personal-context/growth consumers only after consent/epoch and deletion invalidation cover events/results/alerts. Keep reading, assisted practice, self-report and demonstrated evidence separate. No current recommendation engine.
5. Implement backlog/expired-lease/dead-letter monitoring and coordinated retention/archive with dedupe preservation. Benchmark throughput/free quotas; bounded two-pass dispatch is not an SLA or unlimited capacity.
6. Keep UI paused until explicit installed-skill selections. Preserve final security-audit/deployment sequence and all eleven original modules. No destructive change or paid upgrade requires a decision for continuing backend work.
