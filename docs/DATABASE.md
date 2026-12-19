# Database

## Schema and migration status

`0001_foundation.sql` and `0002_auth_and_jobs.sql` execute successfully in PGlite tests. They have not been applied to a cloud database. Auth users own module configurations; configs own jobs and resources. Jobs own execution history; notification events own channel deliveries. Module IDs are seeded for all eleven modules. Composite owner foreign keys prevent cross-tenant relationships even for service writes.

RLS: authenticated owners read their rows; resources allow direct owner changes; 0002 revokes direct config writes in favor of a validated owner RPC. Jobs, executions, events, deliveries and audit are server-write only. Service-role credentials bypass RLS and must never reach clients. 0002 implements enqueue, due scheduling, claims, lease completion, expiry reaping, manual retry and durable rate limits. Telegram linking is pending. No cloud schedule is activated by migrations.

## Durable lifecycle migration

0002 adds immutable config_snapshot/config_version, effect_key and same-tenant/module parent-job linkage, blocked setup state and cancelled execution state. A partial unique parent_job_id index makes manual retry idempotent. API rate limits have a primary hashed/scope key and expires_at index; a bounded scheduler cleanup removes old buckets. Owner RPCs use auth.uid(); service-only functions use explicit role grants and empty search_path. See JOBS.md for function signatures and state transitions. 0001 remains unchanged from the prior commit.

## Access paths and indexes

Config dashboard: primary key (user_id,module_id); scheduler: partial index next_run_at where enabled. Jobs: unique owner/idempotency key, partial priority DESC / available_at / id queue claim index, running lease expiry index for reaper; owner/created_at/id index supports keyset history. Execution history uses owner/module/started_at/id. Resources use owner/module and unique external source key. Events use owner/dedupe key and owner/created_at/id. Deliveries use event/channel uniqueness and pending next_attempt_at index. Every tenant-scoped foreign key begins with owner or has a supporting composite index. Avoid standalone booleans and indexing JSON wholesale.

Use keyset pagination, never unbounded histories. Queue claim index trades strict available-at ordering for priority; verify actual plans with EXPLAIN (ANALYZE, BUFFERS) on realistic mixed-status data before tuning. Retain detailed runs 30 days initially, deliveries 90 days; archive/aggregate before deletion and preserve dedupe tombstones through maximum retry windows. Retention jobs are not implemented.

## Migration procedure

Create disposable cloud Supabase project; run migrations through Supabase migration tooling or SQL editor with tracked versions. Test anonymous denial, owner access, cross-tenant reads/writes, composite FK failures, queue concurrency, rollback and query plans. Back up before production changes. Prefer additive expand/contract changes; roll forward fixes. Actual PostgreSQL SQL/RLS runs in PGlite tests with simulated Supabase auth roles and uid. No live Supabase check or independent-session concurrency test has run.

Pending schema: channel preferences/quiet hours, integration secret references, linking codes and update dedupe, subscription/price/uptime/domain records, AI budget reservations and token usage. Add these before implementing their workflows.

## Consolidation migration proposal (no new migration yet)

Supabase inventory checked again during follow-on Phase 0: no projects exist in the connected account, so only local schema/migrations could be reviewed. Keep 0001/0002 unchanged. Reuse users/auth ownership, resource identity, job/execution history, audit and notification tables; do not copy them per product system. General domain events need a distinct coordination outbox/consumer receipt model because user alerts are not the entire event stream.

Add versioned system/user preferences and the minimum context/evidence/skill records only with their first tested backend flow. Preserve supplied preferences from PRODUCT-SYSTEMS.md and existing saved fields during idempotent backfills. Personal memory references canonical projects/opportunities instead of duplicating their full records. Physical table names/DDL remain to be designed; conceptual entities in PERSONAL-MEMORY.md are not existing schema.

Query-led index candidates for that slice: owner + skill/scope uniqueness for profile lookup; owner + observed_at/id for paginated memory; owner + evidence source/external ID for dedupe; owner + review_due_at partial active index for reassessment; same-owner composite foreign keys on all evidence links. Add only indexes used by implemented queries; no blanket JSON/vector indexes. New domain-event consumers need owner/event/consumer/version uniqueness. Include correction/deletion and consent-revocation invalidation of projections/jobs in migration and RLS tests.
