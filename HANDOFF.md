# LifeOS handoff

Updated: 2026-12-20, Asia/Kolkata.

## Current checkpoint

Disposable hosted Supabase migrations and native-role RLS verified. Six product systems, eleven module IDs, manual evidence/memory/preferences, Supabase SSR Auth, durable jobs, domain-event/outbox fences, global notification policy and frozen digests retained. No UI/HTML visual design, production deployment, dispatch activation or live provider sending.

Canonical repository: https://github.com/raghavvxts/evolvyn.git, main, normal non-force pushes. Previous checkpoint 69041d4 records transport/runner implementation d984084 and passing CI 50626085869. Implementation 278ceff was normally pushed to evolvyn/main with local/remote equality verified. GitHub Actions run [50629286667](https://github.com/raghavvxts/evolvyn/actions/runs/50629286667) passed clean install, full checks and dependency audit; this documentation follow-up records the verified checkpoint. Read AGENTS.md, docs/HOSTED-RESULTS.md, HOSTED-VERIFICATION.md, DATABASE.md, NOTIFICATION-POLICY.md and EVENTS-OUTBOX.md; MEMORY-API.md/PERSONAL-MEMORY.md remain authoritative for private context.

## Actual cloud state

User explicitly selected Raghavvxts's Org, Mumbai/ap-south-1, free tier only. Supabase get_cost quoted **$0/month**. Created [evolvyn-disposable-verification](https://supabase.com/dashboard/project/qwssgukypaxlnqdvqtsf), reference qwssgukypaxlnqdvqtsf; confirmed ACTIVE_HEALTHY, PostgreSQL 17.12.0.010, before SQL. This retained test project consumes a free slot and can pause under free-plan inactivity rules. No paid project/branch/features were enabled. Do not silently use it as production.

Initial application tables and migration history were empty. Applied all six existing migrations through MCP, then the locally tested seventh owner-RPC hardening migration. MCP generated deployment timestamps; validated the exact fresh seven-name/count history and reconciled only version identifiers to repository filenames. Stored statements/schema were preserved; list_migrations confirmed canonical versions 0001, 0002, 20261219203147, 20261219205803, 20261220064633, 20261220122948 and 20261220125127. No previous migration file changed. Full mapping appears in HOSTED-RESULTS.md.

All fixture changes rolled back. A separate hosted query found zero Auth users, jobs, personal records, notification events, digests and rate-limit rows afterward. No real user history was collected and no external message/provider receipt was created. No production environment/secrets, Vercel URL, cloud cron, Edge Function, Telegram webhook or sender domain configured. A publishable key supported anonymous API probes but was not committed; server secret credentials for the prepared authenticated SDK runner remain unconfigured.

## Completed this milestone

- New immutable 20261220125127_hosted_owner_rpc_hardening.sql moves the original save_module_config/enqueue_module_job/retry_module_job definer implementations into app_private and preserves public names/signatures/return types as invoker wrappers. Auth.uid ownership, rates, lock order, retry/effect identities and authenticated-only grants remain intact. Existing private schema usage/grants are preserved.
- Hosted advisors initially reported three exposed owner-definer warnings. After the hardening migration, security warning/critical issues are zero; security/performance/health checks all completed. Informational findings remain: three intentional default-deny tables without policies, six exact composite-FK index suggestions and thirteen fresh unused indexes. DATABASE.md/HOSTED-RESULTS.md explain actual query paths and why no permissive policies/speculative indexes were added.
- Added supabase/verification/roles.sql, a database-owner, rollback-only fixture suite requiring a disposable empty job queue. It seeds synthetic owner records via RPCs, executes actual authenticated/anon/service_role roles with real auth.uid, proves Alice visibility and Bob isolation across **22 populated owner tables**, and checks the invoker skill-profile view. Reading creates no skill; explicit self-report stays self-reported.
- The same suite proves **14 expected permission denials**, including resource owner reassignment, restricted DML, owner worker/private-helper execution, anonymous reads and service direct destination/private-memory reads. Also checks stale preference versions/job leases, producer/consumer/delivery transitions and confirmed destination binding, uncertain acceptance retry denial and foreign retry denial. All effects roll back on success through a sentinel subtransaction and on failure through transaction abort.
- Ran the suite against actual hosted PostgreSQL successfully, after local PGlite verification. Hosted catalog report executed; all **26 application tables** have RLS, personal_skill_profile has security_invoker=true and no authenticated-executable public definer remains.
- Real anonymous HTTPS Data API probes: owner preferences 401/42501; worker RPC 401/42501; private schema Accept-Profile 406/PGRST106. app_private is not Data API exposed. These tests do not claim a user-JWT authenticated browser/Auth flow.

## Files changed

