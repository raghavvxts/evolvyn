# Hosted event, digest and memory races

Verified 2026-12-21 on disposable free Mumbai project qwssgukypaxlnqdvqtsf. Seven migrations unchanged. No production configuration, dispatch, provider registration or UI changes.

Run with an authenticated Supabase CLI:

```sh
HOSTED_VERIFY_PROJECT_REF=qwssgukypaxlnqdvqtsf HOSTED_VERIFY_DISPOSABLE=true npm run verify:hosted:domains
```

Requires an empty disposable target. Never use production. Two generated synthetic Auth owners use example.invalid addresses; no passwords or provider calls. Native-role SQL sessions exercise existing owner/worker RPCs, not new JWT/Auth coverage. See HOSTED-AUTH-CONCURRENCY.md for separate actual Auth verification.

| Race                       | Independent backend PIDs | Observed result                                                               |
| -------------------------- | ------------------------ | ----------------------------------------------------------------------------- |
| Correlated consumers       | 143381 / 143382          | 3843 ms contention; one alert, two sources, one channel delivery              |
| Consumer lease replacement | 143384 / 143385          | replacement succeeds; old lease rejected; one source                          |
| Digest claims              | 143404 / 143405          | overlapping claim returns no second envelope                                  |
| Digest policy revocation   | 143409 / 143410          | disabled email suppresses envelope; frozen payload unchanged; zero sends      |
| Evidence correction        | 143411 / 143412          | 4001 ms contention; stale skill write rejected; zero claims; reading retained |
| Memory erase               | 143418 / 143419          | 3986 ms contention; stale record write rejected; memory empty, collection off |

Digest membership independently checked: one digest, two members, one active envelope. Memory fixtures explicitly distinguish reading from independent, unassisted active evidence and a synthetic user-attested passed rubric. Neither is externally verified. Erase preserves the checked career defaults: worldwide, unpaid allowed and minimum stipend zero.

SQL uses bounded advisory rendezvous, distinct backend/peer validation and actual blocked owner calls where applicable. Lease expiry and digest eligibility are deliberately adjusted on fixture rows; these are deterministic fencing checks, not natural timeout, throughput or scheduler SLA measurements. Validators reject malformed, same-session or inconsistent evidence. Both parallel children settle before finally cleanup.

The first run passed scenarios but failed teardown: Auth cascade reached destinations while deliveries still referenced them. Cleanup now deletes fixture deliveries and digests first, guarded by exact generated UUID/email identity, then removes Auth owners and scoped rate counters. No migration or application behavior changed. A local populated-delivery regression exercises this order. The subsequent complete hosted run passed all six pairs and cleanup: all 26 reported counts zero. Temporary mode-0600 SQL files are removed in finally. Raw CLI stderr and credentials are never printed.

Remaining: digest member acceptance/lease expiry, provider uncertainty and recipient changes during network calls, consent/export coherence and other deletion permutations. No email/Telegram delivery or external exactly-once claim. Providers remain unregistered. Reading never proves demonstrated skill.

Regression: existing four-pair hosted queue suite passed after the shared transport extraction (backends 144090–144099), with cleanup. Independent post-run connector counts confirmed no retained fixtures or advisory locks. Full Node 24 checks passed 108 tests and two production HTTP smoke tests, typecheck, lint, formatting and build.
