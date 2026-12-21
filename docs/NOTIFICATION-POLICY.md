# Notification policy and destinations

Implemented backend; no UI, cloud project or real delivery configured. Outbound transport classes exist but are not registered. These controls apply to operational module notifications. Supabase account/security email remains separate. Existing personal career/shopping preferences are preserved; global notification controls do not rewrite them or infer learning ability.

## Owner APIs

All owner endpoints verify Supabase identity. Mutations require the exact configured Origin, JSON, strict validation and expectedVersion; use 0 only when no row exists. Conflicts return 409. Versions never reset. No client can submit another owner's ID, arbitrary email address, chat ID, verification flag or provider credentials.

| Endpoint                                                    | Behavior                                                                                         |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| GET /api/v1/notification-preferences                        | Stored settings/version, or defaults/version 0 without a write                                   |
| PUT /api/v1/notification-preferences                        | Full `{expectedVersion,settings}` replacement; unknown/missing fields rejected                   |
| GET /api/v1/notification-destinations/email or /telegram    | Own destination, revision and verification metadata; absent version 0                            |
| POST /api/v1/notification-destinations/email                | `{expectedVersion}` binds current confirmed Supabase Auth email                                  |
| POST /api/v1/notification-destinations/telegram             | `{expectedVersion}` revokes old binding, returns a one-time `/start CODE`, valid 600 seconds     |
| DELETE /api/v1/notification-destinations/email or /telegram | `{expectedVersion}` unlinks, retains monotonic revision tombstone; cancels pending Telegram link |
| GET /api/v1/notification-digests                            | Cursor-paginated frozen batch history                                                            |
| GET /api/v1/notification-digests/:id                        | Frozen content and at most ten ordered member delivery IDs                                       |
| GET /api/v1/notification-deliveries/:id                     | Delivery, latest twenty attempts, moreAttempts and digestId when applicable                      |
| GET /api/v1/notification-deliveries/:id/attempts            | Cursor pagination over full attempt history                                                      |

Settings contract lives in src/domains/notifications/schemas.ts and is independently validated in PostgreSQL. Defaults: paused false, UTC, minimumSeverity informational; quietHours disabled, 22:00–07:00; criticalBypassQuiet false; both channels disabled. Telegram defaults to immediate; email to daily; digestTime 09:00, weeklyDay 1 (ISO Monday). Explicitly set the user's IANA time zone before enabling local-time schedules. Channel frequency is immediate/daily/weekly. Full replacement avoids ambiguous nested patch behavior. Copy current settings, change the intended field and submit the current version.

## Policy order

Website alerts remain available independently of external channel opt-in. Delivery checks global channel enablement, pause, verified destination/current recipient revision, current authorizing module/channel, severity threshold, quiet hours and configured frequency. Severity order: informational, low, medium, high, critical. All severities follow the chosen digest frequency; criticalBypassQuiet only bypasses quiet hours for individual critical alerts. It never makes a digest containing ordinary items bypass quiet hours.

Pause defers five minutes; quiet hours defer until outside the window; digest items wait for their next scheduled slot. These waits do not consume provider attempts. Channel/module disable or severity exclusion suppresses pending individual work; suppression does not replay on re-enable. Missing/revoked/changed destinations block. Existing bound work never silently targets a replacement recipient, even after manual retry. Reissue/reconciliation across recipient or frozen-policy changes is intentionally not automated.

A dedicated per-owner/channel advisory guard precedes routing/recipient row locks. Claim uses try-lock plus SKIP LOCKED with a maximum fifty-candidate scan, returning at most ten leases (the dispatcher asks for one). Preference edits lock email then Telegram; destination changes lock their channel. Hash collisions serialize unrelated owners but never grant access. Module policy is also checked immediately before network sending. No database check can recall a request already in flight.

## Time behavior

Quiet windows use half-open local times, support midnight crossing and reject equal start/end (use pause for all-day suspension). The helper advances actual UTC minutes and evaluates the saved IANA zone; it does not cache UTC offsets. This handles both spring gaps and repeated autumn hours. Minute precision is intentional; the bounded search covers up to forty-eight hours. Critical bypass is explicit and off by default.

Daily/weekly slots derive from each source delivery's creation time. Late workers process missed slots rather than moving them to tomorrow indefinitely. ISO weekdays run Monday 1 to Sunday 7. PostgreSQL AT TIME ZONE resolves a nonexistent digest wall time across the spring gap and chooses standard time in an ambiguous autumn hour; an overlapping quiet window can defer further. Exact firing depends on cloud wakeup frequency and backlog, not a hard real-time guarantee. Changing time zone/frequency applies to unbatched work at the next policy evaluation; existing notBefore delays can persist until the former due time. This conservative delay avoids a mass immediate replay and should be exposed by future UI.

