# Exercise library: animation status

Written by `bun tools/library_table.ts` from the app’s library (`packages/core/src/exercises.ts`), the clip map in
`tools/muscle-weights.json`, the frame checks in `out/checks.json` and the plan engine (`tools/library_usage.ts`).
Every clip is still marked needs coach review.

215 exercises: 73 done, 1 failed, 141 not started.

<!-- STILLS -->
## Flat-figure stills (December 2026)

Written by `python3 tools/stills_status.py`. In plan order. 11 blocked, 21 coach to check, 41 done, 2 not for launch.

| # | Exercise | Clip | Status | Review | Confidence | Coach to check | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Lateral raise | `lateral-raise` | done | PASS | high | 1 |  |
| 2 | Alternating dumbbell curl | `dumbbell-curl` | done | MINOR | high | 2 |  |
| 3 | Barbell bench press | `bench-press` | coach to check | PASS | medium | 3 | coach to check: decision 1 (keep the spec's elbow range, re-place for the longer arms), 3 attempts on 19 December 2026. End (bottom) elbow 45 to 47 against the spec's 70 to 105; the man's forearm 21 from vertical (want at most 20). The elbow's angle is set by how far the hand is from the shoulder joint, and with the bar on the chest that is capped by the frame checks: grip at most 1.6 times the shoulder joints' width and the touch 6 to 18 cm towards the feet. Tried: grip 1.58 to 1.595 and touch 13 to 17.8 cm (elbow 39 to 42, then 44 to 46, then 45 to 47); more chest arch changed nothing (the head must stay on the pad). Measured at the bottom: the wrist 22.5 cm from the shoulder joint (man; upper arm 29.6, forearm 26.1) and 19.2 cm (woman); a 70 degree elbow needs about 32 cm (man) and 29 cm (woman). Proposal: a grip limit measured against the shoulders' outer width (biacromial), which would allow about 2.0 times the joints, or an end elbow from 45 for this body. |
| 4 | Back squat | `back-squat` | blocked | PASS | high | 4 | rule query: knee tracking. The standing frames have straight legs, where the knee-over-toe angle seen from above means nothing (0 to 55). Proposal: measure from 30 degrees of knee bend, as curtsy-lunge does. |
| 5 | Dumbbell Romanian deadlift | `dumbbell-rdl` | done | MINOR | medium | 4 |  |
| 6 | Barbell row | `barbell-row` | blocked | MINOR | medium | 5 | blocked after 3 attempts. Knee, hip, trunk, shins and load now pass. Rule query: the shoulder measure is unsigned, so the hanging arm and the rowed elbow both read 41 to 50 (spec: 45 to 90 hanging, 0 to 35 at the top, both coach to check); the woman's hanging elbows are 8 degrees apart (rig asymmetry, see pull-up). |
| 7 | Romanian deadlift | `romanian-deadlift` | coach to check | MINOR | medium | 4 | coach to check: rule query after 3 attempts (19 December 2026). The clip check "knee angle changes little (no squatting the weight)" allows at most 12 degrees through the lift; this pose goes from 4 at the top to 22 at the bottom (18). The 10 to 35 knee window was corrected to 0 to 35 from the sources (see the spec). Holding the change to 12 (top 7.5 to 9, bottom at most 19 to 20) passed it but opened the hip only to 166 to 168 at the top (house rule 170), pushed the thighs 0.6 cm into the bar and put the woman 5.3 cm forward of the midfoot. The dumbbell RDL passes with 9.5 to 20. Proposal: a knee change of at most 20 for the barbell version, or the coach's view of how much the knees may bend. |
| 8 | Barbell hip thrust | `hip-thrust` | done | MINOR | high | 2 |  |
| 9 | Standing calf raise | `calf-raise` | done | PASS | high | 2 |  |
| 10 | Incline dumbbell press | `incline-dumbbell-press` | done | MINOR | medium | 3 |  |
| 11 | Kneeling cable crunch | `cable-crunch` | blocked | PASS | low | 3 | rule query after 1 attempt: rope ends moved to the temples; elbow 78 to 90 against 30 to 80, a range no source gives (all coach to check). The hands already sit as close to the head as clears it. |
| 12 | Overhead cable tricep extension | `overhead-cable-ext` | done | MINOR | medium | 4 |  |
| 13 | Neutral-grip pull-up | `neutral-grip-pull-up` | blocked | MINOR | medium | 3 | rule query: with the arms evened (round 6) the woman's dead hang now passes; the man's top elbow is 32 against 35 to 80 (derived, coach to check), as the pull-up: chin over the bar at this grip needs a deep elbow. |
| 14 | Overhead press | `overhead-press` | blocked | PASS | medium | 3 | blocked after 3 attempts (grip 1.22, 1.45, 1.65 and 1.55 times the shoulder joints). A wider grip opens the rack elbow but tilts the lockout. At 1.55 the rack elbow is 33 to 34 (man) and 28 (woman) against 35 to 75, the woman's upper arm 16 against 20 to 60 (coach to check). |
| 15 | Cable face pull | `face-pull` | coach to check | MINOR | medium | 4 | coach to check: rule query (19 December 2026). The spec's end elbow 70 to 100 (itself marked coach to check in the spec) against the frame checks: hands at nose height (within 8 cm), 22 to 60 cm apart, elbows out at or a little below shoulder height. With the corrected upper arm (30 cm man, 25 cm woman) those put the elbow near 35 to 40 (measured 34 to 36); 70 would need the hands about 30 cm in front of the face. Moving the hands wider (70 cm apart) broke the spread rule and put the rope through the head. Proposal: end elbow 30 to 100. |
| 16 | Seated hip abduction machine | `hip-abduction` | done | MINOR | medium | 3 |  |
| 17 | Bodyweight glute bridge | `glute-bridge` | coach to check | MINOR | high | 2 | coach to check: decision 3 (19 December 2026), the sources support both limits. NASM Floor Bridge: feet under the knees (shins upright at the top; the frame check wants 0 to 10 from vertical). The spec: knee 85 to 110 inside at the top (PMC5080170 uses 90 degrees of knee flexion; the NASM blog puts the heels 15 to 20 cm from the glutes). With the shoulders on the floor and one straight line from shoulders to knees, the thigh slopes about 25 to 30 degrees, so upright shins close the knee to 68 to 70 (measured), and the spec's knee leaves the shins 36 to 37 back (measured). Which one should the still show? |
| 18 | Dead bug | `dead-bug` | done | PASS | high | 1 |  |
| 19 | Decline push-up | `decline-push-up` | coach to check | PASS | medium | 3 | coach to check: decision 1 (keep the spec's elbow range, re-place for the longer arms), 3 attempts on 19 December 2026. End (bottom) elbow 61 (man) and 65 (woman, passes) against 65 to 100, with the same hand trade as the incline push-up: start shoulder 76 to 80 (want 80). The trunk is outside the spec's ranges as before: 101 to 104 at the start (want 82 to 100) and 114 to 115 at the end (92 to 112); the spec marks those derived, coach to check. Feet on a 61 cm box. Proposal: end elbow from 60 and the trunk ranges widened by 5. |
| 20 | Single-arm dumbbell row | `single-arm-db-row` | done | PASS | medium | 4 |  |
| 21 | Dumbbell bench press | `dumbbell-bench-press` | coach to check | MINOR | medium | 3 | coach to check: decision 1 (keep the spec's elbow range, re-place for the longer arms), 3 attempts on 19 December 2026. End (bottom) elbow 50 to 54 against 60 to 100. Hands at the bottom 1.6, then 1.78, then 1.79 times the shoulder joints (frame check 1.4 to 1.8) and the dumbbells 13 to 17.8 cm towards the feet, level with the chest: the elbow went from 40 to 49 to 49 to 53 to 50 to 54. Same cause as the bench press. Proposal: hands at the bottom up to 2.0, or the elbow from 50. |
| 22 | Push-up | `push-up` | coach to check | PASS | high | 2 | coach to check: rule query after 3 attempts (19 December 2026). Spec end elbow 70 to 100 inside. With every frame limit at its edge (hands 1.58 of 1.6 times the shoulders, chest 7.9 of 8 cm off the floor, hands 5.8 of 6 cm behind the shoulders at the top, elbows tucked to 32 to 35 from the trunk) the elbow reaches 67 (man) and 64 (woman). About a fist between chest and floor (9 to 10 cm) would open it to 70, past the frame check's 8 cm. Everything else passes. Proposal: chest 2 to 10 cm, or elbow from 64. |
| 23 | Incline push-up | `incline-push-up` | coach to check | PASS | medium | 3 | coach to check: decision 1 (keep the spec's elbow range, re-place for the longer arms), 3 attempts on 19 December 2026. End (bottom) elbow 61 to 64 against 70 to 100. Hands 1.58 of 1.6 wide and the chest 7.5 to 7.9 of 8 cm off the bench. Moving the hands towards the feet opens the elbow but lowers the start shoulder: 11 cm, elbow 63 to 66 and start shoulder 57 to 59 (want 60); 7.5 cm, elbow 58 to 62 and the shoulder passes; 9.5 cm (kept), elbow 61 to 64, the woman's shoulder 59. Proposal: end elbow from 60, or a chest cap above 8 cm. |
| 24 | Door frame row | `door-frame-row` | coach to check | PASS | medium | 2 | coach to check: version (19 December 2026). The clip is the one-hand door frame row (BodBot, LoadMuscle: one hand on the frame edge, the other arm by the side); the re-researched spec describes both hands on the two sides of the doorway, palms in, from the TRX back row (ACE), and its symmetry and two-arm ranges fail on the free arm (shoulder 12, elbow 159). The working arm passes start and end. Which version should members see? |
| 25 | Pike push-up | `pike-push-up` | done | MINOR | medium | 3 |  |
| 26 | Goblet squat | `goblet-squat` | done | MINOR | high | 2 |  |
| 27 | Bodyweight reverse lunge | `forward-lunge` | done | MINOR | medium | 3 |  |
| 28 | Bodyweight single-leg RDL | `bw-single-leg-rdl` | coach to check | MINOR | medium | 5 | coach to check: rule query after 3 attempts (19 December 2026), woman only; the man passes. Balance (hair now left out of the centre of mass) against the spec's end ranges: she has to lean further than the man to stay over the standing foot, which closes the hip. Lean 78: hip 71 to 72 (spec from 75, or 80 with the dumbbell), shin 11 back. Lean 74 with knee 27: hip 72, shin 7 back. Lean 70 (chosen): body-weight shin 10 back (spec 0 to 15 forward); with the dumbbell the arm 69 from the trunk (spec from 70). Proposal: end hip from 70 and the shin from -10 for this body, or a coach's view of the lean. |
| 29 | Single-leg dumbbell calf raise | `single-leg-db-calf-raise` | done | MINOR | medium | 2 |  |
| 30 | Bodyweight squat | `bodyweight-squat` | done | MINOR | high | 0 |  |
| 31 | Table inverted row | `table-row` | coach to check | MINOR | medium | 4 | coach to check: rule query after 3 attempts (19 December 2026). On a 76 cm table with the longer arms, where the table edge sits along the chest trades the frame check (arms straight at the bottom, 0 to 12 degrees bent) against the spec's start upper arm 70 to 100 from the trunk and end elbow 60 to 100. Edge over the lower chest: arms bent 23 at the bottom, start shoulder 61 to 64, end elbow 32 to 39. 7 cm towards the head: arms bent 39. 7 cm towards the feet (chosen, every frame check passes): start shoulder 56 to 60, end elbow 42 to 52, and the woman's ankles 9 apart at the start. Proposal: start shoulder from 55, end elbow from 40, or a higher table. |
| 32 | Dumbbell overhead tricep extension | `db-overhead-tricep` | done | PASS | high | 2 |  |
| 33 | Diamond push-up | `diamond-push-up` | done | MINOR | medium | 3 |  |
| 34 | Single-leg dumbbell RDL | `single-leg-rdl` | coach to check | PASS | medium | 3 | coach to check: rule query after 3 attempts (19 December 2026), woman only; the man passes. Balance (hair now left out of the centre of mass) against the spec's end ranges: she has to lean further than the man to stay over the standing foot, which closes the hip. Lean 78: hip 71 to 72 (spec from 75, or 80 with the dumbbell), shin 11 back. Lean 74 with knee 27: hip 72, shin 7 back. Lean 70 (chosen): body-weight shin 10 back (spec 0 to 15 forward); with the dumbbell the arm 69 from the trunk (spec from 70). Proposal: end hip from 70 and the shin from -10 for this body, or a coach's view of the lean. |
| 35 | Dumbbell bent-over row | `dumbbell-row` | done | PASS | medium | 5 |  |
| 36 | Dumbbell rear delt fly | `rear-delt-fly` | done | MINOR | medium | 4 |  |
| 37 | Assisted sissy squat | `sissy-squat` | not for launch | FAIL | low | 4 | not for launch: decided 19 December 2026. blocked after 3 attempts (December animation, the rule query of 18 December, tonight's fix): all checks pass, but the independent review fails the end: the hips are bent and sat back, the man leans back about 60 degrees, the heels barely rise. The sources want the hips open so knee, hip and shoulder make one leaning line, knees far past the toes, heels up. Needs a new pose model (hips held open while the knees travel), not a parameter change. |
| 38 | Hamstring walkout | `hamstring-walkout` | done | MINOR | medium | 3 |  |
| 39 | Single-leg glute bridge | `single-leg-bridge` | coach to check | MINOR | medium | 3 | coach to check: decision 3 (19 December 2026), the sources support both limits. NASM Floor Bridge: feet under the knees (shins upright at the top; the frame check wants 0 to 10 from vertical). The spec: knee 85 to 110 inside at the top (PMC5080170 uses 90 degrees of knee flexion; the NASM blog puts the heels 15 to 20 cm from the glutes). With the shoulders on the floor and one straight line from shoulders to knees, the thigh slopes about 25 to 30 degrees, so upright shins close the knee to 68 to 70 (measured), and the spec's knee leaves the shins 36 to 37 back (measured). Which one should the still show? |
| 40 | Dumbbell curtsy lunge | `curtsy-lunge` | not for launch | FAIL | medium | 2 | not for launch: front three-quarter camera failed review (18 December); end knee 62 to 66 against 70 to 105. blocked after 3 attempts on the independent review (two FAILs): as a flat silhouette the rear leg either reads as stepping straight back (from the front at azimuth 30, and raised from the working side at -35) or disappears behind the front leg (crossing 2.4 hip widths across). Every check passes with the attempt-2 pose and camera, which are kept. Idea for you: a rear three-quarter camera, or a thin outline on the rear leg so the crossing shows. Coach to check. |
| 41 | Dumbbell thruster | `thruster-db` | done | MINOR | medium | 2 |  |
| 42 | Bulgarian split squat | `split-squat` | coach to check | PASS | high | 3 | coach to check: decided 19 December 2026; details in COACH_REVIEW.md. rule query after 3 attempts: the frame check wants the back knee 1 to 12 cm off the floor, the spec wants the front knee at least 70 (60 on the chair) and the hip at least 75, and the step 45 to 80 cm. Back knee 12 cm: front knee 60 to 65. Longer step (36 cm more): front knee 45. Shorter step: back knee 13 to 14, step 40 to 43. With the longer arms and legs the three cannot all hold. Proposal: back knee up to 18 cm, or front knee from 60. |
| 43 | Seated dumbbell press | `seated-dumbbell-press` | coach to check | PASS | medium | 3 | coach to check: rule query (19 December 2026). The frame checks want the handles 0 to 15 cm above the shoulder joints at the bottom and the forearms within 25 degrees of vertical; the spec wants the upper arm 70 to 100 from the trunk. With the corrected forearm and hand (about 34 cm from elbow to handle centre) the lowest those allow is about 21 cm (upper arm 70: elbow 9 to 10 cm below the shoulder joint; forearm 25 off vertical: handle 31 cm above the elbow). Measured 26. The grip width at the bottom (2.5 times the shoulders against 1.0 to 1.6) follows from the elbows out to the sides. Proposal: handles 0 to 30 cm, and the grip rule only at the top. |
| 44 | Lat pulldown | `lat-pulldown` | coach to check | MINOR | medium | 3 | coach to check: decided 19 December 2026; details in COACH_REVIEW.md. rule query after 3 attempts (arms corrected): the elbow at least 50 inside, the bar under the chin and the upper arm within 50 of the trunk at the bottom cannot all hold on the longer arms (elbow 130 bend: the woman's bar 4.6 cm above the chin, shoulder 52; 138: elbow 42 to 48 inside). Proposal: elbow from 40. |
| 45 | Chest-supported DB row | `chest-supported-row` | done | PASS | medium | 3 |  |
| 46 | Cable chest fly | `cable-chest-fly` | coach to check | MINOR | medium | 4 | coach to check: after the approved symmetry correction (arms only), 4 attempts on 19 December 2026. Every position rule now passes except the stagger and, for the woman, the front hip by a fraction (169.6 against 170): front ankle 22 to 24 cm ahead of the back one (frame check 25 to 80). The standing rule wants both hips at 170 or more, so the hips sit over the front foot and the back heel comes up (on the ball of the foot, as in a staggered stance) for the back leg to reach; the higher that heel, the further forward its ankle, so moving the back foot further back gains little (29 cm: 21 to 22; 34 cm: 20; 30 cm with both knees at 170 and a 3 degree lean: 23 to 24, kept). Proposal: measure the stagger at the balls of the feet (31 to 33 cm here), or from 20 cm. |
| 47 | Dumbbell pullover | `db-pullover` | done | PASS | medium | 3 |  |
| 48 | Reverse lunge | `reverse-lunge` | done | MINOR | high | 2 |  |
| 49 | Sliding leg curl | `sliding-leg-curl` | done | MINOR | medium | 3 |  |
| 50 | Lying leg curl | `lying-leg-curl` | done | PASS | high | 2 |  |
| 51 | Conventional deadlift | `deadlift` | blocked | MINOR | medium | 4 | rule query after 5 attempts (arms corrected): the woman passes; the man's start reaches knee 94 with hip 43, or hip 44 with knee 88 to 91 (want knee 95 to 135, hip 45 to 85). The two limits pull against each other by 1 to 2 degrees on his proportions. Proposal: hip 42 to 85 or knee 88 to 135. |
| 52 | Rear-foot-elevated split squat | `chair-split-squat` | coach to check | PASS | high | 4 | coach to check: decided 19 December 2026; details in COACH_REVIEW.md. rule query after 3 attempts: the frame check wants the back knee 1 to 12 cm off the floor, the spec wants the front knee at least 70 (60 on the chair) and the hip at least 75, and the step 45 to 80 cm. Back knee 12 cm: front knee 60 to 65. Longer step (36 cm more): front knee 45. Shorter step: back knee 13 to 14, step 40 to 43. With the longer arms and legs the three cannot all hold. Proposal: back knee up to 18 cm, or front knee from 60. |
| 53 | Pec deck machine fly | `pec-deck-fly` | done | PASS | low | 4 |  |
| 54 | Seated leg extension | `leg-extension` | done | PASS | low | 4 |  |
| 55 | Seated leg curl | `leg-curl` | done | PASS | medium | 3 |  |
| 56 | Dumbbell chest fly | `db-chest-fly` | done | MINOR | high | 2 |  |
| 57 | Hanging knee raise | `hanging-knee-raise` | done | MINOR | medium | 2 |  |
| 58 | Incline dumbbell curl | `incline-db-curl` | done | MINOR | medium | 3 |  |
| 59 | Cable Pallof press | `pallof-press` | done | PASS | medium | 3 |  |
| 60 | Trap bar deadlift | `trap-bar-deadlift` | blocked | FAIL | medium | 5 | rule query after 3 attempts (arms corrected): hip 38 to 42 against 55 to 95 (derived, coach to check). With low handles and straight arms a hip of 55 needs the trunk under about 35 degrees, which puts the hips below the knees. Proposal: high handles, or hip 35 to 75. |
| 61 | Seated cable row | `cable-seated-row` | done | PASS | medium | 4 |  |
| 62 | EZ-bar skullcrusher | `lying-triceps-extension` | done | MINOR | medium | 3 |  |
| 63 | Bench tricep dip | `bench-dip` | coach to check | PASS | medium | 4 | coach to check: rule query (19 December 2026). The frame check wants the legs out in front, knees nearly straight (5 to 45 degrees of bend, the older straight-leg version); the re-researched spec wants knees bent about 90 with the feet flat (inside 80 to 110 at the start, 85 to 120 at the end), the beginner version. Measured knee 160 / 130 inside. One of the two versions has to be chosen. Also: the woman's palms 0.6 to 0.8 cm into the bench (want -0.5 to 1.0). |
| 64 | Forearm plank | `plank` | done | MINOR | high | 2 |  |
| 65 | Close-grip barbell bench press | `close-grip-bench` | coach to check | MINOR | medium | 3 | coach to check: rule query after 3 attempts (19 December 2026). The spec's end elbow 55 to 90 against the frame checks' grip 0.9 to 1.15 times the shoulders and touch point 8 to 24 cm towards the feet. Grip 1.2, touch 26 to 27: elbow passes, grip and touch fail. Grip 1.08, touch 25: elbow 47. Grip 1.12, touch 25 (woman) and 24 (man): elbow 52. A narrower grip and a higher touch both fold the longer arms more. Proposal: elbow from 50, or grip to 1.2 and touch to 27. |
| 66 | Weighted pull-up | `pull-up` | blocked | MINOR | medium | 3 | rule query: top elbow 20 to 24 against 40 to 90 (derived, coach to check): chin over a bar at this grip needs a deep elbow. The woman's dead hang fails left and right alike by 7 degrees (rig asymmetry: her right shoulder sits 1 to 2 mm higher, which near a straight elbow shows as 7 degrees). |
| 67 | Chin-up | `chin-up` | done | MINOR | low | 3 |  |
| 68 | Barbell shrug | `barbell-shrug` | coach to check | MINOR | medium | 2 | coach to check: decided 19 December 2026; details in COACH_REVIEW.md. rule query after 3 attempts with the frame checks running again: the frame checks want the bar 3 mm clear of the body and the trunk within 3 degrees of vertical; with those the upper arm hangs 16 to 19 degrees from the trunk (spec 0 to 15), whether the trunk leans 2.5 back or 2 forward. The pose that passed the spec had the bar 3 mm into the shorts and the trunk 4 back, which the frame checks fail. Proposal: shoulder 0 to 20. |
| 69 | Dumbbell front raise | `front-raise` | blocked | PASS | high | 1 | rule query, not attempted: ACE's start, dumbbells in front of the thighs, puts the upper arm 25 to 27 degrees from the trunk on these bodies; the spec's 0 to 20 would put the weights beside the thighs. |
| 70 | Barbell bicep curl | `barbell-curl` | done | PASS | high | 0 |  |
| 71 | Dumbbell hammer curl | `hammer-curl` | done | PASS | high | 3 |  |
| 72 | Barbell reverse curl | `reverse-curl` | done | PASS | medium | 2 |  |
| 73 | Hanging straight-leg raise | `hanging-leg-raise` | blocked | FAIL | medium | 2 | rule query: with the arms evened (round 6) the elbows match; the woman's ankles still differ by 7 degrees at the top (want 5), the feet hanging free on legs raised to the bar. Not attempted further. |
| 74 | Hack squat | `hack-squat` | blocked | PASS | low | 3 | rule query: knee tracking at the top, as back squat. |
| 75 | Rope tricep pushdown | `rope-tricep-pushdown` | done | MINOR | medium | 5 |  |
<!-- /STILLS -->

## The order

Most used first, by what the plan engine prescribes. There is no record in the repository of what members really
log, so this is the engine’s choice, not people’s.

- **Starter** first: the exercises in the Starter plan (More energy, 3 days, beginner, under-18 rules). “gym” is the
  plan as it comes when nothing is answered. “home” is the same plan for a member with dumbbells or no kit.
- Then by **Plans**: of 564 plans the engine builds (5 goals, 2 to 6 days, 3 levels of experience, 3 kinds of
  kit, under 18 and adult, plus every event plan at 3, 4 and 5 days, early and twelve weeks in), how many contain it.
- Then the library’s own order.

**Next** numbers the exercises still to do, in the order they will be done. Cardio, sport and mobility entries have
no lift to animate and are not numbered. 99 lifts are left; 27 of them are in at least one plan.

| Next | Exercise | Library id | Kit | Starter | Plans | Status | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | Run | `run-minutes` | bodyweight | gym | 369 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Lateral raise | `lateral-raise` | dumbbell | gym | 347 | done | Clip `lateral-raise`. |
|  | Alternating dumbbell curl | `db-bicep-curl` | dumbbell | gym | 346 | done | Clip `dumbbell-curl`. |
|  | Barbell bench press | `bench-press` | barbell | gym | 232 | done | Clip `bench-press`. |
|  | Back squat | `back-squat` | barbell | gym | 230 | done | Clip `back-squat`. |
|  | Dumbbell Romanian deadlift | `db-rdl` | dumbbell | gym | 230 | done | Clip `dumbbell-rdl`. |
|  | Barbell row | `barbell-row` | barbell | gym | 220 | done | Clip `barbell-row`. |
|  | Romanian deadlift | `rdl` | barbell | gym | 218 | done | Clip `romanian-deadlift`. |
|  | Barbell hip thrust | `hip-thrust` | barbell | gym | 202 | done | Clip `hip-thrust`. |
|  | Standing calf raise | `calf-raise` | machine | gym | 200 | done | Clip `calf-raise`. |
|  | Incline dumbbell press | `incline-db` | dumbbell | gym | 173 | done | Clip `incline-dumbbell-press`. |
|  | Kneeling cable crunch | `cable-crunch` | cable | gym | 146 | done | Clip `cable-crunch`. |
|  | Overhead cable tricep extension | `overhead-cable-ext` | cable | gym | 140 | done | Clip `overhead-cable-ext`. |
|  | Neutral-grip pull-up | `neutral-pullup` | bodyweight | gym | 136 | done | Clip `neutral-grip-pull-up`. |
|  | Overhead press | `ohp` | barbell | gym | 126 | done | Clip `overhead-press`. |
|  | Cable face pull | `face-pull` | cable | gym | 126 | done | Clip `face-pull`. |
| 1 | Machine hack squat | `hack-squat` | machine | gym | 122 | failed | blocked: rule query. The knee tracking rule cannot pass at a shoulder-width stance with the legs nearly straight; see specs/hack-squat.md. Failing: male: Knees track over the feet, not caving in (cm outside the ankles) (-2.2 to 1.2, must be -2 to 99, every frame); female: Knees track over the feet, not caving in (cm outside the ankles) (-2.0 to 1.1, must be -2 to 99, every frame) |
|  | Seated hip abduction machine | `hip-abduction` | machine | gym | 122 | done | Clip `hip-abduction`. |
|  | Bodyweight glute bridge | `glute-bridge` | bodyweight | home | 300 | done | Clip `glute-bridge`. |
|  | Dead bug | `dead-bug` | bodyweight | home | 276 | done | Clip `dead-bug`. |
|  | Decline push-up | `decline-push-up` | bodyweight | home | 246 | done | Clip `decline-push-up`. |
|  | Single-arm dumbbell row | `single-arm-db-row` | dumbbell | home | 164 | done | Clip `single-arm-db-row`. |
|  | Dumbbell bench press | `db-bench-press` | dumbbell | home | 162 | done | Clip `dumbbell-bench-press`. |
|  | Push-up | `push-up` | bodyweight | home | 162 | done | Clip `push-up`. |
|  | Incline push-up | `incline-push-up` | bodyweight | home | 153 | done | Clip `incline-push-up`. |
|  | Door frame row | `door-frame-row` | bodyweight | home | 150 | done | Clip `door-frame-row`. |
|  | Pike push-up | `pike-push-up` | bodyweight | home | 150 | done | Clip `pike-push-up`. |
|  | Goblet squat | `goblet-squat` | dumbbell | home | 150 | done | Clip `goblet-squat`. |
|  | Bodyweight reverse lunge | `bw-reverse-lunge` | bodyweight | home | 150 | done | Clip `forward-lunge`. The clip steps forward, not back: the same bottom position and muscles. The library has no forward lunge. |
|  | Bodyweight single-leg RDL | `bw-single-leg-rdl` | bodyweight | home | 150 | done | Clip `bw-single-leg-rdl`. |
|  | Single-leg dumbbell calf raise | `single-leg-db-calf-raise` | dumbbell | home | 150 | done | Clip `single-leg-db-calf-raise`. |
|  | Bodyweight squat | `bodyweight-squat` | bodyweight | home | 149 | done | Clip `bodyweight-squat`. |
|  | Table inverted row | `table-row` | bodyweight | home | 138 | done | Clip `table-row`. |
|  | Dumbbell overhead tricep extension | `db-overhead-tricep` | dumbbell | home | 138 | done | Clip `db-overhead-tricep`. |
|  | Diamond push-up | `diamond-push-up` | bodyweight | home | 138 | done | Clip `diamond-push-up`. |
|  | Single-leg dumbbell RDL | `single-leg-rdl` | dumbbell | home | 138 | done | Clip `single-leg-rdl`. |
|  | Dumbbell bent-over row | `db-bent-over-row` | dumbbell | home | 126 | done | Clip `dumbbell-row`. |
|  | Dumbbell rear delt fly | `rear-delt-fly` | dumbbell | home | 120 | done | Clip `rear-delt-fly`. |
|  | Assisted sissy squat | `sissy-squat` | bodyweight | home | 120 | done | Clip `sissy-squat`. |
|  | Hamstring walkout | `hamstring-walkout` | bodyweight | home | 120 | done | Clip `hamstring-walkout`. |
|  | Single-leg glute bridge | `single-leg-bridge` | bodyweight | home | 120 | done | Clip `single-leg-bridge`. |
|  | Dumbbell curtsy lunge | `curtsy-lunge` | dumbbell | home | 120 | done | Clip `curtsy-lunge`. |
|  | Dumbbell thruster | `thruster-db` | dumbbell | home | 120 | done | Clip `thruster-db`. |
|  | Mobility flow | `mobility-flow` | bodyweight |  | 153 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Bulgarian split squat | `split-squat` | dumbbell |  | 103 | done | Clip `split-squat`. |
|  | Seated dumbbell press | `seated-db-press` | dumbbell |  | 93 | done | Clip `seated-dumbbell-press`. |
|  | Lat pulldown | `lat-pulldown` | cable |  | 69 | done | Clip `lat-pulldown`. |
|  | Chest-supported DB row | `chest-supported-row` | dumbbell |  | 69 | done | Clip `chest-supported-row`. |
|  | Cable chest fly | `cable-chest-fly` | cable |  | 64 | done | Clip `cable-chest-fly`. |
|  | Dumbbell pullover | `db-pullover` | dumbbell |  | 63 | done | Clip `db-pullover`. |
|  | Reverse lunge | `reverse-lunge` | dumbbell |  | 63 | done | Clip `reverse-lunge`. |
|  | Sliding leg curl | `sliding-leg-curl` | bodyweight |  | 63 | done | Clip `sliding-leg-curl`. |
| 2 | Towel door row | `towel-door-row` | bodyweight |  | 51 | not started | held: safety query. Guides disagree on the anchor: StrengthLog says any secure object, including a door; others warn the door or handle can break and say never to anchor to a door, handle or hinge. Needs a decision on what the clip shows (towel over the top of a closed door, a door frame, a post) before it is drawn. |
|  | Lying leg curl | `lying-leg-curl` | machine |  | 51 | done | Clip `lying-leg-curl`. |
|  | Conventional deadlift | `conv-deadlift` | barbell |  | 48 | done | Clip `deadlift`. Short arms make the start flatter-backed and deeper-kneed than on a real lifter: see the spec. |
|  | Rear-foot-elevated split squat | `chair-split-squat` | bodyweight |  | 45 | done | Clip `chair-split-squat`. |
|  | Pec deck machine fly | `pec-deck-fly` | machine |  | 39 | done | Clip `pec-deck-fly`. |
|  | Seated leg extension | `leg-extension` | machine |  | 36 | done | Clip `leg-extension`. |
|  | Seated leg curl | `leg-curl` | machine |  | 36 | done | Clip `leg-curl`. |
|  | Bike ride | `ride-minutes` | other |  | 35 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Dumbbell chest fly | `db-chest-fly` | dumbbell |  | 30 | done | Clip `db-chest-fly`. |
|  | Hanging knee raise | `hanging-knee-raise` | bodyweight |  | 30 | done | Clip `hanging-knee-raise`. |
| 3 | Conditioning round | `conditioning-round` | bodyweight |  | 30 | not started | held: cardio entry. The app’s cue says to use a bike, rower, rope or shuttles, so there is no single movement to draw. Needs the same decision as the other cardio entries: what, if anything, to show. |
|  | Pool swim | `swim-minutes` | other |  | 30 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Incline dumbbell curl | `incline-db-curl` | dumbbell |  | 24 | done | Clip `incline-db-curl`. |
|  | Cable Pallof press | `pallof-press` | cable |  | 18 | done | Clip `pallof-press`. |
|  | Trap bar deadlift | `trap-bar-deadlift` | barbell |  | 15 | done | Clip `trap-bar-deadlift`. |
|  | Seated cable row | `cable-seated-row` | cable |  | 12 | done | Clip `cable-seated-row`. |
|  | EZ-bar skullcrusher | `skullcrusher` | barbell |  | 12 | done | Clip `lying-triceps-extension`. |
|  | Bench tricep dip | `bench-dip` | bodyweight |  | 12 | done | Clip `bench-dip`. |
| 4 | Nordic curl negative | `nordic-negative` | bodyweight |  | 12 | not started | Could start from `hip-abduction`. |
| 5 | Seated calf raise | `seated-calf-raise` | machine |  | 12 | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| 6 | Side plank | `side-plank` | bodyweight |  | 11 | not started | Could start from `plank`. |
|  | Run | `run-distance` | bodyweight |  | 10 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 7 | Barbell push press | `push-press` | barbell |  | 9 | not started | Could start from `overhead-press`. |
| 8 | Farmer’s carry | `farmers-carry-distance` | dumbbell |  | 9 | not started | No finished clip in this family (carry) to start from. |
| 9 | Power clean | `power-clean` | barbell |  | 8 | not started | Could start from `romanian-deadlift`. |
| 10 | Dumbbell floor press | `floor-press-db` | dumbbell |  | 6 | not started | Could start from `bench-press`. |
| 11 | Machine assisted pull-up | `assisted-pullup` | machine |  | 6 | not started | Could start from `pull-up`. Needs a machine kit modelled. |
| 12 | Seated machine row | `machine-row` | machine |  | 6 | not started | Could start from `barbell-row`. Needs a machine kit modelled. |
| 13 | Rope tricep pushdown | `rope-tricep-pushdown` | cable |  | 6 | not started | Could start from `overhead-cable-ext`. |
| 14 | 45-degree leg press | `leg-press` | machine |  | 6 | not started | Could start from `back-squat`. Needs a machine kit modelled. |
|  | Forearm plank | `front-plank` | bodyweight |  | 6 | done | Clip `plank`. |
|  | Shuttle run | `shuttle-run` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 15 | Mountain climber | `mountain-climber` | bodyweight |  | 6 | not started | Could start from `plank`. |
|  | Brisk walk | `walk-minutes` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Hike | `hike-minutes` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 16 | Benchmark: twelve-minute rounds | `bench-rounds-12` | bodyweight |  | 6 | not started | Could start from `back-squat`. |
| 17 | Benchmark: ten-minute row | `bench-row-10` | machine |  | 6 | not started | No finished clip in this family (row_erg) to start from. Needs a machine kit modelled. |
| 18 | Medicine ball slam | `med-ball-slam` | other |  | 5 | not started | Could start from `cable-crunch`. Needs its own kit modelled. |
| 19 | Medicine ball rotational throw | `med-ball-rotation` | other |  | 5 | not started | No finished clip in this family (twist) to start from. Needs its own kit modelled. |
| 20 | Broad jump | `broad-jump` | bodyweight |  | 5 | not started | No finished clip in this family (jump) to start from. |
| 21 | Hollow body hold | `hollow-body-hold` | bodyweight |  | 4 | not started | Could start from `cable-crunch`. |
| 22 | Wall handstand hold | `handstand-hold` | bodyweight |  | 4 | not started | Could start from `overhead-press`. |
| 23 | Toes to bar | `toes-to-bar` | bodyweight |  | 4 | not started | Could start from `cable-crunch`. |
|  | Team sport | `sport-team` | bodyweight |  | 4 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Row | `row-distance` | machine |  | 3 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Ski erg | `ski-distance` | machine |  | 3 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 24 | Weighted sled push | `sled-push-distance` | other |  | 3 | not started | No finished clip in this family (carry) to start from. Needs its own kit modelled. |
| 25 | Weighted sled pull | `sled-pull-distance` | other |  | 3 | not started | Could start from `barbell-row`. Needs its own kit modelled. |
| 26 | Sandbag lunge | `sandbag-lunge` | other |  | 3 | not started | Could start from `forward-lunge`. Needs its own kit modelled. |
| 27 | Wall ball | `wall-ball` | other |  | 3 | not started | Could start from `back-squat`. Needs its own kit modelled. |
|  | Close-grip barbell bench press | `close-grip-bench` | barbell |  | 2 | done | Clip `close-grip-bench`. |
|  | Row | `row-calories` | machine |  | 2 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 28 | Incline barbell press | `incline-bb-press` | barbell |  | 0 | not started | Could start from `bench-press`. |
| 29 | Decline barbell press | `decline-bb-press` | barbell |  | 0 | not started | Could start from `bench-press`. |
| 30 | Machine chest press | `machine-chest-press` | machine |  | 0 | not started | Could start from `bench-press`. Needs a machine kit modelled. |
| 31 | Incline machine press | `incline-machine-press` | machine |  | 0 | not started | Could start from `bench-press`. Needs a machine kit modelled. |
| 32 | Weighted push-up | `weighted-push-up` | bodyweight |  | 0 | not started | Could start from `push-up`. |
| 33 | Chest dip | `chest-dip` | bodyweight |  | 0 | not started | No finished clip in this family (dip) to start from. |
| 34 | Low-to-high cable fly | `low-to-high-fly` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 35 | High-to-low cable fly | `high-to-low-fly` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 36 | Band chest press | `band-chest-press` | band |  | 0 | not started | Could start from `push-up`. Needs a band kit modelled. |
| 37 | Kettlebell floor press | `kb-floor-press` | kettlebell |  | 0 | not started | Could start from `bench-press`. Needs a kettlebell kit modelled. |
|  | Weighted pull-up | `weighted-pull-up` | bodyweight |  | 0 | done | Clip `pull-up`. Shown without the added weight. The library has no plain pull-up. |
|  | Chin-up | `chin-up` | bodyweight |  | 0 | done | Clip `chin-up`. |
| 38 | T-bar row | `t-bar-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 39 | Pendlay row | `pendlay-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 40 | Straight-arm pulldown | `straight-arm-pulldown` | cable |  | 0 | not started | Could start from `lat-pulldown`. |
| 41 | Inverted bodyweight row | `inverted-row` | bodyweight |  | 0 | not started | Could start from `barbell-row`. |
| 42 | Kettlebell gorilla row | `kb-gorilla-row` | kettlebell |  | 0 | not started | Could start from `barbell-row`. Needs a kettlebell kit modelled. |
| 43 | Seated band row | `band-row` | band |  | 0 | not started | Could start from `barbell-row`. Needs a band kit modelled. |
| 44 | Band lat pulldown | `band-pulldown` | band |  | 0 | not started | Could start from `lat-pulldown`. Needs a band kit modelled. |
| 45 | Barbell seal row | `seal-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 46 | Landmine single-arm row | `meadows-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 47 | 45-degree back extension | `back-extension` | bodyweight |  | 0 | not started | Could start from `romanian-deadlift`. |
|  | Barbell shrug | `bb-shrug` | barbell |  | 0 | done | Clip `barbell-shrug`. |
| 48 | Arnold dumbbell press | `arnold-press` | dumbbell |  | 0 | not started | Could start from `overhead-press`. |
| 49 | Machine shoulder press | `machine-shoulder-press` | machine |  | 0 | not started | Could start from `overhead-press`. Needs a machine kit modelled. |
| 50 | Half-kneeling landmine press | `landmine-press` | barbell |  | 0 | not started | Could start from `overhead-press`. |
| 51 | Single-arm kettlebell press | `kb-overhead-press` | kettlebell |  | 0 | not started | Could start from `overhead-press`. Needs a kettlebell kit modelled. |
| 52 | Cable lateral raise | `cable-lateral-raise` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 53 | Machine lateral raise | `machine-lateral-raise` | machine |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| 54 | Band lateral raise | `band-lateral-raise` | band |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a band kit modelled. |
| 55 | Reverse pec deck fly | `reverse-pec-deck` | machine |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| 56 | Band pull-apart | `band-pull-apart` | band |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a band kit modelled. |
| 57 | Cable upright row | `upright-row-cable` | cable |  | 0 | not started | Could start from `barbell-row`. |
|  | Dumbbell front raise | `front-raise-db` | dumbbell |  | 0 | done | Clip `front-raise`. |
|  | Barbell bicep curl | `bb-bicep-curl` | barbell |  | 0 | done | Clip `barbell-curl`. |
| 58 | EZ-bar curl | `ez-bar-curl` | barbell |  | 0 | not started | Could start from `dumbbell-curl`. |
|  | Dumbbell hammer curl | `hammer-curl` | dumbbell |  | 0 | done | Clip `hammer-curl`. |
| 59 | Machine preacher curl | `preacher-curl` | machine |  | 0 | not started | Could start from `dumbbell-curl`. Needs a machine kit modelled. |
| 60 | Cable bicep curl | `cable-bicep-curl` | cable |  | 0 | not started | Could start from `dumbbell-curl`. |
| 61 | Concentration curl | `concentration-curl` | dumbbell |  | 0 | not started | Could start from `dumbbell-curl`. |
| 62 | Band bicep curl | `band-bicep-curl` | band |  | 0 | not started | Could start from `dumbbell-curl`. Needs a band kit modelled. |
| 63 | Cable tricep pushdown | `cable-tricep-pushdown` | cable |  | 0 | not started | Could start from `overhead-cable-ext`. |
| 64 | Band tricep pushdown | `band-tricep-pushdown` | band |  | 0 | not started | Could start from `overhead-cable-ext`. Needs a band kit modelled. |
|  | Barbell reverse curl | `reverse-curl` | barbell |  | 0 | done | Clip `reverse-curl`. |
| 65 | Dumbbell wrist curl | `wrist-curl` | dumbbell |  | 0 | not started | Could start from `dumbbell-curl`. |
| 66 | Front squat | `front-squat` | barbell |  | 0 | not started | Could start from `back-squat`. |
| 67 | Kettlebell goblet squat | `kb-goblet-squat` | kettlebell |  | 0 | not started | Could start from `back-squat`. Needs a kettlebell kit modelled. |
| 68 | Pendulum squat | `pendulum-squat` | machine |  | 0 | not started | Could start from `back-squat`. Needs a machine kit modelled. |
| 69 | Barbell box squat | `box-squat` | barbell |  | 0 | not started | Could start from `back-squat`. |
| 70 | Dumbbell walking lunge | `walking-lunge` | dumbbell |  | 0 | not started | Could start from `forward-lunge`. |
| 71 | Dumbbell step-up | `step-up` | dumbbell |  | 0 | not started | Could start from `forward-lunge`. |
| 72 | Bodyweight split squat | `bw-split-squat` | bodyweight |  | 0 | not started | Could start from `forward-lunge`. |
| 73 | Nordic hamstring curl | `nordic-curl` | bodyweight |  | 0 | not started | Could start from `hip-abduction`. |
| 74 | Leg press calf raise | `leg-press-calf-raise` | machine |  | 0 | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| 75 | Cable pull-through | `cable-pull-through` | cable |  | 0 | not started | Could start from `romanian-deadlift`. |
| 76 | Kettlebell swing | `kb-swing` | kettlebell |  | 0 | not started | Could start from `romanian-deadlift`. Needs a kettlebell kit modelled. |
| 77 | Cable glute kickback | `cable-glute-kickback` | cable |  | 0 | not started | Could start from `forward-lunge`. |
| 78 | Banded monster walk | `banded-lateral-walk` | band |  | 0 | not started | Could start from `forward-lunge`. Needs a band kit modelled. |
| 79 | Sumo deadlift | `sumo-deadlift` | barbell |  | 0 | not started | Could start from `romanian-deadlift`. |
|  | Hanging straight-leg raise | `hanging-leg-raise` | bodyweight |  | 0 | done | Clip `hanging-leg-raise`. |
| 80 | Band Pallof press | `band-pallof-press` | band |  | 0 | not started | No finished clip in this family (twist) to start from. Needs a band kit modelled. |
| 81 | Cable woodchop | `cable-woodchop` | cable |  | 0 | not started | No finished clip in this family (twist) to start from. |
| 82 | Ab wheel rollout | `ab-wheel-rollout` | bodyweight |  | 0 | not started | Could start from `plank`. |
| 83 | Bicycle crunch | `bicycle-crunch` | bodyweight |  | 0 | not started | Could start from `cable-crunch`. |
| 84 | Russian twist | `russian-twist` | bodyweight |  | 0 | not started | No finished clip in this family (twist) to start from. |
| 85 | Dumbbell farmer’s carry | `farmers-carry` | dumbbell |  | 0 | not started | No finished clip in this family (carry) to start from. |
| 86 | Kettlebell suitcase carry | `suitcase-carry` | kettlebell |  | 0 | not started | No finished clip in this family (carry) to start from. Needs a kettlebell kit modelled. |
| 87 | Kettlebell overhead carry | `overhead-carry` | kettlebell |  | 0 | not started | No finished clip in this family (carry) to start from. Needs a kettlebell kit modelled. |
|  | Threshold intervals (4 x 1km) | `run-thresh` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Zone 2 aerobic run | `run-z2` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Tempo run (20 min) | `tempo-run` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Hill sprints | `hill-sprints` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Zone 2 stationary bike | `zone2-bike` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Air bike intervals | `assault-bike-intervals` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Rowing machine (2km / intervals) | `rowing-erg` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | SkiErg intervals | `ski-erg` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Skipping rope | `skipping-rope` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Box jump | `box-jump` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Burpee | `burpee` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Sled push | `sled-push` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 88 | Kettlebell clean & press | `kb-clean-press` | kettlebell |  | 0 | not started | Could start from `overhead-press`. Needs a kettlebell kit modelled. |
|  | World’s greatest stretch | `worlds-greatest-stretch` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Cat-cow thoracic flow | `cat-cow` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | 90/90 hip switches | `90-90-hip-switch` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Kneeling couch stretch | `couch-stretch` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Side-lying thoracic open book | `thoracic-open-book` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Band shoulder pass-through | `band-shoulder-dislocate` | band |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Knee-to-wall ankle mobilisation | `ankle-knee-to-wall` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Glute pigeon stretch | `pigeon-stretch` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Downward dog calf & hamstring stretch | `downward-dog` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Child’s pose lat stretch | `childs-pose-lat` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Bike | `bike-calories` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 89 | Burpee broad jump | `burpee-broad-jump` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 90 | Loaded backpack carry | `backpack-carry` | other |  | 0 | not started | No finished clip in this family (carry) to start from. Needs its own kit modelled. |
| 91 | Walking lunge | `lunge-distance` | bodyweight |  | 0 | not started | Could start from `forward-lunge`. |
| 92 | Jump squat | `jump-squat` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 93 | Plyo push-up | `plyo-push-up` | bodyweight |  | 0 | not started | Could start from `push-up`. |
| 94 | Dumbbell snatch | `db-snatch` | dumbbell |  | 0 | not started | Could start from `romanian-deadlift`. |
| 95 | Box jump over | `box-jump-over` | other |  | 0 | not started | No finished clip in this family (jump) to start from. Needs its own kit modelled. |
| 96 | Burpee for reps | `burpee-reps` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 97 | Wall walk | `wall-walk` | bodyweight |  | 0 | not started | Could start from `push-up`. |
|  | Rowing machine | `row-minutes` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Boxing class | `sport-boxing` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Club run | `sport-run` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Fitness class | `sport-class` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Ride | `sport-ride` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Walk | `sport-walk` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Swim | `sport-swim` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Other sport | `sport-other` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 98 | Benchmark: five-minute bike | `bench-bike-5` | machine |  | 0 | not started | No finished clip in this family (bike) to start from. Needs a machine kit modelled. |
| 99 | Benchmark: eight-minute thrusters | `bench-thruster-8` | dumbbell |  | 0 | not started | Could start from `back-squat`. |
