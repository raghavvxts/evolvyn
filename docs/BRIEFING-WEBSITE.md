# First Briefing website slice

Implemented 2026-12-24. This is application code and verified test behavior, not a production deployment or live channel delivery claim.

## Website

The root now renders a responsive authenticated-workspace interface instead of the old JSON foundation response (health remains /api/v1/health). Today now uses the approved Orbit canvas: saved briefing, real priority preview, focus encouragement and the full editable priority list. Users can enable/pause Briefing, add/edit/complete/reopen/delete items, search loaded items, paginate, queue execution, inspect history and explore all eleven module records. Focus opens a selected real item and completes it via the same timestamp-fenced resource API. The floating dock exposes Today, Focus, Modules, History and Preferences on desktop/mobile. Preferences currently shows account/module/schedule status and explicit channel setup state; full preference editing remains a later slice.

The existing email-link sign-in uses the existing Auth endpoint, PKCE and Secure/HttpOnly cookies. Existing accounts only; no public sign-up added. HTML Auth callbacks redirect to the configured exact APP_URL root; non-HTML callers retain JSON. Account creation, SMTP/link delivery and deployed auth redirects still require real cloud setup and verification. No credentials, personal fixtures or user data are shipped in frontend code. Missing configuration shows a setup state and disables authenticated mutations. No local storage or browser worker is used for persistence or automation.

## Inputs and execution

Reuse resources with module_id=briefing, source=manual-briefing and generated external IDs. Settings: title (120 chars), notes (1000), kind priority/deadline/reminder, priority high/normal/low, optional ISO dueAt and done. Due inputs use browser local time and serialize explicit UTC instants. Server validates strict schemas; owner identity comes from verified Auth and RLS. Resource updates/deletes require expectedUpdatedAt and conditional timestamp filters; missing/stale/foreign rows produce generic conflicts. Items can be managed while a module is paused once its config exists. Deleted source items do not erase existing saved briefing snapshots; the delete confirmation makes this explicit. Retention/full workspace erasure remains separate from personal-memory erasure.

Endpoints:

- GET /api/v1/briefing: latest owner briefing artifact only.
- GET /api/v1/briefing/items: existing limit/cursor pagination.
- POST /api/v1/briefing/items: {item}.
- PATCH /api/v1/briefing/items/:id: {item,expectedUpdatedAt}.
- DELETE /api/v1/briefing/items/:id: {expectedUpdatedAt}.

Existing module config/run/history APIs are reused. The first item requires a module config; enable Briefing first. Mutations require exact Origin. No new migration/grant or schema table is needed; existing owner resource policies and foreign keys apply.

Dispatcher now registers only the Briefing handler. It reads at most 100 latest open manual items, checks cancellation, ranks by importance/due instant/stable ID, stores at most ten summarized entries without notes, and emits one bounded module.finding event. A SHA-256-derived correlation identity stays within event key bounds. Shared complete_job persists result/event under its lease fence; no external effect is written by the handler. Retries retain the existing job effect identity. Optional AI is not required or invoked. Reading/skill memory is never accessed. Other module handlers remain unconfigured.

Cloud scheduling/dispatch must actually be deployed/configured to process queued work. The UI distinguishes queued from executed and provides history refresh. An HTTP request enqueues; it does not claim a finished briefing. Channel transports remain unregistered. A website feature is not proof of Telegram/email delivery or production readiness.

## Design and security

Approved skills: ui-building with relevant emil-design-eng, apple-design, impeccable, animate and mobile-native guidance; use other installed skills when their actual purpose applies. All installed skills are not indiscriminately executed. Missing Impeccable launcher/supporting resource access was recorded; PRODUCT.md and DESIGN.md establish project context directly. No paid generation or new provider subscription.

21st reference: [Dashboard Sidebar by Arun J Dass](https://21st.dev/@arunjdass/components/dashboard-sidebar). Adapted grouped sidebar structure and micro-contrast, using original Evolvyn tokens, semantic controls and real setup states. No imported demo metrics/workspaces, registry installer or extra UI framework. Framer Motion and Lucide are production dependencies; Playwright is development-only.

Approved Orbit styling uses a warm neutral canvas, periwinkle and rose tiles, oversized Arial/grotesk typography, asymmetric cards and a floating dock with 160–200 ms transitions. MotionConfig honors reduced motion; native dialogs manage focus/escape/return focus; CSS covers safe areas, input size, touch feedback and keyboard outlines. Date label initially uses a server-provided stable string then localizes after hydration. The initial browser hydration mismatch was fixed and browser tests assert zero page errors on the connected fixture flow.

HTML gets per-request nonce script CSP via Next proxy; APIs/Auth retain default-src none. Only same-origin connections/assets allowed; no inline script allowance. Inline styles are permitted for React/Framer Motion. No third-party font or remote runtime code. Dynamic root avoids caching personalized HTML/nonces. Existing security headers remain.

## Verification and limits

Node 24 full checks cover all migrations/RLS, two new Briefing tests, API smoke, strict types, lint, format and production build. Briefing database test exercises owner CRUD/forgery denial, stale timestamp writes, actual handler/executor with a test-only source adapter, durable SQL completion, isolated stored result and domain event. This is not live PostgREST transport verification.

Three Chromium browser tests cover connected fixture add/edit/complete/queue/history/modules, mobile dialog Escape/focus/overflow with reduced motion, and genuine unconfigured-server setup state. Connected responses are intercepted only inside tests, never the application. Tests assert zero page errors; do not report these as real Auth/cloud/provider tests. Manual browser visual checks covered desktop and 390px mobile. Physical phone behavior and real cloud sign-in remain unverified.

21st read-only UI review returned no errors. Its no-framer-motion warning conflicts with the explicit user request and was intentionally retained. Autofocus is scoped to a user-opened native dialog, not page load. Color-token suggestions include token declarations; future visual work should keep all styling centralized.

Run npm run check, then npm run test:ui after installing Chromium with playwright install chromium. CI installs browser dependencies and runs the same UI suite. Temporary preview servers are development/test tools only; never production hosting.

## Orbit promotion — 2026-12-24

User selected Orbit; comparison route/picker and all sample code removed. Main components use existing use-workspace owner API state. Source handlers/auth/RLS/jobs/events/outbox were not changed. Native snapshot dialog contains actual stored results; its separate generation control still queues work. Current Focus is a productivity view, not a new automation module or a proficiency assessment. Root /prototypes/directions now returns 404. See DESIGN.md and UI-DIRECTIONS.md.

## Appearance refinement

Orbit now supports System-default Light/Dark appearance, browser-local override, same-origin tab/device synchronization and nonce-authorized pre-paint setup. Apple-inspired controls/materials retain reduced-motion/transparency/contrast fallbacks. Existing backend/session/RLS/job/channel contracts unchanged; production setup remains separate. No new env/dependency/migration. See [APPEARANCE.md](APPEARANCE.md) for semantics, reference attribution and exact test coverage.
