# Unified notifications

## Status and contracts

Telegram and email are core channels. `NotificationProvider` defines send, validateConfig, getDeliveryStatus, retry and getCapabilities. Transactional event-to-alert/channel outbox, leases, dedupe, retry history and owner inspection/retry APIs are implemented; neither channel adapter is configured or tested live. Global preferences, verified destinations, quiet hours, daily/weekly digest batching and secure Telegram linking are implemented. See [NOTIFICATION-POLICY.md](NOTIFICATION-POLICY.md) for exact controls and limits. Native-fetch transport implementations now exist and pass mocked HTTP tests, but remain unregistered. See [DELIVERY-ADAPTERS.md](DELIVERY-ADAPTERS.md) for activation blockers and [HOSTED-VERIFICATION.md](HOSTED-VERIFICATION.md) for cloud verification.

## Delivery design

Modules create one deduplicated event. Engine creates independent Telegram/email delivery records, supporting both, either or neither. Apply global pause, channel preference, per-module toggles, severity, IANA time zone quiet hours (including midnight/DST), immediate/digest frequency and verified destination. Critical quiet-hour bypass must be explicit. Retry transient errors and 429 with Retry-After/backoff; permanently block invalid recipients or revoked bots. Record partial success without resending successful channels. SMTP/API ambiguity can cause duplicates; provider idempotency where available and reconciliation are required, never promise exactly-once external delivery.

## Readability and templates

Lead with event and needed action. Then include deadline/time zone, one short factual explanation, source link and one relevant action. Briefings show a maximum of five priorities plus a details link. Avoid filler, decorative emoji and repeated unchanged alerts. Plain-text email is mandatory; HTML must be responsive, semantic and escaped. Brand/sender/reply-to configurable. Plain-text transport is implemented/tested; HTML visual templates and rendering tests await selected UI guidance. Distinguish incident from recovery and always include observed time.

## Telegram

BotFather token server-side. Production webhook checks X-Telegram-Bot-Api-Secret-Token before parsing; private chats only for linking. Secure random codes are hashed, user-bound, expiring and consumed transactionally once. Dedupe update_id. Queue commands: /start, /help, /status, /briefing, /tasks, /projects, /opportunities, /alerts, /modules, /settings, /pause, /resume. Inline acknowledgement must verify linked actor owns event. Deep links use trusted APP_URL, no supplied redirects. Unlink revokes chat relationship and pending delivery authorization. Blocked bot marks connection disconnected.

## Email

Initial email transport implementation: Resend, verified domain required; transport remains unregistered. Brevo is alternative; see FREE-TIERS.md. API acceptance is not delivery. Signed delivery/bounce webhooks update history. Preferences and unsubscribe use scoped expiring tokens; security/account verification mail follows a separate transactional policy. Configure Supabase Auth custom SMTP separately; notification API adapter does not automatically configure authentication email.

## Required verification

Link/unlink, invalid/expired/used codes, webhook auth and duplicate updates, all commands, inline ownership, rendering and escaping, quiet hours/DST, per-module preferences, dedupe, retry, outage, partial success, acknowledgement sync and real recipient delivery. Local SQL/worker/linking/policy tests cover the implemented slice. Full commands, rendering, acknowledgement sync, hosted concurrency and real recipient delivery remain pending.

## Cross-system coordination (planned)

Use one correlation/aggregation key per connected workflow so discovery, skill-gap advice and a deadline appear as one concise alert/digest rather than separate module messages. General domain events/consumer receipts are separate from user-facing notification_events; website, Telegram and email share the resulting alert identity. Routine career matches use a daily digest; urgent deadlines/exceptional relevance follow explicit immediate rules. Learning summaries and weekly growth reports must distinguish activity from demonstrated progress and respect memory consent. Align interface sent/SQL accepted/delivered/suppressed states before implementing providers. Bounded operational digest aggregation is implemented; growth reports, other bot commands and email deliveries are not operational.

## Implemented outbox slice

See EVENTS-OUTBOX.md. Domain events have separate durable consumer receipts; successful consumption and alert/outbox creation share one transaction and lease fence. One owner/correlation alert links sources; per-channel uniqueness and stable provider idempotency keys survive automatic/manual retry. A channel message uses only its authorizing source's content. Current module policy is checked during materialization, claim and before sending; in-flight sends cannot be recalled. New delivery states distinguish accepted/delivered, blocked setup, failed retry exhaustion and suppressed policy. Legacy uncertain sends are blocked for reconciliation. Default provider map is empty; coded transport classes do not activate it. Unknown acceptance now blocks delivery_uncertain and owner retry is denied until reconciliation. No fake delivery. Global policy, verified recipients and digests now extend these guarantees as documented in NOTIFICATION-POLICY.md. Signed provider webhooks and exactly-once external sends are not implemented.

## First website and Briefing slice — 2026-12-24

Root now renders the workspace; only Briefing has a manual-source handler registered in the existing dispatcher. Owner resources/APIs, bounded deterministic results, native dialog forms, responsive navigation, history and module library are implemented. No migration or provider activation. HTML CSP now uses per-request script nonces; API/Auth CSP stays default-deny. Deployment/auth/dispatcher and real channels are still pending. See [BRIEFING-WEBSITE.md](BRIEFING-WEBSITE.md) for behavior, verification, dependencies and limits.
