# Architecture

## Status

Next.js 16 App Router API runtime, Supabase SSR authentication, configuration/history endpoints and PostgreSQL durable-job lifecycle implemented and locally tested. No visual UI or production cloud service is deployed. See AUTH.md, API.md and JOBS.md.

## Boundaries

Next.js presentation and versioned API routes call authenticated application services. Supabase Auth supplies identity; RLS enforces tenant ownership. Module registry delegates to shared orchestration and integration adapters. Telegram commands call the same services, never duplicate module logic. Email is a delivery channel of the same product.

## Cloud execution and data flow

Supabase Cron is the proposed frequent cloud clock. The SQL scheduler atomically enqueues due module runs and advances their next-run timestamps. PostgreSQL job rows are durable state. The optional supabase/cron.sql activation invokes an authenticated bounded Vercel dispatcher; Vercel daily cron may provide a secondary sweep, not the queue. All triggers work without user devices. Supabase project availability and invocation quotas constrain reliability; there is no free-tier SLA promise.

Worker claims use FOR UPDATE SKIP LOCKED, priority and due time, increment attempts and assign expiring leases with unique tokens. Completion must match lease token; stale workers cannot commit results. Bounded handlers use AbortSignal, deadlines and concurrency limits. Reapers reclaim expired leases; exponential backoff includes jitter and provider Retry-After. Attempts exhausted become dead letters. Authorized manual retry creates a new attempt linked to the original job, retaining history and dedupe identity.

Next integration milestone must persist execution artifacts and notification event/outbox in one lease-fenced transaction; the current worker only records job/attempt completion. Independent per-channel deliveries apply preference, quiet-hour and digest policy. Provider acceptance is distinct from delivered status. Webhook updates are authenticated and deduplicated before queueing work. Acknowledgements update shared alert rows for both interfaces.

## Planned storage

Relational ownership, module settings, monitored resources, jobs, runs, artifacts, alerts, deliveries, linking tokens, integration credentials, AI usage and audit history. Use object storage only for large artifacts. Essential production state never lives on local disk. Secrets use server environment or managed encrypted vault with rotation.

## Observability

Structured logs with correlation job/event IDs and sanitized errors, database execution history, delivery states and health endpoint. Alert on stale dispatcher, oldest due job, repeated dead letters and quota exhaustion. Retention and archival must be configured before continuous uptime checks.
