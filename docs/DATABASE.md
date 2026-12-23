# Database

## Schema and migration status

`0001_foundation.sql` and `0002_auth_and_jobs.sql` execute successfully in PGlite tests. They have not been applied to a cloud database. Auth users own module configurations; configs own jobs and resources. Jobs own execution history; notification events own channel deliveries. Module IDs are seeded for all eleven modules. Composite owner foreign keys prevent cross-tenant relationships even for service writes.

RLS: authenticated owners read their rows; resources allow direct owner changes; 0002 revokes direct config writes in favor of a validated owner RPC. Jobs, executions, events, deliveries and audit are server-write only. Service-role credentials bypass RLS and must never reach clients. 0002 implements enqueue, due scheduling, claims, lease completion, expiry reaping, manual retry and durable rate limits. Secure Telegram linking is implemented by the later notification-policy migration; live bot setup remains pending. No cloud schedule is activated by migrations.

## Durable lifecycle migration

0002 adds immutable config_snapshot/config_version, effect_key and same-tenant/module parent-job linkage, blocked setup state and cancelled execution state. A partial unique parent_job_id index makes manual retry idempotent. API rate limits have a primary hashed/scope key and expires_at index; a bounded scheduler cleanup removes old buckets. Owner RPCs use auth.uid(); service-only functions use explicit role grants and empty search_path. See JOBS.md for function signatures and state transitions. 0001 remains unchanged from the prior commit.

## Access paths and indexes

Config dashboard: primary key (user_id,module_id); scheduler: partial index next_run_at where enabled. Jobs: unique owner/idempotency key, partial priority DESC / available_at / id queue claim index, running lease expiry index for reaper; owner/created_at/id index supports keyset history. Execution history uses owner/module/started_at/id. Resources use owner/module and unique external source key. Events use owner/dedupe key and owner/created_at/id. Deliveries use event/channel uniqueness and pending next_attempt_at index. Every tenant-scoped foreign key begins with owner or has a supporting composite index. Avoid standalone booleans and indexing JSON wholesale.

Use keyset pagination, never unbounded histories. Queue claim index trades strict available-at ordering for priority; verify actual plans with EXPLAIN (ANALYZE, BUFFERS) on realistic mixed-status data before tuning. Retain detailed runs 30 days initially, deliveries 90 days; archive/aggregate before deletion and preserve dedupe tombstones through maximum retry windows. Retention jobs are not implemented.

## Migration procedure

Create disposable cloud Supabase project; run migrations through Supabase migration tooling or SQL editor with tracked versions. Test anonymous denial, owner access, cross-tenant reads/writes, composite FK failures, queue concurrency, rollback and query plans. Back up before production changes. Prefer additive expand/contract changes; roll forward fixes. Actual PostgreSQL SQL/RLS runs in PGlite tests with simulated Supabase auth roles and uid. No live Supabase check or independent-session concurrency test has run.

Pending schema: integration secret references, subscription/price/uptime/domain records, AI budget reservations and token usage. Channel preferences/quiet hours, verified recipients, linking codes and update dedupe now exist in the notification-policy migration. Add these before implementing their workflows.

## Consolidation migration proposal (no new migration yet)

During the earlier follow-on Phase 0 no project existed. A free disposable Mumbai project is now migrated and native-role verified; see HOSTED-RESULTS.md. Keep 0001/0002 unchanged. Reuse users/auth ownership, resource identity, job/execution history, audit and notification tables; do not copy them per product system. General domain events need a distinct coordination outbox/consumer receipt model because user alerts are not the entire event stream.

Add versioned system/user preferences and the minimum context/evidence/skill records only with their first tested backend flow. Preserve supplied preferences from PRODUCT-SYSTEMS.md and existing saved fields during idempotent backfills. Personal memory references canonical projects/opportunities instead of duplicating their full records. Physical table names/DDL remain to be designed; conceptual entities in PERSONAL-MEMORY.md are not existing schema.

Query-led index candidates for that slice: owner + skill/scope uniqueness for profile lookup; owner + observed_at/id for paginated memory; owner + evidence source/external ID for dedupe; owner + review_due_at partial active index for reassessment; same-owner composite foreign keys on all evidence links. Add only indexes used by implemented queries; no blanket JSON/vector indexes. New domain-event consumers need owner/event/consumer/version uniqueness. Include correction/deletion and consent-revocation invalidation of projections/jobs in migration and RLS tests.

## Personal context migration (implemented, not cloud-applied)

