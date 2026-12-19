# Installed UI skill inventory

Discovered 2026-12-20. No UI implementation authorized yet. Select multiple names before Phase 5. `ui-building` is required by repository preference unless explicitly opted out.

## animate

Source: `/Users/raghav/.codex/skills/animate/SKILL.md`

```yaml
name: animate
description: Build an animation from scratch, making the decisions in the order that determines whether it feels right — should it animate at all, what purpose, which tool, which properties, which curve and duration, how it interrupts, how it exits. Writes the implementation. Use when asked to animate something, add motion, make a component feel alive, or build a transition. For critiquing existing motion use review-animations; for auditing a whole codebase use improve-animations.
```

## animate-expo

Source: `/Users/raghav/.codex/skills/animate-expo/SKILL.md`

```yaml
name: animate-expo
description: Build animations in React Native and Expo, making the decisions in the order that determines whether they feel right — should it animate, which thread it runs on, which properties, spring or timing, how the gesture hands off, how it degrades. Writes the implementation with Reanimated, Gesture Handler, Expo Router and expo-haptics. Use when animating anything in an Expo app, adding gestures, sheets, screen transitions, press feedback or haptics, or fixing motion that stutters on device. For web animation use `animate`.
```

## animation-performance

Source: `/Users/raghav/.codex/skills/animation-performance/SKILL.md`

```yaml
name: animation-performance
description: Keep web animations inside the frame budget — animate composite-only properties, keep motion off the main thread when the page is busy, and find the cause when an animation drops frames. Use when an animation is janky, choppy, stutters, or drops frames; when choosing which property to animate; when deciding between CSS and JS animation on performance grounds; or when reaching for `will-change` or GPU layers. For choosing easing, duration, or whether to animate at all use animate; for reviewing motion as a whole use review-animations.
```

## animation-vocabulary

Source: `/Users/raghav/.codex/skills/animation-vocabulary/SKILL.md`

```yaml
name: animation-vocabulary
description: Reverse-lookup glossary that turns a vague description of a web animation or motion effect into its exact term ("the bouncy thing when a popover opens" → Pop in; "the iOS rubber-band scroll" → Rubber-banding). Use when the user asks "what's it called when…", or describes a motion effect without knowing its name and wants the right word to prompt an AI or designer with. For naming an effect, not designing or building one.
```

## apple-design

Source: `/Users/raghav/.codex/skills/apple-design/SKILL.md`

```yaml
name: apple-design
description: Apple's approach to interface design and fluid, physical motion, translated for the web. Use when building or reviewing gesture-driven UI, spring animations, drag/swipe/sheet interactions, momentum and interruptible transitions, translucent materials and depth, typography (optical sizing, tracking, leading), reduced-motion, or the design foundations (feedback, spatial consistency, restraint) behind Apple-style interfaces.
```

## ask-emil

Source: `/Users/raghav/.codex/skills/ask-emil/SKILL.md`

```yaml
name: ask-emil
description: Ask which skill or flow fits your situation. A router over the skills in this repo.
disable-model-invocation: true
```

## ask-sonner

Source: `/Users/raghav/.codex/skills/ask-sonner/SKILL.md`

```yaml
name: ask-sonner
description: Guide to Sonner, the React toast library — install and wire up the Toaster, pick the right toast() call, promise and loading toasts, updating, dismissing and persisting toasts, styling, theming and icons, positioning and multiple toasters. Use when working with Sonner or troubleshooting it — toasts that don't appear, appear twice, lose their styles, ignore Tailwind classes, sit behind a modal, or don't follow dark mode.
```

## break-ui

Source: `/Users/raghav/.codex/skills/break-ui/SKILL.md`

```yaml
name: break-ui
description: Try to break a piece of UI by feeding it worst-case data — long names, unbreakable emails, one-letter names, missing fields, huge counts, zero items, long labels, non-Latin text, emoji, extreme numbers — then render it behind a "Demo data / Worst case" toggle and report everything that broke, with the fix for each. Use when the user asks to stress-test, break, or find edge cases in a component or screen, or to "try the worst case". For visual design critique use emil-design-eng; for motion use review-animations.
```

## choreograph

Source: `/Users/raghav/.codex/skills/choreograph/SKILL.md`

```yaml
name: choreograph
description: Coordinate several elements that animate together — decide what moves, in what order, how much they overlap, and what stays still — so a group reads as one intentional motion instead of a pile of separate animations. Use when building or fixing a staggered list, a hero entrance, a view swap inside a container, a multi-step flow, an element leaving while its siblings close the gap, a morph between rich states, or any interaction with several moving parts (icon + background + lines, panel + content, items flying into a target). Triggers on — stagger, sequence, choreography, "one after another", crossfade, AnimatePresence mode, hero entrance, multi-step, useAnimate, "feels mechanical", "too much going on", "feels slow to open".
```

