# LifeOS

Cloud-native personal intelligence and continuous-growth platform foundation. Canonical repository: [raghavvxts/evolvyn](https://github.com/raghavvxts/evolvyn). Eleven module registrations; website, Telegram and email will share one backend. Next.js API runtime, Supabase SSR auth and PostgreSQL durable jobs are implemented. No production deployment or live integration exists yet.

Run `npm ci` then `npm run check`. Node 24 LTS required for deployment. Checks include an in-memory PostgreSQL test engine and temporary production HTTP smoke servers; neither is production infrastructure. See docs/API.md, AUTH.md and JOBS.md for the server foundation. See HANDOFF.md for verified status, docs/ROADMAP.md for implementation order, and docs/UI-SKILLS.md for installed design options. Production must never rely on local processes or files.

Architecture consolidation is documented in [docs/CONSOLIDATION.md](docs/CONSOLIDATION.md). Six product systems preserve every original module; Growth/Innovation, shared intelligence and [personal development memory](docs/PERSONAL-MEMORY.md) are planned, not completed engines. Memory must distinguish reading from demonstrated ability. No source code or schema changed during this reconnaissance checkpoint.
