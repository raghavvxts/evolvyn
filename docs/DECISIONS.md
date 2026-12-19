# Architectural decisions

1. Modular monolith with eleven registered modules. Keeps shared security and delivery rules together while adapters remain extractable.
2. Supabase PostgreSQL owns durable queue state. Avoid a second managed queue initially; implement leases and transactional outbox rather than treating cron as queue. Supabase Cron proposed frequent clock because Vercel Hobby daily cron cannot support uptime intervals. Infrastructure is not configured.
3. Initial email adapter proposal is Resend: API and idempotency support, sufficient small personal quota; Brevo offers higher daily allowance but different integration/branding constraints. No provider activated. Domain ownership and free-plan restrictions must be checked during setup.
4. Website/bot/email share services and identity. Bot is webhook-only in production; no personal-device workers.
5. Strict TypeScript/Zod and Node test runner minimize dependencies. Next.js API runtime now implemented; no visual UI before explicit skill selection.
6. Cloud AI stays optional, metered, schema-validated and provider-independent. Provider selection deferred until actual model availability and free quota verification.
7. Free-first means constrained reliability, not guaranteed always-on service. Supabase inactivity pauses and service quotas must remain visible. Paid upgrades require explicit approval.

8. Existing-user-only PKCE email-link authentication uses Supabase SSR HttpOnly cookies and getUser verification. Avoid an unrequested public signup flow; bootstrap users in Supabase and disable open registration there. A browser SDK/proxy is deferred until selected UI needs it.
9. Embedded PGlite provides reproducible real PostgreSQL migration/RLS tests without cloud credentials; it cannot verify hosted Auth, pg_net/Cron, quotas or concurrent independent database sessions. Production still requires disposable Supabase validation.
10. Durable job retries use linked child jobs with a stable effect_key, immutable configuration snapshots and expiry-fenced completion. Setup-required is blocked; it is never successful module work. Optional one-minute cloud activation is explicit, not registered automatically.
