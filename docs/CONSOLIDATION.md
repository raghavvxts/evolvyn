# Phase 0 reconnaissance and consolidation proposal

Date: 2026-12-20. Status: reviewed stable checkpoint; architecture proposal recorded, no application/schema changes made. The follow-on specification adds requirements; it does not replace the original eleven-module, cloud-only, Telegram/email, free-first or UI-selection requirements.

## Repository and deployment evidence

Local main was clean at e5047ce, with f4c3633 as its foundation parent. No remote was configured. The user identified https://github.com/raghavvxts/evolvyn.git as the canonical repository. GitHub metadata reported size 0/default main, and git ls-remote returned no refs. Connector credentials were read-only; local gh API authentication reported push/admin permission. Preserve both commits; set origin to the supplied URL and push normally, never force-push or reinitialize.

The earlier reconnaissance found no cloud project. A free disposable Mumbai project now has seven applied migrations and verified native-role RLS; HOSTED-RESULTS.md records exact scope. Production Auth/runtime and concurrent verification remain pending. No Vercel project, live bot, email sender, AI account, production cron or Cloudflare protection is configured. The repository name does not implicitly rename the product: APP_NAME still controls branding.

## Implemented versus missing

| Area                        | Actual state                                                                                                          | Reuse / next work                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Server and identity         | Next.js APIs, Supabase SSR PKCE, verified sessions, owner queries, Origin checks, safe errors                         | Keep routes/auth; live hosted Auth and SMTP verification pending                                                                |
| Module architecture         | All eleven directories/registrations and common schema; health/history contracts                                      | Keep IDs and contracts; no actual external module handlers                                                                      |
| Persistence                 | Catalog, settings, resources, jobs, executions, alert events/deliveries, audit, rate limits; RLS/composite owner keys | Keep tables/migrations; add domain tables only with a concrete workflow                                                         |
| Durable jobs                | Scheduling, snapshots, lease claims/fencing, retry/dead letters/recovery/manual retry and dispatcher                  | Reuse queue; add atomic result/domain-event/notification writes before effects                                                  |
| Notification channels       | Provider contract and event/delivery tables                                                                           | Engine/global policy/digests and secure linking/webhook implemented; other commands, outbound APIs/templates/live tests pending |
| Cloud AI                    | Provider/request/result interface only                                                                                | Routing, fallbacks, budget reservations and actual adapters absent                                                              |
| Integrations/discovery      | Minimal fetch interface only                                                                                          | No integration metadata registry, shared discovery or evidence store                                                            |
| Growth and Innovation       | Required product domains, not completed engines                                                                       | Preserve as first-class systems in the design; implement reusable context/evidence first                                        |
| Personal development memory | Absent                                                                                                                | New user-controlled structured memory; never infer mastery from consumption                                                     |
| Scoring/workflows/reporting | Absent                                                                                                                | Shared explainable policies, audited transitions and stored-evidence reports                                                    |
| UI                          | No designed interface                                                                                                 | Keep manual skill-selection gate; no design during consolidation                                                                |

## Tests reviewed and rerun

Reran npm run check on Node 24.24.0 at the stable checkpoint: 25 unit/SDK/PostgreSQL/security tests and 2 production HTTP smoke tests passed; route type generation, strict typecheck, ESLint, formatting and Next production build passed. SQL runs in PGlite with simulated Supabase roles/uid; Auth uses real SDK with mocked transport. Tests do not establish live Supabase behavior, independent-session concurrency, real notification delivery, deployed schedules or domain intelligence. No code test was invented for documentation-only changes. After the initial push, GitHub Actions run 50535608475 passed for baseline e5047ce; documentation checkpoint da2f961 then passed run 50535821711, including npm ci, the full checks and dependency audit. All local Markdown file links were checked. CI also reported the existing v4 checkout/setup actions target deprecated Node 20; upgrade them in a separate verified workflow maintenance change (the application uses Node 24).

## Duplication and technical debt

No duplicated working domain engines were found. Main risks are future overlapping implementations and incomplete contracts:

- Do not create a second GitHub client for discovery versus owned-project monitoring; share one provider and scopes/quotas.
- AI feed and paper scout overlap in source collection/summarisation; share discovery/evidence/AI, retaining distinct module settings.
- Module listing hardcodes limit(11), and registry tests assert exactly eleven. Before adding schedulable capabilities, preserve the original IDs as a required subset and make bounded listing reflect registry size/pagination.
- TypeScript and SQL config validation are deliberately limited to common fields. Introduce compatible versioned per-module schemas together; do not bypass SQL validation with arbitrary JSON.
- Notification Delivery currently uses sent while SQL distinguishes accepted/delivered/suppressed. Align semantics before real adapters, without falsely interpreting provider acceptance as delivery.
- TypeScript and SQL retry helpers overlap. Keep one documented policy and cross-runtime checks; add provider Retry-After where needed.
- Supabase clients lack generated project database types. Generate/verify once an actual project exists; do not fabricate schema types or mark hosted validation complete.
- Current completion writes job/history only, not domain results or transactional outbox. Cross-system workflows must not publish events or memory updates before a fenced durable commit.
- Existing architecture prose described some future notification/webhook capabilities in present tense; revised status sections distinguish target flows from implementation.
- Independent system controls, user profile/preferences, evidence, domain-event routing, memory, retention/deletion and operational heartbeat are missing. None should be represented as active because a contract exists.

