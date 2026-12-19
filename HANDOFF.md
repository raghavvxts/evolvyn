# LifeOS handoff

Updated: 2026-12-20, Asia/Kolkata.

## Current phase and status

Follow-on shared-services foundation: manual evidence, personal memory and preferences backend implemented and locally verified. Original Next.js/Supabase Auth/durable jobs and all eleven modules retained. No UI design, cloud deployment, automated imports or AI recommendations. Canonical repository: https://github.com/raghavvxts/evolvyn.git, tracked main, normal non-force pushes. Previous checkpoint 8eacf31 consolidated the six-system/memory design after backend e5047ce and initial foundation f4c3633.

Read AGENTS.md, docs/MEMORY-API.md, PERSONAL-MEMORY.md and DATABASE.md before extending this slice. The consolidation report is a historical Phase 0 inventory, not a statement that memory remains absent.

## Completed this milestone

- Strict personal-context schemas/defaults; exact worldwide, unpaid inclusion, minimumStipend:0 and seven-category shopping defaults retained. Partial nested preference patches preserve other saved fields. schemaVersion:1 is API shape; preference version counts preference changes; epoch counts every content/consent/preference mutation.
- Owner inspect/create/correct/delete APIs for records/evidence/skills, preference inspect/patch/reset, coherent paginated JSON export, and complete memory erase. All reuse verified getUser, exact Origin for mutations, no-store responses and input limits. No client owner IDs accepted.
- Collection/personalization start off. Explicit enabling and approved:true required for new records. Retained inspect/correct/export/delete works with collection off. Preference reset revokes consent but retains memory; complete erase removes records/evidence/claims/links, revokes consent and preserves career/shopping choices. Minimal monotonic control metadata persists against replay.
- Five RLS tables, composite owner FKs and query-oriented indexes. Owner roles have SELECT only; new writes use explicitly granted public invoker wrappers and private fixed-search-path definer implementations. Existing service-role dispatcher cannot access/write new memory. app_private helpers/triggers are not public entrypoints.
- Skill claims separate self-report from demonstrated/user-attested results. Reading/guided/assisted/disputed/expired or scope-mismatched evidence cannot support demonstration. Independent evidence needs descriptive notes; project artifact needs URL; demonstration needs a passed rubric/version and assessment/review dates. Assessor remains user and evidence verification user_reported, never external certification.
- Evidence correction deletes dependent claims; deletion cascades links/claims. Invoker-security skill profile computes self_reported/demonstrated_by_user/needs_reassessment from current evidence/review freshness; historical assessment is not automatically demoted to beginner ability.
- Same-owner profile locks and expected versions/epochs fence stale corrections, deletion/revocation retries and exports. All writes advance epoch. Old payloads cannot restore deleted content after collection re-enable. Export continuation carries an epoch across collections and rejects changes; time-based readiness is separately labeled by each page's evaluatedAt.
- Shared PostgreSQL test fixture now applies all migrations in both queue and memory suites. Tests cover actual SQL/RLS/role grants, not just application owner filters.

## Files changed

Added src/domains/personal-context/schemas.ts, src/server/personal-context.ts and API routes under src/app/api/v1/preferences and src/app/api/v1/memory (manifest/erase, collection pages, item CRUD and export). Updated src/server/http.ts for safe validation/conflict/reference error mapping. No original module IDs or handlers changed.

Added tests/helpers/database.ts, tests/personal-memory.test.ts and tests/personal-context-schema.test.ts; reused migration fixture in tests/database.test.ts and extended tests/api.smoke.ts for new routes. Added supabase/.temp/ to .gitignore for CLI-generated ephemeral metadata. No new package dependency, credentials or environment variable.

Added CLI-created supabase/migrations/20261219203147_personal_memory.sql and docs/MEMORY-API.md. Updated AGENTS.md, HANDOFF.md, README.md, CHANGELOG.md and architecture/database/memory/product/shared-service/roadmap/decision/deployment docs. Migration timestamp comes from CLI UTC; user-facing session date remains Asia/Kolkata. 0001/0002 are unchanged.

## Database and RPC details

Tables: personal_preferences, personal_evidence, personal_memory_records, personal_memory_evidence, personal_skill_claims. View: personal_skill_profile with security_invoker=true. Public RPCs: update_personal_preferences, save_personal_memory, delete_personal_memory, erase_personal_memory, export_personal_memory. Public functions are invoker wrappers; private implementations check auth.uid and use explicit grants. Keep app_private outside exposed Data API schemas. Preference API requests the composite RPC result with .single().

Deletes physically remove current content; no prior private body revision archive. Audit contains action/subject IDs only. Removing a memory record preserves reusable evidence; removing evidence clears dependent claims/links but does not rewrite independent authored notes. Complete erase handles all owner memory content together. No cached profiles, embeddings or importer/recommendation jobs exist yet.

## Tests actually executed

