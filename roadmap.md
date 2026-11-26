# 4Core Appearance & Coach Overhaul Roadmap

## A. Appearance (Light / Dark / Match device)
- [x] Add `appearance: "light" | "dark" | "system"` to store (default `"system"`), persist + sync `fc-theme` in localStorage
- [x] Add no-flash inline theme script in `src/routes/__root.tsx` + live `prefers-color-scheme` listener + `<meta name="theme-color">` updater
- [x] Define light/dark CSS variables in `src/designs/4core-styles.css` (bg `#0a0a0a`, surface `#151515`, surface-2 `#1f1f1f`, border `rgba(255,255,255,0.12)`, text `#ffffff`, muted `#c4c4c4`, accent `#5802ae`, accent-text `#9b5cff`)
- [x] Replace hardcoded inline colours with theme tokens across all components, routes, sheets, charts, banners, workout logger, claim screen, and toasts
- [x] Add Profile > Settings > Appearance segmented control (`Light | Dark | Match device`) + Usual training time

## B. 4Core Coach Overhaul
- [x] Build single shared computed context (`src/lib/fc/coach-context.ts`) with consumed/target/remaining, status flags, currentTime, plannedSessionTime, sessionPreferences, stalledLift, nextReward
- [x] Add `usualTrainingTime` (Jake = `"18:00"`), `sessionTimes`, `scheduledReminders`, `workoutTweaks`, `coachFeedback`, `coachSessionPrefs` to store
- [x] Upgrade `src/lib/ai/coach.server.ts` prompt: exact numbers only, time-aware, clarifying quick replies, 4Core can SKU naming (never "pre-workout"), concise structured markdown (~80 words), action cards, follow-ups, coach-like rounded briefing
- [x] Add Snap a meal vision endpoint (`src/routes/api/coach-meal-photo.ts`) using Gemini vision via Lovable AI Gateway
- [x] Rebuild `src/routes/_app.coach.tsx` as full-height chat with pinned auto-growing input, top-of-thread briefing card, 2x2 dynamic starter prompts, markdown renderer, contradiction check + auto-regenerate/rules fallback, all action cards, follow-up chips, quick replies, session memory chips, Snap a meal camera button, thumbs feedback, and header overflow menu (`New chat`)
- [x] Update `DailyBriefingCard.tsx` with coach-like rounded tone and tappable bullets opening Coach
- [x] Add "Ask coach" prefilled entry points on Today (Next up), Fuel (gap cards), and Train (session card + editable session time + stalled lift in Progress)
- [x] Update browser tab titles to "4Core" (`src/lib/fc/head.ts`, `src/routes/__root.tsx`, `src/routes/index.tsx`)
- [x] Ensure `skipToDemo` and all demo resets mark `profilePersonalised: true`

## Verification
- [x] Test Light and Dark themes at 390x844 and 1280x900 across all screens + WCAG AA contrast audit
- [x] Test Coach flows end to end: matching numbers, clarifying quick replies, follow-up chips, every action card, session memory, Snap a meal with sample image, prefilled Ask coach entries, briefing tap
- [x] Check build-errors.log, console errors, and commit changes