# Six product systems and preserved requirements

Status: consolidated product specification, not implemented system dashboards or new domain engines. Evolvyn remains a cloud-only, free-first modular monolith with website, Telegram and email sharing identity, services, database and scheduling. This adds scope to the original master requirements; all original modules and security/deployment gates remain.

## Existing module ownership

| Product system                 | Existing automation IDs (unchanged)                                 | Boundary                                                                     |
| ------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Growth & Learning              | None yet; new capabilities added incrementally                      | Demonstrated skills, adaptive learning, retention and practical growth       |
| Career & Opportunity           | opportunity-radar                                                   | Opportunities, eligibility, applications and preparation                     |
| Innovation & Technology        | ai-intelligence, paper-scout                                        | Discovery of technologies/repositories/research and evidence-backed ideas    |
| Finance & Savings              | finance-ipo, price-watcher, subscription-guardian                   | Information, prices/deals, subscriptions, expenses and savings               |
| Developer & Digital Operations | project-sentinel, release-radar, uptime-guardian, domain-deployment | Existing owned projects and monitored digital infrastructure                 |
| Personal Life & Productivity   | briefing                                                            | Tasks, responsibilities, knowledge vault, planning and consolidated briefing |

A module has one primary system owner. Other systems consume its stored evidence/events instead of cloning its implementation. Repository discovery belongs to Innovation; existing owned-repository monitoring belongs to Operations. Both use shared GitHub integration. All eleven IDs remain valid in configurations, jobs, history and API URLs. The six systems are groupings, not six new microservices or replacements for modules.

## Growth & Learning Engine

Required capabilities: evolving evidence-backed skill profiles and prerequisites; adaptive beginner/intermediate/advanced paths; AI teaching with explanations, examples, diagrams, code walkthroughs, Socratic questions, misconception detection and hints before full solutions; spaced repetition, cumulative quizzes and retention checks; exercises, mini-projects, architecture/debugging challenges, research reproduction and contribution tasks linked to GitHub evidence.

Interview Academy covers DSA, programming fundamentals, OS/DBMS/networks, OOP/software engineering, AI/ML, system design, behavioral interviews and technical communication. Communication Coach covers technical writing, presentations, project explanations, interviews and professional email/docs. Growth Analytics reports daily activity, weekly reviews, monthly competency, demonstrated skills, projects and retention. Measure improvement, not feed consumption. Personal development memory is mandatory; see PERSONAL-MEMORY.md. No teaching or assessment engine exists yet.

## Career & Opportunity Intelligence

Required capabilities: worldwide jobs/internships; remote/onsite/hybrid; paid/unpaid clearly labeled; eligibility/graduation-year and international restrictions; application tracking and follow-ups; interview preparation; hackathons, coding competitions, scholarships/fellowships, student discounts/developer packs; employer intelligence, skill gaps and deadlines. Never submit applications automatically.

User-supplied initial preferences must be retained exactly:

```ts
{
  geographicScope: "worldwide",
  workArrangements: ["remote", "onsite", "hybrid"],
  includeInternational: true,
  minimumStipend: 0,
  includeUnpaid: true,
  notificationMode: "balanced"
}
```

Zero is a valid minimum. Never filter away unpaid opportunities by imposing a stipend floor. Routine matches go to daily digest; urgent deadlines and exceptionally relevant matches may notify immediately under user rules. The manual preferences backend now persists these defaults and user updates; no match engine or opportunities integration exists yet.

## Innovation & Technology Intelligence

Required capabilities: GitHub discovery/trending/new repositories, contribution/good-first-issue matching; emerging technologies, AI models/frameworks, developer tools, cloud/infrastructure, databases/APIs; papers, technical communities, product launches, competitors, adoption analysis; project ideas, weekly build challenges and explainable innovation ranking.

Investigate legitimate GitHub APIs, Hacker News, Product Hunt, arXiv/OpenAlex, Dev.to, Reddit communities, engineering blogs, official docs and public releases. These are candidate sources, not configured integrations or permission to scrape. Verify APIs/terms/quotas and attribution per adapter. Do not invent a GitHub Trending API or assume unsupported feeds are available.

Every idea must include problem, target users, supporting evidence, existing solutions/competitors, qualified novelty assessment, technical approach/architecture/stack, MVP scope, difficulty/effort, portfolio/learning value, and related papers/APIs/repos. Verify alternatives before claiming novelty. Adoption profiles consider activity, contributors, releases, documentation, integrations, community, jobs and industry evidence; popularity is not production maturity. None of these analyses is currently operational.

## Finance & Savings Intelligence

Required capabilities: IPO calendar/subscriptions/allotment/listing and changes; unofficial GMP/rumors distinctly labeled; price monitoring/reliable history; coupons and eligibility/expiry/verification; food/grocery/electronics/clothing/student software/travel/movie offers; subscriptions/renewals, manual expenses and evidence-backed monthly savings.

User-supplied initial preferences:

```ts
{
  enabledCategories: [
    "food_delivery", "groceries", "electronics", "clothing",
    "student_software", "travel", "movies_entertainment"
  ],
  notificationMode: "balanced"
}
```

IPOs: distinguish official issuer/exchange announcements, third-party reports and rumors; retain source and event/retrieval timestamps/history. GMP is unofficial and never guaranteed profit. Coupons distinguish published/reported/tested/unverified; never claim checkout testing without an actual permitted test. Prices distinguish observations from current quotes, and include available shipping/fees/eligible discounts. No fabricated history. Savings distinguish potential from realized amounts; calculate realized savings only from user-approved purchase evidence. Never trade, initiate payments or collect banking credentials.

## Developer & Digital Operations

Required capabilities: owned GitHub commit/PR/issues; CI/build failures; Vercel deployment health; website/API uptime; domain/DNS/TLS; dependency updates, CVEs/advisories, breaking changes, software releases, macOS/OCLP; Evolvyn infrastructure itself. Use authorized shared integrations, SSRF-safe probes and verified advisories. Changes/remediation require appropriate user approval; discovery does not authorize repository writes/deployments.

## Personal Life & Productivity

Required capabilities: daily briefing; deadlines, assignments/exams, calendar/email intelligence, tasks/reminders, knowledge vault, weekly planning/progress, events, important documents/certificates. Support manual records and authorized integrations. Do not presume university systems, inbox or calendar access. A knowledge-vault bookmark is exposure, not proof of mastery. The briefing coordinates stored domain evidence and actions rather than creating independent copies.

## Controls and all three interfaces

Each system needs independent enable/config controls, with existing module settings preserved. A disabled parent gates new jobs and notifications without destroying child settings. Memory collection/use is separately controllable and never enabled by merely viewing a feed. Per-domain onboarding shows not-configured/provider-disabled states.

Website eventually exposes global and six-system dashboards, automation library/config/history, learning/research/opportunity workspaces, integrations, notifications and settings. Telegram adds search/discovery, teaching/quizzes, briefings, opportunities, IPO/deals, project state and acknowledgements/preferences using shared services. Email provides daily briefings/digests, learning summaries, critical/security alerts and weekly growth reviews. Existing commands/security/linking/delivery requirements remain. All interfaces should be concise and action-oriented. Visual work waits for explicit installed-skill selection; final Cloudflare audit remains after implementation/UI/hardening.
