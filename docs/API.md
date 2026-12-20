# Server API (v1)

No visual interface implemented. Root responds with JSON product metadata. Responses are no-store; errors include a request ID and safe code. Validation rejects unknown config fields, unsafe cursor values, invalid JSON/media types and bodies over 8 KiB. Mutation Origin must exactly match APP_URL. HTTPS Secure cookies mean plain HTTP development is useful for unauthenticated smoke tests only; use HTTPS cloud previews for real sign-in.

| Method | Path                              | Access / behavior                                                                                                       |
| ------ | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| GET    | /                                 | Public JSON server metadata                                                                                             |
| GET    | /api/v1/health                    | Public configuration health; 503 setup_required, or configured with liveConnectivity:not_checked; not a readiness proof |
| POST   | /auth/sign-in                     | Exact Origin; JSON email; existing-user PKCE magic link, app/SMTP rate limits                                           |
| GET    | /auth/callback                    | PKCE browser cookie + valid Supabase code; no redirects                                                                 |
| POST   | /auth/sign-out                    | Verified session + Origin; local session sign-out                                                                       |
| GET    | /api/v1/session                   | Verified session identity                                                                                               |
| GET    | /api/v1/modules                   | Verified session; all eleven registrations and own settings, honest integration setup status                            |
| PUT    | /api/v1/modules/:moduleId/config  | Verified session + Origin; validated config saved by owner RPC                                                          |
| POST   | /api/v1/modules/:moduleId/run     | Verified session + Origin; Idempotency-Key header, 1-128 letters/digits/underscore/hyphen; returns jobId, 202           |
| GET    | /api/v1/modules/:moduleId/history | Own execution history; limit/cursor                                                                                     |
| GET    | /api/v1/jobs                      | Own job history; limit/cursor                                                                                           |
| POST   | /api/v1/jobs/:jobId/retry         | Verified session + Origin; dead/blocked/cancelled job child, idempotent, 202                                            |
| POST   | /api/internal/dispatch            | Server Bearer secret only; bounded schedule/reap/execute sweep                                                          |

Pagination defaults to 25, maximum 100, and uses opaque base64url JSON timestamp/UUID cursors; nextCursor is null when exhausted. HTTP 400 invalid input, 401 missing/invalid session, 403 invalid Origin, 409 disabled or nonretryable job, 413 oversized body, 415 wrong media type, 429 rate limited, 503 missing setup/upstream unavailable. Never expose database/provider error bodies.

Example config body (all fields parsed and defaulted by Zod before the SQL RPC):

```json
{
  "enabled": true,
  "schedule": { "intervalMinutes": 60, "timeZone": "Asia/Kolkata" },
  "notifications": { "telegram": false, "email": false }
}
```

No client-supplied user IDs, next_run_at or raw database mutations. User-facing APIs carry the Supabase session and RLS; worker RPCs are inaccessible to ordinary users. Cookie auth/PKCE and deployment configuration: AUTH.md. Queue behavior: JOBS.md.

## Personal context endpoints

Evidence, personal memory, scoped user-attested skill claims and versioned preferences are implemented. See [MEMORY-API.md](MEMORY-API.md) for all inspect/PUT correction/export/DELETE routes, strict inputs, epoch/version conflict handling and consent/reset/erase semantics. These reuse the existing verified user client, Origin enforcement and no-store responses. Memory collection starts off; reading records never infer skills. All original module APIs remain unchanged.

## Results, domain events and notifications

Implemented owner-only paginated result/event/notification lists, event and consumer details, alert/source/delivery history and manual retry of dead consumers or failed/blocked channels. All reads verify session/RLS; retry POSTs enforce Origin and ownership. No public publish/send/complete endpoint. See EVENTS-OUTBOX.md for exact paths, cursor conventions, caps and states. These are backend APIs, not a designed notification-center UI. Internal dispatch response now reports {prepared,stages}.

## Notification preferences, recipients and digests

See [NOTIFICATION-POLICY.md](NOTIFICATION-POLICY.md) for complete request/default/version contracts. GET/PUT /api/v1/notification-preferences manages global settings; GET/POST/DELETE /api/v1/notification-destinations/:channel inspects, verifies/links and unlinks. No arbitrary recipient payload. GET /api/v1/notification-digests and /:id expose owner batch history/membership; GET /api/v1/notification-deliveries/:id/attempts paginates growing lease history. POST /api/webhooks/telegram verifies the server secret before parsing and consumes only private-chat /start linking codes; other commands are not implemented. This endpoint does not use browser Origin/cookie authentication; all owner mutations do.

GET /api/v1/notification-setup is owner-authenticated and returns transport capability, credentialsPresent booleans, inactive/liveTested:false status and activation blockers; it never returns credentials, addresses or fabricated provider health. It performs no external send. Delivery lookup status unknown is now available in the provider contract for unsupported status queries; it is not a stored database delivery state or an accepted send result.
