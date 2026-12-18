# Overnight run log: flat-figure stills (18 to 19 December 2026)

Decisions made without you, in order. The morning summary is at the top of `WAITING_FOR_YUSUF.md`.

## Part 1: the squat start

- Cause: the squat solver kept the bar over the midfoot on every frame by leaning the trunk alone, from shins that
  lean back slightly with the hips over the heels. On the Meshy bodies the bar sits about 10 cm behind the shoulder
  joints (thick traps), so standing it took a 16 to 20 degree trunk lean and as much hip bend. The frame was right
  (frame 0, before the descent); the solver's standing pose was wrong.
- Fix (`tools/meshy_solver.py`, `solve_back_squat_standing`): near standing, the whole body inclines a little from the
  ankles instead: the shins lean until, with the trunk 4 degrees from vertical, the bar is over the midfoot; knees
  and hips locked. With the knee bend this hands over smoothly (gone by 40 degrees) to the pilot's rule. Result:
  knee 178, hip 175 (male) / 173 (female), trunk 4, bar 0 cm from the midfoot.
- Rule query: in this stance a straight leg's knee sits 3 cm inside the line of the toes, and once the shin leans
  more than about 5 degrees the knee-tracking check (it counts from 5 cm of shin reach) fails on the standing frames.
  The other way round (shins under 5 degrees) leaves the bar 6 to 9 cm behind the midfoot, failing the midfoot check.
  No pose passes both on these bodies. The hack squat was blocked by the same rule earlier. Proposal: measure knee
  tracking only from 30 degrees of knee bend, as the curtsy lunge's check already does. Back squat marked
  "blocked: rule query"; its stills are rendered and shown, so you can judge.
- Also new on the squat: two joint-jump failures in the descent (wrist frame 11 male, knee frame 97 female). They
  judge motion between frames, not a still.
- Before and after: `out/stills/sheets/squat-before-after.png`.

## Part 3: checks

- `tools/pose_checks.py`: the clip's existing checks unchanged, plus each spec's `pose-rules` (start, middle, end),
  the standing house rule, neutral spine and left/right symmetry. Four existing checks judge motion between frames
  (joint jumps, bone turn speed, loop closing, lowering slower than lifting): they are still run and reported, but do
  not decide a still.
- Neutral spine: the solver poses the trunk as one piece, so every clip's spine sits at one curve per body (lumbar
  13.0 / thoracic -3.0 degrees from the rig's rest on the male, 13.8 / 6.6 on the female). That curve is the
  reference; a still fails if either curve moves more than 10 degrees from it (coach to check). This catches spine
  flexion where a solver bends the spine (the cable crunch flexes 9 degrees, as it should).

## Part 4: style

- First test: the top was too close to the body colour, and the highlight, mixed in linear light, read as pale lilac
  on the dark-mode figure. Changed once: the top a step lighter, the highlight mixed in sRGB. Final style in the
  README; test sheet `out/stills/sheets/style-test.png`.
- From a front three-quarter camera the pull-up's lats barely show, so its highlight hardly shows. Left as the spec
  camera; noted for you.

## Part 2: specs

- Research from scratch in eight parallel batches (separate agents, web sources only, told not to read the old
  specs), then my integration into each spec, then an independent review agent that sees the sources and the images
  but not my spec.
