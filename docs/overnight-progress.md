# Overnight build: progress

Kept by the lead planner (Fable 5.2). Updated after every step. If a session stops, the next one resumes from here:
read this file, then `docs/plan-2027.md`, then carry on from “In progress”.

## Latest summary (21 December 2026, 22:00)

- **Merged:** nothing yet.
- **Waiting for you:** one decision, below (the animation session that is already running).
- **Blocked:** nothing new.
- **Meshy credits used this run:** 0 of 850 (935 left).

## Notes at the top

- **Models.** builder, code-reviewer and ux-reviewer run on `claude-opus-5-5`. animation-lead is set to
  `claude-opus-5-6`: this Claude Code (2.1.351) prints “unrecognized model” for that name, but a test request to it
  was answered and billed as `claude-opus-5-6`, so it is used. If it stops answering, animation-lead falls back to
  `claude-opus-5-5` and this note will say so.
- **Skills for the UX review.** All eleven are installed in this Claude Code: apple-design, emil-apple-design,
  minimal-ui-design, ux-laws-app-review, unslop, design:ux-copy, animate-expo, expo:expo-animation,
  design:accessibility-review, expo:expo-native-ui, expo:expo-design-system. **Missing: none.** They are preloaded in
  the ux-reviewer’s frontmatter, and builders invoke them for UI work.
- **Two other sessions were already working when this run started (21:40), on work this run was asked to cover:**
  - “Character generation with Meshy MCP”, in the PR 65 worktree, redrawing the hip abduction pads (one of the
    animation-lead’s tasks). It holds the only copy of the models and renders, and spends from the same Meshy credits.
  - “Three PRs: Maestro tests, rest/run timers, home widgets”, which opened #85 and #86 and is now building the
    home-screen widget in the iOS simulator.
  Two writers never share a worktree or a branch, so: this run does not build Maestro, the rest and run Live
  Activities, the Android ongoing timer or the home-screen widgets again. It reviews those PRs. The animation-lead is
  **held** until the Meshy session’s turn ends, then picks up whatever of the list is left, in that worktree.
- **The local Supabase stack is one Docker stack shared by every worktree.** Only one builder holds it at a time
  (the “back end lane” in the plan). The other live sessions may also use it; a builder that finds it busy waits.

## Waiting for Yusuf

1. **Animation: who finishes PRs 65 and 74?** The Meshy session is already doing your last instructions. Either let
   it finish and have the animation-lead (Opus 5.6) check and complete what is left (what this run does by default,
   once that session is idle), or stop that session so the animation-lead takes over now. Say which if the default is
   wrong.
