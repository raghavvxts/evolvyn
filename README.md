# LifeOS

Cloud-native personal intelligence and continuous-growth platform foundation. Canonical repository: [raghavvxts/evolvyn](https://github.com/raghavvxts/evolvyn). Eleven module registrations; website, Telegram and email will share one backend. Next.js API runtime, Supabase SSR auth and PostgreSQL durable jobs are implemented. No production deployment or live integration exists yet.

Run `npm ci` then `npm run check`. Node 24 LTS required for deployment. Checks include an in-memory PostgreSQL test engine and temporary production HTTP smoke servers; neither is production infrastructure. See docs/API.md, AUTH.md and JOBS.md for the server foundation. See HANDOFF.md for verified status, docs/ROADMAP.md for implementation order, and docs/UI-SKILLS.md for installed design options. Production must never rely on local processes or files.

Architecture consolidation is documented in [docs/CONSOLIDATION.md](docs/CONSOLIDATION.md). Six product systems preserve every original module; Growth/Innovation and most shared intelligence services are planned. The manual [personal development memory](docs/PERSONAL-MEMORY.md) backend now supports evidence, scoped skill claims, preferences and owner controls; see [API controls](docs/MEMORY-API.md). Memory must distinguish reading from demonstrated ability. The consolidation checkpoint preserved existing code; the subsequent memory milestone adds an additive migration and APIs. No UI is designed.

[Domain events and transactional outbox](docs/EVENTS-OUTBOX.md) now persist module results, leased consumer work and deduplicated alert/channel delivery history with retry/recovery. No live source/channel adapter is enabled; global notification policy and hosted validation remain pending. No UI design.

Global operational notification preferences, verified email/Telegram destinations, IANA quiet hours and bounded daily/weekly digest outbox are implemented server-side. See [policy/API guide](docs/NOTIFICATION-POLICY.md). Channels default off; actual providers, hosted setup and real delivery verification remain pending. No visual UI has been started.

Telegram/Resend plain-text transport classes now have mocked HTTP coverage; they remain disconnected from dispatch pending hosted verification and delivery safeguards. See [hosted verification](docs/HOSTED-VERIFICATION.md) and [delivery setup](docs/DELIVERY-ADAPTERS.md). No cloud project or real delivery has been configured.
