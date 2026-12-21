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

## Independent-session queue tests: now verified

The earlier connector attempt failed to observe overlap and was correctly not counted as a pass. CLI access was subsequently verified, and the dedicated runner now passes queue exclusivity, version contention, stale lease/reclaim fencing and module-disable races on distinct live PostgreSQL sessions. See [HOSTED-QUEUE-RACES.md](HOSTED-QUEUE-RACES.md) for actual backend IDs, lock-wait results, exact scope and zero-fixture cleanup.

Use npm run verify:hosted:races with an explicit disposable project reference and CLI login; it creates password-free native-role fixtures and cleans them up automatically. It does not need the prior Auth accounts or credential files, which remain deleted. Saved reports, synthetic validator inputs and serialized connector calls are never new hosted evidence. Six native-role consumer/digest/memory pairs subsequently passed; see [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md). These are separate from Auth/JWT and real provider behavior.

## Repository checks

Node 24 npm run check passed 97 unit/SDK/PostgreSQL/security tests, two production HTTP smoke tests, strict typecheck, lint, formatting and production build. Audit reported zero vulnerabilities; documentation links and whitespace passed. Implementation 5287752 was normally pushed to evolvyn/main and [CI 50846175824](https://github.com/raghavvxts/evolvyn/actions/runs/50846175824) passed. Later queue and domain cloud results are recorded separately in HOSTED-QUEUE-RACES.md and HOSTED-DOMAIN-RACES.md.
