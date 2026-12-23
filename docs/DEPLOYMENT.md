# Deployment runbook

Status: free disposable Mumbai Supabase project migrated and native-role RLS verified; see HOSTED-RESULTS.md. No production deployment or server/provider secrets configured. Production URL unavailable. Development checks run locally; production must be cloud-only.

1. Next.js App Router API runtime is implemented. Run npm ci and npm run check on Node 24 LTS before deployment. Configure Vercel project with Git deploys; Hobby only if usage complies with personal noncommercial terms. No paid plan without approval.
2. Create Supabase project and apply migrations first in disposable environment. Configure Auth site URL and exact callback allowlist, secure cookies, email confirmation, server-side session verification and custom SMTP. Existing-user-only sign-in is implemented; bootstrap trusted users via the Supabase Dashboard and disable open Auth registration. See AUTH.md for PKCE callback/template setup. Never use development callback URLs in production.
3. Configure server environment from .env.example. APP_NAME/APP_URL branding; Supabase publishable key and server secret key; random CRON_SECRET; optional Telegram token/webhook secret pair and Resend key/from pair. OAuth encryption vault and AI variables will be added with implemented adapters. Do not paste secrets into Git or logs.
4. Enable Supabase Cron/pg_net, store dispatcher secret in Vault, apply all ordered migrations and activate supabase/cron.sql only after live verification. Atomic scheduler and bounded dispatcher are implemented. Verify concurrent claims, expired lease recovery, retry and real scheduled run while all user devices are offline. Activation sample exists; Vault values, extensions, cloud trigger and monitoring are not configured.
5. Create Telegram bot through BotFather, configure server token, register HTTPS webhook with secret_token, verify getWebhookInfo and commands. Test linking and a real proactive notification; never run production polling.
6. Create free Resend account, verify sender domain/DKIM and required SPF records. Configure DMARC with reporting then enforcement after validation. Do not create multiple SPF records. Set sender/reply-to. Configure authenticated delivery webhooks, verify real test inbox and bounce handling. Brevo remains replaceable alternative.
7. Configure cloud AI providers only after model quotas and budgets are verified. Keep AI optional and disallow silent billable fallback.
8. Configure monitoring, retention, error reporting and budget limits. Cloudflare DNS/security optional and not active. Use cf CLI for Cloudflare because this project has no Wrangler configuration.
9. After selected UI implementation and hardening, run installed security-audit skill, remediate and retest. Final audit intentionally not run during foundation.
10. Deploy preview, verify auth/RLS/DB/scheduler/bot/email/module execution, then production. No production-ready claim without live checks.

Rollback: stop dispatch and pause notifications, revert Vercel to last verified build, preserve durable jobs, use backward-compatible database migration rollback plan or restore tested backup. Rotate compromised tokens and audit affected jobs. Never drop tables as an application rollback.

## Canonical source and consolidation checkpoint

Canonical Git remote is https://github.com/raghavvxts/evolvyn.git. Preserve original commits and push without force; Vercel will eventually deploy from this repository, but no Vercel linkage or deployment exists yet. Six-system grouping and personal-memory proposals add no service or paid dependency. Ordered personal-memory, event/outbox and notification-policy migrations now extend 0001/0002. Provision/test a disposable project before enabling any memory, cross-system jobs or live notifications. Follow-on reconnaissance does not authorize bypassing the UI skill gate or moving the final security audit earlier.

## Personal context setup

Apply CLI-created 20261219203147_personal_memory.sql after 0001/0002 in a disposable project first. Keep app_private unexposed; confirm PostgREST grants/public invoker wrappers and Secure user sessions, preference RPC single-row representation, RLS, view invoker behavior and concurrent correction/erase/export locks. No additional environment variables or provider account is required for manual memory. Default collection/personalization is off; do not backfill users to enabled. Reset retains minimum epoch metadata; define backup retention/deletion policy before collecting real private history. Do not enable AI/imports/channel memory commands until their consent/epoch gates and deletion invalidation are implemented. Migration now also passed the hosted native-role suite; authenticated runtime and concurrent correction/erase/export checks remain pending.

## Event/outbox rollout

Apply 20261219205803_domain_events_outbox.sql after the personal-memory migration in a disposable project, then deploy this server build. Verify invoker wrappers/private grants, final lease rollback, hosted PostgREST payloads and multi-session claims before production. Existing Supabase Cron target/secret stays the same; prepare_dispatch now schedules/reaps and the bounded dispatcher rotates three stages. No new environment variable, hosted service or paid queue. Default source/provider registries remain empty, so no observations/sends are fabricated.

Check due receipt/delivery backlog, expired leases, blocked providers, dead consumers and per-channel attempt history. Reconcile legacy_delivery_uncertain before retry; enable real adapters only after recipients/global policy/quiet hours and provider idempotency/reconciliation are tested. Benchmark wakeup capacity/quotas before activating cloud cron. Roll back application compatibly, pause triggers first and retain results/outbox/effect keys; do not drop the migration or retry accepted messages to repair a deployment.

## Notification policy and linking rollout