New migration above; new supabase/verification/roles.sql, tests/hosted-verification.test.ts and docs/HOSTED-RESULTS.md. Previous migrations unchanged. Native-role test runs in normal npm test and checks report counts plus rollback cleanup against all migrations.

Updated AGENTS.md, README.md, CHANGELOG.md, HANDOFF.md and docs/{HOSTED-VERIFICATION,DATABASE,DEPLOYMENT,CONSOLIDATION,MEMORY-API,PERSONAL-MEMORY,EVENTS-OUTBOX,DELIVERY-ADAPTERS,ROADMAP,DECISIONS}.md. No package, production environment variable, visual component, provider activation or paid infrastructure change. Existing source handlers/transport code were not rewritten.

## Checks actually executed

Final Node 24 npm run check passed: strict route/type generation, **93 unit/SDK/PostgreSQL/security tests**, ESLint, Prettier, Next production build and **2 production HTTP smoke tests**. The initial targeted queue/event regression passed 25 tests after owner-RPC relocation; the rollback suite passed locally before hosted execution. All seven migrations are applied by SQL tests. npm audit --audit-level=high found zero vulnerabilities; final documentation formatting/links and git diff --check passed.

Hosted operations actually executed: project cost/create/health, pre-migration table/history/advisor inspection, seven apply_migration calls, native-role fixture suite, full catalog report/summary, anonymous API probes, post-test cleanup counts, history reconciliation/verification and post-hardening advisors. See HOSTED-RESULTS.md for exact report and remediation URLs. No hosted test was inferred from local results.

The new native-role suite and wrapper relocation passed on first execution. Catalog-response parsing initially matched an explanatory boundary mention; corrected the client-side parser and inspected the returned grant report. No schema/test fix was needed and no untrusted output was executed. No unresolved failing check known. GitHub action v4 internal-runtime warning from prior checkpoints remains a separate non-blocking maintenance item.

## Material limits

Hosted RLS uses native database roles and auth.uid settings, not authenticated JWT signature/session validation. The prepared npm run verify:hosted Auth/PostgREST runner still needs securely supplied disposable server credentials and has not run successfully against the cloud. Email-link/PKCE/SMTP, independent-session SKIP LOCKED/advisory/lease/disable races and load/EXPLAIN benchmarks are not verified. Hosted digest rows are synthetic ownership fixtures; timed batching/DST/atomic expiry remain locally tested and need hosted multi-session coverage. Final Cloudflare specialized audit remains deferred until implementation/UI/hardening complete; Cloudflare protection is not active.

Telegram/Resend transport implementations pass mocked HTTP tests but remain unregistered. Credentials alone must not activate dispatch. Durable provider request/payload/account/idempotency-window journaling, atomic quotas/per-chat pacing, unsubscribe/signed callbacks, acceptance reconciliation and real queued recipient tests remain required. No real link/send/inbox receipt is claimed. Supabase Auth SMTP is separate.

Manual memory stays user-attested and consent/version/epoch fenced; no AI/imported promotion of reading to proficiency. Exact worldwide/unpaid/zero-stipend and shopping defaults preserved. No personal-memory channel payloads, ingestion or recommendation engine. No retention/heartbeat service; source/digest/key deletion must remain coordinated. Frozen recipient/policy changes intentionally block without automatic reissue.

## Exact next tasks

1. Keep the disposable project free-only and dispatch disabled. Securely configure its server/API credentials and run npm run verify:hosted for actual Auth/password/getUser, public RPC response shapes and user-JWT PostgREST isolation; perform disposable email-link/PKCE validation separately. Do not paste secrets in chat/Git/logs or point production at this project.
2. Run independent hosted sessions for claim exclusivity, concurrent correlation/digests, advisory lock order, global/module/recipient changes, final producer/consumer/digest fences and memory consent/deletion/export races. Review SQL plans/quota capacity under representative load, rather than treating fresh unused-index information as evidence to delete queue/history indexes.
3. Implement provider request journal/quota/pacing and reconciliation/unsubscribe/callback controls, then real Telegram/email setup and queued test sends. Preserve empty registry until readiness gates pass. Full bot commands, acknowledgements, blocked-bot disconnect and HTML templates remain pending.
4. Add bounded token/update and coordinated source/result/frozen-digest/delivery retention plus backlog/lease/dead-letter monitoring. No silent paid upgrade; no browser/personal-device dependency.
5. Implement safe first real source handlers through complete_job; all current modules still honestly report setup_required without source adapters. Keep all eleven IDs and source-scoped channel content.
6. Add memory-derived consumers only with consent/epoch checks and downstream deletion invalidation. Keep UI paused for explicit installed-skill selection; preserve final specialized audit and production-deployment sequence.
