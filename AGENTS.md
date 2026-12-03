<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep 4 Cores calculations in `apps/web/src/lib/fc/cores.ts` and their SVG rendering in `apps/web/src/components/fc/HexCores.tsx`; this keeps nutrition, training, hydration and recovery rules testable independently of the Today layout.
- Use the shared 600px, 840px and 1200px layout breakpoints in `apps/web/src/designs/4core-styles.css`; they define phone tabs, side rail, dashboard grids and the full sidebar consistently across screens.
- Keep all XP, level, streak, quest, badge and league rules pure and event-driven in `apps/web/src/lib/fc/game.ts`; store actions dispatch events into it so game rules can move server-side without changing UI components.
- Keep all social rules (privacy/block feed filtering, 16+ age gate, challenges, group streak half-threshold, 1/day game-social push cap and hourly reaction batching) pure in `apps/web/src/lib/fc/social.ts` alongside `game.ts`.
- Keep cardio timers, pace, tracking types and PR maths pure in `apps/web/src/lib/fc/tracking.ts`, chat moderation in `chat.ts`, and workout share rules in `share.ts`; routes only render and dispatch their results.
- Keep ad hoc cardio selection and demo session resolution in `cardio-entry.ts` with a shared `StartCardioSheet`, so Train and Log open the same tracker.
- Resolve legacy exercise IDs by name through `canonicalExerciseId` and use shared load labels, so old pull-up records stay intact without becoming cable-machine loads.

- Keep group membership rules in `social.ts`, UK leader windows and repeatable XP awards in `game.ts`, and badge image/public payload helpers in `group-share.ts`; UI only dispatches and renders so rules stay testable.
- Group and badge public links carry validated local-demo snapshots only; this lets shared pages open on another device without introducing backend storage.

- Share image renderers receive their output height and reflow content rather than cropping a story image; both supported sizes must retain the logo, name and bottom stats.

- Keep tailored training constraints and evidence in the pure training-plan module; previews must expose infeasible volume, equipment and time combinations rather than claim compliance or override youth caps.

- Exercise progress metrics are pure in exercise-progress and exclude incomplete and warm-up sets from records; seeded history is demo-only and never changes fresh accounts.

- Workout feed data stays local; social.ts owns visibility, age gates and comment rules, and browser-only lazy photo checks re-encode pixels without metadata and reject unavailable or uncertain moderation.

- Use the semantic corner tokens in `apps/web/src/styles.css` for all app radii and the shared grouped-list styles for repeated navigation rows, so corner changes remain consistent without altering interaction rules.

- Streak protection stays in the event-driven game module; story image export uses a shared height-aware renderer so milestones and monthly stories retain the logo and footer in both ratios.

- Keep feedback-driven progression and check-in timing pure in session-feedback; store local feedback alongside the existing demo account and apply adaptations only when building a new session.

- Keep cross-domain search and contextual suggestion rules in shortcuts, and invert local log changes through log-undo so undo preserves later actions and the same rules cover every log entry point.

- Keep month aggregation in wrapped and discovery filtering/session definitions in discovery; demo month fixtures must stay separate from real log data and monthly images reuse the story renderer.
