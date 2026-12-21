# LifeOS handoff

Updated: 2026-12-21, Asia/Kolkata.

## Current checkpoint

Hosted independent-session queue/version/lease/module-disable races now pass. CLI access is verified; the previous access blocker is resolved. Preserve the six systems, eleven original modules, manual evidence/memory/consent, durable jobs/events/outbox, quiet hours/digests and unregistered transports. No UI/HTML design, production deployment, scheduler/provider activation, paid resource, schema migration or application permission change.

Canonical repository: https://github.com/raghavvxts/evolvyn.git, main, normal non-force pushes. Previous checkpoint 5f26b3b records Auth implementation 5287752 and passing CI 50846175824. Implementation 8dad38c was normally pushed to evolvyn/main with local/remote equality verified. GitHub Actions run [50849632539](https://github.com/raghavvxts/evolvyn/actions/runs/50849632539) passed clean install, full checks and dependency audit; this documentation follow-up records the verified checkpoint. Read AGENTS.md, docs/HOSTED-QUEUE-RACES.md, HOSTED-AUTH-CONCURRENCY.md and HOSTED-VERIFICATION.md before resuming. MEMORY-API.md/PERSONAL-MEMORY.md remain authoritative for private context.

## Cloud and access state

Existing user-authorized free Mumbai/ap-south-1 project qwssgukypaxlnqdvqtsf, evolvyn-disposable-verification, $0/month creation quote. CLI whoami and an actual read-only remote backend-PID query succeeded. The CLI's main-branch label does not change this project's disposable test role; no production app environment is configured. Seven canonical migrations are unchanged. Native-role RLS/advisors and real Auth/JWT/SSR/owner API/refresh tests remain verified in their separate reports.

No server secret or fixture password was needed for these SQL races. The runner uses the CLI's existing authorized login without printing its token. Do not log out the user's CLI account as fixture cleanup. Keep this target free-only, empty and dispatch disabled; never silently reuse it for production.

## Actually verified this milestone

Final complete `npm run verify:hosted:races` pass:

- SKIP LOCKED: actual backends **141744 / 141743**, B observed A's live advisory marker and claimed a different job while A held its row lock. Both fixture claims rolled back.
- Version contention: backends **141747 / 141746**, one update committed version 3; stale B update rejected after **3997 ms** inside the database call. PID/peer/wait evidence validated.
- Lease replacement: backends **141751 / 141750**, B explicitly expired only the fixture lease, ran the real reaper and reclaimed the same job with a replacement token. A's retained old-token completion returned false; no result persisted.
- Module disable: backends **141753 / 141752**, B disabled the module while A held a valid execution lease. Completion cancelled the job without storing its nonempty buffered result.

The lease/availability timestamps are controlled fixture mutations to avoid waiting real retry/lease intervals. This proves the targeted database transitions/fences, not wall-clock SLAs or provider outages. These pairs are fresh distinct-session evidence, superseding the earlier unsuccessful connector overlap attempt. No saved/unit report was counted as a cloud pass.

## Runner, fixture safety and cleanup

Added `npm run verify:hosted:races`, scripts/verify-hosted-races.ts, src/verification/race-runner.ts and setup/cleanup SQL templates. The runner requires an explicit twenty-letter project reference plus HOSTED_VERIFY_DISPOSABLE=true. Setup serializes on a test lock, rejects populated Auth/job/preference targets, creates two generated exact UUID ownership rows in the reserved fixture namespace with no password/session/identity/email delivery, and uses owner RPCs to create channels-disabled unscheduled configuration/preferences/two jobs.

Pairs run in separate CLI child processes; fresh JSON reports must pass the existing PID/marker/job/wait/state validators. Both children settle before cleanup starts after a pair failure. Cleanup always attempts exact generated UUIDs, refuses null/mismatched/unrelated account emails, removes scoped counters and relies on FK cascades. Cleanup failure takes precedence over scenario failure. Temporary directories are private; SQL files mode 0600; files/directories are removed in finally. Child output is bounded and timed; raw upstream stderr/account details are not printed.