Full npm run check passed on Node v24.24.0 (npm exec Node 24): generated route types, strict typecheck, **41 unit/SDK/PostgreSQL/security tests**, ESLint, Prettier, Next.js production build, then **2 production HTTP smoke tests**. npm audit --audit-level=high reported zero vulnerabilities. Earlier iterations also ran on host Node 26.13.0. No live or production-ready claim.

New SQL tests cover exact defaults/partial merge/reset, consent, exposure versus skill evidence, assistance/dispute/scope/expiry/rubric guards, user attestation, read-time stale readiness, correction/deletion cascades, all five owner RLS tables and invoker view, cross-tenant references/exports/deletes, stale epochs/versions/re-enable replay, bounded export pages and invalidation, full erase owner isolation, private helper/public wrapper grants and no content audit history. Schema tests cover safe normalized HTTPS metadata URLs, approval, unknown fields, defaults and safe errors. HTTP tests verify missing auth/Origin for all new route families; they do not exercise authenticated hosted PostgREST happy paths.

Initial development typechecks caught schema-union inference and test tuple method types; fixed without relaxing strict mode. Initial memory test helper nested role scopes and reset auth context; moved profile reads outside role wrapper. These failures are resolved; final checks pass. No known failing test remains.

## Cloud/tooling status and limitations

Supabase connector again returned no projects. No live schema/migration, hosted auth, custom SMTP, PostgREST or independent-session concurrency test. New SQL executes in PGlite PostgreSQL with simulated auth users/uid/roles. This verifies actual SQL/RLS behavior but not a hosted service. Public wrappers/private helpers were reviewed against installed Supabase/security/Postgres guidance and catalog tests; hosted advisors/db pull could not run without a project.

Supabase CLI help was inspected and migration new generated the filename. CLI migration list attempted its default local stack and failed ECONNREFUSED at 127.0.0.1:54322; no stack is running and no production functionality relies on it. No local service was started to bypass cloud requirements. Production migration history remains unverified. Backend commit 1c66d12 was normally pushed to evolvyn/main; remote/local equality was verified. GitHub Actions run 50538072975 passed (https://github.com/raghavvxts/evolvyn/actions/runs/50538072975), including clean install, full checks and audit. Final database-bound hardening assertions also passed in a targeted Node 24 memory test run. Documentation formatting, links and staged diff checks passed. No force push.

No Vercel deployment or production URL. Telegram/email/AI/GitHub adapters remain unconfigured, no real delivery or provider call. No Cloudflare protection active; final specialized audit remains deferred until implementation/UI/hardening are complete. No paid dependency or infrastructure activated.

## Material scope boundaries

This is manual user-approved memory, not external proof or a learning/recommendation engine. An owner may attest to an independent assessment; the platform enforces provenance/type/assistance/freshness and cannot independently prove the user's performance. Learning/struggle/project/opportunity entries are manual notes, not canonical integrations/applications. No automatic history import, teaching, assessment generator, curriculum recommendation, vector retrieval, domain-event/outbox workflow or bot/email memory commands implemented.

Readiness can age as time passes without epoch change; evaluatedAt identifies each page's evaluation time. Epoch coherence protects stored facts, not a frozen time-based projection. Paginated exports require client assembly and restart if content changes; each attachment is one bounded page, not an account-wide one-shot archive.

Disabling collection stops new items but allows deliberate correction/deletion of retained data. Personalization flag is stored for future consumers, which must check it. Existing job worker has no memory write privileges and registers no importer; future automation needs explicit consent/epoch fences, not admin bypass. Backups and previously downloaded exports have independent retention; configure provider backup/deletion policy before real private history. No automated content-retention job yet.

## Exact next tasks

1. Verify new migration and public RPC responses on a disposable hosted Supabase project once region/provisioning is chosen. Confirm PostgREST composite .single() preference response, RLS/invoker view behavior, concurrent profile writes/deletes/exports, session refresh and grants. Use hosted advisors and tracked migration history before production.
2. Extend existing queue completion with lease-fenced result/domain-event/notification transactions, per-consumer receipts and consolidated alerts. Future context jobs carry IDs/epoch/consent, never complete private history snapshots or unconditional admin writes.
3. Add a deterministic, evidence-aware prerequisite/next-step service using current readiness and approved goals; cite scoped evidence, preserve unknowns and avoid repeated intro lessons for recent demonstrated basics. Recommendations must honor personalization consent and remain useful without AI. No recommender implemented yet.
4. Add notification preferences/destinations/linking/digests and Telegram/email adapters alongside the backend. Real credentials/domain/recipient are required for live delivery checks. Keep user memory shared, never duplicate it in command handlers or templates.
5. Add canonical projects/opportunities/assessments and permitted source integrations incrementally; reference owner-safe records from evidence instead of cloning full objects. Implement extra modules only with real handlers and preserve original IDs.
6. Keep UI paused for explicit installed-skill selection. Final security audit and verified cloud deployment remain later stages. No destructive migration, paid plan or immediate user decision is required for continuing local backend work.
