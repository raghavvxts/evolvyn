# First usable product milestone

User direction: retain records and instructions for every module; prioritize one working module and the website, then extend incrementally. This changes delivery order, preserves the cloud-only architecture and all original requirements, and defers additional exploratory infrastructure work unless needed for this flow.

## First module: LifeOS Briefing

Recommended first slice: authenticated website, owner-managed priorities/deadlines/reminders, deterministic concise daily briefing, manual execution through the durable queue, stored results/history and notification-center integration. Optional cloud AI can enrich an available deterministic briefing. Reading or task completion must never silently promote a personal skill.

Start with sign-in/session handling, the daily workspace, manual items, Briefing settings/run/history, and clear integration setup states. Reuse the existing module registry, owner authorization, RLS, jobs, events and notification services. Inspect existing entities before introducing tables; add immutable migrations and owner/RLS tests only for actual missing persistence. No production data in local files. A temporary development preview is not production hosting.

Acceptance: two users cannot inspect/change each other's items or briefings; adding/editing/completing an item is reflected in the next briefing; repeated execution has stable deduplication; persisted results survive browser closure; empty/error/loading states are usable; keyboard and mobile flows are verified. No fabricated content, metrics, integration status or delivery receipts. Telegram/email remain first-class follow-on acceptance requirements using the same stored briefing; do not activate transports until provider reliability/setup and real recipient checks pass. Website completion alone does not mean channel completion.

## Preserved module ledger

All modules remain registered. Current module handlers are foundation contracts; none is a completed live integration. Existing shared backends are reusable infrastructure, not evidence of module completion. Detailed purposes and execution rules remain in MODULES.md; domain/system requirements remain in PRODUCT-SYSTEMS.md and INTELLIGENCE-SERVICES.md.

| ID                    | Preserved next implementation and verification requirement                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| briefing              | First delivery priority: owner items → durable run → stored concise briefing → website/history; later verified channel delivery             |
| project-sentinel      | Authorized GitHub owned-repository commits/PRs/issues/deployment activity; verify OAuth isolation and dedupe                                |
| opportunity-radar     | Legitimate career sources, worldwide/unpaid eligibility and deadlines; attribution, matching and duplicate tests; no application submission |
| ai-intelligence       | Legitimate research/news/release sources; attributed observations, dedupe and optional summaries                                            |
| finance-ipo           | Official exchange/issuer events; source/time and unofficial-rumour labels; no financial transactions                                        |
| release-radar         | Official vendor/GitHub versions and notes; version tracking and important-update dedupe                                                     |
| price-watcher         | Permitted APIs/sources; observed price history, target alerts, fees/eligibility where available; no invented historical prices              |
| paper-scout           | OpenAlex/arXiv metadata and original links; topic/relevance explanations and optional abstract summaries                                    |
| uptime-guardian       | SSRF-safe checks, bounded timeouts, incident/recovery history and compatible TLS observation                                                |
| subscription-guardian | Manual recurring records, renewal reminders and cost summaries; no banking credentials/payments                                             |
| domain-deployment     | Authorized registrar/DNS/hosting sources; domain/TLS expiry, availability and changes with attribution                                      |

Every module retains config validation, enable/disable, schedules, cancellation, ownership/RLS, errors/health, history and centralized notification rules. Track actual implementation and external setup separately when extending this ledger. No duplicate business logic in website, Telegram or email.

## UI selection gate

Installed skills were discovered through host metadata; ui-building instructions were read. User subsequently approved visual implementation with relevant installed skills, subtle Apple-like design, Framer Motion and 21st.dev patterns. First website/Briefing code now exists; see BRIEFING-WEBSITE.md for exact tested scope and live setup limits. Then read selected specialist instructions fully and implement this slice in small verified milestones. Keep branding configurable. Publish a cloud URL only after actual setup/deployment verification; the disposable verification database is not implicitly production.