## Destinations and Telegram

Email verification derives solely from auth.users.email plus email_confirmed_at under a private definer function. Before sending, both must still match the stored verified destination. Alternate addresses and separate email challenge flows are unsupported. Rebinding/unlinking increments the destination revision; no address is copied into execution/attempt logs.

The server generates 256-bit random base64url linking codes, stores SHA-256 only and returns the raw code once in a no-store response. Treat it as a secret. Send the command in the private chat of the configured official bot. POST /api/webhooks/telegram checks X-Telegram-Bot-Api-Secret-Token with a constant-time comparison before bounded JSON parsing. Linking accepts only a private, non-bot sender whose numeric ID equals the chat ID. Usernames/groups/forwarded actor substitutions cannot establish ownership. Code consumption checks expiry, destination revision and single use; update_id is deduplicated transactionally. One verified chat can belong to only one user. Webhook replies reveal no account/code validity and do not pretend to send a bot confirmation. Other commands are acknowledged and ignored until shared-service handlers are implemented.

Owner settings writes are limited to 30/minute; destination changes to 10/hour; link consumption to 100/minute globally. Invalid/expired code attempts are recorded only as update IDs, never raw messages/codes. Token and update tables are private, RLS enabled and inaccessible to API roles, including direct service-role reads. A service-only narrow RPC consumes links. Expired token/update cleanup still needs a bounded retention policy; update dedupe must cover Telegram replay behavior.

## Digests and retries

At a due slot, the same cloud delivery worker groups at most ten eligible pending deliveries for one owner/channel/frequency. Each member uses its source-authorized subject/details, never another correlated module's disabled-channel content. The batch freezes title, ordered plain-text body (max 3500 characters), severity, policy revision, recipient ID/revision and membership. Subject/details are clipped to 120/160 characters per item. Larger backlogs form additional small batches. New observations cannot mutate a previously sealed message under the same key.

A digest has its own outbox envelope with event_id null and digest_id set; each individual member becomes batched, with a unique membership constraint. No fake website event is created to host the batch. The envelope alone can be sent/retried. Its stable digest key survives retries; member rows cannot be retried independently. Acceptance/delivery propagates atomically to members, after which successful members cannot be resent. Telegram and email remain separate envelopes and can succeed independently.

Every retry rechecks current globals, each member's module/severity eligibility, membership count and recipient revision. Policy revision changes conservatively block a frozen digest; member revocation/deletion also blocks it. Quiet hours and pause defer without changing frozen content. Member acceptance and final envelope completion share one lease fence; expiry during propagation rolls back all member changes. Deleting a member cascades its membership, and the frozen-count check prevents later sending its retained text. Coordinated retention/deletion of frozen text is still required; no memory-derived data is permitted here.

attempts counts leases/history; send_attempts counts unique authorizations immediately before a provider request. Repeated authorization of one lease counts once. A retry budget starts at five, owner retry can extend it up to twenty, and Retry-After is bounded to a day. failure_attempts separately bounds failed/expired attempts, including pre-provider failures, so repeated authorization/transport faults cannot retry forever. Deferrals consume neither counter. Either exhausted counter stops automatic retry. Lease expiry recovers through the same durable reaper. Deferral history can exceed twenty rows, hence cursor pagination. Accepted requires an authorized attempt and provider message ID; accepted is not delivered. Stable internal keys do not promise exactly-once external delivery. Network/malformed/deadline uncertainty blocks delivery_uncertain; the later retry-guard migration forbids owner retries of current and legacy uncertain acceptance until reconciliation. Outbound registries are empty, so configured destinations alone do not activate delivery; the worker records provider_not_configured.

## Verification and rollout

PGlite applies all immutable migrations and simulates authenticated/anon/service roles. Tests cover defaults, strict SQL/client validation, version conflicts, RLS and denied writes, confirmed email, recipient revisions, Telegram link expiry/replay/ownership, policy order, quiet/DST/weekly slots, critical bypass, digest limits/frozen retry, member invalidation and late-lease atomic rollback. HTTP smoke tests exercise unauthenticated/Origin/setup boundaries; no hosted Auth/PostgREST or real provider success is claimed.

Apply 20261220064633_notification_policy.sql to a disposable Supabase project after existing migrations. Keep app_private outside exposed schemas; verify grants, auth.users column access, invoker wrapper return shapes, advisory locks and independent-session routing/changes before production. No new paid dependency, local production worker or environment variable. See DEPLOYMENT.md for webhook configuration. Transport code and mocked tests now exist (DELIVERY-ADAPTERS.md). Remaining work: durable provider request journal/quota reservations, adapter activation/live tests, templates, provider bounce signatures, unsubscribe, full bot commands, hosted race tests and backlog/retention monitoring.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.
