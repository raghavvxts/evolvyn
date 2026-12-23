# Architecture

## Status

Next.js 16 App Router API runtime, Supabase SSR authentication, configuration/history endpoints and PostgreSQL durable-job lifecycle implemented and locally tested. No visual UI or production cloud service is deployed. See AUTH.md, API.md and JOBS.md.

## Boundaries

Next.js presentation and versioned API routes call authenticated application services. Supabase Auth supplies identity; RLS enforces tenant ownership. Module registry delegates to shared orchestration and integration adapters. Telegram commands call the same services, never duplicate module logic. Email is a delivery channel of the same product.

## Cloud execution and data flow

Supabase Cron is the proposed frequent cloud clock. The SQL scheduler atomically enqueues due module runs and advances their next-run timestamps. PostgreSQL job rows are durable state. The optional supabase/cron.sql activation invokes an authenticated bounded Vercel dispatcher; Vercel daily cron may provide a secondary sweep, not the queue. All triggers work without user devices. Supabase project availability and invocation quotas constrain reliability; there is no free-tier SLA promise.

Worker claims use FOR UPDATE SKIP LOCKED, priority and due time, increment attempts and assign expiring leases with unique tokens. Completion must match lease token; stale workers cannot commit results. Bounded handlers use AbortSignal, deadlines and concurrency limits. Reapers reclaim expired leases; exponential backoff includes jitter; provider-specific Retry-After handling remains pending. Attempts exhausted become dead letters. Authorized manual retry creates a new attempt linked to the original job, retaining history and dedupe identity.

The worker now commits bounded module results, typed domain events and pending consumer receipts atomically under the job lease. A consumer transaction atomically creates alert/source links/channel outbox rows and its completed receipt. Independent channel outbox deliveries now apply global/module preferences, verified recipients, quiet hours and frozen digest policy. Provider acceptance is distinct from delivered status. Telegram linking is authenticated and update-deduplicated; longer command jobs and synchronized acknowledgements remain planned.

## Planned storage

Relational ownership, module settings, monitored resources, jobs, runs, artifacts, alerts, deliveries, linking tokens, integration credentials, AI usage and audit history. Use object storage only for large artifacts. Essential production state never lives on local disk. Secrets use server environment or managed encrypted vault with rotation.

## Observability

Structured logs with correlation job/event IDs and sanitized errors, database execution history, delivery states and health endpoint. Alert on stale dispatcher, oldest due job, repeated dead letters and quota exhaustion. Retention and archival must be configured before continuous uptime checks.

## Additive six-system consolidation (planned)

See [CONSOLIDATION.md](CONSOLIDATION.md) for reviewed code/state/debt, [PRODUCT-SYSTEMS.md](PRODUCT-SYSTEMS.md) for all six systems and original module mapping, and [INTELLIGENCE-SERVICES.md](INTELLIGENCE-SERVICES.md) for shared services/events. Existing routes, eleven module IDs, queue, auth and migrations remain intact. No source/schema rewrite is required for product grouping.

Domains own rules; integrations own provider access; schedulable modules use existing jobs; shared context/evidence/ranking/AI/workflow/reporting services coordinate domains. Product systems are not microservices. One GitHub service serves Innovation discovery and Operations monitoring. Future domain-event outbox/consumer receipts are distinct from user-facing notification events, but reuse the same durable queue. Result/event/alert commit must be lease-fenced and atomic before real cross-system effects.

Personal development memory belongs to shared Personal Context, with Growth interpreting assessment evidence. It stores user-approved outcomes, struggles, explored technologies, project/opportunity progress, goals and scoped demonstrated skills, not inferred mastery from chat/reading. All interfaces use one owner-isolated profile. Inspect/correct/export/delete/consent controls and evidence freshness are first-slice requirements. No external memory provider or vector database is introduced. See [PERSONAL-MEMORY.md](PERSONAL-MEMORY.md).

## Implemented personal context slice

Manual personal context now has strict domain schemas, canonical preference defaults, owner memory/evidence/skill APIs and private transactional SQL mutations. See PERSONAL-MEMORY.md and MEMORY-API.md. The five new relations reuse Supabase identity/RLS, audit and rate limiting; original modules/jobs are untouched. Owner epochs fence stale writes/deletion/revocation and coherent export. There are no new local/cloud workers, cache/vector services or paid dependencies. The existing dispatcher cannot write memory; recommendation/domain-event/channel consumers remain pending.

## Implemented event/outbox coordination

See EVENTS-OUTBOX.md for transaction boundaries, explicit finding/consumer contracts, dedupe keys, leases/retry/recovery, current APIs and limits. The existing cloud dispatcher now prepares all queues and rotates module, event and channel stages within its deadline. No new scheduler/service or live provider binding. The private completion helper also backs legacy finish_job, preventing an unfenced success path. Current operational events do not ingest or copy personal memory; consent/epoch/deletion integration remains mandatory before adding those event types.

## Global notification policy

Website alert creation remains independent of external channels. A separate owner policy and verified destination registry gate the transactional outbox; quiet hours and digest timing are PostgreSQL/IANA calculations, independent of browsers. The same cloud claim worker builds <=10-item frozen batches and leases their own envelopes. Shared typed authorization returns send/defer/block/suppress immediately before provider access, binds recipient revision and preserves independent channel outcomes. Telegram webhook currently handles secure account linking only; arbitrary chat IDs/addresses are never accepted from owner APIs. See NOTIFICATION-POLICY.md for locks, retries and honest deployment limits.

Transport boundary: native-fetch Telegram and replaceable Resend classes are implemented but not registered with the cloud dispatcher. They use fixed endpoints, bounded responses/deadlines and sanitized error classifications. Unknown acceptance blocks rather than automatically resending. Production registration still requires a durable request/idempotency-window journal, quota reservations, hosted verification and real channel tests; these are not inferred from credentials. No visual/template UI work was started.

## First website and Briefing slice — 2026-12-24

Root now renders the workspace; only Briefing has a manual-source handler registered in the existing dispatcher. Owner resources/APIs, bounded deterministic results, native dialog forms, responsive navigation, history and module library are implemented. No migration or provider activation. HTML CSP now uses per-request script nonces; API/Auth CSP stays default-deny. Deployment/auth/dispatcher and real channels are still pending. See [BRIEFING-WEBSITE.md](BRIEFING-WEBSITE.md) for behavior, verification, dependencies and limits.

## Approved Orbit website

User selected Orbit as the actual interface. The root uses open layout, large typography, asymmetric tiles and floating Today/Focus/Modules/History/Preferences navigation. Existing owner API/session/queue contracts retained; no schema/grant/provider changes. Prototype route/data/picker removed. Production cloud/Auth/dispatcher/delivery setup remains pending. See [UI-DIRECTIONS.md](UI-DIRECTIONS.md) and DESIGN.md.

## Appearance refinement

Orbit now supports System-default Light/Dark appearance, browser-local override, same-origin tab/device synchronization and nonce-authorized pre-paint setup. Apple-inspired controls/materials retain reduced-motion/transparency/contrast fallbacks. Existing backend/session/RLS/job/channel contracts unchanged; production setup remains separate. No new env/dependency/migration. See [APPEARANCE.md](APPEARANCE.md) for semantics, reference attribution and exact test coverage.