CLI-created migration `20261219203147_personal_memory.sql` adds five owner relations and an invoker-security skill-profile view. The filename timestamp is CLI-generated UTC, while session/user-facing dates use Asia/Kolkata. 0001/0002 remain unchanged.

personal_preferences has user PK, optimistic version, monotonic epoch, constrained career/shopping updates, separate collection/personalization consent and timestamps. personal_evidence stores manual provenance/type/assistance/state/freshness with a fixed user_reported label. personal_memory_records stores six fact kinds and separate activity; personal_memory_evidence uses real same-owner composite FKs. personal_skill_claims stores scoped level/basis/rubric/assessment evidence with user-only assessor. Its trigger rejects unsupported demonstration. Evidence updates invalidate dependent claims; evidence deletion cascades claims/links. personal_skill_profile uses security_invoker=true and computes freshness on reads, not a persisted/cache projection.

All five tables enable RLS with cached auth.uid owner predicates. Explicit grants strip inherited Supabase anon/authenticated/service-role defaults. Authenticated users have SELECT only; service-role workers have no access to the new memory tables/functions. Public invoker RPC wrappers call fixed-search-path app_private definer implementations with explicit auth.uid ownership checks; only those implementations have the privileges needed for atomic profile locks/content updates. Helpers/triggers have no direct API-role execution grant. Keep app_private outside the exposed Data API schemas; even if exposed accidentally, allowed entrypoints still check caller ownership.

Every mutation locks one owner profile, checks expected epoch/version and advances epoch. Preference updates use optimistic preference version, preserving nested unmodified choices. Reset retains minimum control metadata to prevent replay. Export pages take the same lock and require a consistent epoch across continuations/collections. SQL validation/constraints protect direct RPC callers, not just TypeScript clients. Audit stores action/subject IDs without raw body history.

Indexes follow concrete access paths: (user_id,created_at DESC,id DESC) supports each growing collection/export; (user_id,id) PKs cover owner lookup/FKs; unique (user_id,skill_key,scope) covers exact skill retrieval; partial skill evidence index and reverse record-evidence index support correction/deletion cascades. No index on notes/JSON, no unneeded boolean indexes, vector index or autonomous retention jobs. Manual content is retained until corrected/deleted; old bodies are not archived. Review scheduling/indexing will be added with an actual scheduler consumer.

PGlite tests apply **all** migrations before queue and memory suites, validating RLS, view/function privileges, composite references, snapshots, skills, consent, deletion and coherent export. Hosted native-role checks now also pass across 22 populated owner tables and the invoker skill view; advisors completed with owner-RPC warnings remediated. Authenticated PostgREST/PKCE and independent-session concurrency remain separate unverified boundaries. See HOSTED-RESULTS.md for exact scope and cleanup.

## Domain event/outbox migration

CLI-created 20261219205803_domain_events_outbox.sql adds module_results, domain_events, domain_event_consumptions, domain_event_attempts, notification_event_sources and notification_delivery_attempts; augments existing deliveries with leases, source event, stable key and budget; and routes legacy finish_job through private fenced completion. Earlier migrations are unchanged. Old sending rows with unknown outcome are blocked for reconciliation; existing acceptance is preserved.

Owner/module/effect, owner/result/event-key, owner/event/consumer/version and alert/channel uniqueness enforce independent dedupe boundaries. Same-owner (and result module) FKs prevent cross-tenant source/outbox relationships. Exposed tables have RLS plus explicit SELECT-only API grants; service mutations are restricted to named RPCs with empty search_path/private implementations. Ordinary users cannot publish findings, complete leases or mutate outbox status. Retry wrappers derive auth.uid and audit IDs only. Personal-memory grants remain unchanged.

Index paths: module results and events use owner/created_at/id history indexes; canonical results use owner/module/effect uniqueness; events use owner/result/event-key uniqueness; queue due and expiry scans use partial pending/running indexes with a stable time cutoff; receipt uniqueness and owner/attempt FK indexes support detail/history/cascade; source links have forward/reverse owner indexes; deliveries add source FK/lease expiry indexes. No payload JSON or status-only full index. Actual hosted load/query-plan verification remains pending. Source job retention now needs coordination with event/outbox retention; the earlier 30-day detailed-run goal cannot be implemented as an independent cascade job purge.

Both producer completion and event consumption use subtransaction rollback on final lease loss; final conditional state writes check current token/status/expiry. Delivery state/history also commits under a live lease. PGlite regression tests execute all migrations and simulate late revocation with test triggers; these are functional SQL/RLS tests, not independent-session SKIP LOCKED or hosted advisor proofs. See EVENTS-OUTBOX.md for exact schemas/state flow and remaining setup.

