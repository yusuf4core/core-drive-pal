# Exercise library: animation status

Written by `bun tools/library_table.ts` from the app’s library (`packages/core/src/exercises.ts`), the clip map in
`tools/muscle-weights.json`, the frame checks in `out/checks.json` and the plan engine (`tools/library_usage.ts`).
Every clip is still marked needs coach review.

215 exercises: 64 done, 11 failed, 140 not started.

<!-- STILLS -->
## Flat-figure stills (December 2026)

Written by `python3 tools/stills_status.py`. In plan order. 2 blocked, 10 coach to check, 62 done, 4 not for launch.

| # | Exercise | Clip | Status | Review | Confidence | Coach to check | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Lateral raise | `lateral-raise` | done | PASS | high | 1 |  |
| 2 | Alternating dumbbell curl | `dumbbell-curl` | done | MINOR | high | 2 |  |
| 3 | Barbell bench press | `bench-press` | done | MINOR | medium | 3 |  |
| 4 | Back squat | `back-squat` | done | PASS | high | 4 |  |
| 5 | Dumbbell Romanian deadlift | `dumbbell-rdl` | done | MINOR | medium | 4 |  |
| 6 | Barbell row | `barbell-row` | blocked | MINOR | medium | 5 | blocked: rule query, after 4 attempts (the fourth, 21 December 2026: trunk 65, knees 28, bar to 36% up the trunk and hanging 3.5 cm forward, reverted because it failed more). Not in the first coach review. The top needs the elbow 60 to 105 inside and the upper arm 0 to 35 behind the trunk at once, with the bar on the abdomen and the trunk 60 to 80: rowing the bar to the abdomen folds the elbow to 55 and draws the arm back 43 to 47. The bar then sits 5 to 9 cm ahead of the midfoot against at most 6, and grazes the thighs. The independent review gives MINOR (head in line, the tint on her neck). |
| 7 | Romanian deadlift | `romanian-deadlift` | done | MINOR | medium | 4 |  |
| 8 | Barbell hip thrust | `hip-thrust` | coach to check | MINOR | high | 2 | coach to check: after the coach review of 21 December 2026 (page 37). Redraw not achieved: a larger chin tuck made no visible change to the head (tried 12 and 20), so it is back at 6. Hands are on the padded bar behind the near plate. The independent review is MINOR (chin up, plates hide the hips at the end). |
| 9 | Standing calf raise | `calf-raise` | done | PASS | high | 2 |  |
| 10 | Incline dumbbell press | `incline-dumbbell-press` | done | MINOR | medium | 3 |  |
| 11 | Kneeling cable crunch | `cable-crunch` | coach to check | PASS | low | 3 | coach to check: still failing after the coach review of 21 December 2026 (its range changes applied, no redraw asked). Earlier: rule query after 1 attempt: rope ends moved to the temples; elbow 78 to 90 against 30 to 80, a range no source gives (all coach to check). The hands already sit as close to the head as clears it. |
| 12 | Overhead cable tricep extension | `overhead-cable-ext` | done | MINOR | medium | 4 |  |
| 13 | Neutral-grip pull-up | `neutral-grip-pull-up` | done | MINOR | medium | 3 |  |
| 14 | Overhead press | `overhead-press` | blocked | MINOR | medium | 3 | blocked: rule query, after 4 attempts (grips 1.22, 1.45 twice, 1.55 and 1.65 times the shoulder joints, and rack heights 3 to 12 cm over the shoulders). Not in the first coach review. The grip check wants at most 1.5 times shoulder width; at 1.5 to 1.6 the rack elbow is 27 to 30 inside against 35 to 75, and narrower grips fold it further (20 to 28 at 1.45 times the joints). Both cannot hold on these bodies. The independent review gives MINOR (plates cut off at the top, the start bar hidden by the plates). |
| 15 | Cable face pull | `face-pull` | coach to check | FAIL | medium | 4 | coach to check: after the coach review of 21 December 2026 (page 9), 4 attempts. Every pose and frame check now passes (the woman's hands 1.5 cm higher, end shoulder in range). The independent review still FAILs it: from this camera the near hand stays in front of the face and the rope crosses it, and the anchor reads as shoulder height. A camera change would be a new view, which is after launch. |
| 16 | Seated hip abduction machine | `hip-abduction` | done | MINOR | medium | 3 |  |
| 17 | Bodyweight glute bridge | `glute-bridge` | coach to check | PASS | high | 2 | coach to check: re-checked against the review's new ranges (21 December 2026, page 10): start knee about 65 to 100, start hip descriptive (a warning now). The start knee is 54 (man) and 56 (woman). With the feet fixed where the top position puts the shins within 15 degrees of upright (end knee 68 to 70, as asked), lying flat closes the knee below 65: both cannot hold on these bodies. Moving the feet out to open the start knee tips the top shins past 15. Rule query for the coach: which one gives. The woman's end shoulder is 41 against 0 to 40. |
| 18 | Dead bug | `dead-bug` | done | PASS | high | 1 |  |
| 19 | Decline push-up | `decline-push-up` | done | PASS | medium | 3 |  |
| 20 | Single-arm dumbbell row | `single-arm-db-row` | done | PASS | medium | 4 |  |
| 21 | Dumbbell bench press | `dumbbell-bench-press` | done | MINOR | medium | 3 |  |
| 22 | Push-up | `push-up` | done | PASS | high | 2 |  |
| 23 | Incline push-up | `incline-push-up` | done | PASS | medium | 3 |  |
| 24 | Prone back extension | `prone-back-extension` | done | PASS | medium | 1 |  |
| 25 | Reverse snow angel | `reverse-snow-angel` | done | MINOR | medium | 1 |  |
| 26 | Prone Y-T-W raise | `prone-ytw-raise` | done | MINOR | medium | 1 |  |
| 27 | Door frame row | `door-frame-row` | not for launch | PASS | medium | 2 | not for launch: Yusuf, 21 December 2026, from the coach review (page 15, VARIANT / SAFETY): a trim-only door frame may not take the pull. Kept out of plans and swaps. The spec now describes the one-arm version the review would accept only with a secure rated anchor. |
| 28 | Pike push-up | `pike-push-up` | done | MINOR | medium | 3 |  |
| 29 | Goblet squat | `goblet-squat` | done | MINOR | high | 2 |  |
| 30 | Bodyweight reverse lunge | `forward-lunge` | done | PASS | medium | 3 |  |
| 31 | Bodyweight single-leg RDL | `bw-single-leg-rdl` | done | MINOR | medium | 5 |  |
| 32 | Single-leg dumbbell calf raise | `single-leg-db-calf-raise` | done | MINOR | medium | 2 |  |
| 33 | Bodyweight squat | `bodyweight-squat` | done | MINOR | high | 0 |  |
| 34 | Table inverted row | `table-row` | not for launch | MINOR | medium | 4 | not for launch: Yusuf, 21 December 2026, from the coach review (page 17, VARIANT / SAFETY): an ordinary table could tip or fail under the load. Kept out of plans and swaps. |
| 35 | Dumbbell overhead tricep extension | `db-overhead-tricep` | done | PASS | high | 2 |  |
| 36 | Diamond push-up | `diamond-push-up` | done | MINOR | medium | 3 |  |
| 37 | Single-leg dumbbell RDL | `single-leg-rdl` | done | PASS | medium | 3 |  |
| 38 | Dumbbell bent-over row | `dumbbell-row` | done | PASS | medium | 5 |  |
| 39 | Dumbbell rear delt fly | `rear-delt-fly` | done | MINOR | medium | 4 |  |
| 40 | Assisted sissy squat | `sissy-squat` | not for launch | FAIL | low | 4 | not for launch: decided 19 December 2026. blocked after 3 attempts (December animation, the rule query of 18 December, tonight's fix): all checks pass, but the independent review fails the end: the hips are bent and sat back, the man leans back about 60 degrees, the heels barely rise. The sources want the hips open so knee, hip and shoulder make one leaning line, knees far past the toes, heels up. Needs a new pose model (hips held open while the knees travel), not a parameter change. |
| 41 | Hamstring walkout | `hamstring-walkout` | done | MINOR | medium | 3 |  |
| 42 | Single-leg glute bridge | `single-leg-bridge` | coach to check | PASS | medium | 3 | coach to check: re-checked against the review's new ranges (21 December 2026, page 19): start knee about 65 to 100, start hip descriptive. The start knee is 53 (man) and 56 (woman): with the stance foot fixed so the top shin is within 15 degrees of upright, lying flat closes it below 65. Rule query for the coach, as for the glute bridge. |
| 43 | Dumbbell curtsy lunge | `curtsy-lunge` | not for launch | FAIL | medium | 2 | not for launch: front three-quarter camera failed review (18 December); end knee 62 to 66 against 70 to 105. blocked after 3 attempts on the independent review (two FAILs): as a flat silhouette the rear leg either reads as stepping straight back (from the front at azimuth 30, and raised from the working side at -35) or disappears behind the front leg (crossing 2.4 hip widths across). Every check passes with the attempt-2 pose and camera, which are kept. Idea for you: a rear three-quarter camera, or a thin outline on the rear leg so the crossing shows. Coach to check. |
| 44 | Dumbbell thruster | `thruster-db` | done | MINOR | medium | 2 |  |
| 45 | Bulgarian split squat | `split-squat` | done | PASS | high | 3 |  |
| 46 | Seated dumbbell press | `seated-dumbbell-press` | done | PASS | medium | 3 |  |
| 47 | Lat pulldown | `lat-pulldown` | done | MINOR | medium | 3 |  |
| 48 | Chest-supported DB row | `chest-supported-row` | done | PASS | medium | 3 |  |
| 49 | Cable chest fly | `cable-chest-fly` | done | MINOR | medium | 4 |  |
| 50 | Dumbbell pullover | `db-pullover` | coach to check | PASS | medium | 3 | coach to check: after the coach review of 21 December 2026 (page 55). No drawing change made: end shoulder range updated to 135 to 180 and the checks pass. Coach to confirm the dumbbell grip and head clearance. |
| 51 | Reverse lunge | `reverse-lunge` | done | MINOR | high | 2 |  |
| 52 | Sliding leg curl | `sliding-leg-curl` | done | MINOR | medium | 3 |  |
| 53 | Lying leg curl | `lying-leg-curl` | done | PASS | high | 2 |  |
| 54 | Conventional deadlift | `deadlift` | coach to check | MINOR | medium | 4 | coach to check: still failing after the coach review of 21 December 2026 (its range changes applied, no redraw asked). Earlier: rule query after 5 attempts (arms corrected): the woman passes; the man's start reaches knee 94 with hip 43, or hip 44 with knee 88 to 91 (want knee 95 to 135, hip 45 to 85). The two limits pull against each other by 1 to 2 degrees on his proportions. Proposal: hip 42 to 85 or knee 88 to 135. |
| 55 | Rear-foot-elevated split squat | `chair-split-squat` | done | PASS | high | 4 |  |
| 56 | Pec deck machine fly | `pec-deck-fly` | coach to check | PASS | low | 4 | coach to check: after the coach review of 21 December 2026 (page 59). No drawing change made: the stills already show the hands on the handles at the start and the end. Coach to confirm. |
| 57 | Seated leg extension | `leg-extension` | done | PASS | low | 4 |  |
| 58 | Seated leg curl | `leg-curl` | done | PASS | medium | 3 |  |
| 59 | Dumbbell chest fly | `db-chest-fly` | done | MINOR | high | 2 |  |
| 60 | Hanging knee raise | `hanging-knee-raise` | done | MINOR | medium | 2 |  |
| 61 | Incline dumbbell curl | `incline-db-curl` | done | MINOR | medium | 3 |  |
| 62 | Cable Pallof press | `pallof-press` | done | PASS | medium | 3 |  |
| 63 | Trap bar deadlift | `trap-bar-deadlift` | done | MINOR | medium | 5 |  |
| 64 | Seated cable row | `cable-seated-row` | done | PASS | medium | 4 |  |
| 65 | EZ-bar skullcrusher | `lying-triceps-extension` | done | MINOR | medium | 3 |  |
| 66 | Bench tricep dip | `bench-dip` | coach to check | MINOR | medium | 4 | coach to check: after the coach review of 21 December 2026 (page 27), bent-knee version drawn in 3 attempts. Knees 112 to 120, feet flat, elbows about 124 at the bottom so the upper arms stay 58 to 62 behind the trunk. The hip ranges (start 95 to 130, end 75 to 105) were written for straight legs: with the knees bent the hip is 84 to 86 at the start and 71 to 74 at the bottom. The review did not revise them. Woman start shoulder 30 to 32 against 0 to 30. |
| 67 | Forearm plank | `plank` | done | MINOR | high | 2 |  |
| 68 | Close-grip barbell bench press | `close-grip-bench` | done | MINOR | medium | 3 |  |
| 69 | Weighted pull-up | `pull-up` | coach to check | MINOR | medium | 3 | coach to check: after the coach review of 21 December 2026 (page 29). No drawing change made: it is already a bodyweight pull-up with no belt. End elbow and shoulder are now advisory. |
| 70 | Chin-up | `chin-up` | done | MINOR | low | 3 |  |
| 71 | Barbell shrug | `barbell-shrug` | done | MINOR | medium | 2 |  |
| 72 | Dumbbell front raise | `front-raise` | done | PASS | high | 1 |  |
| 73 | Barbell bicep curl | `barbell-curl` | done | PASS | high | 0 |  |
| 74 | Dumbbell hammer curl | `hammer-curl` | done | PASS | high | 3 |  |
| 75 | Barbell reverse curl | `reverse-curl` | done | PASS | medium | 2 |  |
| 76 | Hanging straight-leg raise | `hanging-leg-raise` | done | MINOR | medium | 2 |  |
| 77 | Hack squat | `hack-squat` | done | PASS | low | 3 |  |
| 78 | Rope tricep pushdown | `rope-tricep-pushdown` | done | MINOR | medium | 5 |  |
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
no lift to animate and are not numbered. 108 lifts are left; 35 of them are in at least one plan.

| Next | Exercise | Library id | Kit | Starter | Plans | Status | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | Run | `run-minutes` | bodyweight | gym | 369 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Lateral raise | `lateral-raise` | dumbbell | gym | 347 | done | Clip `lateral-raise`. |
| 1 | Alternating dumbbell curl | `db-bicep-curl` | dumbbell | gym | 346 | failed | female: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (elbow_l, frame 101: 11 mm against 4 mm, must be none) |
|  | Barbell bench press | `bench-press` | barbell | gym | 232 | done | Clip `bench-press`. |
| 2 | Back squat | `back-squat` | barbell | gym | 230 | failed | male: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (knee_l, frame 97: 28 mm against 12 mm, must be none); female: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (wrist_l, frame 11: 21 mm against 3 mm, must be none) |
|  | Dumbbell Romanian deadlift | `db-rdl` | dumbbell | gym | 230 | done | Clip `dumbbell-rdl`. |
| 3 | Barbell row | `barbell-row` | barbell | gym | 220 | failed | male: Trunk a little above parallel (60 to 60, must be 60 to 80, every frame); male: Bar near the midfoot (cm, + is forward) (5.0 to 8.6, must be -18 to 6, every frame); male: Bar clears the legs (cm) (-0.1 to 6.3, must be 0.5 to 999, every frame); female: Trunk a little above parallel (60 to 60, must be 60 to 80, every frame); female: Bar near the midfoot (cm, + is forward) (5.0 to 8.9, must be -18 to 6, every frame); female: Bar clears the legs (cm) (0.2 to 9.4, must be 0.5 to 999, every frame) |
|  | Romanian deadlift | `rdl` | barbell | gym | 218 | done | Clip `romanian-deadlift`. |
|  | Barbell hip thrust | `hip-thrust` | barbell | gym | 202 | done | Clip `hip-thrust`. |
|  | Standing calf raise | `calf-raise` | machine | gym | 200 | done | Clip `calf-raise`. |
|  | Incline dumbbell press | `incline-db` | dumbbell | gym | 173 | done | Clip `incline-dumbbell-press`. |
| 4 | Kneeling cable crunch | `cable-crunch` | cable | gym | 146 | failed | female: Hands stay by the head: knuckles to the head joint (cm) (26 to 26, must be 0 to 25, every frame); female: Rope and cable clear of the head and face (cm) (0.4 to 4.2, must be 0.5 to 999, every frame) |
|  | Overhead cable tricep extension | `overhead-cable-ext` | cable | gym | 140 | done | Clip `overhead-cable-ext`. |
|  | Neutral-grip pull-up | `neutral-pullup` | bodyweight | gym | 136 | done | Clip `neutral-grip-pull-up`. |
| 5 | Overhead press | `ohp` | barbell | gym | 126 | failed | male: Hands just outside the shoulders (grip width / shoulder width) (1.6 to 1.6, must be 1.05 to 1.5, every frame); female: Hands just outside the shoulders (grip width / shoulder width) (1.5 to 1.5, must be 1.05 to 1.5, every frame) |
|  | Cable face pull | `face-pull` | cable | gym | 126 | done | Clip `face-pull`. |
|  | Machine hack squat | `hack-squat` | machine | gym | 122 | done | Clip `hack-squat`. |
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
| 6 | Bodyweight reverse lunge | `bw-reverse-lunge` | bodyweight | home | 150 | failed | male: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (knee_l, frame 23: 101 mm against 27 mm, must be none); male: Smooth: no bone turns faster than 400°/s (445°/s (thigh_l, frame 24), must be at most 400°/s); female: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (knee_l, frame 23: 91 mm against 25 mm, must be none); female: Smooth: no bone turns faster than 400°/s (442°/s (thigh_l, frame 24), must be at most 400°/s) |
| 7 | Bodyweight single-leg RDL | `bw-single-leg-rdl` | bodyweight | home | 150 | failed | female: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (knee_r, frame 16: 14 mm against 7 mm, must be none) |
|  | Single-leg dumbbell calf raise | `single-leg-db-calf-raise` | dumbbell | home | 150 | done | Clip `single-leg-db-calf-raise`. |
|  | Bodyweight squat | `bodyweight-squat` | bodyweight | home | 149 | done | Clip `bodyweight-squat`. |
|  | Table inverted row | `table-row` | bodyweight | home | 138 | done | Clip `table-row`. |
|  | Dumbbell overhead tricep extension | `db-overhead-tricep` | dumbbell | home | 138 | done | Clip `db-overhead-tricep`. |
|  | Diamond push-up | `diamond-push-up` | bodyweight | home | 138 | done | Clip `diamond-push-up`. |
| 8 | Single-leg dumbbell RDL | `single-leg-rdl` | dumbbell | home | 138 | failed | female: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (knee_r, frame 16: 14 mm against 7 mm, must be none) |
|  | Dumbbell bent-over row | `db-bent-over-row` | dumbbell | home | 126 | done | Clip `dumbbell-row`. |
|  | Dumbbell rear delt fly | `rear-delt-fly` | dumbbell | home | 120 | done | Clip `rear-delt-fly`. |
|  | Assisted sissy squat | `sissy-squat` | bodyweight | home | 120 | done | Clip `sissy-squat`. |
| 9 | Hamstring walkout | `hamstring-walkout` | bodyweight | home | 120 | failed | male: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (ball_r, frame 163: 10 mm against 3 mm, must be none); female: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (toe_r, frame 62: 12 mm against 4 mm, must be none) |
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
| 10 | Towel door row | `towel-door-row` | bodyweight |  | 51 | not started | not for launch: Yusuf, 21 December 2026. The same risk as the door frame row: pulling on a door or its handle, which can give way. Not drawn, and kept out of plans and swaps; bodyweight plans get floor back work instead (prone Y-T-W raise, prone back extension, reverse snow angel). |
|  | Lying leg curl | `lying-leg-curl` | machine |  | 51 | done | Clip `lying-leg-curl`. |
| 11 | Conventional deadlift | `conv-deadlift` | barbell |  | 48 | failed | male: Bar over the midfoot on the floor (cm) (2.2, must be -2 to 2 at floor); male: Shoulders over or just in front of the bar on the floor (cm in front) (17, must be 0 to 8 at floor); male: Hips and shoulders rise together until the bar passes the knees (° the trunk angle changes) (19, must be at most 15); male: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (hand_r, frame 119: 15 mm against 0 mm, must be none); female: Bar over the midfoot on the floor (cm) (3.1, must be -2 to 2 at floor); female: Shoulders over or just in front of the bar on the floor (cm in front) (17, must be 0 to 8 at floor); female: Hips and shoulders rise together until the bar passes the knees (° the trunk angle changes) (15, must be at most 15); female: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (knuckle_r, frame 119: 9 mm against 0 mm, must be none) |
|  | Rear-foot-elevated split squat | `chair-split-squat` | bodyweight |  | 45 | done | Clip `chair-split-squat`. |
|  | Pec deck machine fly | `pec-deck-fly` | machine |  | 39 | done | Clip `pec-deck-fly`. |
|  | Seated leg extension | `leg-extension` | machine |  | 36 | done | Clip `leg-extension`. |
|  | Seated leg curl | `leg-curl` | machine |  | 36 | done | Clip `leg-curl`. |
|  | Bike ride | `ride-minutes` | other |  | 35 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Dumbbell chest fly | `db-chest-fly` | dumbbell |  | 30 | done | Clip `db-chest-fly`. |
|  | Hanging knee raise | `hanging-knee-raise` | bodyweight |  | 30 | done | Clip `hanging-knee-raise`. |
| 12 | Conditioning round | `conditioning-round` | bodyweight |  | 30 | not started | held: cardio entry. The app’s cue says to use a bike, rower, rope or shuttles, so there is no single movement to draw. Needs the same decision as the other cardio entries: what, if anything, to show. |
|  | Pool swim | `swim-minutes` | other |  | 30 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Incline dumbbell curl | `incline-db-curl` | dumbbell |  | 24 | done | Clip `incline-db-curl`. |
|  | Cable Pallof press | `pallof-press` | cable |  | 18 | done | Clip `pallof-press`. |
|  | Trap bar deadlift | `trap-bar-deadlift` | barbell |  | 15 | done | Clip `trap-bar-deadlift`. |
|  | Seated cable row | `cable-seated-row` | cable |  | 12 | done | Clip `cable-seated-row`. |
|  | EZ-bar skullcrusher | `skullcrusher` | barbell |  | 12 | done | Clip `lying-triceps-extension`. |
|  | Bench tricep dip | `bench-dip` | bodyweight |  | 12 | done | Clip `bench-dip`. |
| 13 | Nordic curl negative | `nordic-negative` | bodyweight |  | 12 | not started | Could start from `hip-abduction`. |
| 14 | Seated calf raise | `seated-calf-raise` | machine |  | 12 | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| 15 | Side plank | `side-plank` | bodyweight |  | 11 | not started | Could start from `plank`. |
|  | Run | `run-distance` | bodyweight |  | 10 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 16 | Barbell push press | `push-press` | barbell |  | 9 | not started | Could start from `overhead-press`. |
| 17 | Farmer’s carry | `farmers-carry-distance` | dumbbell |  | 9 | not started | No finished clip in this family (carry) to start from. |
| 18 | Power clean | `power-clean` | barbell |  | 8 | not started | Could start from `romanian-deadlift`. |
| 19 | Dumbbell floor press | `floor-press-db` | dumbbell |  | 6 | not started | Could start from `bench-press`. |
| 20 | Machine assisted pull-up | `assisted-pullup` | machine |  | 6 | not started | Could start from `pull-up`. Needs a machine kit modelled. |
| 21 | Seated machine row | `machine-row` | machine |  | 6 | not started | Could start from `barbell-row`. Needs a machine kit modelled. |
|  | Rope tricep pushdown | `rope-tricep-pushdown` | cable |  | 6 | done | Clip `rope-tricep-pushdown`. |
| 22 | 45-degree leg press | `leg-press` | machine |  | 6 | not started | Could start from `back-squat`. Needs a machine kit modelled. |
|  | Forearm plank | `front-plank` | bodyweight |  | 6 | done | Clip `plank`. |
|  | Shuttle run | `shuttle-run` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 23 | Mountain climber | `mountain-climber` | bodyweight |  | 6 | not started | Could start from `plank`. |
|  | Brisk walk | `walk-minutes` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Hike | `hike-minutes` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 24 | Benchmark: twelve-minute rounds | `bench-rounds-12` | bodyweight |  | 6 | not started | Could start from `back-squat`. |
| 25 | Benchmark: ten-minute row | `bench-row-10` | machine |  | 6 | not started | No finished clip in this family (row_erg) to start from. Needs a machine kit modelled. |
| 26 | Medicine ball slam | `med-ball-slam` | other |  | 5 | not started | Could start from `cable-crunch`. Needs its own kit modelled. |
| 27 | Medicine ball rotational throw | `med-ball-rotation` | other |  | 5 | not started | No finished clip in this family (twist) to start from. Needs its own kit modelled. |
| 28 | Broad jump | `broad-jump` | bodyweight |  | 5 | not started | No finished clip in this family (jump) to start from. |
| 29 | Hollow body hold | `hollow-body-hold` | bodyweight |  | 4 | not started | Could start from `cable-crunch`. |
| 30 | Wall handstand hold | `handstand-hold` | bodyweight |  | 4 | not started | Could start from `overhead-press`. |
| 31 | Toes to bar | `toes-to-bar` | bodyweight |  | 4 | not started | Could start from `cable-crunch`. |
|  | Team sport | `sport-team` | bodyweight |  | 4 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Row | `row-distance` | machine |  | 3 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Ski erg | `ski-distance` | machine |  | 3 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 32 | Weighted sled push | `sled-push-distance` | other |  | 3 | not started | No finished clip in this family (carry) to start from. Needs its own kit modelled. |
| 33 | Weighted sled pull | `sled-pull-distance` | other |  | 3 | not started | Could start from `barbell-row`. Needs its own kit modelled. |
| 34 | Sandbag lunge | `sandbag-lunge` | other |  | 3 | not started | Could start from `forward-lunge`. Needs its own kit modelled. |
| 35 | Wall ball | `wall-ball` | other |  | 3 | not started | Could start from `back-squat`. Needs its own kit modelled. |
|  | Close-grip barbell bench press | `close-grip-bench` | barbell |  | 2 | done | Clip `close-grip-bench`. |
|  | Row | `row-calories` | machine |  | 2 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 36 | Incline barbell press | `incline-bb-press` | barbell |  | 0 | not started | Could start from `bench-press`. |
| 37 | Decline barbell press | `decline-bb-press` | barbell |  | 0 | not started | Could start from `bench-press`. |
| 38 | Machine chest press | `machine-chest-press` | machine |  | 0 | not started | Could start from `bench-press`. Needs a machine kit modelled. |
| 39 | Incline machine press | `incline-machine-press` | machine |  | 0 | not started | Could start from `bench-press`. Needs a machine kit modelled. |
| 40 | Weighted push-up | `weighted-push-up` | bodyweight |  | 0 | not started | Could start from `push-up`. |
| 41 | Chest dip | `chest-dip` | bodyweight |  | 0 | not started | No finished clip in this family (dip) to start from. |
| 42 | Low-to-high cable fly | `low-to-high-fly` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 43 | High-to-low cable fly | `high-to-low-fly` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 44 | Band chest press | `band-chest-press` | band |  | 0 | not started | Could start from `push-up`. Needs a band kit modelled. |
| 45 | Kettlebell floor press | `kb-floor-press` | kettlebell |  | 0 | not started | Could start from `bench-press`. Needs a kettlebell kit modelled. |
|  | Weighted pull-up | `weighted-pull-up` | bodyweight |  | 0 | done | Clip `pull-up`. Shown without the added weight. The library has no plain pull-up. |
|  | Chin-up | `chin-up` | bodyweight |  | 0 | done | Clip `chin-up`. |
| 46 | T-bar row | `t-bar-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 47 | Pendlay row | `pendlay-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 48 | Straight-arm pulldown | `straight-arm-pulldown` | cable |  | 0 | not started | Could start from `lat-pulldown`. |
| 49 | Inverted bodyweight row | `inverted-row` | bodyweight |  | 0 | not started | Could start from `barbell-row`. |
| 50 | Kettlebell gorilla row | `kb-gorilla-row` | kettlebell |  | 0 | not started | Could start from `barbell-row`. Needs a kettlebell kit modelled. |
| 51 | Seated band row | `band-row` | band |  | 0 | not started | Could start from `barbell-row`. Needs a band kit modelled. |
| 52 | Band lat pulldown | `band-pulldown` | band |  | 0 | not started | Could start from `lat-pulldown`. Needs a band kit modelled. |
| 53 | Barbell seal row | `seal-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 54 | Landmine single-arm row | `meadows-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 55 | 45-degree back extension | `back-extension` | bodyweight |  | 0 | not started | Could start from `romanian-deadlift`. |
|  | Barbell shrug | `bb-shrug` | barbell |  | 0 | done | Clip `barbell-shrug`. |
| 56 | Arnold dumbbell press | `arnold-press` | dumbbell |  | 0 | not started | Could start from `overhead-press`. |
| 57 | Machine shoulder press | `machine-shoulder-press` | machine |  | 0 | not started | Could start from `overhead-press`. Needs a machine kit modelled. |
| 58 | Half-kneeling landmine press | `landmine-press` | barbell |  | 0 | not started | Could start from `overhead-press`. |
| 59 | Single-arm kettlebell press | `kb-overhead-press` | kettlebell |  | 0 | not started | Could start from `overhead-press`. Needs a kettlebell kit modelled. |
| 60 | Cable lateral raise | `cable-lateral-raise` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 61 | Machine lateral raise | `machine-lateral-raise` | machine |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| 62 | Band lateral raise | `band-lateral-raise` | band |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a band kit modelled. |
| 63 | Reverse pec deck fly | `reverse-pec-deck` | machine |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| 64 | Band pull-apart | `band-pull-apart` | band |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a band kit modelled. |
| 65 | Cable upright row | `upright-row-cable` | cable |  | 0 | not started | Could start from `barbell-row`. |
|  | Dumbbell front raise | `front-raise-db` | dumbbell |  | 0 | done | Clip `front-raise`. |
|  | Barbell bicep curl | `bb-bicep-curl` | barbell |  | 0 | done | Clip `barbell-curl`. |
| 66 | EZ-bar curl | `ez-bar-curl` | barbell |  | 0 | not started | Could start from `dumbbell-curl`. |
| 67 | Dumbbell hammer curl | `hammer-curl` | dumbbell |  | 0 | failed | female: No joint jumps (over 8 mm in a frame and more than twice its neighbours) (elbow_l, frame 2: 9 mm against 4 mm, must be none) |
| 68 | Machine preacher curl | `preacher-curl` | machine |  | 0 | not started | Could start from `dumbbell-curl`. Needs a machine kit modelled. |
| 69 | Cable bicep curl | `cable-bicep-curl` | cable |  | 0 | not started | Could start from `dumbbell-curl`. |
| 70 | Concentration curl | `concentration-curl` | dumbbell |  | 0 | not started | Could start from `dumbbell-curl`. |
| 71 | Band bicep curl | `band-bicep-curl` | band |  | 0 | not started | Could start from `dumbbell-curl`. Needs a band kit modelled. |
| 72 | Cable tricep pushdown | `cable-tricep-pushdown` | cable |  | 0 | not started | Could start from `overhead-cable-ext`. |
| 73 | Band tricep pushdown | `band-tricep-pushdown` | band |  | 0 | not started | Could start from `overhead-cable-ext`. Needs a band kit modelled. |
|  | Barbell reverse curl | `reverse-curl` | barbell |  | 0 | done | Clip `reverse-curl`. |
| 74 | Dumbbell wrist curl | `wrist-curl` | dumbbell |  | 0 | not started | Could start from `dumbbell-curl`. |
| 75 | Front squat | `front-squat` | barbell |  | 0 | not started | Could start from `back-squat`. |
| 76 | Kettlebell goblet squat | `kb-goblet-squat` | kettlebell |  | 0 | not started | Could start from `back-squat`. Needs a kettlebell kit modelled. |
| 77 | Pendulum squat | `pendulum-squat` | machine |  | 0 | not started | Could start from `back-squat`. Needs a machine kit modelled. |
| 78 | Barbell box squat | `box-squat` | barbell |  | 0 | not started | Could start from `back-squat`. |
| 79 | Dumbbell walking lunge | `walking-lunge` | dumbbell |  | 0 | not started | Could start from `forward-lunge`. |
| 80 | Dumbbell step-up | `step-up` | dumbbell |  | 0 | not started | Could start from `forward-lunge`. |
| 81 | Bodyweight split squat | `bw-split-squat` | bodyweight |  | 0 | not started | Could start from `forward-lunge`. |
| 82 | Nordic hamstring curl | `nordic-curl` | bodyweight |  | 0 | not started | Could start from `hip-abduction`. |
| 83 | Leg press calf raise | `leg-press-calf-raise` | machine |  | 0 | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| 84 | Cable pull-through | `cable-pull-through` | cable |  | 0 | not started | Could start from `romanian-deadlift`. |
| 85 | Kettlebell swing | `kb-swing` | kettlebell |  | 0 | not started | Could start from `romanian-deadlift`. Needs a kettlebell kit modelled. |
| 86 | Cable glute kickback | `cable-glute-kickback` | cable |  | 0 | not started | Could start from `forward-lunge`. |
| 87 | Banded monster walk | `banded-lateral-walk` | band |  | 0 | not started | Could start from `forward-lunge`. Needs a band kit modelled. |
| 88 | Sumo deadlift | `sumo-deadlift` | barbell |  | 0 | not started | Could start from `romanian-deadlift`. |
|  | Hanging straight-leg raise | `hanging-leg-raise` | bodyweight |  | 0 | done | Clip `hanging-leg-raise`. |
| 89 | Band Pallof press | `band-pallof-press` | band |  | 0 | not started | No finished clip in this family (twist) to start from. Needs a band kit modelled. |
| 90 | Cable woodchop | `cable-woodchop` | cable |  | 0 | not started | No finished clip in this family (twist) to start from. |
| 91 | Ab wheel rollout | `ab-wheel-rollout` | bodyweight |  | 0 | not started | Could start from `plank`. |
| 92 | Bicycle crunch | `bicycle-crunch` | bodyweight |  | 0 | not started | Could start from `cable-crunch`. |
| 93 | Russian twist | `russian-twist` | bodyweight |  | 0 | not started | No finished clip in this family (twist) to start from. |
| 94 | Dumbbell farmer’s carry | `farmers-carry` | dumbbell |  | 0 | not started | No finished clip in this family (carry) to start from. |
| 95 | Kettlebell suitcase carry | `suitcase-carry` | kettlebell |  | 0 | not started | No finished clip in this family (carry) to start from. Needs a kettlebell kit modelled. |
| 96 | Kettlebell overhead carry | `overhead-carry` | kettlebell |  | 0 | not started | No finished clip in this family (carry) to start from. Needs a kettlebell kit modelled. |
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
| 97 | Kettlebell clean & press | `kb-clean-press` | kettlebell |  | 0 | not started | Could start from `overhead-press`. Needs a kettlebell kit modelled. |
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
| 98 | Burpee broad jump | `burpee-broad-jump` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 99 | Loaded backpack carry | `backpack-carry` | other |  | 0 | not started | No finished clip in this family (carry) to start from. Needs its own kit modelled. |
| 100 | Walking lunge | `lunge-distance` | bodyweight |  | 0 | not started | Could start from `forward-lunge`. |
| 101 | Jump squat | `jump-squat` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 102 | Plyo push-up | `plyo-push-up` | bodyweight |  | 0 | not started | Could start from `push-up`. |
| 103 | Dumbbell snatch | `db-snatch` | dumbbell |  | 0 | not started | Could start from `romanian-deadlift`. |
| 104 | Box jump over | `box-jump-over` | other |  | 0 | not started | No finished clip in this family (jump) to start from. Needs its own kit modelled. |
| 105 | Burpee for reps | `burpee-reps` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 106 | Wall walk | `wall-walk` | bodyweight |  | 0 | not started | Could start from `push-up`. |
|  | Rowing machine | `row-minutes` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Boxing class | `sport-boxing` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Club run | `sport-run` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Fitness class | `sport-class` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Ride | `sport-ride` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Walk | `sport-walk` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Swim | `sport-swim` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Other sport | `sport-other` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 107 | Benchmark: five-minute bike | `bench-bike-5` | machine |  | 0 | not started | No finished clip in this family (bike) to start from. Needs a machine kit modelled. |
| 108 | Benchmark: eight-minute thrusters | `bench-thruster-8` | dumbbell |  | 0 | not started | Could start from `back-squat`. |