## emil-design-eng

Source: `/Users/raghav/.codex/skills/emil-design-eng/SKILL.md`

```yaml
name: emil-design-eng
description: Emil Kowalski's design-engineering philosophy for UI polish, component design, animation decisions, and the invisible details that make software feel great. Use when building or reviewing a UI component's interactions and polish (press and hover states, popover origin, tooltip timing, transitions vs keyframes, clip-path techniques, drag details) and no narrower skill fits.
```

## find-animation-opportunities

Source: `/Users/raghav/.codex/skills/find-animation-opportunities/SKILL.md`

```yaml
name: find-animation-opportunities
description: Search a codebase or UI for places that don't animate but should, and reject everything that shouldn't. Read-only; it proposes motion with exact values, it does not implement it. Use when the user asks "what could be animated here?" or wants to "make this feel more alive". For fixing existing animations, use improve-animations or review-animations instead.
```

## gestures

Source: `/Users/raghav/.codex/skills/gestures/SKILL.md`

```yaml
name: gestures
description: Build drag, swipe, and sheet interactions that track the finger 1:1 and stay interruptible. Use when building or fixing anything the user drags, swipes, flings, holds, or dismisses with a gesture — drawers, sheets, swipe-to-dismiss toasts and cards, drag-to-reorder, pull-to-refresh, hold-to-confirm — or when a gesture feels laggy, disconnected from the finger, jumps on release, or can't be caught mid-animation. Triggers on — gesture, drag, swipe, fling, sheet, snap points, Vaul, Motion drag props, rubber-band, pull to refresh, hold to delete, touch-action, "doesn't follow my finger", "jumps when I let go", "can't grab it mid-animation".
```

## hairline-adopt

Source: `/Users/raghav/.codex/skills/hairline-adopt/SKILL.md`

```yaml
name: hairline-adopt
description: Use when someone has an SVG (an icon, a logo, an illustration) and wants it as a Hairline figure, or runs /hairline-adopt with a file. Reads the drawing, rebuilds its object as an isometric line figure on the engine of @lucasmarkes/hairline, and gives it a gesture that answers the pointer.
argument-hint: "<file.svg> [what the pointer does]"
```

## hairline-create

Source: `/Users/raghav/.codex/skills/hairline-create/SKILL.md`

```yaml
name: hairline-create
description: Use when someone asks for a new Hairline figure, or runs /hairline-create with an idea. Draws one isometric line figure that answers the pointer, in the style and on the engine of @lucasmarkes/hairline, and hands it over as a single self-contained HTML file.
argument-hint: "[idea]"
```

## hallmark

Source: `/Users/raghav/.codex/skills/hallmark/SKILL.md`

```yaml
name: hallmark
description: "Design skill for websites and new pages that look designed, not generated. Use when the user asks to build or design something new, or names Hallmark. Never use it on an existing design unless the user names Hallmark, as in `/hallmark redesign <path>`."
argument-hint: "<prompt> | redesign <path> | audit <path>"
version: 2.0.0
metadata:
  opencode/slash: "true"
```

## impeccable

Source: `/Users/raghav/.codex/skills/impeccable/SKILL.md`

```yaml
name: impeccable
description: "Use when the user wants to design, redesign, shape, critique, audit, polish, simplify, harden, animate, or otherwise improve a frontend interface: websites, landing pages, dashboards, product UI, components, forms, settings, onboarding, empty states, and native iOS or Android screens. Handles UX review, hierarchy, layout, typography, color, motion, UX copy, accessibility, responsive behavior, edge cases, and capturing or documenting design systems (DESIGN.md, tokens). Also for making bland UI bolder, loud UI quieter, or ambitious visual effects. Not for backend-only or non-UI tasks."
metadata:
  version: 4.13.1
```

## improve-animations

Source: `/Users/raghav/.codex/skills/improve-animations/SKILL.md`

```yaml
name: improve-animations
description: Survey a codebase's animation and motion code as a senior motion advisor, then produce a prioritized audit and self-contained implementation plans for other agents (or cheaper models) to execute. Read-only on source code — it plans improvements, it does not apply them. Use when the user asks to "improve the animations", "audit the motion", "make this app feel better", or wants a roadmap of animation fixes rather than a review of a single diff.
```

## learn-taste

Source: `/Users/raghav/.codex/skills/learn-taste/SKILL.md`

```yaml
name: learn-taste
description: Turn a session's design corrections into rules, with their why, in DESIGN.md, a project skill, or a lint check.
disable-model-invocation: true
```

## mobile-native

Source: `/Users/raghav/.codex/skills/mobile-native/SKILL.md`

