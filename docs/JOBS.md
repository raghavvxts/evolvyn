# Durable jobs and cloud dispatch

## Implemented lifecycle

`0002_auth_and_jobs.sql` adds owner RPCs for validated configuration, idempotent manual enqueue and manual retry; service-only RPCs perform scheduling, lease claims, completion and recovery. All functions set empty search_path, qualify tables, revoke default PUBLIC execution and explicitly grant the appropriate role. User RPCs derive auth.uid(); no supplied owner ID is trusted.

Jobs store immutable config_snapshot/config_version, an effect_key, attempt count, priority, due timestamp, lease token and expiry. Execution history records each claim and terminal outcome. Requests with the same owner/module/idempotency key resolve to one job; retries retain effect_key for downstream effect/event deduplication. Manual retry creates one linked child for each dead/blocked/cancelled job and preserves the parent's history. Retry the child for another deliberate retry. Already-succeeded/running/queued jobs are not manually retryable.

`enqueue_due_jobs` locks due configs with SKIP LOCKED and advances next_run_at atomically. Missed intervals coalesce to one current run rather than replaying every missed slot. Config schedules are relative intervals (minimum 5 minutes), not calendar/time-of-day schedules; timeZone is validated metadata. Notification-only config changes preserve the next scheduled time. Disabling cancels queued work; workers recheck enabled before executing. A handler already running may finish during disable; this is not immediate cancellation of external effects.

`claim_jobs` uses FOR UPDATE SKIP LOCKED, priority DESC then available_at/id, increments attempts, creates history and assigns a fresh UUID lease. `finish_job` must match current token, running state and unexpired lease, including rechecking expiry after obtaining lock. Duplicate/stale completion returns false. Errors requeue with exponential jitter (0.5-1 seconds first retry, capped at one hour) until max_attempts, then dead-letter state. `reap_expired_jobs` closes orphaned history and requeues or dead-letters. Setup-required is terminal blocked, not success or endless retry; disabled is cancelled.

`processNextJob` uses an 8-second handler deadline and AbortSignal, sanitizes failures, and completes once. All eleven modules currently have no real adapter handler, so enabled jobs become blocked/setup-required. Integrations must honor cancellation and effect_key, use bounded requests and commit database effects only via lease-fenced transactions. Cancellation cannot undo an external provider side effect; idempotency and reconciliation remain necessary. Atomic result/event/receipt completion and transactional alert/channel outbox are now implemented; handlers must use them. Real external source/provider adapters remain absent.

## Dispatcher

`POST /api/internal/dispatch` requires exact constant-time-compared Bearer CRON_SECRET. No cookie/user auth or GET trigger. A bounded Vercel Node Function prepares up to 25 rows per queue/scheduler pass and rotates module, event and delivery stages, at most twice each with 60-second leases. Each database HTTP request is bounded to 5 seconds; handler 8 seconds. A 45-second loop budget leaves 23 seconds before starting another job for claim/config/handler/completion. Function maxDuration is 60 seconds. Overlapping dispatches are safe at the job level; multi-session lock behavior still requires live Postgres verification. No browser, polling laptop process or local cron participates in production.

## Activate in cloud only after live verification

Deploy runtime with server environment, apply/test migrations in Supabase, enable Cron/pg_net/Vault, configure Vault secrets and explicitly run `supabase/cron.sql`. Its one-minute wakeup calls the deployed HTTPS endpoint with a secret; there is no production trigger until activated. No Vercel cron is registered, because Hobby daily limits cannot drive these checks. The sample does not configure Cloudflare or paid services. Confirm current function duration/invocation and Supabase quotas before activation. Up to 1,440 dispatch wakeups/day may exceed a free project's available compute/invocations; slower scheduling or smaller workload may be necessary. Process capacity is bounded and backlog can grow; observe oldest due jobs and raise capacity only within verified quotas.

Check both cron.job_run_details and pg_net HTTP results; SQL scheduling success does not prove remote delivery. Alert on stale job completions/expired leases/dead letters through independent cloud monitoring. No dispatcher heartbeat monitor is provisioned yet. Supabase inactivity pause/free-tier outages can stop all schedules.

## Tests and remaining limits

In-memory PGlite runs all ordered migrations and tests RLS, role grants, due-slot dedupe, snapshots, successive claims, lease fencing/expiry, reaping, dead letters, manual retry identity, disable behavior and rate limits. It is a single embedded PostgreSQL instance, not a cloud deployment or proof of concurrent multi-session locks. Production requires a disposable Supabase test project and two independent sessions testing SKIP LOCKED, simultaneous retries and disable/enqueue races. Query plans/load tests, quotas, live scheduling, real handlers and live deployment remain pending. Durable result/event/outbox transactions and bounded Retry-After now have local tests; see EVENTS-OUTBOX.md.

Rollback: unschedule cloud dispatch first, pause external delivery, revert compatible application build. Keep jobs and history. 0002 revokes direct authenticated config writes; an older app using direct writes will fail closed. Do not remove leases/effect keys or relax grants to restore compatibility.

Current dispatcher budgets and fairness supersede the earlier module-only loop: prepare_dispatch is one bounded SQL call, then module/event/delivery stages rotate by minute under the 45-second soft deadline. Internal response is {prepared,stages}, and finalized-attempt counts do not imply successful work/delivery. Legacy finish_job now delegates to complete_job with empty effects. See EVENTS-OUTBOX.md for 23/15/20-second stage bounds and transactional semantics. Never purge source job identities without preserving associated effects/deduplication/outbox history.

Supabase PostgREST clients explicitly disable SDK automatic read retries and set a 5-second request timeout, in addition to bounded fetch. This prevents Retry-After sleeps from exceeding serverless/lease budgets; durable jobs/outbox own retry timing. User APIs fail safely instead of silently waiting/replaying. A mocked SDK 503/Retry-After test verifies one request. Auth session behavior still uses the established Supabase SSR library.

Global notification policy now defers quiet/paused/digest waits before leasing where possible. Late waits close a deferred attempt without consuming send/failure budgets. send_attempts counts per-lease provider authorization; failure_attempts bounds failed/expired leases even when a provider was never reached. Each has the configured retry ceiling; owner retry can extend the ceiling up to twenty. Digest envelopes share the same leases/reaper and atomically propagate acceptance to members. See NOTIFICATION-POLICY.md.

## Hosted race evidence

The disposable CLI runner now verifies SKIP LOCKED exclusive claims on overlapping distinct backends, stale lease rejection after actual expiry/reap/reclaim, and module disable before buffered result completion. Same-version owner writes also serialize and reject stale state. Exact results, controlled expiry method and cleanup: HOSTED-QUEUE-RACES.md. These are not throughput/SLA or consumer/provider race results.
