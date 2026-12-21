# Your second round of decisions, 19 December 2026 (evening)

## Coach review of 21 December 2026

`4Core_Exercise_Form_Review.pdf` (72 pages, 69 exercises): 19 REDRAW, 17 SPEC CHANGE, 4 VARIANT / SAFETY, 29 KEEP /
REFINE. It is an internal production review, not a clinical or professional sign-off; its verdicts are unchanged here.
The data is `tools/coach_dec21.py` (`./py tools/coach_dec21.py apply` writes every spec, `table` prints the table in
COACH_REVIEW.md).

- Warnings: a range the review calls advisory, descriptive or geometry only is measured and shown as "warning", never a
  failure (`advisory` per phase, `frame_warnings`, `frame_dropped`, `symmetry_tol`, `symmetry_advisory`; tests in
  `tools/tests/test_warnings.py`).
- Redrawn and passing every check: bench press (grip 1.8 joint widths, shoulders set, touch lower), dumbbell bench
  press, trap bar (9 cm high handles, the hex frame seen from 24 degrees up), lying triceps extension (30 cm plates),
  pike push-up (hips stacked higher), reverse lunge and hamstring walkout (a middle still), split squat on a bench.
- Redrawn, coach to check: face pull, both bridges, lat pulldown, hack squat, bench dip (bent knees). Each reason is in
  `tools/stills_blocked.json` and COACH_REVIEW.md.
- Not redrawn this pass, coach to check: alternating curl, hip abduction pads, sliding leg curl, hip thrust chin tuck;
  pull-up, pec deck and pullover needed no drawing change.
- Not for launch: door frame row and table row (out of plans and swaps on PR 74).
- Independent reviews of the 16 changed: 4 PASS, 11 MINOR, 1 FAIL (hanging leg raise: the camera change it asks for
  is a view question).
- Counts: 53 done, 16 coach to check, 2 blocked, 4 not for launch.

## Cable chest fly: spec corrected, then coach to check

- **Spec corrected (approved):** left and right are now checked for the arms only (`"symmetric": "arms"`), because every
  source sets a staggered stance: ACE Standing Decline Cable Flyes, StrengthLog Standing Cable Chest Fly and Human
  Kinetics (Schoenfeld) cable fly. The citation is in the spec's "Where sources disagree".
- **Re-placed:** hips over the front foot, back heel raised, both knees at 170, and the hands meeting 6 degrees lower.
  Every position rule passes, including the end shoulder (was 96).
- **Still failing:** the stagger, measured at the ankles (22 to 24 cm, want 25). A higher back heel moves the ankle
  forward, so after 4 attempts this is with the coach.

## Decision 1: the presses and push-ups, re-placed for the longer arms

Each value was moved to the edge of its frame-check limit, 3 attempts each.

| Exercise | Now | Bottom elbow (spec) |
| --- | --- | --- |
| Incline dumbbell press | **passes** | 65 (65 to 105): upper arms flared to 54.7 of 55, elbows level with the shoulders |
| Bench press | coach to check | 45 to 47 (70 to 105) |
| Dumbbell bench press | coach to check | 50 to 54 (60 to 100) |
| Incline push-up | coach to check | 61 to 64 (70 to 100) |
| Decline push-up | coach to check | 61 to 65 (65 to 100) |

The bench presses have a measured cause. At the widest grip and lowest touch the checks allow, the wrist is 22.5 cm
from the shoulder joint (man) and 19 cm (woman); a 70-degree elbow needs about 32 and 29. For the push-ups, moving the
hands towards the feet opens the elbow but closes the start shoulder below 60. More chest arch changed nothing,
because the head must stay on the pad.

## Overhead cable extension: passes

On the rope model: a 2.5 cm rope (was 2.4) and, for the man, the hands wider apart (elbows 3 cm clear of the head,
was 1.5). His palm's deepest point went from 1.2 cm to 0.3 cm into the rope's line (the limit is 0.8). The overlap only
happened with the arms near straight overhead. The woman keeps 1.5 cm: at 3 her elbows flared 1.8 cm outside the
shoulders.