Apply 20261220064633_notification_policy.sql last in a disposable project; verify auth.users confirmed-email reads, private schema permissions, owner RLS, JSON/composite RPC responses, independent-session advisory/row locks and recipient-change versus send races. Existing users are not opted in automatically. Use owner APIs to set a real IANA zone and settings, bind the confirmed Auth email and issue a Telegram code. Never seed verified addresses manually.

For Telegram configure TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET together on Vercel. Register HTTPS APP_URL/api/webhooks/telegram with setWebhook secret_token equal to that secret; keep credentials out of shell history/logs and use allowed_updates=["message"]. Verify getWebhookInfo, then send /start CODE privately and inspect the owner destination API. The webhook only links accounts at this stage; it does not send messages or implement the remaining bot commands. Telegram documents the secret header in [setWebhook](https://core.telegram.org/bots/api#setwebhook). No live registration or verification has occurred.

Email binding validates only the authenticated user's confirmed account address. Sender domain/API configuration, unsubscribe and real delivery/bounce tests remain required before binding a real outbound provider into the empty registry. Supabase Auth SMTP remains a separate setup. No new environment variables or services. Global channels default off; verified destinations alone do not activate sending. Digest/history tables require coordinated retention and dead-letter monitoring. Policy/recipient changes intentionally block frozen or previously bound work; reconcile before an explicit reissue rather than changing an existing provider key's payload.

## Hosted verification and transport checkpoint

See [HOSTED-VERIFICATION.md](HOSTED-VERIFICATION.md) for the guarded npm run verify:hosted runner, read-only catalog SQL and current CLI remote flags. The free Mumbai project is created and native-role RLS/anonymous API verification passed. The separate authenticated SDK runner still needs secure server credentials. Apply the new 20261220122948_uncertain_delivery_retry_guard.sql after previous migrations in the disposable target; it preserves leases/keys and blocks blind retry of ambiguous network acceptance. Do not change production or activate cron to run fixtures.

Telegram/Resend transport implementations and mocks exist; the dispatcher map deliberately remains empty. [DELIVERY-ADAPTERS.md](DELIVERY-ADAPTERS.md) lists the durable request journal, atomic quota/pacing, unsubscribe/callback and real-recipient verification required before registration. Presence of keys is not validation or activation; authenticated GET /api/v1/notification-setup exposes only safe setup flags. No live delivery or provider domain/webhook configuration has occurred.

## Verified disposable target

[Hosted results](HOSTED-RESULTS.md) records project qwssgukypaxlnqdvqtsf, all seven applied migrations, canonical history reconciliation, native owner-role tests, anonymous API probes and advisor remediation. Do not relink production or set application production variables to this disposable project implicitly. Keep cron/dispatch off. The project remains empty after fixture rollback and retained for subsequent authenticated/concurrent testing; free-plan pause/limits still apply.

## Auth verification continuation

The disposable project now passes actual user-JWT password/getUser/getClaims, SSR restoration, owner API isolation and refresh/sign-out tests through verify:hosted:auth; no production credentials or endpoints configured. Fixture cleanup is complete. The earlier connector attempt did not establish overlap; subsequent independent CLI sessions verified queue/version/lease/disable races. See HOSTED-QUEUE-RACES.md. See HOSTED-AUTH-CONCURRENCY.md before recreating fixtures; no saved passwords/tokens or fixture accounts remain.

Use verify:hosted:races only on the explicitly selected, empty disposable project with dispatch off. It does not deploy an endpoint, activate a scheduler or grant API permissions. Current CLI access is verified; do not commit its token or copy this disposable reference into production configuration. Broader concurrency/provider and deployment gates remain.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.

## First website and Briefing slice — 2026-12-24

Root now renders the workspace; only Briefing has a manual-source handler registered in the existing dispatcher. Owner resources/APIs, bounded deterministic results, native dialog forms, responsive navigation, history and module library are implemented. No migration or provider activation. HTML CSP now uses per-request script nonces; API/Auth CSP stays default-deny. Deployment/auth/dispatcher and real channels are still pending. See [BRIEFING-WEBSITE.md](BRIEFING-WEBSITE.md) for behavior, verification, dependencies and limits.

## Approved Orbit website

User selected Orbit as the actual interface. The root uses open layout, large typography, asymmetric tiles and floating Today/Focus/Modules/History/Preferences navigation. Existing owner API/session/queue contracts retained; no schema/grant/provider changes. Prototype route/data/picker removed. Production cloud/Auth/dispatcher/delivery setup remains pending. See [UI-DIRECTIONS.md](UI-DIRECTIONS.md) and DESIGN.md.

## Appearance refinement

Orbit now supports System-default Light/Dark appearance, browser-local override, same-origin tab/device synchronization and nonce-authorized pre-paint setup. Apple-inspired controls/materials retain reduced-motion/transparency/contrast fallbacks. Existing backend/session/RLS/job/channel contracts unchanged; production setup remains separate. No new env/dependency/migration. See [APPEARANCE.md](APPEARANCE.md) for semantics, reference attribution and exact test coverage.
