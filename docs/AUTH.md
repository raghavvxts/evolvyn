# Authentication foundation

## Implemented

Supabase SSR cookie client in `src/server/cookie-client.ts`/`supabase.ts`, server-only environment/admin boundaries, and `verifyUser()` calling Supabase Auth `getUser()` for every protected request. Cookie presence or `getSession()` alone never authorizes access. User queries carry the user session and RLS remains authoritative; admin keys are not used to read user API data.

Email-link sign-in is `POST /auth/sign-in` with JSON email and exact configured Origin. Existing accounts only (`shouldCreateUser:false`), generic anti-enumeration response, database-backed IP/address/global limits and Supabase's own controls. On Vercel only, the platform x-vercel-forwarded-for header supplies rate-limit identity; elsewhere clients share a conservative unknown-IP bucket. IP/address values are HMAC-hashed and never persisted raw. The global cap is 50 app sign-in requests per 24-hour rolling window. Default Supabase Auth mail limits can be substantially lower; configure custom SMTP and verify actual quota.

`GET /auth/callback?code=...` exchanges the PKCE code through the SDK. Callback must use the same browser that initiated sign-in. No arbitrary next/redirect parameter is accepted. Sessions and code verifiers use Secure, HttpOnly, SameSite=Lax cookies, scoped to host and path /. Server-only clients refresh cookies within Route Handlers; no browser SDK or visual auth flow exists yet. A future Server Component UI must add the documented Supabase refresh/proxy pattern where necessary.

`GET /api/v1/session` returns verified ID/email. `POST /auth/sign-out` verifies session and Origin and signs out this session. Access JWTs already copied outside cookies may remain valid until their expiry; configure short expiry and Supabase session policy for production.

## Cloud setup and bootstrap

Provision users through trusted Supabase Dashboard administration until an explicit registration/invitation flow is implemented. Disable open registration in Supabase Auth; the application endpoint alone cannot prevent direct public Auth API signups. Require confirmed email. Configure APP_URL as the canonical HTTPS origin and allowlist exactly APP_URL/auth/callback in Supabase redirect settings. Use the default Supabase confirmation-link template that verifies via Supabase then returns a PKCE code; do not switch to a token_hash template without implementing its matching handler. Configure verified-domain custom SMTP separately from Evolvyn's planned Resend notification API.

No live account, SMTP delivery or refresh behavior has been verified against Supabase. Secrets and project accounts are absent. Publishable keys are not authentication; RLS and verified sessions protect data. Auth is fail-closed on missing setup and upstream errors. Do not expose or persist auth codes in logs, analytics or audit history. Production hosting access logs may include callback queries: disable/redact query capture in downstream observability.

## Verification

Tests exercise the real Supabase SSR SDK with a mocked Auth transport: PKCE proof, secure cookies, successful getUser and rejection by Auth despite cookies, and missing-verifier failure without token exchange. Production HTTP smoke checks cover unauthenticated routes, CSRF rejection, callback rejection and no external redirect. PGlite tests validate actual PostgreSQL RLS/RPC permissions with simulated Auth roles/uid; they are not live Supabase Auth tests.

Sources checked 2026-12-20: [SSR client](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [getUser](https://supabase.com/docs/reference/javascript/auth-getuser), [email PKCE](https://supabase.com/docs/reference/javascript/auth-signinwithotp), [Vercel request headers](https://vercel.com/docs/headers/request-headers).

## Disposable hosted verification

Actual Supabase password sign-in/getUser/getClaims, secure SSR cookie restoration using the application helper, JWT-bound owner RPC/RLS, refresh and sign-out refresh-token denial passed with synthetic users. Concurrent owner preference API writes produced one commit and one stale-version rejection. See HOSTED-AUTH-CONCURRENCY.md for method, exact limits, cleanup and pending privileged queue races. Password flow does not verify email-link/PKCE callbacks or SMTP. Sign-out refresh revocation does not imply immediate expiry of every issued access JWT.
