# Evolvyn UI direction study

User rejected the existing UI and requested three genuinely different directions. Explore the daily workspace shell plus briefing/priority surface, the highest-leverage place to choose the product's visual language. The working root, modules, backend, Auth and database are unchanged.

Open /prototypes/directions. Buttons Atelier / Signal / Orbit, keys 1–3 or left/right switch instantly; R resets the sample. URL ?v=1/2/3 preserves selection on reload. Inputs/dialogs and modified shortcuts are excluded from global keyboard handling. Picker styling/behavior follows the installed prototype skill's PICKER.md; it sits above because Orbit uses a bottom dock. No separate motion replay button: these studies use state/hover motion rather than an entrance sequence.

| Direction | Layout and typography                                                                                                 | Feel / best fit                                         | Tradeoff                                                          |
| --------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------- |
| Atelier   | Horizontal masthead; open two-column journal; oversized Georgia serif with small sans utilities; thin editorial rules | Reading and deliberate daily planning                   | Less information visible at once; long-form space costs scrolling |
| Signal    | Slim icon rail; compact dark queue/table; monospace details and sans heading; adjacent context panels                 | Fast scanning and frequent keyboard-oriented use        | Denser and more technical; lower emotional warmth                 |
| Orbit     | Broad open header; oversized grotesk type; asymmetric visual tiles; floating bottom dock                              | Personal discovery and an approachable growth workspace | Larger tiles use space; a less conventional navigation model      |

All variants use the same clearly illustrative priorities and narrative, not real imported content. Task completion, briefing dialog, Focus and module library are interactive browser-local sample state, reset on direction switch/reload/R. No persistence, API/Auth requests, message delivery, AI or cloud actions. No production fixture data. This route is a design study, not a replacement product or proof of live integrations.

Implementation: src/prototypes/directions contains one file per variant, shared sample content/controls and picker harness. src/app/prototypes/directions owns the isolated route/style sheet. No production code imports the prototype surface. The root layout/proxy still supplies existing security rules. Styling is scoped to the exploration or unique picker/study classes, with separate typography/layout/density per direction. No green/sage identity reintroduced. No new dependency.

21st component search produced generic dashboard references that did not fit this divergence brief; no component code fetched or paid allowance used. The three designs are original implementations. Read-only 21st review returned zero errors and existing Framer Motion warnings; Framer Motion is explicitly user-requested.

Checks: full Node 24 check (110 unit/database tests + two HTTP smoke tests, typecheck/lint/format/build) and five Chromium UI tests passed. Two new browser tests flip all three, complete tasks/open dialogs/show modules/reset, verify no API requests or page errors, input-excluded keyboard switching, URL reload and 390px reduced-motion overflow. Physical phone and live cloud integrations are outside this prototype check.

Wait for explicit user choice. Integrate only the winner with existing owner APIs/jobs, test real workspace behavior and remove the prototype route unless the user asks to retain it. Browsing the picker is not selection approval. Future exploration can iterate around the preferred direction without changing backend contracts.