## Proposed additive consolidation

Use six product-level systems in the same modular monolith; mapping and full scope are in PRODUCT-SYSTEMS.md. Keep src/modules as automation implementations and src/core/src/server/src/jobs as infrastructure. Add bounded src/domains/<system> and shared intelligence services only with tested implementations; do not scaffold empty engines and call them complete. A system owns domain rules, a module schedules work, an integration owns provider access, and the notification engine owns delivery.

Personal development memory is a platform capability of Personal Context, with Growth owning assessment/rubric interpretation. It is not chat history, an LLM summary, or a new external memory SaaS. Start with relational records, provenance and explicit user approval. No vector database, local inference or additional paid provider is required. See PERSONAL-MEMORY.md.

## Migration plan and safeguards

1. Preserve 0001/0002 and original module IDs/API contracts; no destructive migration needed for product grouping.
2. Add system metadata/control and versioned user preferences when their backend behavior is implemented. Existing module settings remain canonical; group enablement must preserve existing effective states. Disabling a group gates its jobs/delivery without rewriting child toggles. New growth automation and memory collection default off until explicitly enabled. Supplied career/shopping preferences are retained exactly, filling missing fields without overwriting saved choices.
3. Add minimal personal-context/evidence/skill records and owner APIs. Design concrete FK/RLS/index access paths before creating tables. Do not create one table per capability or hide unrelated relational data in a universal JSON blob.
4. Add domain-event outbox/consumer receipts and fenced result completion to the existing queue. Keep notification_events as user-facing alerts, not the general event bus. Preserve event/alert causality and channel dedupe.
5. Global preferences/destinations/linking/delivery policy and operational event/outbox slice are implemented. Add real providers/templates and hosted tests; retain one shared alert with independent channel deliveries.
6. Register additional schedulable Growth/Innovation capabilities in the existing module catalog/queue only when handlers exist; do not create six parallel schedulers or rename the eleven originals.
7. Apply each additive migration to embedded SQL tests and a disposable hosted project; validate tenant isolation, concurrent leases, backfill idempotency and rollback compatibility before production. New migration files use the installed Supabase workflow; old migration numbering is not retroactively rewritten.

No schema or state migration was executed this checkpoint. Destructive rewrites or material behavior changes require user approval; this documentation proposal does not require them.

## Implementation order and acceptance gates

1. This checkpoint: reconnaissance, preserved requirements, six-system map, memory policy, shared service/event proposal and canonical Git remote. No UI or runtime changes.
2. Shared foundation slice: evidence + user-approved context/preferences + personal-memory CRUD/export/delete, with RLS and tests distinguishing exposure from demonstrated skill. Add deterministic next-step selection and provenance before optional AI.
3. Reliable coordination slice: fenced result/domain-event/notification transaction, per-consumer idempotency, system gates, unified notification policy and preferences. Test retries, revocation, dedupe and partial success.
4. Channel slice: linking/webhook/global policy/digest backend implemented; next add remaining Telegram commands and replaceable email adapter, real configured delivery tests, then shared discovery/integration metadata, scoring and AI routing/budgets.
5. Domain slices: Growth assessments/revision and Career matching first, then Innovation evidence-backed briefs, Finance verification, Operations handlers and Personal workflows. Reuse shared services; demonstrate one tested cross-system flow at a time. All eleven original registrations remain present throughout.
6. User-editable configuration, then explicit UI skill selection and visual implementation; final hardening/security audit and verified cloud deployment follow. Never activate paid usage silently.

Next concrete implementation task: design/test the smallest memory + evidence + preferences backend migration/API slice, retaining existing auth/queue and the exact preferences in PRODUCT-SYSTEMS.md. Live project provisioning/region/domain/recipient/provider decisions are separate setup work; no current decision justifies discarding existing code.

## Subsequent implementation checkpoint

The manual evidence/personal-memory/preferences backend has since been implemented additively. See PERSONAL-MEMORY.md, MEMORY-API.md and the current HANDOFF.md for actual scope and checks. The Phase 0 inventory above describes its original e5047ce baseline; automated intelligence, live providers and UI remain pending.
