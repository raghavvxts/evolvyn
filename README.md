# LifeOS

Cloud-native personal automation platform foundation. Eleven module registrations; website, Telegram and email will share one backend. Next.js API runtime, Supabase SSR auth and PostgreSQL durable jobs are implemented. No production deployment or live integration exists yet.

Run `npm ci` then `npm run check`. Node 24 LTS required for deployment. Checks include an in-memory PostgreSQL test engine and temporary production HTTP smoke servers; neither is production infrastructure. See docs/API.md, AUTH.md and JOBS.md for the server foundation. See HANDOFF.md for verified status, docs/ROADMAP.md for implementation order, and docs/UI-SKILLS.md for installed design options. Production must never rely on local processes or files.
