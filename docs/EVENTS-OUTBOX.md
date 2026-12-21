# Domain events and transactional notification outbox

Status: implemented and locally tested backend. No UI, hosted Supabase project, cloud trigger activation or real provider adapter. All original modules remain registered; default module execution still reports setup_required because source integrations are absent. No production observations or delivery success is fabricated.

## Atomic boundaries and leases

A successful module handler returns summary plus optional data object and typed events. It must buffer database effects instead of writing domain state independently. The worker validates/bounds outputs and calls complete_job once. The producer transaction locks current module configuration before its job, verifies status/token/expiry, inserts immutable module_results, domain_events and one pending consumer receipt per event, then closes execution/job state. A disable committed before completion cancels the job and discards outputs. Non-success outcomes cannot carry effects.

The final state write includes the current lease predicate. If lease loss occurs during persistence, a subtransaction rolls back result/event/receipt writes and returns false. A malformed event or conflicting replay aborts the entire call, including already-inserted earlier events and completion state. Failed requests leave a recoverable running lease; the existing reaper/backoff/attempt cap handles crashes or ambiguous database responses. Do not claim committed success after an RPC error; inspect/reconcile job state. Legacy finish_job is an invoker wrapper around the same completion logic with empty effects; its private state helper is not executable by API roles.

The event outbox is durable at producer commit; notifications are intentionally materialized asynchronously. A second, separately lease-fenced transaction consumes the event and atomically creates/links the user alert, channel delivery rows and consumer completion. There is no non-durable publish-after-commit gap. These are two local database transactions, not one distributed transaction or network call inside SQL.

## Typed contract and deduplication

Current allowlist has exactly module.finding schema version 1:

```json
{
  "key": "site-down",
  "type": "module.finding",
  "version": 1,
  "correlationKey": "operations:uptime:site-123:incident-7",
  "payload": {
    "subject": "Website unavailable",
    "details": "The HTTP check failed at the observed time.",
    "severity": "high",
    "notify": true
  }
}
```

This is an operational finding, not an instruction or arbitrary action. No userId, handler name, executable command, channel override or imported instruction is accepted. Owner/module/result lineage comes from the leased job. notify:false remains an internal event; the notification-center consumer records success without creating an alert.

Output bounds: data object max 20 keys (1–80 characters each), max 8 KiB; max 10 events per completion and 32 KiB event batch; event subject 200 characters and details 2,000, both nonblank. Keys/correlation keys are 1–128 safe identifier characters. Both TypeScript and SQL validate. JSON remains untrusted data; no eval, dynamic SQL or AI-directed side effects.

module_results uniqueness is (owner,module,effect_key); domain event uniqueness is (owner,result,event_key); receipt uniqueness is (owner,event,consumer,version). Equivalent producer replays preserve the original rows and receipt state. Reusing an effect identity with changed data, event keys or payload raises effect_conflict, never overwrites committed evidence. Use a new intentional business-operation idempotency key for a changed action. Imported source IDs are not authorization.

Consumer registry currently contains notification-center version 1, implemented as a bounded database transaction. New event types/consumers require explicit schema/handler/grant migrations and tests. Consumer processing does not emit more events or trigger consequential actions, preventing accidental fan-out loops in this slice. Learning/applications/security-remediation consumers are not implemented.

## One alert, independent channels

Alerts are unique per owner and domain:correlationKey. Choose a namespaced resource/incident/version key; do not group unrelated findings under a constant. Distinct events in a connected workflow link to one alert through owner-safe notification_event_sources. The first alert title/body/severity remains canonical; later sources are linked without rewriting already-sent messages. Escalation/incident-version semantics need an explicit new correlation key/policy; no automatic escalation or generic digest coalescing yet.

The consumer uses current source-module enable/channel settings, not the job snapshot. It creates at most one delivery row per (alert,channel). A later source may authorize a missing channel, but that delivery sends **only its authorizing source's content**. It never includes another correlated module's content when that module disabled that channel. The website alert links all owned sources; channel payloads remain source-scoped. Correlation alone cannot authorize a send.

Delivery IDs and idempotency keys stay stable across retries. Telegram succeeding cannot reset or resend while email retries. Channel preferences are rechecked on claim and immediately before provider.send. Pending disabled work is suppressed, and terminal suppression does not replay automatically on re-enable. A send already in flight can finish after settings change; no database can atomically revoke an external network request already accepted.

NotificationProvider outcomes now distinguish accepted from delivered. Accepted requires a provider message ID; it does not prove recipient delivery. Provider-specific delivery/bounce webhook verification remains pending. No configured adapter exists in the runtime map: claimed enabled deliveries become blocked/provider_not_configured with attempt history. A provider mapped to the wrong channel is blocked before sending. No bot token/email key alone activates delivery.

## Retry, recovery and manual controls

Consumers and deliveries claim due work with SKIP LOCKED, fresh UUID leases, per-attempt rows and bounded attempt counts. Due/expiry index scans use a stable timestamp cutoff; final writes use current clock time and token predicates. Expired leases close history as timed_out and requeue with the shared SQL exponential-jitter policy, or become dead (consumer)/failed (delivery) when exhausted. Domain consumer exceptions are retried via failed finalization when possible; otherwise expiry recovery remains authoritative.

Provider transient failure/timeout becomes failed attempt plus pending next attempt. Retry delay is max(shared backoff, bounded Retry-After), supporting up to 86,400 seconds. Permanent failures stay failed; missing/mismatched providers stay blocked. Unknown error bodies are not persisted: only controlled error codes. A provider idempotency key is passed on every send, but providers have different guarantees/windows. External acceptance with a lost response or an adapter ignoring cancellation can still cause ambiguity/duplicates. Real adapters must implement reconciliation and document idempotency limits before activation; exactly-once external delivery is not claimed.