## Notification policy migration

20261220064633_notification_policy.sql adds owner-RLS notification_preferences (monotonic version/settings), notification_destinations (verified address/revision tombstones), notification_digests (frozen bounded content/policy/recipient) and notification_digest_items (unique member delivery, ordered <=10). Private RLS token/update tables support hashed expiring single-use Telegram linking without API role reads. No personal memory/preference table is rewritten.

All writes use private fixed-search-path definer implementations behind explicit invoker wrappers; owner functions derive auth.uid. Direct DML is revoked for every API role. Even service-role direct reads of new recipient/policy/digest tables are revoked; narrow service RPCs expose only claimed verified recipients. Composite owner FKs enforce recipient/batch/member ownership. API roles cannot forge verification or membership.

Destination (owner,channel), unique verified (channel,address), batch envelope uniqueness and unique member delivery enforce lookup/dedupe paths. New (owner,created_at desc,id desc) digest index and (owner,delivery,started_at desc,id desc) attempt index support cursors. Reverse owner/destination and owner/batch indexes support FK joins; existing partial pending/expiry indexes remain the execution access paths. No settings JSON index: one PK lookup per owner. Send/failure counters add writes but avoid indexing every policy field. Inspect real hosted EXPLAIN plans/backlog before adding indexes.

Digest envelopes permit event_id null only when digest_id is present; members retain their original event/source identity. Member deletion removes membership; frozen-count mismatch blocks any subsequent send. Coordinated retention must erase/archive frozen text and dedupe evidence together. Source deletion is not permission to send stale frozen content. Apply all migrations in order to a disposable cloud project first; no old migration is edited and no hosted database has been migrated.

## Uncertain external acceptance retry guard

20261220122948_uncertain_delivery_retry_guard.sql replaces only the private owner retry implementation, preserving the invoker wrapper and existing explicit grants. delivery_uncertain/legacy_delivery_uncertain blocked sends require reconciliation and cannot be blindly retried by owners. Ordinary setup failures remain retryable. No new tables, indexes, role grants or private memory access. SQL tests apply all ordered migrations and verify retry denial under the owner role. Read-only deployed catalog inspection lives in supabase/verification/security.sql; the guarded hosted Auth/PostgREST runner is documented in HOSTED-VERIFICATION.md. No hosted result is claimed.

## Hosted hardening and index review

20261220125127_hosted_owner_rpc_hardening.sql moves original save_module_config/enqueue_module_job/retry_module_job implementations into app_private and restores public invoker wrappers with identical signatures, returns and owner-only grants. Owner checks/rates/locks are unchanged. Locally tested before hosted application; warnings cleared afterward. All seven remote history versions now match repository filenames; only MCP history identifiers were reconciled, never old migration content.

Hosted exact-composite-FK informational suggestions do not justify blind indexing. domain_events already has (owner,result,event_key) uniqueness with <=10 effects per result; executions uses (owner,job) with bounded attempts; jobs.parent_job_id and delivery.digest_id each have a global unique partial index, selecting at most one child/envelope despite omitted owner/module index columns. Catalog IDs are stable and not ordinarily deleted, so a module_configs module-only FK index has no current query path. notification_digests uses its owner history prefix; destination unlink is a tombstone, not physical per-destination deletion. Revisit its full (owner,destination) index when per-destination reconciliation/retention queries exist and measure plans at scale. Preserve queue/history indexes despite fresh unused-index stats. These are documented performance tradeoffs, not claims of hosted load benchmarking.

## Concurrent verification limits

User-JWT owner API isolation and simultaneous expected-version writes now pass. Native database-role RLS remains verified. The earlier connector attempt did not observe overlap and was not a pass. The subsequent CLI runner verified all four queue/version/lease/disable pairs with distinct live connections, explicit marker/PID evidence, isolated fixture owners and cleanup. See HOSTED-QUEUE-RACES.md. See HOSTED-AUTH-CONCURRENCY.md; no schema or grants changed for these tests.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.

## Manual Briefing inputs

First website slice reuses resources and its existing owner CRUD RLS/composite module-config FK; no migration/grant added. Queries filter owner/module/source and cursor-order created_at/id. Existing unique(user_id,module_id,source,external_id) covers the filter prefix; bounded personal queries sort remaining candidates. No speculative GIN or extra index added. Profile representative larger tenants before adding a pagination index. Conditional updated_at prevents stale edits. Source deletion retains existing briefing snapshots; no memory payload/consent scope is added. See BRIEFING-WEBSITE.md.
