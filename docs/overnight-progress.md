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

## Ready for Yusuf (needs your merge: touches `supabase/`, `apps/site` or native config)

Nothing yet.

## Merged by the lead (CI passed, code-reviewer and ux-reviewer passed, no back end, site or native config)

Nothing yet.

## In progress

| Item | Who | Branch or PR | State |
| --- | --- | --- | --- |
| Set-up: agents, this file, the plan, the monetisation proposal | lead | `claude/4core-overnight-build-8134d3` | Agents written. Plan next. |

## Done

- 21 Dec 21:40. Read the spec v2 (42 pages), `docs/build-status.md`, `WAITING_FOR_YUSUF.md`, the five open PRs.
- 21 Dec 21:55. Agents written in `.claude/agents/`: builder, code-reviewer, ux-reviewer, animation-lead.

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
