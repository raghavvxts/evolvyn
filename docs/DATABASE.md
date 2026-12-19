# Database

## Schema and migration status

`0001_foundation.sql` is a draft foundation migration, not applied or database-tested. Auth users own module configurations; configs own jobs and resources. Jobs own execution history; notification events own channel deliveries. Module IDs are seeded for all eleven modules. Composite owner foreign keys prevent cross-tenant relationships even for service writes.

RLS: authenticated owners read their rows; module configs and resources allow owner changes. Jobs, executions, events, deliveries and audit are server-write only. Service-role credentials bypass RLS and must never reach clients. Database functions for enqueue, claims, lease completion, linking and retries remain Phase 2 work. No scheduler is activated by this migration.

## Access paths and indexes

Config dashboard: primary key (user_id,module_id); scheduler: partial index next_run_at where enabled. Jobs: unique owner/idempotency key, partial priority DESC / available_at / id queue claim index, running lease expiry index for reaper; owner/created_at/id index supports keyset history. Execution history uses owner/module/started_at/id. Resources use owner/module and unique external source key. Events use owner/dedupe key and owner/created_at/id. Deliveries use event/channel uniqueness and pending next_attempt_at index. Every tenant-scoped foreign key begins with owner or has a supporting composite index. Avoid standalone booleans and indexing JSON wholesale.

Use keyset pagination, never unbounded histories. Queue claim index trades strict available-at ordering for priority; verify actual plans with EXPLAIN (ANALYZE, BUFFERS) on realistic mixed-status data before tuning. Retain detailed runs 30 days initially, deliveries 90 days; archive/aggregate before deletion and preserve dedupe tombstones through maximum retry windows. Retention jobs are not implemented.

## Migration procedure

Create disposable cloud Supabase project; run migrations through Supabase migration tooling or SQL editor with tracked versions. Test anonymous denial, owner access, cross-tenant reads/writes, composite FK failures, queue concurrency, rollback and query plans. Back up before production changes. Prefer additive expand/contract changes; roll forward fixes. No live PostgreSQL/RLS check has run this session.

Pending schema: channel preferences/quiet hours, integration secret references, linking codes and update dedupe, subscription/price/uptime/domain records, AI budget reservations and token usage. Add these before implementing their workflows.
