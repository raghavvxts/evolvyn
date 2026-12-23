# Orbit appearance and Apple-inspired controls

Evolvyn keeps the user-selected Orbit layout and typography. Apple Design guidance refines feedback, hierarchy, materials and accessibility; it does not replace the product identity with Apple branding.

## Behavior

The header provides labelled Light / Dark / System segmented buttons; Preferences has a larger equivalent. System is the default. An explicit mode is stored under evolvyn-appearance in browser localStorage; System removes that override and follows prefers-color-scheme, including changes while the page is open. Same-origin tabs synchronize storage changes. Invalid values fall back to System. Blocked/unavailable storage still permits in-memory switching. Only a nonsensitive display preference is stored locally, never essential user data, sessions or automation state. No Supabase preference schema is changed; this setting applies to the browser rather than the authenticated account.

A static, trusted inline bootstrap resolves the initial appearance before content paint. Root layout supplies the existing per-request nonce; no unsafe-inline script permission is introduced. Only whitelisted light/dark values can become theme attributes. html hydration-warning suppression covers those pre-hydration theme attributes, not content errors. React then manages mode/system/storage listeners, with cleanup. Theme-color metadata and native color-scheme follow the resolved selection. No external scripts, fonts or new dependencies.

## Visual language

Light mode retains Orbit's warm canvas, periwinkle and rose tiles. Dark mode uses near-black canvas, raised neutral surfaces, deeper periwinkle/rose panels and explicit light text colors, not whole-page inversion. Semantic tokens own every color, border, scrim and shadow. The mark remains Evolvyn's Orbit symbol, now on a small adaptive surface; it is not an Apple logo. No green/sage identity is reintroduced.

Apple-inspired details: compact segmented control with selected thumb, critically damped pointer-driven transition (no bounce), immediate keyboard selection, pill account control, inset highlights, consistent button press depth and a frosted dock that indicates navigation hierarchy. Large surfaces use coordinated short color transitions; no full-screen moving scene. All current controls/functions remain; mobile sign-out is available in Preferences when the compact header omits its separate icon.

Accessibility: native buttons/labels and aria-pressed, visible focus, 44px mobile appearance targets, reduced-motion behavior, prefers-reduced-transparency solid dock, prefers-contrast stronger text/borders/material and forced-colors selected outlines. Native dialogs keep focus restoration. No custom gestures, sound, haptics or extra animation dependencies. Physical device checks remain separate from emulation.

21st reference: [Theme Toggle by Campsite](https://21st.dev/@campsite/components/theme-toggle). The Light/Dark/System choice pattern informed the control; existing React/Framer Motion/native buttons implement it without next-themes, Radix, shadcn setup or copied demo content. The reference was fetched through the available free allowance; no paid plan/generation used.

## Verification

Playwright has chromium-light and chromium-dark projects. All existing real-workspace UI/API-boundary fixture flows run in both: add/edit/complete, queue/history, saved snapshot, Focus, module library, mobile navigation/editor focus, setup states and retired prototype route. Theme-specific tests cover default OS appearance, explicit override, reload, cross-tab synchronization, System reacting to device changes, keyboard selection, CSP nonce on bootstrap, blocked storage, invalid values, mobile overflow, sampled body/muted contrast and reduced-transparency/high-contrast dock fallback. Contrast sampling is not a complete WCAG audit of every possible content state.

Tests intercept connected API responses only inside tests. They are not live Supabase/Auth or notification delivery proof. No backend/Auth/RLS/queue/provider/migration changes are needed for appearance. See HANDOFF.md for actual executed checks and CI checkpoint.
