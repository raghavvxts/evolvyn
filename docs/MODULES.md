# Modules

- **01 Evolvyn Briefing** (`briefing`): Daily priorities, deadlines, reminders and pending actions. Integration: Internal user records; optional cloud AI.
- **02 Project Sentinel** (`project-sentinel`): GitHub commits, pull requests, issues and deployment activity. Integration: GitHub OAuth and API.
- **03 Opportunity Radar** (`opportunity-radar`): Career opportunities, eligibility and application deadlines. Integration: Allowlisted official career feeds; never submit applications.
- **04 AI Intelligence Feed** (`ai-intelligence`): AI research, ecosystem news and framework announcements. Integration: Allowlisted RSS and official release APIs.
- **05 Finance & IPO Watchtower** (`finance-ipo`): IPO dates, exchange announcements and financial reminders. Integration: Official exchange sources; informational only, no transactions.
- **06 Release Radar** (`release-radar`): Software releases, macOS tools and OpenCore Legacy Patcher updates. Integration: GitHub releases and official vendor feeds.
- **07 Price Watcher** (`price-watcher`): Product price history and target-price alerts. Integration: Permitted product APIs; source-specific terms and limits.
- **08 Research Paper Scout** (`paper-scout`): Research metadata, topics, relevance and abstract summaries. Integration: OpenAlex and arXiv APIs.
- **09 Website Uptime Guardian** (`uptime-guardian`): Availability, latency, incidents and TLS expiry. Integration: SSRF-safe HTTP checker; TLS inspection requires compatible runtime.
- **10 Subscription Guardian** (`subscription-guardian`): Manual subscriptions, renewal reminders and cost summaries. Integration: User records; never banking credentials or payments.
- **11 Domain & Deployment Watcher** (`domain-deployment`): Domain expiry, DNS, TLS and hosting deployment changes. Integration: RDAP, DNS, Vercel and authorized registrar APIs.

Contract: `src/core/module.ts`. All modules register immediately, default disabled, validate shared settings, delegate execute/status/history to injected application services. Briefing now has a deterministic manual-resource handler; the other ten handlers are foundation contracts, not completed integrations. Next: module-specific schemas and real adapters. API responses expose registry metadata, honest integration setup state and owner configuration; history is cursor-paginated. Bot integration remains pending.

Execution: authorize owner, validate versioned config, enqueue durable job, claim lease, bounded adapter call, persist artifacts and notification outbox atomically, complete job. Exceptions become sanitized diagnostics and retry/dead-letter state. Every handler must accept cancellation and use idempotency keys. Never report success for an unconfigured source.

Worker execution now carries a stable idempotencyKey in ExecutionContext, preserved across manual retries. The dispatcher registers Briefing’s manual-resource handler; other modules still record setup_required. Shared interval schedules operate in SQL; other module-specific config and external adapters remain pending.

## Six-system ownership (planned metadata)

The original eleven IDs are preserved. PRODUCT-SYSTEMS.md maps each to one system; Growth has no schedulable module yet and Innovation's existing feed/scout are registered but not integrated. Add extra schedulable capabilities only when implemented, in the existing registry/catalog/queue. Before expanding, replace exact-eleven assertions with an immutable required-original-ID subset plus uniqueness checks and remove the hardcoded API row limit. Group-level controls must preserve child settings and gate execution/delivery consistently. No grouping or new capability code is implemented in this documentation checkpoint.

Handlers may now return bounded data and typed module.finding/v1 events. Buffer results and use shared fenced completion; never publish/write effects before it. Domain notification consumers/relays do not add new automation IDs, so the original eleven registrations remain unchanged. The initial coordination milestone had no source adapters; Briefing now reads actual manual resources. Unconfigured handlers still produce no result/event. See EVENTS-OUTBOX.md for fields, limits and retry identity.

## Incremental product delivery

User requests one working module plus the website first. Briefing is the recommended first slice. All eleven module requirements and individual next acceptance steps remain tracked in [FIRST-PRODUCT-MILESTONE.md](FIRST-PRODUCT-MILESTONE.md). Other registry entries must show honest unconfigured status until implemented.

Current first website/Briefing behavior and setup limits: [BRIEFING-WEBSITE.md](BRIEFING-WEBSITE.md). All other module records remain preserved.

## Approved Orbit website

User selected Orbit as the actual interface. The root uses open layout, large typography, asymmetric tiles and floating Today/Focus/Modules/History/Preferences navigation. Existing owner API/session/queue contracts retained; no schema/grant/provider changes. Prototype route/data/picker removed. Production cloud/Auth/dispatcher/delivery setup remains pending. See [UI-DIRECTIONS.md](UI-DIRECTIONS.md) and DESIGN.md.
