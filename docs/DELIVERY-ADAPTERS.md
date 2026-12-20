# Telegram and email transport setup

Status: native-fetch Telegram Bot API and replaceable Resend email transport implementations are coded and locally tested with mocked responses. They are **not registered with dispatch**. The provider map remains empty; credentials alone cannot activate sending. No real bot, email provider, sending domain, recipient or production URL was configured/tested. No UI or HTML visual design was started; email transport sends explicit plain text only.

## Implemented behavior

- Fixed HTTPS provider endpoints, redirect rejection, no-store requests, shared AbortSignal plus 4.5-second transport deadline, bounded 64 KiB JSON responses and one HTTP attempt. No arbitrary external URL fetching or SDK auto-retry dependency.
- Telegram: verified numeric private-chat destination; bounded title/body text, no parse_mode, link previews disabled, protected content and no paid broadcast parameter. Validate returned chat ID/message ID before accepted status. No read/delivery receipt claim or standalone message retry API.
- Resend: verified account-email destination, one recipient, configured sender/reply-to, sanitized single-line subject, explicit plain text and stable Idempotency-Key. No cc/bcc, attachments or untrusted HTML. Validate returned provider UUID before accepted status.
- Explicit 429 responses retry through the existing outbox, respecting bounded Retry-After. Permanent provider errors fail without automatic retry. Network loss, deadline, malformed response/receipt, mismatched Telegram chat or HTTP 5xx are uncertain acceptance: block/delivery_uncertain and do not blindly resend. Raw provider text, credential-bearing URLs and upstream exceptions are never logged or returned.
- getDeliveryStatus returns unknown without making up delivery evidence. retry refuses standalone sends; all future retries must use the shared policy/lease/outbox engine. accepted is distinct from delivered.

The worker now treats an unknown exception after beginning a provider request as uncertain. Failures before starting the request can still use bounded internal retry. 20261220122948_uncertain_delivery_retry_guard.sql prevents owner retry of current/legacy uncertain acceptance, retaining stable keys and recipient binding until reconciliation exists. Ordinary setup-blocked delivery remains retryable after setup.

GET /api/v1/notification-setup verifies owner identity and exposes transport capability, credentialsPresent booleans, inactive/liveTested:false status and activation blockers. It never exposes keys, sender addresses or inferred health. Presence is not credential validation. No endpoint sends a test message or bypasses global/module/destination policy.

## Required activation work

Before registering either transport, finish hosted migration/RLS verification, then implement durable provider-attempt reservations shared across dispatchers. Freeze the actual provider request (sender, recipient, body, links, branding, provider account and key) before the first network call; a deployment/config change must not silently change a request under the same idempotency key. Track first attempt and reconciliation state. Respect Resend's documented 24-hour idempotency window: after expiry/ambiguous acceptance, block for reconciliation rather than inventing a new key or resending. Telegram has no sendMessage idempotency key and needs conservative uncertainty handling, including a successful request followed by database completion failure. Current transport tests are not a durable exactly-once guarantee.

Add atomic provider-wide quota reservations and per-chat pacing before live activation. Revalidate quotas against the account, reserve conservatively across workers, stop/defer on exhaustion and never enable paid broadcasts/auto-upgrades. No quota counter is implemented in the transport classes; this is an explicit reason they remain unregistered.

For Telegram, obtain BotFather token, set server-only TELEGRAM_BOT_TOKEN/TELEGRAM_WEBHOOK_SECRET, register the deployed HTTPS linking webhook with secret_token and verify getWebhookInfo. Complete a real private-chat link, inspect the owner destination and send a queued test through the same policy/outbox. Add blocked-bot disconnect handling, remaining commands and inline acknowledgements through shared services. The existing webhook only handles linking.

For email, use a legitimate provider account and verified sending domain. Set RESEND_API_KEY, EMAIL_FROM and optional EMAIL_REPLY_TO server-side. Domain authentication/SPF/DKIM/DMARC, least-privilege sending key, scoped unsubscribe/preference actions and signed delivery/bounce events remain required. Supabase account verification/SMTP is separate. Add reusable accessible HTML/plain-text templates after the UI/visual skill gate; retain precise concise content. Verify acceptance, actual inbox arrival, bounce handling and preference effects at a real test address before readiness claims.

## Current source verification

Reviewed official docs on 2026-12-20: [Telegram API](https://core.telegram.org/bots/api), [Resend sending](https://resend.com/docs/api-reference/emails/send-email), [Resend errors](https://resend.com/docs/api-reference/errors), [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys) and [pricing](https://resend.com/pricing). Resend documents a 24-hour idempotency window and a Free daily send limit of 100. Account quota confirmation and durable enforcement are still required; see FREE-TIERS.md for the earlier provider comparison. No account or cost commitment occurred.

Tests execute real adapter code against injected mock HTTP responses. They verify fixed endpoints, request fields, stable keys/payload under unchanged config, plain-text bounds, no markup/paid broadcast, response IDs, 429/permanent/ambiguous cases, sanitization, body-size bound, unknown delivery status, outbox uncertainty blocking and SQL retry denial. They do not send to Telegram/Resend or prove real delivery. Hosted runner guard execution returned not_run/hosted_configuration_required; this is not a cloud pass.
