# Evolvyn handoff

Updated: 2026-12-24, Asia/Kolkata (client date verified).

## Current checkpoint — light/dark appearance and Apple-inspired refinement

User requested testing both dark/light and refining controls, layouts, materials, logic, colors and logos using Apple Design. Orbit remains the approved product identity. Added header/Preferences Light-Dark-System segmented controls, semantic dark tokens, adaptive Orbit mark, native form/control surfaces, inset button feedback and frosted dock. No new dependencies, schema, grants, cloud/project changes or backend/Auth/job/provider modifications.

Appearance defaults to System. Static trusted bootstrap uses existing per-request CSP nonce before content paint; only theme attributes suppress hydration warnings. Explicit choice uses evolvyn-appearance browser localStorage (nonsensitive display preference only), with System removal, whitelisted invalid-value fallback, blocked-storage in-memory switching, OS media listeners and same-origin cross-tab synchronization. Metadata theme-color and native color-scheme follow resolved mode. Existing essential data stays cloud-hosted; theme does not require a browser tab for automation. See docs/APPEARANCE.md.

Apple-inspired behavior/materials: pointer-driven no-bounce selected-thumb spring, immediate keyboard selection, 44px mobile appearance controls, matte/adaptive logo, subtle surface/button depth, coordinated short theme transitions, reduced-motion, reduced-transparency, contrast and forced-colors fallbacks. Compact mobile header retains sign-out through Preferences. No Apple branding or sage palette, new gestures, sound/haptics, or perpetual animations.

Checks actually executed: full Node 24 npm run check passed 110 unit/SDK/PostgreSQL/security tests, two production HTTP smoke tests, typecheck, lint, formatting and production build. Final surface/contrast refinements were followed by successful production rebuild and all **16 Chromium UI checks**, across chromium-light and chromium-dark projects. Every existing CRUD/briefing/Focus/navigation/dialog/setup flow runs in both; theme tests cover System/override/reload/cross-tab/device changes, keyboard, nonce bootstrap, invalid/blocked storage, mobile overflow, sampled ink/muted contrast and reduced-transparency/high-contrast fallback. Connected API responses are test-only intercepted fixtures, not new live Auth/PostgREST/delivery verification. Contrast sampling is not a full WCAG certification.

Manually rendered Today/Preferences on desktop and Today at 390px in both appearances; restored System and normal viewport after review. No physical phone/Safari engine checks. 21st read-only check: zero errors; runtime-motion warnings retained per user request. Reference: Campsite Theme Toggle (linked in APPEARANCE.md), adapted choice pattern without new UI framework or paid generation. Audit/publication/CI recorded after completion below.

Changed: src/components/theme/{theme,provider,switch}, layout nonce bootstrap/provider/theme metadata, semantic globals/materials, workspace header/mark, Preferences appearance/sign-out, dual-theme Playwright configuration, appearance browser tests and mobile sign-out availability assertion. Updated DESIGN.md, AGENTS.md, CHANGELOG.md and APPEARANCE/architecture/decision/deployment/briefing docs. Prior implementation f422e78 preserved.

## Previous checkpoint — Orbit selected and promoted

User explicitly chose direction 3, Orbit, for the actual Evolvyn website and asked to preserve backend functionality, update docs and push. Selection is complete. DESIGN.md is authoritative: open layout, oversized Arial/grotesk hero, warm neutral canvas, asymmetric periwinkle/white/rose tiles and floating dock. Do not restore prior sidebar/palette or the comparison picker. All eleven module IDs, six systems and backend contracts remain preserved.

Root now uses Orbit with real use-workspace owner API state. Today shows actual saved briefing, loaded priority preview, full editable/searchable/paginated list and module enable/pause/refresh. A saved briefing opens in a native snapshot dialog; Generate/Refresh still queues work, never pretends execution finished. Focus opens the clicked actual item, completes it through the existing timestamp-fenced API and advances to another open item. Floating dock supports Today, Focus, Modules, History and Preferences on desktop/mobile. Account/session/sign-in/setup/sign-out, history pagination and read-only preference status remain. Each item editor has a unique dialog heading ID.

Removed /prototypes/directions route, picker, every sample/model/study component and exploration tests; no production imports from samples. Old comparison URL returns 404. Original study is preserved in Git at 605aaa8. No user data deletion, database migration/grant, backend handler change, service provisioning, paid dependency or provider activation. Source handlers/Auth/RLS/jobs/events/outbox unchanged; only client state/view types expanded for Focus. No fabricated priorities, metrics, personal skill claims or AI recommendations added.

## Changed files