```yaml
name: mobile-native
description: Make a web app feel native on a phone — the small CSS and meta-tag fixes that separate "a website in a browser" from something that feels installed. Covers sticky hover states, tap highlight flashes, the 100vh bug, inputs that zoom the page, laggy taps, pull-to-refresh hijacking scroll, content under the notch, long-press selecting button text, carousels that scroll the wrong way, mismatched status bars, and the rule that you test on real hardware. Use when a web app is being built for or reviewed on mobile, when something "works in Chrome but feels wrong on my phone", when building a PWA, a bottom sheet, a carousel, a full-screen layout, or any touch interaction. For motion itself use animate; for React Native use animate-expo.
```

## pick-ui-library

Source: `/Users/raghav/.codex/skills/pick-ui-library/SKILL.md`

```yaml
name: pick-ui-library
description: Pick the library for a frontend task from a curated list — primitives, toasts, drawers, command menus, OTP, numbers, charts, virtualization, drag and drop, state, styling.
disable-model-invocation: true
```

## playwright-mcp

Source: `/Users/raghav/.codex/skills/playwright-mcp/SKILL.md`

```yaml
name: playwright-mcp
description: Browser automation and testing via Playwright MCP server. Use when testing web apps, verifying UI changes, checking console errors, filling forms, taking screenshots, or any browser-based interaction. Triggers on "test the app", "check the UI", "open the browser", "take a screenshot", "click the button", "fill the form", "check for console errors".
```

## prototype

Source: `/Users/raghav/.codex/skills/prototype/SKILL.md`

```yaml
name: prototype
description: Build multiple genuinely different versions of a UI piece you describe, rendered behind a visual picker so you can flip through them live and promote the one that feels right.
disable-model-invocation: true
```

## remove-animations

Source: `/Users/raghav/.codex/skills/remove-animations/SKILL.md`

```yaml
name: remove-animations
description: Find the animations an interface doesn't need and remove them — motion on keyboard actions, high-frequency surfaces, functional data, and decoration with no purpose — then clean up what they leave behind. Edits code, but only to subtract; it never adds or retunes motion. Use when the user says the app "feels slow", "has too much animation", "feels over-animated", wants to "tone down the motion", or asks what animations to remove. For finding places that should animate, use find-animation-opportunities; for fixing animations that should stay, use improve-animations or review-animations.
```

## review-animations

Source: `/Users/raghav/.codex/skills/review-animations/SKILL.md`

```yaml
name: review-animations
description: Reviews animation and motion code against a high craft bar derived from Emil Kowalski's design engineering philosophy. Default to flagging; approval is earned.
disable-model-invocation: true
```

## scroll-craft

Source: `/Users/raghav/.codex/skills/scroll-craft/SKILL.md`

```yaml
name: scroll-craft
description: >
  Build premium scroll-driven landing pages for service, product, food, and
  drink brands. Plan the visitor journey, page grammar, emotional peak, and
  bespoke signature move. Create dimensional heroes with independent visual
  planes, restrained motion, and separate mobile composition. Use supplied
  photos and footage or generate photoreal assets through kie.ai, write semantic
  HTML, and verify desktop, mobile, and reduced-motion scroll states visually.
  Use for "scrollcraft", "scroll craft", "layered hero", "premium hero",
  "cinematic hero", "scrollytelling", "scroll animation site", "a site where
  scrolling plays a video", "Apple-style landing page", "3D scroll world",
  "interactive landing page", "make my brand a scroll experience", "this looks
  like a template", or requests for a distinctive website that feels like an
  experience rather than a document.
allowed-tools: Bash, Read, Write, Edit, Glob, Grep, AskUserQuestion
```

## ui-building

Source: `/Users/raghav/.codex/skills/ui-building/SKILL.md`

```yaml
name: ui-building
description: Main UI building skill combining Emil Kowalski's design engineering, Apple design, and complete UI skills collection. Use for building, editing, polishing, or reviewing user interfaces, or when the user calls UI Building or $ui-building.
```

## unslop

Source: `/Users/raghav/.codex/skills/unslop/SKILL.md`

```yaml
name: unslop
description: Turns vibecoded, AI-looking UI into a designed interface with its own character. Finds a direction from the product itself, then fixes spacing, color, icons, copy, type, layout, details, visuals and motion in that order, and can generate a real hero visual with an image tool when one is available. Use when the user asks to unslop, polish, clean up or redesign a screen so it stops looking AI-generated, or when a UI shows the usual tells like purple gradients, glows, gradient text, emoji labels, "New ✨" badges, glossy blobs, uppercase tracked labels, pulsing elements or uneven spacing. Works on React, Tailwind, HTML and CSS, for dashboards, apps and landing pages.
license: CC-BY-4.0
metadata:
  author: Damir Sokolovsky
  x: https://x.com/heydamir
  site: https://heydamir.design/unslop
```

## web-perf

Source: `/Users/raghav/.agents/skills/web-perf/SKILL.md`

```yaml
name: web-perf
description: Audit, diagnose, or optimize website loading and interaction performance, Core Web Vitals, and Lighthouse performance scores.
```
