# Disposable Supabase verification — 2026-12-20

## Target and cost

User selected Raghavvxts's Org, Mumbai/ap-south-1, free tier only. Supabase get_cost quoted **$0/month**, and the project was created without enabling a paid plan/branch. Project: [evolvyn-disposable-verification](https://supabase.com/dashboard/project/qwssgukypaxlnqdvqtsf), reference qwssgukypaxlnqdvqtsf. Status ACTIVE_HEALTHY; PostgreSQL 17.12.0.010. This is a retained, empty verification project, not production. It consumes a free project slot and remains subject to free-plan limits/inactivity pause.

No production environment, Vercel deployment, cron, Edge Function, provider, billing upgrade or notification send was activated. Server credentials remain unconfigured. The publishable key was used only for anonymous Data API probes and was not committed.

## Migrations and history

All six existing immutable migrations applied successfully through Supabase MCP, followed by locally tested 20261220125127_hosted_owner_rpc_hardening.sql. That additive migration moves the three original owner definer implementations into app_private and preserves their public signatures as invoker wrappers. Owner checks, rate limits, configuration/job locks, returns and explicit authenticated-only permissions remain unchanged. No previous migration file was edited.

MCP generated deployment timestamps. On this fresh seven-row history, names/count were checked before updating only the history version identifiers to match repository filenames. Stored migration statements and applied application schema were preserved. A subsequent list_migrations confirmed the exact canonical sequence, so later CLI pushes need not double-apply old files.

| File/version                                      | MCP-generated version before reconciliation |
| ------------------------------------------------- | ------------------------------------------- |
| 0001_foundation.sql                               | 20261220125026                              |
| 0002_auth_and_jobs.sql                            | 20261220125036                              |
| 20261219203147_personal_memory.sql                | 20261220125038                              |
| 20261219205803_domain_events_outbox.sql           | 20261220125041                              |
| 20261220064633_notification_policy.sql            | 20261220125043                              |
| 20261220122948_uncertain_delivery_retry_guard.sql | 20261220125044                              |
| 20261220125127_hosted_owner_rpc_hardening.sql     | 20261220125251                              |

## Executed hosted verification

- Initial table/history inspection confirmed no existing application tables or migrations. Initial security/performance/health checks completed with no issues.
- Post-migration catalog inspection found RLS enabled on all **26 application tables** (24 public, two private). The personal_skill_profile view has security_invoker=true. The read-only security.sql report also executed against the hosted database.
- supabase/verification/roles.sql passed against actual hosted PostgreSQL. It uses native authenticated/anon/service_role roles plus the real auth.uid implementation. Alice has actual rows in **22 owner tables**; Bob sees none of them. The skill-profile invoker view also isolates owners and keeps self-report distinct from demonstrated ability. Reading creates no proficiency claim.
- **14 expected permission denials** cover owner reassignment, restricted table writes, owner worker/helper calls, anonymous reads and service-role direct private-memory/destination reads. Stale preference versions and job lease tokens fail; successful producer/consumer/outbox transitions respect ownership and destination binding. Uncertain acceptance and foreign-owner retries are denied.
- All synthetic users, records, settings, evidence, self-report, jobs/results/events, digest fixtures, rate-limit and audit effects roll back inside a sentinel subtransaction on success; failures also abort the transaction. A separate hosted query confirmed zero Auth users, jobs, personal records, notification events, digests and rate-limit rows afterward. No fake provider receipt or external send is created.
- Anonymous HTTPS Data API probes with a publishable key: preferences read returned **401 / 42501**; worker RPC returned **401 / 42501**; requesting app_private via Accept-Profile returned **406 / PGRST106**, confirming the private schema is not exposed through the Data API.

The SQL suite also passed locally in PGlite with all seven migrations and fixture-cleanup assertions before hosted execution. These hosted tests exercise native database roles, not forged browser sessions or invented JWT results.

## Advisors and remediation

Initial post-migration advisors warned about public authenticated SECURITY DEFINER owner RPCs: save_module_config, enqueue_module_job and retry_module_job. Remediated through the additive private implementation/invoker-wrapper migration and reran advisors. **Zero warning/critical security issues remain**; security, performance and health check coverage all returned complete. This is a Supabase verification result, not the deferred final Cloudflare audit.

Informational findings remain and were reviewed:

| Finding                                                                                                              | Scope and decision                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [RLS enabled, no policy](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)  | Three intentional deny-by-default tables: api_rate_limits and private Telegram token/update tables. API-role direct access is revoked; narrow definer RPCs own access. Do not add permissive policies to silence this. |
| [Unindexed foreign keys](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys) | Six exact composite-index suggestions. Existing narrower/unique indexes already bound most equality paths; see DATABASE.md for the per-constraint rationale. No speculative indexes added.                             |
| [Unused indexes](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index)                   | Thirteen after the fixture suite, down from 32 on the empty schema. Fresh test statistics are not production workload evidence; retain deliberate queue/history/expiry indexes and measure real plans before removal.  |

## Limits and exact next steps

At this database checkpoint, the user-JWT runner had not run. The later Auth continuation now verifies real password/JWT/SSR and owner API boundaries with a publishable-key runner; see HOSTED-AUTH-CONCURRENCY.md. Independent-session queue/lease/disable verification subsequently passed (HOSTED-QUEUE-RACES.md). Email-link/PKCE, broader concurrency/load and real delivery remain pending. No production key was configured. Digest rows in the hosted suite are explicit synthetic owner fixtures; full timed batching/DST/final-fence behavior remains covered locally and needs hosted concurrency verification.

Next: broaden any remaining authenticated worker/API paths and verify consumer/digest/recipient and memory races. Queue/version/lease/disable pairs now have separate independent-session evidence in HOSTED-QUEUE-RACES.md. Add durable provider request journaling/quotas/unsubscribe/callbacks before registering transports. Keep dispatch disabled and the project free-only. UI, final specialized audit and production deployment remain later stages.

## Repository verification

Node 24 npm run check passed 93 unit/SDK/SQL/security tests, two production HTTP smoke tests, strict typecheck, lint, formatting and Next production build. Dependency audit reported zero vulnerabilities; documentation links and diff whitespace passed. Implementation 278ceff was normally pushed to evolvyn/main; [GitHub Actions 50629286667](https://github.com/raghavvxts/evolvyn/actions/runs/50629286667) passed clean install, full checks and audit. These CI checks complement the separately executed hosted results above.

## Auth continuation

[HOSTED-AUTH-CONCURRENCY.md](HOSTED-AUTH-CONCURRENCY.md) records actual sign-in/JWT/SSR/refresh/owner-RLS results, successful concurrent API version-write behavior, the failed independent-session connector attempt, CLI access requirement and completed fixture cleanup. Do not interpret the prepared SQL recipes as passing queue concurrency tests.

## Independent-session continuation

[HOSTED-QUEUE-RACES.md](HOSTED-QUEUE-RACES.md) records actual distinct-backend queue claims, version contention, lease replacement/stale rejection and module-disable completion. Exact-ID cleanup and a separate hosted query confirmed no remaining fixture data or locks. This supersedes the earlier CLI access blocker, without claiming untested consumer/digest/load behavior.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.