Rebuilt src/components/workspace.tsx and briefing-card.tsx; extracted priority-list.tsx and briefing-history.tsx; added focus-panel.tsx. Updated use-workspace.ts, types.ts and ItemEditor IDs. Replaced obsolete sidebar CSS with Orbit globals/tokens; updated theme-color. Removed prototype files/routes/test; updated API smoke and real-workspace browser tests. Updated DESIGN.md, AGENTS.md, README.md, CHANGELOG.md and docs/{UI-DIRECTIONS,BRIEFING-WEBSITE,ARCHITECTURE,MODULES,DEPLOYMENT,DECISIONS}.md. No new dependencies/lockfile changes.

## Verification actually executed

- Node 24 npm run check passed **110 unit/SDK/PostgreSQL/security tests**, **two production HTTP smoke tests**, route/typecheck, lint, formatting and production build. These include existing RLS/Auth/queue tests and actual deterministic Briefing handler/fenced SQL completion tests.
- After final style cleanup, production build and **five Chromium browser tests** passed again. Coverage: fixture-backed owner add/edit/complete/run/history/modules; 390px reduced-motion dock, native editor Escape/focus return and overflow; genuine unconfigured state; actual saved-result response displayed in snapshot dialog and selected-item Focus completion; retired route 404 and no prototype/sample content.
- Connected browser responses are intercepted only inside tests, not product code. These are UI/API-boundary tests, not new live Supabase Auth/PostgREST or delivery verification.
- Manual native-browser rendering captured Orbit Today and Modules at desktop, plus actual 390px mobile Today/dock. Normal viewport restored; root development preview left open for review. Physical hardware behavior remains unverified.
- 21st read-only review: zero errors, two runtime-motion warnings. Framer Motion retained per explicit user request. No paid component generation/fetch or additional assets.
- Dependency audit: zero vulnerabilities. Final docs formatting and whitespace checks passed. [CI 51462458314](https://github.com/raghavvxts/evolvyn/actions/runs/51462458314) passed clean install, full checks, Chromium installation, all five browser tests and dependency audit. The only annotation is the existing non-blocking checkout/setup-node internal-runtime deprecation warning; application checks use Node 24. No final specialized Cloudflare audit run while broader product implementation/hardening remains incomplete.

## Cloud and publication state

Canonical repository https://github.com/raghavvxts/evolvyn.git, main, normal pushes. Previous exploration checkpoint 605aaa8 and rebrand c5cefac preserved. Implementation 86c33c9 was normally pushed to evolvyn/main; local/remote equality verified. CI 51462458314 passed for that implementation. This documentation-only follow-up records the verified checkpoint.

Disposable free Mumbai/ap-south-1 Supabase qwssgukypaxlnqdvqtsf is still a verification target, not production. Seven canonical migrations unchanged. Prior hosted RLS/Auth/queue/domain race reports and zero-fixture cleanup remain in docs/HOSTED-*.md. No hosted fixtures or cloud execution this milestone; keep that dispatcher off.

No production Vercel linkage/runtime config, production Supabase setup, deployed email-link/SMTP test, cloud dispatcher/cron or real Telegram/email delivery. Env unchanged: APP_NAME defaults Evolvyn; APP_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, CRON_SECRET required; channel variables optional and must not auto-register transports. Missing configuration remains explicit. Development preview http://127.0.0.1:3100 is for review only; no production automation depends on it or a browser/personal device.

## Exact next tasks / known limits

1. Refine the approved Orbit website and dual-theme tokens as requested, preserving owner authorization, Origin checks, strict inputs, RLS and stable job/effect identity. Do not re-open style selection without a user redesign request. Other ten module integrations remain unconfigured; retain their records/instructions.
2. Configure an approved free production Vercel/Supabase environment, existing-account email-link redirects/SMTP and HTTPS sessions. Do not silently repurpose disposable project or introduce billing. Verify live user CRUD → queued job → cloud dispatch → saved briefing before claiming live usability.
3. Full global/channel preference and schedule editing remain backend/API features awaiting complete UI. Current preference view shows status; module enable/pause remains interactive. Source deletion retains saved briefing snapshots as confirmed in delete prompt; full workspace retention/export/erase is distinct from personal-memory erase.
4. Keep Telegram/email adapters unregistered until durable provider payload/account/idempotency-window journaling, atomic quotas/pacing, uncertainty reconciliation, unsubscribe/signed callbacks and real recipient checks. Extend digest acceptance/expiry, recipient/consent/export races where relevant. No channel delivery or external exactly-once claims.
5. No memory-derived payloads or automatic skill promotion. Reading remains exposure; Focus completion only updates a productivity item. Growth/recommendations/remaining source integrations, monitoring and later final security audit remain separate work.
