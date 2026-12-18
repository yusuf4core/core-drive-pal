# Exercise library: animation status

Written by `bun tools/library_table.ts` from the app’s library (`packages/core/src/exercises.ts`), the clip map in
`tools/muscle-weights.json`, the frame checks in `out/checks.json` and the plan engine (`tools/library_usage.ts`).
Every clip is still marked needs coach review.

215 exercises: 73 done, 1 failed, 141 not started.

<!-- STILLS -->
## Flat-figure stills (December 2026)

Written by `python3 tools/stills_status.py`. In plan order. 22 blocked, 36 done, 16 failing.

| # | Exercise | Clip | Status | Review | Confidence | Coach to check | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Lateral raise | `lateral-raise` | done | PASS | high | 1 |  |
| 2 | Alternating dumbbell curl | `dumbbell-curl` | done | MINOR | high | 2 |  |
| 3 | Barbell bench press | `bench-press` | blocked | PASS | medium | 3 | rule query: bottom elbow. The spec asks for forearms vertical with the bar on the chest and the elbow about 90 (the coaching cue, Lockie 2017). On these bodies those cannot both hold: the measured 3D inside angle is 41 to 48. |
| 4 | Back squat | `back-squat` | blocked | PASS | high | 4 | rule query: knee tracking. The standing frames have straight legs, where the knee-over-toe angle seen from above means nothing (0 to 55). Proposal: measure from 30 degrees of knee bend, as curtsy-lunge does. |
| 5 | Dumbbell Romanian deadlift | `dumbbell-rdl` | done | MINOR | medium | 4 |  |
| 6 | Barbell row | `barbell-row` | blocked | MINOR | medium | 5 | blocked after 3 attempts. Knee, hip, trunk, shins and load now pass. Rule query: the shoulder measure is unsigned, so the hanging arm and the rowed elbow both read 41 to 50 (spec: 45 to 90 hanging, 0 to 35 at the top, both coach to check); the woman's hanging elbows are 8 degrees apart (rig asymmetry, see pull-up). |
| 7 | Romanian deadlift | `romanian-deadlift` | done | MINOR | medium | 4 |  |
| 8 | Barbell hip thrust | `hip-thrust` | done | MINOR | high | 2 |  |
| 9 | Standing calf raise | `calf-raise` | done | PASS | high | 2 |  |
| 10 | Incline dumbbell press | `incline-dumbbell-press` | blocked | PASS | medium | 3 | rule query: bottom elbow 51 to 53 against 65 to 105, as bench press. |
| 11 | Kneeling cable crunch | `cable-crunch` | blocked | PASS | low | 3 | rule query after 1 attempt: rope ends moved to the temples; elbow 78 to 90 against 30 to 80, a range no source gives (all coach to check). The hands already sit as close to the head as clears it. |
| 12 | Overhead cable tricep extension | `overhead-cable-ext` | done | PASS | medium | 4 |  |
| 13 | Neutral-grip pull-up | `neutral-grip-pull-up` | blocked | MINOR | medium | 3 | rule query: the woman's dead hang, left and right elbows 7 degrees apart (rig asymmetry, see pull-up). The man passes. |
| 14 | Overhead press | `overhead-press` | blocked | PASS | medium | 3 | blocked after 3 attempts (grip 1.22, 1.45, 1.65 and 1.55 times the shoulder joints). A wider grip opens the rack elbow but tilts the lockout. At 1.55 the rack elbow is 33 to 34 (man) and 28 (woman) against 35 to 75, the woman's upper arm 16 against 20 to 60 (coach to check). |
| 15 | Cable face pull | `face-pull` | failing | MINOR | medium | 4 | end: Elbow (inside angle); end: Shoulder (upper arm to trunk) |
| 16 | Seated hip abduction machine | `hip-abduction` | done | MINOR | medium | 3 |  |
| 17 | Bodyweight glute bridge | `glute-bridge` | done | MINOR | high | 2 |  |
| 18 | Dead bug | `dead-bug` | done | PASS | high | 1 |  |
| 19 | Decline push-up | `decline-push-up` | blocked | PASS | medium | 3 | rule query: bottom elbow 59 to 60 against 65 to 100, as bench press; trunk 102 to 116 against 82 to 112 (derived from geometry, coach to check). |
| 20 | Single-arm dumbbell row | `single-arm-db-row` | done | MINOR | medium | 4 |  |
| 21 | Dumbbell bench press | `dumbbell-bench-press` | blocked | MINOR | medium | 3 | rule query: bottom elbow 41 to 49 against 60 to 100, as bench press. |
| 22 | Push-up | `push-up` | failing | PASS | high | 2 | end: Elbow (inside angle); end: Shoulder (upper arm to trunk) |
| 23 | Incline push-up | `incline-push-up` | blocked | PASS | medium | 3 | rule query: bottom elbow 56 to 59 against 70 to 100, as bench press (chest to the bench edge, forearms vertical). |
| 24 | Door frame row | `door-frame-row` | failing | PASS | medium | 2 | end: Elbow (inside angle); end: Left and right alike (largest difference, deg); start: Elbow (inside angle); start: Left and right alike (largest difference, deg); start: Shoulder (upper arm to trunk) |
| 25 | Pike push-up | `pike-push-up` | done | MINOR | medium | 3 |  |
| 26 | Goblet squat | `goblet-squat` | done | MINOR | high | 2 |  |
| 27 | Bodyweight reverse lunge | `forward-lunge` | done | PASS | medium | 3 |  |
| 28 | Bodyweight single-leg RDL | `bw-single-leg-rdl` | failing | MINOR | medium | 5 | end: Ankle (shin from vertical); end: Hip (inside angle, trunk to thigh) |
| 29 | Single-leg dumbbell calf raise | `single-leg-db-calf-raise` | done | MINOR | medium | 2 |  |
| 30 | Bodyweight squat | `bodyweight-squat` | done | MINOR | high | 0 |  |
| 31 | Table inverted row | `table-row` | failing | MINOR | medium | 4 | end: Elbow (inside angle); end: Shoulder (upper arm to trunk); start: Shoulder (upper arm to trunk) |
| 32 | Dumbbell overhead tricep extension | `db-overhead-tricep` | done | PASS | high | 2 |  |
| 33 | Diamond push-up | `diamond-push-up` | done | MINOR | medium | 3 |  |
| 34 | Single-leg dumbbell RDL | `single-leg-rdl` | failing | PASS | medium | 3 | end: Hip (inside angle, trunk to thigh); end: Shoulder (upper arm to trunk) |
| 35 | Dumbbell bent-over row | `dumbbell-row` | failing | PASS | medium | 5 | end: Elbow (inside angle); end: Hip (inside angle, trunk to thigh); end: Shoulder (upper arm to trunk); start: Hip (inside angle, trunk to thigh) |
| 36 | Dumbbell rear delt fly | `rear-delt-fly` | failing | MINOR | medium | 4 | end: Elbow (inside angle); end: Hip (inside angle, trunk to thigh); start: Elbow (inside angle); start: Hip (inside angle, trunk to thigh) |
| 37 | Assisted sissy squat | `sissy-squat` | blocked | FAIL | low | 4 | rule query: the ankle check. Its label is shin from vertical, but the measure is the ankle joint's own flexion, which matches only with the heel down. Up on the balls of the feet (as the sissy squat must be), shins that lean well forward read -55 (male) and -72 (female) against 35 to 70. Proposal: measure the shin against vertical directly. Every other check passes. The independent review (FAIL) misread the facing: the upright is in front of the body, the heels are raised, and the line from knee to shoulder is straight. Coach to check. |
| 38 | Hamstring walkout | `hamstring-walkout` | done | MINOR | medium | 3 |  |
| 39 | Single-leg glute bridge | `single-leg-bridge` | done | MINOR | medium | 3 |  |
| 40 | Dumbbell curtsy lunge | `curtsy-lunge` | blocked | FAIL | medium | 2 | blocked after 3 attempts on the independent review (two FAILs): as a flat silhouette the rear leg either reads as stepping straight back (from the front at azimuth 30, and raised from the working side at -35) or disappears behind the front leg (crossing 2.4 hip widths across). Every check passes with the attempt-2 pose and camera, which are kept. Idea for you: a rear three-quarter camera, or a thin outline on the rear leg so the crossing shows. Coach to check. |
| 41 | Dumbbell thruster | `thruster-db` | failing | MINOR | medium | 2 | end: Elbow (inside angle); end: Hip (inside angle, trunk to thigh); end: Knee (inside angle); end: Shoulder (upper arm to trunk); end: Trunk from vertical |
| 42 | Bulgarian split squat | `split-squat` | done | PASS | high | 3 |  |
| 43 | Seated dumbbell press | `seated-dumbbell-press` | done | PASS | medium | 3 |  |
| 44 | Lat pulldown | `lat-pulldown` | failing | MINOR | medium | 3 | end: Elbow (inside angle); start: Shoulder (upper arm to trunk) |
| 45 | Chest-supported DB row | `chest-supported-row` | done | PASS | medium | 3 |  |
| 46 | Cable chest fly | `cable-chest-fly` | failing | MINOR | medium | 4 | end: Hip (inside angle, trunk to thigh); end: Left and right alike (largest difference, deg); end: Shoulder (upper arm to trunk); start: Hip (inside angle, trunk to thigh); start: Left and right alike (largest difference |
| 47 | Dumbbell pullover | `db-pullover` | done | PASS | medium | 3 |  |
| 48 | Reverse lunge | `reverse-lunge` | done | MINOR | high | 2 |  |
| 49 | Sliding leg curl | `sliding-leg-curl` | failing | MINOR | medium | 3 | end: Knee (inside angle); start: Trunk from vertical |
| 50 | Lying leg curl | `lying-leg-curl` | done | PASS | high | 2 |  |
| 51 | Conventional deadlift | `deadlift` | failing | MINOR | medium | 4 | end: Load over the midfoot (cm, + forward); start: Ankle (shin from vertical); start: Hip (inside angle, trunk to thigh); start: Knee (inside angle) |
| 52 | Rear-foot-elevated split squat | `chair-split-squat` | done | PASS | high | 4 |  |
| 53 | Pec deck machine fly | `pec-deck-fly` | done | PASS | low | 4 |  |
| 54 | Seated leg extension | `leg-extension` | done | PASS | low | 4 |  |
| 55 | Seated leg curl | `leg-curl` | done | PASS | medium | 3 |  |
| 56 | Dumbbell chest fly | `db-chest-fly` | done | MINOR | high | 2 |  |
| 57 | Hanging knee raise | `hanging-knee-raise` | blocked | MINOR | medium | 2 | rule query: the woman's dead hang, elbows 7 degrees apart (rig asymmetry, see pull-up). |
| 58 | Incline dumbbell curl | `incline-db-curl` | done | PASS | medium | 3 |  |
| 59 | Cable Pallof press | `pallof-press` | failing | MINOR | medium | 3 | end: Knee (inside angle); end: Left and right alike (largest difference, deg); end: Shoulder (upper arm to trunk); start: Knee (inside angle); start: Left and right alike (largest difference, deg) |
| 60 | Trap bar deadlift | `trap-bar-deadlift` | blocked | FAIL | medium | 5 | blocked after 2 attempts: the spec start (hip 55 to 95, trunk 30 to 55) with straight arms to low handles at plate-centre height needs a reach of about 0.7 m from shoulder to handle; this rig's arm reaches about 0.58 m. Hips 1 cm above the knees gives hip 34 / 39 and trunk 59 / 65; raising the hips 8 cm made the trunk worse (69). Options for you: high handles (spec change) or longer-armed bodies. Camera moved to a front three-quarter after the review FAIL (legs hidden behind the plate). |
| 61 | Seated cable row | `cable-seated-row` | failing | PASS | medium | 4 | start: Left and right alike (largest difference, deg); start: Shoulder (upper arm to trunk) |
| 62 | EZ-bar skullcrusher | `lying-triceps-extension` | done | MINOR | medium | 3 |  |
| 63 | Bench tricep dip | `bench-dip` | failing | PASS | medium | 4 | end: Hip (inside angle, trunk to thigh); end: Knee (inside angle); end: Shoulder (upper arm to trunk); start: Knee (inside angle); start: Shoulder (upper arm to trunk) |
| 64 | Forearm plank | `plank` | done | MINOR | high | 2 |  |
| 65 | Close-grip barbell bench press | `close-grip-bench` | done | MINOR | medium | 3 |  |
| 66 | Weighted pull-up | `pull-up` | blocked | MINOR | medium | 3 | rule query: top elbow 20 to 24 against 40 to 90 (derived, coach to check): chin over a bar at this grip needs a deep elbow. The woman's dead hang fails left and right alike by 7 degrees (rig asymmetry: her right shoulder sits 1 to 2 mm higher, which near a straight elbow shows as 7 degrees). |
| 67 | Chin-up | `chin-up` | blocked | MINOR | low | 3 | rule query: the woman's dead hang, left and right elbows 8 degrees apart (rig asymmetry, see pull-up). |
| 68 | Barbell shrug | `barbell-shrug` | blocked | MINOR | medium | 2 | rule query: load over the midfoot. A bar held against the front of the thighs (and at the shoulders when curled) sits 13 to 15 cm in front of the midfoot on these bodies, standing tall. Only the lifter and bar together can be over the midfoot; the bar alone cannot, short of leaning back, which the sources warn against. Proposal: for loads held in front of the body, check the combined centre of mass, not the bar. The female hanging-arm elbows also differ by 9 degrees: the rig's right shoulder sits 1 to 2 mm higher, as on the dead hang (same query). The shoulder measure (upper arm to trunk) reads 17 to 18 against 0 to 15 because the arms hang to a bar in front of the thighs, not by the sides. Coach to check. |
| 69 | Dumbbell front raise | `front-raise` | blocked | PASS | high | 1 | rule query, not attempted: ACE's start, dumbbells in front of the thighs, puts the upper arm 25 to 27 degrees from the trunk on these bodies; the spec's 0 to 20 would put the weights beside the thighs. |
| 70 | Barbell bicep curl | `barbell-curl` | blocked | PASS | high | 0 | rule query: load over the midfoot. A bar held against the front of the thighs (and at the shoulders when curled) sits 13 to 14 (start) and 20 (end) cm in front of the midfoot on these bodies, standing tall. Only the lifter and bar together can be over the midfoot; the bar alone cannot, short of leaning back, which the sources warn against. Proposal: for loads held in front of the body, check the combined centre of mass, not the bar. The female hanging-arm elbows also differ by 8 degrees: the rig's right shoulder sits 1 to 2 mm higher, as on the dead hang (same query). Every other check passes. |
| 71 | Dumbbell hammer curl | `hammer-curl` | done | PASS | high | 3 |  |
| 72 | Barbell reverse curl | `reverse-curl` | blocked | PASS | medium | 2 | rule query: load over the midfoot. A bar held against the front of the thighs (and at the shoulders when curled) sits 13 to 14 cm in front of the midfoot on these bodies, standing tall. Only the lifter and bar together can be over the midfoot; the bar alone cannot, short of leaning back, which the sources warn against. Proposal: for loads held in front of the body, check the combined centre of mass, not the bar. The female hanging-arm elbows also differ by 6 degrees: the rig's right shoulder sits 1 to 2 mm higher, as on the dead hang (same query). Every other check passes. |
| 73 | Hanging straight-leg raise | `hanging-leg-raise` | blocked | FAIL | medium | 2 | rule query: the woman's dead hang, elbows 7 degrees apart (rig asymmetry, see pull-up). |
| 74 | Hack squat | `hack-squat` | blocked | PASS | low | 3 | rule query: knee tracking at the top, as back squat. |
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
