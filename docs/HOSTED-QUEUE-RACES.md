# Hosted queue, lease and module-disable races

Verified 2026-12-21, Asia/Kolkata, against the existing user-authorized free Mumbai project qwssgukypaxlnqdvqtsf. CLI login and a real read-only remote query succeeded before fixtures were created. No new project, paid branch, schema migration, application grant, production deployment, dispatcher or provider was activated.

## Actual results

The final complete `npm run verify:hosted:races` run passed:

| Scenario                    | Distinct PostgreSQL backend PIDs | Observed outcome                                                                                                                                            |
| --------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SKIP LOCKED claims          | 141744 / 141743                  | B observed A's live advisory marker; two different jobs were leased while A held its row lock. Both claims rolled back.                                     |
| Expected-version contention | 141747 / 141746                  | B observed A, waited 3997 ms inside the database call and rejected the stale version. One update committed version 3.                                       |
| Lease replacement           | 141751 / 141750                  | A retained the old token while B expired/reaped/reclaimed the same job with a replacement lease. A's completion returned false; no module result persisted. |
| Module disable              | 141753 / 141752                  | B committed module disable while A retained a valid lease. Completion cancelled the job instead of storing its buffered result.                             |

Validators checked the backend identities, matching peer markers, job identity/exclusivity, minimum version wait, stale rejection and zero stored results. This evidence comes from fresh CLI/database results, not unit-test mocks or the earlier serialized connector attempt. Each pair uses separate CLI child processes and database transactions.

The lease test deliberately moves only its synthetic lease expiry into the past, then exercises the actual reaper and reclaim RPCs. It does not wait 120 seconds or simulate a real provider outage. The disable test supplies a nonempty buffered data result and asserts no module_results row; it does not test consumer/digest/provider races.

## Fixtures and cleanup

The runner generates two UUIDs before setup and substitutes only those generated values into protected temporary SQL files. Setup serializes on a test advisory lock, refuses a nonempty Auth/job/preference target and creates two synthetic Auth ownership rows in the reserved lifeos-auth-UUID@example.invalid namespace. It does not create passwords, login sessions, identities, emails or JWTs. Owner RPCs create one enabled, unscheduled briefing configuration, channels globally/module-disabled, preference version 2 and two queued jobs. These native-role fixtures are separate from the already verified real Auth/JWT tests.

Cleanup runs in finally, including after setup/pair failure, and uses the exact generated UUIDs plus exact expected-email validation. It removes only those accounts/session state and their UUID-scoped rate counters, letting declared application foreign keys cascade. Both children settle before a failed pair returns to cleanup; failure to clean up takes precedence over an earlier scenario error. Temporary directories/files are removed after the run.

A separate connector query after the final run confirmed **zero** users, sessions, refresh tokens, identities, jobs, executions, module results, domain events, notification events, module configs, notification preferences, audit events and rate limits. Test advisory locks were zero; temporary race directories were zero. Managed platform logs may retain synthetic operation metadata under normal retention.

No application bug or unsafe production state was found. During runner development, inherited npm exec call/package options caused a nested CLI invocation failure; filtering those inherited options resolved it and has regression coverage. The diagnostic fixtures were cleaned before the complete reruns. No failed invocation was counted as a passing race.

## Repeat safely

Authenticate personally with `npx supabase login`, then confirm `npx supabase whoami`. Do not paste credentials into chat or logs. The runner uses the CLI's existing authorized account and never reads/prints its access token.

```sh
HOSTED_VERIFY_PROJECT_REF=qwssgukypaxlnqdvqtsf \
HOSTED_VERIFY_DISPOSABLE=true \
npm run verify:hosted:races
```

This command is a developer verification tool, not a production worker. Never point it at production or a shared active queue. It targets the explicit reference with `db query --remote=REF --file FILE --yes --output-format json`; inspect current CLI help before changing flags. Each subprocess has a 30-second deadline and a 64 KiB stdout bound. Raw upstream stderr is suppressed; only validated result/status codes are printed. Child environment filtering preserves authenticated CLI access while dropping inherited npm call/package options. A failed check must not be rewritten as a pass.

Execution order is setup, claim pair, version pair, lease preparation, lease pair, disable pair, cleanup. Missing markers, identical backend PIDs, double claims, insufficient version wait, accepted stale completion or failed cleanup fail the run. SQL recipes and proof validators are under supabase/verification/concurrency and src/verification; setup/cleanup introduce no persistent helper function or exposed RPC. Existing seven migrations and application permissions are unchanged.

## Remaining coverage

These four scenarios now have hosted independent-session evidence. Timed notification/digest batching, correlated consumer races, delivery-policy/recipient changes during send, personal-memory consent/erase/export concurrency, network-loss reconciliation and representative load/EXPLAIN checks remain separate work. Email-link/PKCE/SMTP and real Telegram/email delivery are still unverified; transports remain unregistered pending their existing readiness gates. The final specialized Cloudflare audit remains after implementation/UI/hardening; no UI work began.

## Repository verification

Node 24 npm run check passed 103 unit/SDK/PostgreSQL/security tests, two production HTTP smoke tests, strict typecheck, lint, formatting and production build. Audit reported zero vulnerabilities; documentation links and diff whitespace passed. Implementation 8dad38c was normally pushed to evolvyn/main; [CI 50849632539](https://github.com/raghavvxts/evolvyn/actions/runs/50849632539) passed. Hosted race evidence above was collected separately from CI.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.
