# Durable jobs and cloud dispatch

## Implemented lifecycle

`0002_auth_and_jobs.sql` adds owner RPCs for validated configuration, idempotent manual enqueue and manual retry; service-only RPCs perform scheduling, lease claims, completion and recovery. All functions set empty search_path, qualify tables, revoke default PUBLIC execution and explicitly grant the appropriate role. User RPCs derive auth.uid(); no supplied owner ID is trusted.

Jobs store immutable config_snapshot/config_version, an effect_key, attempt count, priority, due timestamp, lease token and expiry. Execution history records each claim and terminal outcome. Requests with the same owner/module/idempotency key resolve to one job; retries retain effect_key for downstream effect/event deduplication. Manual retry creates one linked child for each dead/blocked/cancelled job and preserves the parent's history. Retry the child for another deliberate retry. Already-succeeded/running/queued jobs are not manually retryable.

`enqueue_due_jobs` locks due configs with SKIP LOCKED and advances next_run_at atomically. Missed intervals coalesce to one current run rather than replaying every missed slot. Config schedules are relative intervals (minimum 5 minutes), not calendar/time-of-day schedules; timeZone is validated metadata. Notification-only config changes preserve the next scheduled time. Disabling cancels queued work; workers recheck enabled before executing. A handler already running may finish during disable; this is not immediate cancellation of external effects.

`claim_jobs` uses FOR UPDATE SKIP LOCKED, priority DESC then available_at/id, increments attempts, creates history and assigns a fresh UUID lease. `finish_job` must match current token, running state and unexpired lease, including rechecking expiry after obtaining lock. Duplicate/stale completion returns false. Errors requeue with exponential jitter (0.5-1 seconds first retry, capped at one hour) until max_attempts, then dead-letter state. `reap_expired_jobs` closes orphaned history and requeues or dead-letters. Setup-required is terminal blocked, not success or endless retry; disabled is cancelled.

`processNextJob` uses an 8-second handler deadline and AbortSignal, sanitizes failures, and completes once. All eleven modules currently have no real adapter handler, so enabled jobs become blocked/setup-required. Integrations must honor cancellation and effect_key, use bounded requests and commit database effects only via lease-fenced transactions. Cancellation cannot undo an external provider side effect; idempotency and reconciliation remain necessary. Notification outbox/effect persistence is not yet implemented; add atomic fenced result/event writes before enabling real effectful handlers.

## Dispatcher

`POST /api/internal/dispatch` requires exact constant-time-compared Bearer CRON_SECRET. No cookie/user auth or GET trigger. A bounded Vercel Node Function reaps up to 50 jobs, schedules up to 50 due configs, then claims one job at a time (at most 3) with 60-second leases. Each database HTTP request is bounded to 5 seconds; handler 8 seconds. A 45-second loop budget leaves 23 seconds before starting another job for claim/config/handler/completion. Function maxDuration is 60 seconds. Overlapping dispatches are safe at the job level; multi-session lock behavior still requires live Postgres verification. No browser, polling laptop process or local cron participates in production.

## Activate in cloud only after live verification

Deploy runtime with server environment, apply/test migrations in Supabase, enable Cron/pg_net/Vault, configure Vault secrets and explicitly run `supabase/cron.sql`. Its one-minute wakeup calls the deployed HTTPS endpoint with a secret; there is no production trigger until activated. No Vercel cron is registered, because Hobby daily limits cannot drive these checks. The sample does not configure Cloudflare or paid services. Confirm current function duration/invocation and Supabase quotas before activation. Up to 1,440 dispatch wakeups/day may exceed a free project's available compute/invocations; slower scheduling or smaller workload may be necessary. Process capacity is bounded and backlog can grow; observe oldest due jobs and raise capacity only within verified quotas.

Check both cron.job_run_details and pg_net HTTP results; SQL scheduling success does not prove remote delivery. Alert on stale job completions/expired leases/dead letters through independent cloud monitoring. No dispatcher heartbeat monitor is provisioned yet. Supabase inactivity pause/free-tier outages can stop all schedules.

## Tests and remaining limits

In-memory PGlite runs both migrations and tests RLS, role grants, due-slot dedupe, snapshots, successive claims, lease fencing/expiry, reaping, dead letters, manual retry identity, disable behavior and rate limits. It is a single embedded PostgreSQL instance, not a cloud deployment or proof of concurrent multi-session locks. Production requires a disposable Supabase test project and two independent sessions testing SKIP LOCKED, simultaneous retries and disable/enqueue races. Query plans/load tests, quotas, live scheduling, durable result/outbox transactions, provider Retry-After and real handlers remain pending.

Rollback: unschedule cloud dispatch first, pause external delivery, revert compatible application build. Keep jobs and history. 0002 revokes direct authenticated config writes; an older app using direct writes will fail closed. Do not remove leases/effect keys or relax grants to restore compatibility.