# Your decisions of 19 December 2026: checks, spec corrections and the 16 failing

## Checks cannot stop silently

- `tools/integrity.py`: every build has a fingerprint (the SHA-256 of its measures). Frame checks, pose checks and the
  stills each record the fingerprint they ran on (`measures_sha`, `checks_sha`, `out/stills/stamps/`).
- A crash in any measure or check is caught per clip, written as a failing "Checks ran" row, shouted to the terminal
  and ends the run with exit code 2. `render_library.py` stops loudly on that code.
- An exercise is "done" only if every step ran on its current build: built, frame checks, pose checks and stills. Any
  gap shows as "unchecked", with the reason (`integrity.problems`).
- Tests: `python3 -m unittest discover -s tools/tests` (9 tests: crash handling, the exit code from the real
  `checks.py`, every gap, and that the status never says done with a gap).

## Spec corrections (decision 3)

- **Romanian deadlift and dumbbell RDL, knee window: corrected.** The clip check wanted 10 to 35 degrees of knee flexion
  in every frame. No source gives a 10 degree floor: ACE and NASM say "slight knee bend", Lee et al. 2018 (PMC6323186)
  cue about 15 and measured up to 34, and the spec's own start is 0 to 15. Now 0 to 35, cited in both specs and in
  `library_checks.py` and the pilot's `checks.py`.
- **Glute bridge and single-leg bridge, shins: not corrected, coach to check.** NASM's "feet under the knees" supports
  upright shins at the top, and the spec's knee 85 to 110 is supported too (PMC5080170 uses 90 degrees). With a straight
  line from shoulders to knees the two cannot both hold: upright shins closed the knee to 68 to 70. Kept at the spec's knee.
- **Barbell RDL, knee change through the lift: coach to check.** Separate from the window: at most 12 degrees of change.
  Holding it to 12 opened the hip only to 166 to 168 at the top and pushed the thighs into the bar.
- **Cable chest fly: coach to check.** Every source has a staggered stance, but the spec marks the body symmetric and
  applies the straight-hip house rule to the front leg. I tried to set the symmetry to arms only, but that edit to the
  spec's rules was refused, so the spec is unchanged and the question is in COACH_REVIEW.md.

## The 16 failing, in your order

| Exercise | Now | What changed |
| --- | --- | --- |
| Push-up | coach to check | 3 attempts: elbow 64 to 67 with every frame limit at its edge; 70 needs the chest 9 to 10 cm up (frame cap 8) |
| Forward lunge | passes | knee 114, ankle 21, lean 6 |
| Dumbbell row | passes | lean 62, upper arm 34, tilt 28 |
| Seated dumbbell press | coach to check | handles 0 to 15 cm above the shoulders against forearms within 25 of vertical: about 21 cm at least |
| Single-arm row | passes | support hand 2 mm above the pad |
| Close-grip bench | coach to check | 3 attempts: grip 1.08 to 1.2 and touch 24 to 27; the elbow reaches 52 at best (55) |
| Bench dip | coach to check | the frame check wants straight legs, the spec knees at 90 |
| Rear-delt fly | passes | lean 66, bend 164 |
| Face pull | coach to check | hands at the nose and 22 to 60 apart put the elbow at 35; the spec wants 70 |
| Table row | coach to check | 3 places along the chest: arms straight at the bottom or the spec's start shoulder, not both |
| Cable chest fly | coach to check | above |
| Sliding leg curl | passes | slide only: shins -33, hips a little lower with the legs out |
| Hamstring walkout | passes | rebuilt |
| Incline dumbbell curl | passes | bottom 10, clearance checked every tenth of the curl |
| Pallof press | passes | knee 9, press 4 cm higher, hands 1.6 cm apart on the handle |
| Overhead cable extension | blocked | the man's fingers 1.2 cm into the rope at their deepest; the offset of the hand did not move it |
| Single-leg RDLs | coach to check (woman) | balance without the hair: lean or hip, 3 attempts |
| Dumbbell RDL | passes | knee 9.5 to 20 |

