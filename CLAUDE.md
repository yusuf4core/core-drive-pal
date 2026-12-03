# 4Core

4Core is a performance companion for 4Core members: scan cans for points, track food, water and
caffeine, follow a tailored training plan, log workouts and cardio, and compete with friends. This
repository is the investor demo. It is a TanStack Start app (React 19, Zustand, Tailwind) with all
data held locally on the device, tested with `bun test`.

It is becoming a monorepo so a native Expo app can share the same rules later:

- `apps/web`: the web app (TanStack Start).
- `packages/core`: every pure calculation and rule, with its tests.
- `packages/api`: reserved for the future backend client. Empty for now.

See `AGENTS.md` for module-level ownership rules. It is also connected to Lovable, so never
rewrite pushed history.

## Commands

```bash
bun install
```

```bash
bun test
```

```bash
bun run build
```

## Rules

- All calculations live in `packages/core`. That covers 4 Cores, nutrition targets, training plans
  and sessions, XP, streaks, social rules, tracking maths and share copy. UI code only renders
  results and dispatches events.
- Code in `packages/core` must stay pure: no React, no `window`, `document`, `localStorage` or other
  browser APIs, and no imports from the app. Anything that needs the browser stays in the app.
- Every change to `packages/core` comes with tests.

## Style

- British English: colour, programme, favourite, metres, organise.
- Short copy. One idea per line, plain words.
- No em dashes. Use a full stop, comma or colon instead.
- No emoji, in copy or in code.
- "4 Cores" is the feature (Energy, Performance, Hydration, Recovery). "4Core" is the brand.
- Fonts: Saira for display and headings, Geist for body text.

## TODO

- Split recap, notifications, group-share and workout-session into pure core logic and app code
  before the Expo build starts (workout-session first, since the native logger needs it).
- The web demo is frozen: no Lovable compatibility needed. apps/web is kept for reference and
  shared-code testing only.