2. **Monetisation:** six decisions at the end of `docs/monetisation-proposal.md`. Nothing is built until you decide.
3. **Apple Watch (#87):** the scoping document recommends not building it before launch, and first checking on a
   real watch whether #86’s Live Activity already shows in the Smart Stack (watchOS 11 and later), which may be
   enough for the first months. Seven decisions are at the end of `docs/apple-watch-scope.md`: when to build, whether
   the Smart Stack is enough, whether a standalone watch app is in scope, whether the watch can start a workout,
   whether 4Core writes strength workouts to Apple Health, where heart rate is kept, and whether to buy a test watch.

## Ready for Yusuf (needs your merge: touches `supabase/`, `apps/site` or native config, or spends money)

1. **#85 Maestro flows on EAS Workflows.** Code review and UX review both passed, CI green. Held
   because merging starts spending EAS builds and the test job needs a paid plan. Details and the four fixes to make
   first are in the Review log at the bottom.

## Merged by the lead (CI passed, code-reviewer and ux-reviewer passed, no back end, site or native config)

Nothing yet.

## In progress

| Item | Who | Branch or PR | State |
| --- | --- | --- | --- |
| G1 Weekly recap and Wrapped | builder | `claude/recap-wrapped` | Building (started 22:10). Screens lane. |
| G2 Public share links | builder | `claude/public-share-links` | Building (started 22:10). **Holds the local Supabase stack.** |
| L1 Store submission pack | builder | `claude/store-submission-pack` | Writing (started 22:10). Docs lane. |
| G4 Metrics screen | builder | `claude/metrics-screen` | Building (started 22:25). Screens lane. |
| R1 Review #85 Maestro | code-reviewer, ux-reviewer | #85 | Both passed. Held for Yusuf (spend). Four fixes to make once its own session is idle. |
| G8 Apple Watch scope | builder, then reviewers | [#87](https://github.com/yusuf4core/core-drive-pal/pull/87) | Written (23:00). Docs only. Code review and UX review running. |
| R2 Review #86 rest and run outside the app | code-reviewer, ux-reviewer | #86 | Both running (started 22:25). From screenshots and code: no native build while the other session is building. |
| A1 Exercise images | animation-lead | #65, #74 | **Held**: the Meshy session is still writing in that worktree. |

Next when a lane frees: L4 release checklist run, L3 accessibility sweep, G8 Apple Watch scope (docs), G7 Apple Music
(native), then G6, G3, G5, G9, G1b, P1, P2. L5 waits for #84.

## Done

- 21 Dec 21:40. Read the spec v2 (42 pages), `docs/build-status.md`, `WAITING_FOR_YUSUF.md`, the five open PRs.
- 21 Dec 21:55. Agents written in `.claude/agents/`: builder, code-reviewer, ux-reviewer, animation-lead. This
  session started before the files existed, so it cannot call them by name: each agent here is a general agent on
  Opus that is told to read its file in `.claude/agents/` first. A new session loads them by name.
- 21 Dec 22:05. `docs/plan-2027.md` written and pushed.
- 21 Dec 22:20. `docs/monetisation-proposal.md` written and pushed (proposal only, six decisions for Yusuf at the end).

## Blocked on outside approvals

See the table in `docs/plan-2027.md`. Each is built behind a flag as far as the simulator or Android allows.

## Meshy credits

Cap for this run: 850 used (stop with 85 left). Start balance 935 (checked 21 Dec 21:41).

| Time | Tool and model | What for | Credits | Balance after |
| --- | --- | --- | --- | --- |
| | | No spend yet | | 935 |

## Android preview builds for testing

None from this run yet. The latest from main is in `WAITING_FOR_YUSUF.md`.

## Review log

| PR | Code review | UX review | CI | Merge class | Outcome |
| --- | --- | --- | --- | --- | --- |
| #85 Maestro flows | PASS (21 Dec 22:30, [comment](https://github.com/yusuf4core/core-drive-pal/pull/85#issuecomment-7927772710)). `bun test` 3331 pass, both typechecks pass. The flows themselves have never run. | PASS, no screens (21 Dec 22:40, [comment](https://github.com/yusuf4core/core-drive-pal/pull/85#issuecomment-7927820187)): the 7 app files only gain a `testID`. | Green | No back end, site or native config | **Not merged by the lead, on purpose.** See below. |
| #86 Rest timer and runs outside the app | Running | **CHANGES NEEDED** (21 Dec 22:50, [comment](https://github.com/yusuf4core/core-drive-pal/pull/86#issuecomment-7927844236)). Code-only review: the PR had no screenshots to look at. | Green | Native config: waits for Yusuf | Two blocking fixes, below. |

**#85, why it waits for you although the lead could merge it.** Merging switches on an EAS workflow that makes an
Android preview build on every pull request that touches the app, and its test job needs a paid EAS plan. That is
spend, so it is your call. The reviewer also listed four things to fix before the first paid run (none confirmed as
a defect, all cheap): (1) the flow passes the Supabase secret key through `runScript env:`, which Maestro may write
into debug output that EAS uploads; read it inside the script instead; (2) cleanup hangs on `before_maestro_tests`
and `after_maestro_tests` hooks that EAS may not support, so test accounts could pile up on the live project; make
cleanup its own final job; (3) run on `workflow_dispatch` only until the plan is paid; (4) the cleanup before a run
can delete the account of another run still going. Likely flow failures: `"Add to .*"` in flow 03 also matches the
sheet title, and the first-workout celebration may cover Today in flows 05 and 06. The session that owns #85 is
still alive, so no builder of this run has touched its branch; the fixes go in once that session is idle.

**#86, UX review findings.** Blocking: (1) on Android a paused run's notification disappears, because the paused
state is posted before the location service stops and Android removes it with the service; on resume two
notifications show until the next 10 m. Fix: a `refreshRun` in `lib/outside-app.ts`, called after `stopUpdates()` and
after `startUpdates()` in `gps-recorder.ts`. (2) The Dynamic Island picks its accent from the colour scheme, but the
island is always black: `#5802AE` on black is 2.0:1. Fix: always use the dark accent in the island regions. Should
fix: “Rest over” will truncate in the expanded island; `--:-- /km` before the first pace; “Rest” shown twice on
Android; VoiceOver reads decorative icons and says “slash k m”. Still needs a real iPhone (after the Apple account)
and an Android phone: the list is in the PR comment. The session that owns #86 is still alive, so the fixes wait for
it to go idle, then a builder of this run makes them.
