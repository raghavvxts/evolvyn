# Architectural decisions

1. Modular monolith with eleven registered modules. Keeps shared security and delivery rules together while adapters remain extractable.
2. Supabase PostgreSQL owns durable queue state. Avoid a second managed queue initially; implement leases and transactional outbox rather than treating cron as queue. Supabase Cron proposed frequent clock because Vercel Hobby daily cron cannot support uptime intervals. Infrastructure is not configured.
3. Initial email adapter proposal is Resend: API and idempotency support, sufficient small personal quota; Brevo offers higher daily allowance but different integration/branding constraints. No provider activated. Domain ownership and free-plan restrictions must be checked during setup.
4. Website/bot/email share services and identity. Bot is webhook-only in production; no personal-device workers.
5. Strict TypeScript/Zod and Node test runner minimize dependencies. Next.js deferred until runtime milestone; no visual UI before explicit skill selection.
6. Cloud AI stays optional, metered, schema-validated and provider-independent. Provider selection deferred until actual model availability and free quota verification.
7. Free-first means constrained reliability, not guaranteed always-on service. Supabase inactivity pauses and service quotas must remain visible. Paid upgrades require explicit approval.