Nested npm exec initially inherited parent's call/package options and failed before a complete test run. Added filtered child environment while preserving auth configuration and a regression test. Diagnostic fixture setup/cleanup was completed before successful full runs. A strict test fixture needed NODE_ENV in its mock ProcessEnv; fixed and all checks passed. No application bug or schema change was required. Failed invocations were not counted as successful races.

Cleanup report was all zero; a separate connector query independently confirmed zero users, sessions, refresh tokens, identities, jobs, executions, module results, domain events, notification events, module configurations, notification preferences, audit events, rate limits and test advisory locks. Temporary race directories were zero. The final cleanup guard also passed the full live runner and local tests. Managed platform logs may retain synthetic operation metadata under ordinary retention.

## Files changed

New scripts/verify-hosted-races.ts, src/verification/race-runner.ts, tests/race-runner.test.ts, supabase/verification/concurrency/{setup,cleanup}.sql and docs/HOSTED-QUEUE-RACES.md. Added npm script only; no new dependency or lockfile change. Existing scenario SQL/proof validators reused.

Updated AGENTS.md, README.md, CHANGELOG.md, HANDOFF.md and docs/{HOSTED-AUTH-CONCURRENCY,HOSTED-RESULTS,HOSTED-VERIFICATION,DATABASE,JOBS,DEPLOYMENT,ROADMAP,DECISIONS}.md to replace the stale CLI blocker and document exact evidence/limits. Product handlers, worker grants, source/module IDs and seven migrations untouched.

## Checks actually executed

Node 24 npm run check passed **103 unit/SDK/PostgreSQL/security tests**, **2 production HTTP smoke tests**, strict route/type generation, lint, formatting and Next production build. All SQL tests still apply seven migrations. Six new runner tests cover target/JSON boundaries, waiting for both children on failure, cleanup after setup/scenario failures, cleanup failure priority, npm environment handling and refusal to delete unrelated/null-email users.

Actual hosted runner passed all four pairs with fresh backends and automatic cleanup after the environment fix; it was rerun after final cleanup-guard refinement and passed. Separate cleanup counts and zero-warning security advisor check also executed. Dependency audit reported zero vulnerabilities; final documentation formatting/links and git diff --check passed. No hosted claim is inferred from CI or mocks. CI retains the existing non-blocking checkout/setup-node v4 internal-runtime deprecation warning; application checks use Node 24.

## Remaining limits and exact next tasks

1. Keep the disposable project free-only, dispatch off and fixture-free. CLI access currently works; use normal authorized CLI operations and secure configuration, without asking for tokens in chat or searching credential stores.
2. Extend hosted concurrency to correlated event consumers, digest batching/member acceptance, notification policy/destination changes, personal-memory consent/erase/export and coordinated deletion. The four completed races do not prove those flows or load/throughput behavior. Benchmark representative query plans before speculative indexing/removing fresh unused indexes.
3. Email-link/PKCE/SMTP, deployed Next/Vercel session routes and real Telegram/email delivery remain separate from password/JWT/SSR SDK tests. The older admin-backed full Auth/PostgREST worker runner still needs secure server credentials for its additional path; do not repeat already proved scopes as if none were verified.
4. Before registering transports, implement durable provider payload/account/idempotency-window journaling, atomic quotas/per-chat pacing, uncertain-acceptance reconciliation, unsubscribe/signed callbacks and real queued recipient tests. No delivery/exactly-once claim; Telegram/Resend remain unregistered and credentials alone must not activate them.
5. Add coordinated result/event/frozen-digest/delivery retention and backlog/lease/dead-letter monitoring. Preserve memory consent/epoch/deletion controls and reading versus demonstrated proficiency. Current module source handlers still require real configured adapters; all eleven IDs remain registered.
6. Keep UI paused for manual installed-skill selection. Final specialized Cloudflare audit and production deployment follow implementation/UI/hardening. Cloudflare protection, production Vercel/runtime/cron and paid services remain unconfigured.
