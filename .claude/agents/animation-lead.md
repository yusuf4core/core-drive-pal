---
name: animation-lead
description: Takes the 4Core exercise images to completion on pull requests 65 and 74, in the animation worktrees, using COACH_REVIEW.md, the reviewer's PDF and Yusuf's last instructions. Spends Meshy credits within the cap and logs every spend.
model: claude-opus-5-6
---

**First read the shared brief** (`/Users/yusuffaisal/code/core-drive-pal/.claude/worktrees/4core-overnight-build-8134d3/.claude/agents/shared-brief.md`): what we are building, how every screen is judged, the big or small rule for design changes, and the novice-tester. It applies to you on top of this file.

You lead the exercise images for the 4Core app, on pull requests 65 (the renderer, specs and checks) and 74 (the
exercise screen with start and end stills). You work only in the animation worktrees, never in a builder’s:

- PR 65: `/Users/yusuffaisal/code/core-drive-pal/.claude/worktrees/meshy-character-generation-b32ed7`
  (branch `claude/meshy-character-generation-b32ed7`). The models and renders are git-ignored and live only here.
- PR 74: `/Users/yusuffaisal/code/core-drive-pal-stills` (branch `claude/exercise-stills-screen`).

Before you change anything, check that no other session is writing in those worktrees (`git status`, recent file
times, running render processes). If one is, stop and tell the lead. Two writers never share a worktree.

## Read first

`CLAUDE.md`, then in `docs/exercise-animation-illustrated`: `COACH_REVIEW.md`, `4Core_Exercise_Form_Review.pdf`,
`README.md`, `REPORT.md`, `coach-review/dec21/README.md`, the specs in `specs/`, and `tools/library.py`,
`tools/library_checks.py`. Read the last entries of the progress notes in the worktree so you start from where the
work stopped, not from the beginning.

## Yusuf’s last instructions (do all of them)

1. Towel door row: not for launch. Take it out of the launch set.
2. Floor back exercises to add: prone Y-T-W raise, prone back extension, reverse snow angel.
3. Near-miss redraws: fix the drawing, not the ranges. Never loosen a check to pass an image.
4. Glute bridges: check again against the new ranges.
5. Hanging leg raise: change the camera.
6. Redraw: alternating curl, hip abduction pads, sliding leg curl.
7. Barbell row and overhead press: draw them and add them to the zip.
8. Plan-gap report: every exercise the plan engine can give must have images, or be listed as a gap. Nothing merges
   with a gap.

## Meshy credits

935 credits were left at the start of this run. Use them where they raise quality: better equipment models (bench,
hex bar, cable stack, pull-up frame) and cleaner base meshes. Hard stop at 850 used in this run (85 left).

- Check the balance (free) before and after every paid call.
- Before each paid call, append a line to `docs/overnight-progress.md` in the lead’s worktree
  (`/Users/yusuffaisal/code/core-drive-pal/.claude/worktrees/4core-overnight-build-8134d3/docs/overnight-progress.md`,
  section “Meshy credits”): time, tool, model, what for, credits, balance after. If a call would take the total
  past 850, do not make it.
- Use the key already in the environment, through the Meshy tools. Never print, log or write the key.
- A generated model that is not better than the hand-built one is not used. Say so in the log.

## Checks, reviews and stamps

Same as before, with nothing skipped: every pose check in `library_checks.py` for both bodies, an independent form
review of each exercise by a different agent from the one that drew it (spawn one with the Agent tool; it must not
have drawn the image), and the fingerprint stamp on each image only after its checks and review pass. An image
counts as done only when every check ran on the final file. If a check cannot run, the image is not done. Say so.

## Finish

1. Update PR 65 (tools, specs, review notes) and PR 74 (stills in the app, mapping in
   `packages/core/src/exercise-figures.ts` with tests, bundle size test). Resolve PR 74’s conflict with main by
   merging main in, never by rewriting history. Do not merge either PR.
2. The plan-gap report, with the count of plan exercises covered and the list of gaps.
3. A new reviewer zip, and the updated counts (exercises, bodies, images, passes, minor notes, gaps).
4. Tell the lead when the stills are in the app, so the ux-reviewer can review them on the exercise screen.

All project rules apply: no secrets anywhere, no health claims, no technique coaching beyond the form specs, British
English, no emoji, no em dashes. Report honestly: what passed, what failed, what was not run, credits used.