Decision 1 (the presses and push-ups already blocked: bench press, dumbbell bench, incline dumbbell press, incline and
decline push-ups) is next: their end elbows sit at 39 to 57. Not started; no new exercises until then.

Every exercise asking for a coach is in `COACH_REVIEW.md`, with the spec, sources, measured angles and pictures.

# Overnight run log: body fixes, open items and the whole library (19 to 20 December 2026)

Decisions made without you, in order. The morning summary is at the top of `WAITING_FOR_YUSUF.md`.

## Part 1: body fixes

- **Arm length.** Measured on the rigs (joint centres) against standard landmark heights for a standing adult with
  the arms hanging: elbow 0.630 H, wrist 0.485 H, fingertip 0.377 H (Drillis and Contini, as tabulated by Winter).
  The reference sheets draw the arms short (fingertips near 0.45 H, at the hem of the shorts), as illustrations
  often do, and the bodies followed them; I took the standard proportions, not the sheets. The shoulder joints sit
  where a real shoulder joint does (0.795 H and 0.780 H; the acromion is about 4 cm higher), so the deficit was in
  the arm segments:
  - Man (1.80 m): upper arm 0.258 to 0.296 m, forearm 0.257 to 0.261, hand 0.191 to 0.194. Hanging fingertip 0.724
    to 0.679 m (0.377 H).
  - Woman (1.68 m): upper arm 0.235 to 0.251, forearm unchanged (0.249), hand 0.167 to 0.181. Hanging fingertip
    0.658 to 0.628 m (0.374 H).
  - The 0.67 m "real lifter" figure is from the acromion; from the joint centre a real 1.80 m lifter's shoulder to
    grip is about 0.63 m, which the man now has.
  - How (`tools/meshy_arms.py`, round 5 to round 6): each segment is stretched along its own axis, a point weighted to
    it moving by its fraction along the bone; everything further down moves with the end; the hand is scaled about
    the wrist. The same move goes to the base mesh and every shape key, so the weights, the hand swap and the
    correctives keep working. Before and after: `out/arms/arms-before-after.png`.
- **Arm symmetry.** Both bodies, not only the woman: the right shoulder joint sat 6 mm (woman) and 9 mm (man) higher
  than the left. Every arm joint (collarbone, shoulder blade, upper arm and twist bones, forearm and twist bones,
  hand and fingers) now sits at the mean of the left one and the mirrored right one, as the legs do
  (`meshy_arms.even`). Largest joint move 6.8 mm (woman), 11.5 mm (man). The 5 degree elbow symmetry limit is
  unchanged; the hanging exercises that failed it on the woman now pass.
- **Dark mode shorts:** `#9C9CA4`, a mid grey darker than the body (`#D8D8DC`) and the top (`#BCBCC4`), so the
  shorts are the darkest garment in both modes.
- **Skin follows the evened bones.** The first round 6 moved the arm bones to their even places but left the skin
  where it was, so each hand sat up to 1 cm off its bones; the man's right thumb then closed into every handle.
  `meshy_arms.follow` now carries each vertex with the weighted change of its bones (base mesh and shape keys).
- **The frame checks had stopped running.** `tools/checks.py` stopped on the first `<clip>.<body>.spine.json` in
  `out/measures` (written since 18 December, 17:25, for the spine measure), so `out/checks.json` and the status
  table kept the results of 18 December, 17:23. Fixed: the spine files are skipped. With the checks running again,
  the man's grip failed on every bar and handle (the hand 1.4 cm into the handle, against 0.8 allowed). Cause: the
  skin (above) and a thick palm. The man's grip sits 1.2 times further out of the palm (`GRIP_TWEAK`); 1.35 and 1.6
  were worse. Result: -0.3 to -0.5 cm.
- **Setbacks logged honestly:** three of my test builds after the first rebuild did not run (this Mac has no
  `timeout` command); the results were re-taken without it.
