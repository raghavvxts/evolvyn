# LifeOS handoff

Updated: 2026-12-21, Asia/Kolkata.

## Current delivery direction

User requests preserved instructions/records for every module, then one working module and the website, followed by incremental expansion. See docs/FIRST-PRODUCT-MILESTONE.md for the recommended Briefing slice and all-eleven module acceptance ledger. Installed UI skills discovered; ui-building entry instructions read. Await explicit specialist selection before visual implementation. Immediate next work after selection: inspect existing persistence/auth/queue paths, implement owner-managed briefing inputs and deterministic handler, then authenticated website and history using shared services. Additional exploratory race work is deferred unless needed for this slice. No visual/runtime/schema changes in this documentation milestone.

## Current checkpoint

Six hosted event-consumer/digest/personal-memory race pairs passed on existing free Mumbai disposable qwssgukypaxlnqdvqtsf. See docs/HOSTED-DOMAIN-RACES.md for exact backend PIDs, waits, outcomes and limitations. Implementation fdee6a3 was pushed normally to evolvyn/main and local/remote equality verified. [GitHub CI 50853160818](https://github.com/raghavvxts/evolvyn/actions/runs/50853160818) passed clean install, full checks and dependency audit. Previous checkpoint 7ed0600 remains preserved. No UI, migration, production setup, paid infrastructure, provider registration or dispatch activation.

Implemented reusable CLI SQL transport, npm run verify:hosted:domains, strict domain proof validators, deterministic two-session SQL fixtures and five local tests. Existing queue runner reuses the transport. Fixture teardown now deletes deliveries/digests before Auth cascades reach referenced destinations; first failed cleanup was corrected and retained fixtures removed, then complete suite rerun successfully. All 26 cleanup counts zero. Synthetic reading remains separate from user-attested independent evidence; correction and erase reject stale epochs. No real proficiency or message delivery claimed.

Changed files: scripts/verify-hosted-{races,domains}.ts, src/verification/{cli-races,domain-races,domain-proofs}.ts, supabase/verification/domain-races/*.sql, shared concurrency/cleanup.sql, tests/domain-races.test.ts, package.json, report and linked operational docs. Seven immutable migrations unchanged; no new dependencies. CLI uses existing login without exposing credentials, bounded output/timeouts and private temporary files removed in finally.

Checks: full Node 24 check initially passed 108 tests plus 2 production HTTP smoke tests, type generation/typecheck, lint, format and production build. Final check after populated-delivery cleanup regression also passed the same 108 + 2 tests, typecheck, lint, format and production build. Hosted six-pair rerun passed including cleanup; existing four-pair queue regression also passed with fresh backends and automatic cleanup. Independent connector checks confirmed zero Auth users/sessions/tokens, jobs/events/deliveries/destinations/digests, memory/profile/evidence/claims, audit/rate rows and test locks.

Backlog (after the first usable product slice, unless needed for its correctness): retain free-only disposable setup and dispatch off. Extend digest acceptance/lease-expiry, consent/export/deletion and network recipient-policy races before claiming broader coverage. Implement provider request/idempotency journaling, atomic quotas, uncertainty reconciliation, unsubscribe/callbacks and real recipient tests before registering transports. Real Telegram/email and Vercel production setup remain pending. No UI until explicit skill selection. No final specialized security audit before UI/hardening completion.

Final dependency audit: zero vulnerabilities. Documentation formatting and git whitespace checks passed. Temporary race directories: zero. CI has only the existing non-blocking checkout/setup-node action-runtime deprecation annotation; application checks use Node 24. This documentation-only follow-up records the completed implementation CI.
