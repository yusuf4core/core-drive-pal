# UI and UX audit, December 2026

Walked on the iPhone 17 simulator with a seeded member (meals, workouts, an imported Strava run, friends), in light
and dark, at the default and the largest text size. Checks from the ui-ux-pro-max and emil-apple-design skills.

## High (fixed)

| Screen | Issue | Flagged by | Fix |
| --- | --- | --- | --- |
| Fuel | Carbs and fat bars under 3:1 non-text contrast (light 2.81 and 1.71, dark fat 2.73) | ui-ux-pro-max | New grey tokens: light 5.1 and 3.45, dark 7.17 and 4.22 |
| Train | At the largest text size the “55 min · Medium session” pill runs off the card | both | The header row wraps |
| Logger | View toggle, Start and Add set are 36pt with no extra hit area | both | 44pt, or hit slop to 48pt |
| All | Loading shows spinners where content has a known shape | emil-apple-design | Skeletons (Part B) |

## Medium (fixed)

| Screen | Issue | Flagged by | Fix |
| --- | --- | --- | --- |
| All | Press feedback is an opacity change at five different values (0.6 to 0.85), and only on release | emil-apple-design | One `PressableScale`: 0.97 scale in 120 ms on press-in, dims instead with Reduce Motion. Buttons, cards, icon buttons, 4 Cores tiles |
| Train | Today’s session card is pure black: in dark mode its edge disappears | ui-ux-pro-max | Hairline border in dark |
| Squad | A post’s open area had a hint but no label for VoiceOver | ui-ux-pro-max | Labelled with the post title |
| Workout (imported) | An imported run shows “Set 1 · 31 min” | emil-apple-design | No set list for imports (on the health imports branch) |
| Logger | “Add set” had no label naming the exercise | ui-ux-pro-max | “Add a set to {exercise}” |

## Low (for you to pick from)

1. The floating + button sits over trailing controls when content scrolls under it (the Today chip on Next up, Done
   pills on Train). Option: shrink it to a smaller glass button while scrolling down.
2. Section headers mix styles: “TODAY’S MEALS” and “UP NEXT” are uppercase and tracked, every other header is
   sentence case. Pick one.
3. About 130 raw hex colours in screens (the Train hero’s #d8bfff, white on accent) bypass the tokens. They hold up
   in both modes today, but a token for “text on accent” and “on dark hero” would keep them in step.
4. Connected apps: an app with no sync yet shows no “Synced” line. “Not synced yet” would be clearer.
5. Profile uses the custom back-button header, Settings screens too, while tabs use the native large title. Fine as
   is, but the native header would give the glass bar and the swipe-back title for free.

## Brand suggestions only (not changed)

- Energy orange #D45A00 on white is 3.99:1 and Recovery green 4.17:1: under 4.5:1 for small text. They pass as
  large text and as icons. A slightly darker shade for text only (Energy #B84E00, Recovery #1A7A3A) would pass.
- The splash shows the 4 mark alone. Part B draws a hexagon around it as it hands over to Today, using the existing
  mark and core hexagon shapes.

## Motion and loading (Part B)

All motion runs on the UI thread (Reanimated 4), uses the tokens in `apps/mobile/src/ui/motion.ts`
(120 to 320 ms, strong ease-out) and turns into a cross-fade or a still with Reduce Motion.

- Launch: the splash hands over to the 4Core mark, a hexagon draws round it (450 ms), then it fades into
  the app. Same colours as the splash, so there is no white flash in dark mode.
- Skeletons in the shape of Today, Fuel meals, the Squad feed, the league table, Profile and chat.
  Pull to refresh on Profile (the other live screens already had it).
- Rings fill on load and on change. A core closing on screen sends a band of light out from its ring,
  and waits until the Log sheet has gone. All four closing adds confetti and a success haptic.
- Press-scale on buttons, cards, icon buttons, the 4 Cores tiles and the + button.
- Segments slide their pill with a selection tick.
- Sets, meal items and drinks rise in when added and fade when removed; the rest close up.
  Chat messages push the others up smoothly.
- The 4 Cores percentages and kcal left count up; the kcal ring fills with them.
- Sheets are native form sheets, so they already spring and follow the finger. Not rebuilt.
- Milestones keep their existing big moments (level up, league promotion, badges, PRs). Checked the league
  promotion on the simulator.

Not checked here: frame rates on a real iPhone and on Android. The simulator is not a performance
environment and there is no Android toolchain on this Mac.