- The clips are now built on `characters/meshy/<body>.r6.blend`.
- **Fixes after the arms changed:** seated cable row (pulley from 25 cm above the navel: with the longer arms the
  hands reached the stretch low, upper arms 40 degrees from the trunk), single-arm row (the dumbbell hangs 6 cm
  ahead of plumb), seated dumbbell press (handles 1.5 cm higher), lat pulldown (bar over the shoulder joints at the
  top, elbows stop at 130 degrees of bend), single-leg RDLs (the woman hinges to 70; the balance solve leaves the
  hair out).

## Part 2: open items

- **Lifter plus load, applied:** the combined centre of mass is checked through the whole lift for the barbell
  curl, reverse curl and shrug (your decision), and wherever the load is held within 4 cm of the body. Where a
  spec's load range lies wholly in front of the midfoot (a curl at the top: the bar 10 to 30 cm out), the combined
  check takes "over the midfoot" as within 5 cm, the standing rule.
- **Shrug:** bar on the thighs (3 mm into the shorts, under the 1 cm pass-through limit), trunk 4 degrees back from
  the hips and the body 1 degree forward from the ankles, so lifter and bar together sit 3 cm in front of the
  midfoot. Back three-quarter camera from the hips up, arrow on the end still. Every check passes.
- **Deadlift:** with the longer arms the woman's start passes. The man's does not, after five attempts (shins 15 to
  25 degrees forward, trunk 67 to 72): knee 94 and hip 43 (want 95 to 135 and 45 to 85), or knee 88 to 91 with hip
  44. The two limits pull against each other by 1 to 2 degrees on his proportions. Blocked: rule query.
- **Trap bar deadlift:** three attempts (hips at knee height; trunk 45; trunk 52), all leave the hip at 38 to 42
  against 55 to 95 (the spec's own note: these ranges are derived, not measured, coach to check). With low handles
  at plate-centre height and straight arms, a hip of 55 needs the trunk under about 35 degrees, which puts the hips
  below the knees. Blocked: rule query (proposal: high handles, or hip 35 to 75).
- **Sissy squat:** the woman's bottom knee bend 105 to 97 degrees, shin 72 to inside 70. Both bodies pass.
- **Table row:** the woman's start symmetry passes after the arm evening.
- **Hanging exercises:** the bar is 12 cm higher (`HANG_CLEAR` 0.30, pilot pull-up too).
- **Small movements:** the calf raises framed from mid-thigh down with an up arrow by the ankle, as the shrug.
- **Arrows in the app:** the arrow is no longer drawn into the still; the app draws it over the end still from its
  place in the render, so it stays crisp and fades with the still. The contact sheets show it drawn in.

- **Later in the run, with the frame checks running again:**
  - Shrug: the pose above fails two frame checks (trunk within 3 degrees; bar 3 mm clear). With those met (trunk
    2.5 back or 2 forward, bar clear) the upper arm hangs 16 to 19 degrees from the trunk against 0 to 15. Three
    attempts. Blocked: rule query (proposal: shoulder 0 to 20).
  - Sissy squat: every check passes, but the independent review failed it again (hips sat back, the man leaning
    back about 60 degrees, heels barely up). Third serious attempt, so blocked: it needs a new pose model (hips held
    open while the knees travel), not a parameter.
  - Curtsy lunge: not for launch. The front three-quarter camera failed review on 18 December; tonight its end knee
    is 62 to 66 against 70 to 105, and the curtsy remains hard to read from any camera that shows the back leg.

## Part 3: the library

- **Frame-check fixes:** incline curl (bottom elbow 11), bodyweight squat (hands 2.2 cm clear of the legs),
  chin-up (elbows nearer the front: flare 8.4 to 8.9 cm against 8), the man's hand on ropes and handles (closes
  4 mm nearer the handle, thumb clearance 2.2 times the fingers'), reverse lunge (back knee joint 17.5 cm off the
  floor). These pass: chin-up, bodyweight squat, hip abduction, door-frame row's grip, the calf raise upright, the
  sissy squat's hand, reverse lunge.
