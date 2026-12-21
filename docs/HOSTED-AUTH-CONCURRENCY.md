# Hosted Auth/JWT and concurrency verification

Checkpoint: 2026-12-21, Asia/Kolkata. Target remains the user-authorized free disposable Mumbai project qwssgukypaxlnqdvqtsf. Seven migrations remain unchanged; no production dispatch, provider, schema grant or UI activation.

## Actually verified

The Auth run on 2026-12-20 succeeded through the deployed Supabase Auth and Data APIs using the actual installed SDK, publishable key and two synthetic accounts:

1. Password sign-in minted real Supabase sessions. Auth getUser and SDK getClaims identified the correct user and authenticated role for both accounts.
2. The existing createCookieClient wrote Secure/HttpOnly/SameSite=Lax session cookies into an in-memory jar. A newly constructed SSR client restored that jar and the application's existing verifyUser helper validated the identity against Auth.
3. User JWTs exercised public settings, confirmed-email binding, module configuration and enqueue RPCs. Owner rows in preferences/destinations/configs/jobs were visible to Alice and hidden from Bob. Direct destination mutation and calling the service-only claim_jobs RPC were denied with 42501.
4. Two concurrently issued SDK preference updates used the same expected version. Exactly one committed, one returned version_conflict, and the stored version advanced once. This proves the HTTP/API version-write behavior; it does not identify the underlying database sessions or prove queue SKIP LOCKED concurrency.
5. Refresh succeeded for both accounts. Global sign-out succeeded; reusing each signed-out refresh token failed without returning a new session. All sessions were signed out in finally cleanup. This does not claim that an already-issued access JWT is immediately invalidated by logout; expiry and the application's per-request Auth verification remain relevant.

The native-role RLS suite from HOSTED-RESULTS.md remains separate evidence. No token was forged, signing secret retrieved or external message sent. Email-link/PKCE callback, SMTP and provider delivery were not exercised by password sign-in.

## Fixture handling and cleanup

For this isolated database-owner test, synthetic Auth user/identity rows were provisioned with the inspected hosted schema, random account UUIDs, reserved example.invalid addresses and established bcrypt password verifiers. Plaintext passwords went only through a protected local test file and stdin to the hashing utility; passwords/JWTs were not printed, committed or placed in command arguments. No application onboarding path or production Auth schema was changed. Prefer the official Auth admin API when server credentials are available; direct Auth-table fixture provisioning is limited to this empty disposable project and must follow its actual schema.

The temporary directory was mode 0700 and credentials file mode 0600. The script validates strict fixture shape, two distinct identities in the reserved lifeos-auth-UUID@example.invalid namespace, a regular file, no symlink, a size bound and private permissions before use. It reports only safe stage/status codes. The code does not require an admin key to exercise pre-provisioned user sessions; the original admin-backed verify:hosted runner remains available separately.

After the continuation, the protected directory/files were removed. Database-owner cleanup targeted only the two exact run-created account IDs after checking the fixture email namespace; it removed their revoked refresh/session state, accounts, cascaded application records and UUID-scoped rate counters. A separate hosted query confirmed zero users, identities, sessions, refresh tokens, jobs, notification preferences/destinations, audit events and rate limits. No real account or unrelated record was deleted. Managed Auth audit/platform logs may retain synthetic operation metadata under their normal retention; cleanup counts cover account/session and application fixture state.

## Independent-session queue tests: not yet passed

An attempted parallel connector run executed claim-a, but claim-b could not observe A's live advisory marker and failed concurrent_peer_not_observed. There is **no passing SKIP LOCKED pair**. Connector behavior did not establish overlapping sessions, so serialized output is not counted as concurrency evidence. Supabase CLI whoami reported AccessTokenRequiredError. The user said they would log in; CLI access was still unavailable at the last check. Do not infer a completed login from that intention.

Prepared SQL recipes under supabase/verification/concurrency and strict report validators in src/verification/concurrency.ts support these scenarios:

| Sequence                                           | Expected evidence                                                                                                                 |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| claim-a + claim-b concurrently                     | Distinct pg_backend_pid values, B observes A's held marker, distinct leased job IDs; both claims roll back                        |
| version-a + version-b concurrently                 | Distinct backends, B observes A and waits at least 100 ms, exactly one fixture preference version commits; stale B write rejected |
| lease-prepare, then lease-a + lease-b concurrently | A retains a stale token while B expires/reaps/reclaims the same job; old completion fails and stores no effects                   |
| disable-a + disable-b concurrently                 | A observes another backend's module disable; completion cancels without persisting results                                        |

These recipes are **prepared, not a completed hosted suite**. Only claim-a's individual path and the failed peer-observation attempt executed. The other pairs and lease preparation have not run. Unit tests check the report validators reject same-PID, unobserved, same-job double claims, missing waits and accepted stale/effectful reports; unit inputs are synthetic and are never a hosted pass.

## Resume through an independent connection

1. Authenticate the CLI personally with npx supabase login; do not paste a token into chat. Recheck whoami. The connector account and CLI credentials are separate.
2. Recreate two temporary fixture accounts and private credential file; previous accounts/files are now deleted. Keep the project otherwise empty, dispatch off, channels disabled and no schedule. Run verify:hosted:auth to obtain the expected two queued fixture jobs and preference version 2.
3. Run each paired SQL file through genuinely independent CLI/database processes targeting the explicit disposable project. Current CLI help was inspected: db query --remote=qwssgukypaxlnqdvqtsf --file FILE --yes --output-format json. Launch the B observer and A transaction concurrently, with bounded deadlines. Missing peer observation must fail rather than pass through a fixed sleep. Keep the documented sequence and finish lease/disable tests within their 120-second fixture lease.
4. Validate fresh returned reports with the matching validateClaimOverlap/validateVersionOverlap/validateLeaseOverlap/validateDisableOverlap functions. Confirm distinct backend IDs, marker/wait evidence and state outcomes. A prior saved report is not a new cloud run.
5. Revoke sessions, delete only exact run-created accounts and scoped counters, remove private credential files, verify zero fixture data, and rerun hosted advisors. Never run these fixtures against production or an active/shared queue.

No new migration, exposed test RPC, weakened RLS grant, paid resource or always-running local worker is needed. CLI access is the remaining dependency for privileged independent-session verification; full timed digests, memory erase/export races, load behavior and delivery reconciliation remain additional coverage.

## Repository checks

Node 24 npm run check passed 97 unit/SDK/PostgreSQL/security tests, two production HTTP smoke tests, strict typecheck, lint, formatting and production build. Audit reported zero vulnerabilities; documentation links and whitespace passed. Implementation 5287752 was normally pushed to evolvyn/main and [CI 50846175824](https://github.com/raghavvxts/evolvyn/actions/runs/50846175824) passed. These checks do not turn the pending privileged queue races into verified cloud results.
