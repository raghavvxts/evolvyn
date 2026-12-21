# LifeOS handoff

Updated: 2026-12-21, Asia/Kolkata.

## Current checkpoint

Real hosted Auth/JWT/SSR/owner API verification passed; independent-session privileged queue races remain blocked on CLI access. Preserve six product systems, eleven module IDs, memory/evidence/consent, durable jobs/events/outbox, quiet hours/digests and unregistered transports. No UI/HTML design, production deployment, dispatch activation, provider send, paid resource or schema/grant change.

Canonical repository: https://github.com/raghavvxts/evolvyn.git, main, normal non-force pushes. Previous checkpoint 269dfe4 records hosted native-role implementation 278ceff and passing CI 50629286667. Implementation 5287752 was normally pushed to evolvyn/main with remote/local equality verified. GitHub Actions run [50846175824](https://github.com/raghavvxts/evolvyn/actions/runs/50846175824) passed clean install, full checks and audit. This documentation follow-up records the verified Auth checkpoint and remaining CLI blocker. Read AGENTS.md and docs/HOSTED-AUTH-CONCURRENCY.md, HOSTED-RESULTS.md, HOSTED-VERIFICATION.md before resuming; MEMORY-API.md/PERSONAL-MEMORY.md remain authoritative for private context.

## Actual hosted state

Retained user-authorized free Mumbai/ap-south-1 project: qwssgukypaxlnqdvqtsf, evolvyn-disposable-verification, $0/month creation quote. Confirmed ACTIVE_HEALTHY on continuation. Seven existing canonical migrations remain unchanged; previous native-role RLS/anonymous API/advisor verification is recorded in HOSTED-RESULTS.md. Keep it disposable/free-only and dispatch disabled.

Auth tests on 2026-12-20 actually passed through deployed Supabase Auth/Data APIs using the installed SDK and two synthetic accounts. The 2026-12-21 continuation inspected their state, attempted a privileged connector race, then completed database/file cleanup. No secret/service-role key or public privileged test endpoint was introduced. Server credentials for the older admin-backed runner remain absent; the new runner verifies existing fixture accounts with a publishable key.

Cleanup is complete: exact run-created IDs were checked against the synthetic email namespace, signed-out refresh/session rows removed, accounts deleted with cascaded application data and UUID-scoped rate counters removed. Hosted counts afterward: users=0, identities=0, sessions=0, refreshTokens=0, jobs=0, notification preferences/destinations=0, auditEvents=0, rateLimits=0. Protected credential directory/files were removed; passwords/tokens were never printed or committed. No real users, emails, production history or external provider receipts were created.

## Verified this milestone

- Real password sign-in minted Supabase sessions for both fixture users; getUser and SDK getClaims returned matching subject/authenticated role.
- Application createCookieClient stored Secure/HttpOnly/SameSite=Lax cookies in memory. A fresh SSR client restored the jar, and the existing verifyUser helper confirmed identity against hosted Auth.
- User JWTs called public preference, confirmed-email binding, module-config and enqueue RPCs. Alice could read her preferences/destinations/config/jobs; Bob could not. Direct destination mutation and the service-only claim_jobs RPC returned permission denial.
- Two concurrent SDK preference writes with one expected version produced exactly one success and one version_conflict; stored version advanced once. This is verified concurrent API behavior, not proof of distinct underlying database backends.
- Session refresh succeeded, global sign-out succeeded, and both signed-out refresh tokens failed to mint another session. Finally cleanup signs out any issued session, including before failed identity assertions. This does not claim immediate expiry of every previously issued access JWT.

## Independent-session limitation

Prepared claim-a/claim-b were launched through parallel connector calls. A's individual claim/rollback path succeeded, but B could not observe A's live marker and failed concurrent_peer_not_observed. There is **no passing SKIP LOCKED pair** and no inferred overlapping PID result. CLI whoami returned AccessTokenRequiredError. User answered “I'll log into the Supabase CLI”; later checks still reported unauthenticated. This is an intention, not confirmed access. Do not repeatedly retry without a completed login/access change.