Owner retry is available for dead consumers and failed/blocked deliveries only. It preserves row identity, history and delivery key, grants up to five more attempts and caps total attempts at 20. Accepted/delivered/pending/running/suppressed work is not manually replayed. Retry does not enable a module, override preferences or bypass setup. Authenticated retries are owner-bound, rate-limited and audited without private content. Other users see not_found; stale retry requests cannot create duplicate rows.

## Dispatcher and cloud independence

The existing authenticated POST /api/internal/dispatch now calls prepare_dispatch (bounded scheduler and all three reapers) once, then rotates module/event/delivery stages. No new cron service, laptop polling, browser session or paid queue. Each stage runs at most twice per request, one lease at a time. The starting stage rotates by UTC minute to prevent a consistently slow queue starving others.

The request has a 45-second soft deadline and 60-second Vercel maximum. Budget before starting: module 23 seconds (5 claim + 5 enabled-check + 8 handler + 5 completion), consumer 15 (claim/success/failure fallback), delivery 20 (claim/authorization/5-second provider deadline/completion). All database HTTP calls retain the 5-second bound. Counts report finalized attempts, not business/provider success. Slow or heavy workloads can build backlog; this bounded free-first dispatcher is not a throughput/SLA promise. Verify live invocation/compute quotas before activating the existing optional Supabase Cron script.

## Persistence and API ownership

New tables: module_results, domain_events, domain_event_consumptions, domain_event_attempts, notification_event_sources and notification_delivery_attempts. Existing notification_deliveries adds source-event identity, stable idempotency key, lease and retry budget. All exposed tables enable owner RLS with explicit SELECT grants; direct mutation is revoked from anon/authenticated/service_role. Workers mutate only through explicitly granted invoker wrappers backed by private fixed-search-path implementations; owner retry functions additionally require auth.uid. Worker functions are service-only and derive tenant from leased rows. Existing personal-memory grants remain unchanged; schema usage does not permit memory writes.

Inspect APIs (verified session, no-store): GET /api/v1/module-results, /domain-events, /domain-events/:id, /domain-events/:id/consumers, /domain-consumptions/:id, /notifications, /notifications/:id, /notifications/:id/sources and /notification-deliveries/:id. Collections use existing timestamp/UUID cursors, default 25/max 100. Source links use ascending UUID cursor. Alert detail includes up to 100 source IDs and two channel rows; follow its sources endpoint for full pagination. Attempts are bounded to 20. POST /domain-consumptions/:id/retry and /notification-deliveries/:id/retry require verified session and exact Origin. No public publish/complete/send API exists.

## Memory, retention and live verification limits

Do not put personal-memory bodies or skill summaries into these operational event/result payloads. No personal-context consumer/importer is registered, and memory mutation still uses its own consent/epoch locks. Adding memory-derived events requires purpose-scoped IDs/epoch/consent plus deletion/revocation cleanup across results/events/alerts; this slice does not implement that privacy lifecycle. The generic data object is not permission to bypass it.

No retention job runs yet. Source job deletion cascades to results/events/receipts/source-linked deliveries. Keep job identities and effects until all related delivery/history retention and retry windows are satisfied; do not implement a 30-day job purge that silently removes a longer outbox history. Archive related data atomically and keep dedupe tombstones as required before adding cleanup. Account deletion follows owner FK cascades. Existing legacy sending rows without leases are migrated to blocked/legacy_delivery_uncertain for reconciliation; accepted/delivered rows are preserved, never blindly resent.

PGlite tests cover rollback after a later invalid event, expired/superseded leases, final-write lease loss via test triggers, equivalent/conflicting replay, consumer retries/dead letters/manual retry, alert aggregation, channel-source isolation, partial success, Retry-After, delivery lease recovery, preference suppression and real SQL/RLS/grants/FKs. Worker tests cover output validation, missing/mismatched providers, authorization, idempotency propagation, sanitized outages/timeouts and dispatch fairness. HTTP smoke checks cover access/Origin boundaries. Global quiet/digest/destination policy is implemented; native-role hosted RLS and advisors now pass with documented remediation (HOSTED-RESULTS.md). Authenticated PostgREST, independent-session concurrency, live provider delivery, quota enforcement and monitoring remain pending.

Supabase PostgREST clients explicitly disable SDK automatic read retries and set a 5-second request timeout, in addition to bounded fetch. This prevents Retry-After sleeps from exceeding serverless/lease budgets; durable jobs/outbox own retry timing. User APIs fail safely instead of silently waiting/replaying. A mocked SDK 503/Retry-After test verifies one request. Auth session behavior still uses the established Supabase SSR library.

## Global policy extension

20261220064633_notification_policy.sql adds global opt-in, verified recipients, quiet hours and bounded frozen digests; see [NOTIFICATION-POLICY.md](NOTIFICATION-POLICY.md). claim applies policy before leasing, check_notification_delivery returns send/defer/block/suppress and marks provider authorization, and finish supports deferred. attempts now counts leases; send_attempts owns provider budgets. Digest envelopes have event_id null/digest_id set; member deliveries reference a batch through notification_digest_items, cannot independently retry and inherit successful channel acceptance atomically. No fake website alert or provider success. Existing claim/finish public signatures remain compatible, but claim payloads include verified destination and nullable alert/digest IDs. Worker adapters must use the new structured authorization and destination contract.

Unknown provider exceptions after starting a request, network/deadline failures and malformed receipts now block as delivery_uncertain. Explicit safe rate limits still retry; failures before request start retain internal retry. The later uncertain-delivery guard rejects owner retries of current/legacy ambiguous acceptance. Transports remain unregistered until durable provider journaling can reconcile acceptance across a lost completion, particularly Telegram's non-idempotent send API.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.