- **Rule queries added tonight (the checks were not changed):**
  - Dumbbell RDL and Romanian deadlift: knees 10 to 35 bent in every frame against the standing rule (at least 170
    inside at the top, so at most 10 bent). A window of one value; measured 4 to 7 at the top.
  - Glute bridge and single-leg bridge: shins within 10 of vertical at the top against the re-researched knee
    85 to 110 (shins 36 to 37 back).
  - Single-leg RDLs (the woman): the balance check counts every vertex, hair included; her ponytail pulls the
    mean 12 cm ahead.
  - Lat pulldown: elbow at least 50, bar under the chin and the shoulder within 50 of the trunk cannot all hold.
  - Split squat and chair split squat: back knee 1 to 12 cm, front knee at least 70 (60) and step 45 to 80 cm, three
    attempts (back knee 12: front knee 60 to 65; longer step: front knee 45; shorter step: knee 13 to 14, step 40).
- **New exercise:** rope tricep pushdown (spec from 4 sources, every check passes, review MINOR: the rope is drawn
  as one line, so the spread at the bottom cannot be seen). The cable tower was moved 30 cm away after the first
  contact sheet showed the hands on its track.
- **Still failing (16), not fixed in time:** face pull, single-arm row (the man's other hand 0.9 cm into the
  bench), push-up, door-frame row (start shoulder), forward lunge (back knee 11 to 13 against 10), table row,
  dumbbell row and rear-delt fly (hip 72 to 78 against 80), seated dumbbell press, cable chest fly, sliding leg
  curl, incline curl (the man's dumbbell 0.4 cm from the body against 0.5), Pallof press, bench dip, close-grip
  bench, overhead cable extension (the man's hand on the rope). A pattern across push-ups and presses: with the
  longer arms the bottom elbow closes to 40 to 56 against 60 to 70 and up. That is one rule question for all of
  them, which I have not raised as a block because some of these were not yet tried.

## Part 4: the app

- `tools/app_export.py` copies the done exercises' WebPs into PR 74 and writes their data (clip, positions, arrow).
  31 exercises, 252 stills, 3.3 MB, 104 KB an exercise (limit 25 MB).
- The figure loops start, middle, end, then crossfades back to start; the arrow is drawn over the end still in the
  brand purple (theme accent) and fades with it; Reduce Motion shows the stills side by side with the arrow.
- `bun test` 3052 pass, `bunx tsc --noEmit` clean. One test expectation changed: it named the dumbbell RDL, which is
  blocked and no longer exported; it now names the skullcrusher.
- Android preview build from PR 74: https://expo.dev/accounts/fourcore-nutrition/projects/fourcore/builds/1d956da7-e58b-400c-9ce1-f2dd2f5de9fb . No update
  was published.
- Not done: app screenshots. The simulator is view only and needed a fresh dev build with the new assets; I put
  the remaining time into the export and the Android build instead. The APK shows the screen.
- Where the run stopped: the library is not finished (16 exercises still fail checks). Everything else left is
  blocked with a reason or marked not for launch.


---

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

- Integration (`tools/spec_integrate.py`): one-sided exercises name their working limbs (`sides`), the assisted sissy squat checks only the legs as a pair, and two clips whose spec start is the clip's end hold have their stills swapped (overhead cable extension, sliding leg curl).
- Disagreements between sources and what was chosen: listed in full under "Where sources disagree" in each spec; the summary is section 4 of the morning report.

## Part 3 and 5: pose fixes, in plan order

- overhead-cable-ext, db-overhead-tricep: deepest bend capped (115, 118 flexion); spec frames swapped for cable ext (clip starts at lockout). PASS.
- hip-thrust: shins 1 degree short of upright (was 2 past) so bottom knee >= 60. PASS.
- neutral-grip-pull-up: chin 1.5 cm over handles (was 3) so top elbow >= 35. Male PASS.
- RULE QUERY (symmetry near straight elbows): female dead hang (pull-up, chin-up, neutral-grip, hanging knee and leg raise) elbows 7-8 apart; the female rig's right shoulder sits 1 to 2 mm higher, and at 178 degrees that 1 mm is 7 degrees. Tried a 6 degree hang bend (MESHY_HANG_ELBOW 174): no change, reverted. Proposal: compare elbows only below 165 degrees, or accept.
- bench family (bench-press, dumbbell-bench-press, incline-dumbbell-press, incline-push-up, decline-push-up) end elbow 41-60 vs spec 60-105: RULE QUERY. Spec asks for both forearms vertical with bar/dumbbells at the chest AND elbow about 90; on these bodies (upper arm = forearm = 23.5-25.8 cm, chest 10-13 cm above the shoulder joint) the two cannot both hold: measured 3D inside angle is 41-60. The 90 comes from the coaching cue (Lockie 2017 "about 90"), not a 3D measurement.
- pull-up end elbow 20-24 vs 40-90 (derived, coach to check): RULE QUERY; chin over a bar at 1.3x shoulder width gives a deep elbow.
- dumbbell-rdl: top knee 7 (was 12), lean 2.5 (was 4). PASS.
- romanian-deadlift: solver _StandTall in meshy_solver (top knee 4, trunk 0, shins 2.5 back). PASS (load 4.4-4.7 cm, close to the 5 limit).
- barbell-row: BLOCKED after 3 attempts (shins now 4-7 forward, lean 60, bar to upper abdomen TOUCH 0.45; knee, hip, trunk, ankle, load now pass). RULE QUERY: the shoulder measure (upper arm against the trunk line) is unsigned, so the hanging arm and the rowed elbow both read 41-50; the spec wants 45-90 hanging and 0-35 at the top (both "coach to check"). Female hanging elbows 8 apart (same near-straight rig asymmetry as the hangs).
- glute-bridge, single-leg-bridge: feet further out (SHIN -36, was -6): knee 77-79 lying, 93-94 at the top. PASS. (hamstring-walkout shares the maker: re-check.)
- single-arm-db-row: hanging dumbbell 3 cm ahead of plumb. PASS.
- front-raise: RULE QUERY (not attempted, low in the plan order): ACE's start, the dumbbells in front of the thighs (8 mm clear), puts the upper arm 25-27 degrees from the trunk line on these bodies; the spec wants 0-20, which would put the weights beside the thighs (a different start).
- cable-crunch: rope ends moved to the temples (HANDS_X 0.075, was 0.045). Elbow 78-90 vs spec 30-80 (all numbers coach to check, no source gives angles). BLOCKED: rule query after 1 attempt; the hands already sit as close to the head as clears it.
- overhead-press: BLOCKED after 3 attempts (grip 1.22 -> 1.45 -> 1.65 -> 1.55 times the shoulder joints). Wider grip opens the rack elbow but tilts the lockout arms (1.65: lockout shoulder 158-160). At 1.55: male rack elbow 33-34, female 28 and upper arm 16-17 vs spec 35-75 and 20-60 (coach to check). The rack would need the bar higher (on the fingers) or the elbows further forward.
- face-pull: 1 attempt (pulley to forehead height, finish hands wider and in front of the face). The start now passes; the finish elbow did not move (38 / 32 against 70 to 100). Not finished.
- glute-bridge change moved hamstring-walkout and sliding-leg-curl too (same maker): walkout passes; sliding leg curl still fails (trunk -101 to -102 against -100 to -85, end knee 101 against 60 to 100).

## Independent review

- Eight review agents (Sonnet), none of which saw a spec: each got only the source links and one image per exercise (both bodies, start and end, light). Verdicts are written into each spec under "Independent review" (`tools/review_merge.py`): 34 PASS, 35 MINOR, 5 FAIL (sissy squat, curtsy lunge, hanging leg raise, dumbbell chest fly, trap bar deadlift).
- Reviewer mistakes I found: the hip thrust "hands not on the bar" (MINOR) is the near plate hiding them; the measured wrists sit on the bar at the grip width.
- MINOR findings are recorded, not yet fixed. None of the 20 bundled exercises has a FAIL.

## Rendering

- All 74 clips rendered: male and female, light and dark, start and end, 592 stills. 1024 px PNG at most 33 KB (mean 20), 512 px WebP at most 29 KB (mean 14). Contact sheets `out/stills/sheets/library-1.png` to `library-8.png`, ten exercises each, start and end with the measured angles; I looked at every one.

## After the reviews

- db-chest-fly (review FAIL: from the raised side camera one arm read as up and one as hanging). The camera is now at the feet end, raised 35 degrees, so both arms open in view. The elbow bend went from 18 to 24 degrees, giving an end elbow of 167 against 140 to 165. Passes.
- trap-bar-deadlift (review FAIL: legs hidden behind the plate). The camera is now a front three-quarter, and the legs show. The start pose is blocked after 2 attempts: see the table. With straight arms to low handles, this rig's arms are about 12 cm too short for the spec's hip and trunk ranges.
- leg-curl and leg-extension: the seat back is reclined 5 degrees (spec trunk -20 to 0, it measured just over 0). Both pass.
- pike-push-up: start hip target 60 to 64 (it measured 59). Passes.
- db-pullover: arms start straight up (A0 -6 to 0). Start shoulder was 77 to 79 against 80 to 100. Passes.
- reverse-lunge: trunk lean 6 to 3, so the working hip opens from 74 to 75 or more. Passes.
- close-grip-bench: 3 attempts. In the end the grip is 1.2 shoulder-joint widths and the bar touches 30 cm below the shoulder joints (lower sternum, as the review asked), with the elbows a little more out to the side. End elbow was 41 to 50, now 55 or more. Passes.
- sissy-squat: blocked, rule query on the ankle measure (see table). Review FAIL disputed: it misread the facing.
- curtsy-lunge (review FAIL: rear leg not seen crossing): camera moved to the working leg's side, raised 25 degrees; rear knee stops 24 cm off the floor (was 15), so the front knee is no longer too deep (56 to 62 against 70 to 105). Passes; crossing behind now reads.
- forward-lunge (the app's bodyweight reverse lunge): front knee bend 122 to 108 and shin 29 to 18 degrees. Front knee 58 was against 60 to 105 and shin 29 against 0 to 25. Passes.
- split-squat and chair-split-squat: at the top the hips were back over the rear knee, so the front hip measured 157 to 159 against the standing rule's 170. Now the hips sit 4.5 cm behind the front foot, the trunk starts at 1 degree, and the rear knee stops 21.5 cm off the floor (was 13.5), so the front knee is no longer too deep. The chair version now names its working leg (left), as the split squat already did. Both pass for both bodies.
- barbell-curl, reverse-curl, barbell-shrug: blocked, rule query on load over the midfoot for a bar held in front of the thighs (see table). Not attempted: any pose that passes would have the lifter lean back.
- Re-review (a new agent, same rules): db-chest-fly MINOR (done); curtsy-lunge FAIL again. A third attempt (rear foot 2.4 hip widths across) hid the rear leg behind the front one, so it was reverted and the exercise is recorded as blocked (see table).
- seated-dumbbell-press: the bottom had the elbows tucked down with the hands by the ears (elbow 25 to 30, shoulder 35 to 39, against 70 to 105 and 70 to 100). The handles now sit 24 cm above the shoulder joints (was 14), 2.45 (male) and 2.7 (female) shoulder-joint widths apart. That puts the elbows at shoulder height, bent about a right angle. 3 attempts; passes.
- Contact sheets regenerated after all fixes (`out/stills/sheets/library-1.png` to `library-8.png`), and I looked at all eight again. The red marks match the table. One new visual note: in the hanging leg raise start the feet hang only just above the post's base plate, which is why the review read them as standing (it is already blocked on the elbow symmetry query). Hanging the bar higher would fix it.

## Where the run stopped

- Stopped with 16 exercises not finished (their checks still fail, none attempted three times yet), because this session's working context ran out. They are listed in the table as "failing", with the exact measures that fail. In plan order the next ones are face-pull (end elbow and shoulder), push-up (end elbow and shoulder) and door-frame-row.
- Nothing was merged, deployed or migrated. Nothing in apps/site, supabase/ or native config was touched. No paid service was used.