SQL recipes under supabase/verification/concurrency cover claim exclusivity, version-lock contention, lease expiry/reap/reclaim with stale completion rejection, and disable-before-completion. Report validators require distinct backend PIDs, matching peer observation, proper waits/jobs and zero stale effects. These SQL pairs/lease preparation are **not yet verified as a hosted suite**. No worker permissions were weakened to bypass the access requirement. Unit validator inputs are synthetic, not cloud results.

Previous fixture accounts/files are now deleted. Once CLI access is ready, recreate isolated fixtures, rerun Auth to produce two queued jobs/preferences version 2, then follow the documented pair sequence and finish with exact-ID cleanup. Do not attempt the pending recipes against a shared/active queue or production.

## Files and implementation

New src/verification/{target,fixtures,auth,concurrency}.ts; scripts/verify-hosted-auth.ts; tests/hosted-auth.test.ts; docs/HOSTED-AUTH-CONCURRENCY.md; nine SQL recipes under supabase/verification/concurrency (four pairs plus lease preparation).

Refactored only the existing hosted runner's shared disposable target guard; original admin-backed fixture/worker flow preserved. Added npm run verify:hosted:auth and a blank verification-only HOSTED_AUTH_FIXTURES_FILE example. Protected loader rejects symlinks, non-regular/shared/oversized files, malformed/duplicate identities or non-fixture email namespaces. CLI output contains safe stage/status codes only. No production code path, dependency or migration changed.

Updated AGENTS.md, README.md, CHANGELOG.md, HANDOFF.md and docs/{HOSTED-VERIFICATION,HOSTED-RESULTS,AUTH,DEPLOYMENT,DATABASE,ROADMAP,DECISIONS}.md. Documentation distinguishes real Auth/API results, attempted/blocked queue tests, prepared recipes and remaining email-link/concurrency/provider work.

## Checks actually executed

Node 24 npm run check passed 97 unit/SDK/PostgreSQL/security tests, two production HTTP smoke tests, strict route/type generation, lint, formatting and Next production build. Four new targeted tests also passed independently: target/fixture contracts, private file permissions/symlink/size boundaries and concurrency proof rejection. All existing SQL tests still apply seven migrations. Final checks after cleanup-tracking/fixture-namespace refinements passed with the same 97 tests and two HTTP smoke tests; audit found zero vulnerabilities, and documentation formatting/links plus diff whitespace passed.

Hosted Auth runner emitted passed stages: password_sign_in, restored_ssr_session, jwt_owner_rpc_and_rls, concurrent_version_writes, refresh_and_signout and session_cleanup, then passed/hosted_auth_jwt_ssr_rls with externalDelivery:not_tested. The failed connector overlap test and CLI authentication failures are not passing checks. No known application regression; independent privileged concurrency is an access blocker, not a test success.

## Exact next tasks and limits

1. Verify completed CLI login via whoami; don't request tokens in chat or search credential stores. If unavailable, retain the explicit blocker. Only then recreate disposable fixture users through an approved admin/owner setup, with protected credentials and no channel activation. Native SQL Auth fixture bootstrap was test-only against the inspected empty schema using standard password-verifier tooling; prefer official admin API provisioning when credentials exist.
2. Run independent CLI/database processes for the four SQL pairs, validate fresh peer/PID/wait/job evidence, inspect final state, sign out sessions and remove only exact fixture accounts/counters/files. The connector attempt was insufficient. No saved report or sequential PGlite execution proves this coverage.
3. Expand hosted tests to timed digests, memory consent/erase/export races and representative query/load behavior. Email-link/PKCE callback and SMTP remain unverified by password flow. Keep the prior seven migrations and source/module IDs stable.
4. Before transport registration, implement durable provider payload/account/idempotency-window journal, quotas/per-chat pacing, uncertainty reconciliation, unsubscribe/signed callbacks and real queued recipient tests. Telegram/Resend classes remain unregistered; no live delivery claim or paid upgrade.
5. Add coordinated source/result/frozen-digest/delivery retention and backlog/lease/dead-letter monitoring. Preserve memory consent/epoch/deletion rules and reading versus demonstrated skill. Current source handlers still honestly require configured adapters.
6. Keep UI paused for manual installed-skill selection; final specialized Cloudflare audit and production deployment follow completed implementation/UI/hardening. Cloudflare protections and production Vercel/runtime/cron remain unconfigured.
