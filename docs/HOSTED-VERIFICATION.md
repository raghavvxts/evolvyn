# Hosted Supabase verification

Status, 2026-12-20: user-selected free-only Mumbai project qwssgukypaxlnqdvqtsf is ACTIVE_HEALTHY. All seven migrations applied; hosted native-role RLS and anonymous Data API checks passed, fixtures rolled back, and advisor owner-RPC warnings were remediated. See [HOSTED-RESULTS.md](HOSTED-RESULTS.md) for exact scope, cost, history reconciliation and remaining informational findings. User-JWT password/getUser/getClaims, restored SSR cookies, owner RPC/RLS and refresh/sign-out now pass; see HOSTED-AUTH-CONCURRENCY.md. Independent-session queue/version/lease/disable races now pass through the CLI runner; see HOSTED-QUEUE-RACES.md. Secrets belong in secure server/CLI settings, never chat, Git or logs.

## Create and inspect the target

Use a new disposable project, not production. Supabase requires an explicit organization choice before creation; check that organization's current project cost/free allocation and get approval for any nonzero cost. Region must also be selected. Wait for ACTIVE_HEALTHY before SQL. Inspect tables, migration history, issues/logs and exposed schemas first. An existing populated project requires reconciliation, not a blind migration push. Keep app_private unexposed. No paid branch or surprise compute dependency.

The repository contains seven ordered migrations, beginning with 0001/0002 and ending with 20261220125127_hosted_owner_rpc_hardening.sql. The uncertainty guard denies blind owner retries; the final migration moves the original owner definers behind private implementations/public invoker wrappers. Existing tests apply all files. Never rewrite applied migration files.

## Apply and inspect

CLI help was checked for link, db push and db advisors during this milestone. In the current CLI, remote targeting is explicit; db push without --remote defaults to a local database. Use authenticated CLI credentials through secure environment/input, not a password in a shell argument. Preview the pending migration list against the chosen disposable reference before applying. No local production server is needed.

```sh
supabase link --project-ref "$HOSTED_VERIFY_PROJECT_REF"
supabase db push --remote --dry-run --skip-vault
supabase db push --remote --skip-vault
supabase db advisors --remote --type all --level info
```

These are CLI operator instructions; this milestone used MCP to apply migrations and then reconciled its generated history versions to repository versions. No CLI cloud push was executed. Recheck CLI --help before use because conventions change. Inspect migration history afterward. If using MCP apply_migration instead, compare generated history versions with repository versions and reconcile deliberately before later CLI pushes; never blindly double-apply schema files. Do not activate supabase/cron.sql or any dispatcher during verification.

Run supabase/verification/security.sql with a database-owner connection or MCP execute_sql. It is read-only and lists application tables/RLS, view invoker options, function security/search paths, policies and API-role table/routine grants. Review each result against AGENTS.md; catalog output by itself is not a tenant-isolation test. Check security/performance/health issues through the connector or advisors and keep remediation links in any report. Unavailable checks are not clean results.

## Functional Auth/PostgREST runner

Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY securely for the disposable project. Also set HOSTED_VERIFY_PROJECT_REF and HOSTED_VERIFY_DISPOSABLE=true in the verification process only. The URL must exactly equal https://REF.supabase.co, with a twenty-letter project reference. The runner refuses mismatches/missing configuration before any network request. It does not auto-load or write an essential local credential file.

```sh
npm run verify:hosted
```

The runner creates two random, confirmed fixture accounts through the official Auth admin API, signs in independently with password, verifies getUser, then tests versioned preference/destination RPCs, buffered job/event/outbox transactions, stale-token rejection and actual user-JWT RLS isolation across thirteen populated operational tables. It also verifies direct writes/anonymous reads/service direct policy-table reads are denied, worker RPCs cannot be called by owners and a different owner cannot retry a delivery. Fixture email addresses use example.invalid; no email or Telegram request is sent and no provider receipt is fabricated. The claimed fixture delivery is explicitly blocked/provider_not_configured.

Cleanup attempts global sign-out before deleting only the two account IDs created by that run, including after a failed assertion. Cleanup failure reports hosted_fixture_cleanup_failed; inspect fixture accounts with the lifeos-verification- prefix and remove only those belonging to the failed run. A lost createUser response or interrupted process may require operator cleanup. Assertions/upstream responses are not dumped; output contains stage/status codes only. Run in an otherwise empty project with dispatch disabled, because worker claims are deliberately service-wide.

Exit 0 means the implemented functional scope passed; exit 2 with hosted_configuration_required means not run; other failures exit 1. Ordinary npm run check does not run hosted fixtures. scripts/**/*.ts is included in strict TypeScript checks. A local guard test proves target validation, not a hosted connection.

## Remaining hosted coverage

This runner does not prove multi-session lock races, lease expiry during live concurrent SQL, digest timing, personal-memory happy paths/erase or provider delivery. PGlite covers their existing SQL contracts separately; use independent hosted database sessions to verify SKIP LOCKED, concurrent correlation/batching, advisory lock order, quiet-window transitions, recipient/global/module changes, final fences and coordinated deletion. Test memory with explicit consent and disposable data only. Verify backups/deletion retention and current free quotas before production.

No Vercel deployment, domain, cron, Telegram webhook registration, email sender verification or external delivery is activated by this runner. Cloudflare's final specialized audit remains deferred until implementation/UI/hardening are complete. See DEPLOYMENT.md and DELIVERY-ADAPTERS.md.

## Native database-role suite

Run supabase/verification/roles.sql through an owner connection/MCP execute_sql only on a disposable project with an empty job queue and dispatch disabled. It checks 22 populated owner tables, the invoker skill view, 14 expected privilege denials, resource owner reassignment, stale state/lease refusal, buffered event/outbox transactions and uncertainty retry rules. It uses actual native roles/auth.uid and a successful sentinel exception to roll back every fixture, including Auth rows, audits and rate counters. Post-run cleanup is checked separately. Do not confuse this with JWT signature validation or independent-session concurrency. The identical suite runs in PGlite as a repository test.

## Publishable-key Auth runner

`npm run verify:hosted:auth` uses the same disposable ref/URL guard, publishable key and HOSTED_AUTH_FIXTURES_FILE pointing to two pre-provisioned synthetic `{id,email,password}` fixtures. File permissions must be private, size <=8192 and symlinks are rejected. It signs in, verifies Auth/JWT/SSR/RLS, races owner preference versions and checks refresh/sign-out revocation. It signs sessions out but explicitly requires database-owner cleanup of fixture rows and deletion of the protected file. The original admin-backed runner remains separate. Actual results and remaining CLI dependency: HOSTED-AUTH-CONCURRENCY.md.

## Independent-session CLI runner

`npm run verify:hosted:races` requires HOSTED_VERIFY_PROJECT_REF and HOSTED_VERIFY_DISPOSABLE=true plus existing CLI login. It refuses a populated fixture target, runs four pairs through separate CLI processes, validates fresh PID/marker/wait/state evidence and cleans up exact generated UUIDs in finally. No password or server key required. Actual hosted results and remaining scope: HOSTED-QUEUE-RACES.md.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.
