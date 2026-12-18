# Exercise library: animation status

Written by `bun tools/library_table.ts` from the app’s library (`packages/core/src/exercises.ts`), the clip map in
`tools/muscle-weights.json`, the frame checks in `out/checks.json` and the plan engine (`tools/library_usage.ts`).
Every clip is still marked needs coach review.

215 exercises: 63 done, 1 failed, 151 not started.

## The order

Most used first, by what the plan engine prescribes. There is no record in the repository of what members really
log, so this is the engine’s choice, not people’s.

- **Starter** first: the exercises in the Starter plan (More energy, 3 days, beginner, under-18 rules). “gym” is the
  plan as it comes when nothing is answered. “home” is the same plan for a member with dumbbells or no kit.
- Then by **Plans**: of 564 plans the engine builds (5 goals, 2 to 6 days, 3 levels of experience, 3 kinds of
  kit, under 18 and adult, plus every event plan at 3, 4 and 5 days, early and twelve weeks in), how many contain it.
- Then the library’s own order.

**Next** numbers the exercises still to do, in the order they will be done. Cardio, sport and mobility entries have
no lift to animate and are not numbered. 109 lifts are left; 37 of them are in at least one plan.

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
| 3 | Rear-foot-elevated split squat | `chair-split-squat` | bodyweight |  | 45 | not started | Could start from `forward-lunge`. |
| 4 | Pec deck machine fly | `pec-deck-fly` | machine |  | 39 | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| 5 | Seated leg extension | `leg-extension` | machine |  | 36 | not started | Could start from `hip-abduction`. Needs a machine kit modelled. |
| 6 | Seated leg curl | `leg-curl` | machine |  | 36 | not started | Could start from `hip-abduction`. Needs a machine kit modelled. |
|  | Bike ride | `ride-minutes` | other |  | 35 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 7 | Dumbbell chest fly | `db-chest-fly` | dumbbell |  | 30 | not started | No finished clip in this family (fly) to start from. |
|  | Hanging knee raise | `hanging-knee-raise` | bodyweight |  | 30 | done | Clip `hanging-knee-raise`. |
| 8 | Conditioning round | `conditioning-round` | bodyweight |  | 30 | not started | No finished clip in this family (bike) to start from. |
|  | Pool swim | `swim-minutes` | other |  | 30 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 9 | Incline dumbbell curl | `incline-db-curl` | dumbbell |  | 24 | not started | Could start from `dumbbell-curl`. |
| 10 | Cable Pallof press | `pallof-press` | cable |  | 18 | not started | No finished clip in this family (twist) to start from. |
| 11 | Trap bar deadlift | `trap-bar-deadlift` | barbell |  | 15 | not started | Could start from `romanian-deadlift`. |
| 12 | Seated cable row | `cable-seated-row` | cable |  | 12 | not started | Could start from `barbell-row`. |
|  | EZ-bar skullcrusher | `skullcrusher` | barbell |  | 12 | done | Clip `lying-triceps-extension`. |
| 13 | Bench tricep dip | `bench-dip` | bodyweight |  | 12 | not started | No finished clip in this family (dip) to start from. |
| 14 | Nordic curl negative | `nordic-negative` | bodyweight |  | 12 | not started | Could start from `hip-abduction`. |
| 15 | Seated calf raise | `seated-calf-raise` | machine |  | 12 | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| 16 | Side plank | `side-plank` | bodyweight |  | 11 | not started | Could start from `plank`. |
|  | Run | `run-distance` | bodyweight |  | 10 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 17 | Barbell push press | `push-press` | barbell |  | 9 | not started | Could start from `overhead-press`. |
| 18 | Farmer’s carry | `farmers-carry-distance` | dumbbell |  | 9 | not started | No finished clip in this family (carry) to start from. |
| 19 | Power clean | `power-clean` | barbell |  | 8 | not started | Could start from `romanian-deadlift`. |
| 20 | Dumbbell floor press | `floor-press-db` | dumbbell |  | 6 | not started | Could start from `bench-press`. |
| 21 | Machine assisted pull-up | `assisted-pullup` | machine |  | 6 | not started | Could start from `pull-up`. Needs a machine kit modelled. |
| 22 | Seated machine row | `machine-row` | machine |  | 6 | not started | Could start from `barbell-row`. Needs a machine kit modelled. |
| 23 | Rope tricep pushdown | `rope-tricep-pushdown` | cable |  | 6 | not started | Could start from `overhead-cable-ext`. |
| 24 | 45-degree leg press | `leg-press` | machine |  | 6 | not started | Could start from `back-squat`. Needs a machine kit modelled. |
|  | Forearm plank | `front-plank` | bodyweight |  | 6 | done | Clip `plank`. |
|  | Shuttle run | `shuttle-run` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 25 | Mountain climber | `mountain-climber` | bodyweight |  | 6 | not started | Could start from `plank`. |
|  | Brisk walk | `walk-minutes` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Hike | `hike-minutes` | bodyweight |  | 6 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 26 | Benchmark: twelve-minute rounds | `bench-rounds-12` | bodyweight |  | 6 | not started | Could start from `back-squat`. |
| 27 | Benchmark: ten-minute row | `bench-row-10` | machine |  | 6 | not started | No finished clip in this family (row_erg) to start from. Needs a machine kit modelled. |
| 28 | Medicine ball slam | `med-ball-slam` | other |  | 5 | not started | Could start from `cable-crunch`. Needs its own kit modelled. |
| 29 | Medicine ball rotational throw | `med-ball-rotation` | other |  | 5 | not started | No finished clip in this family (twist) to start from. Needs its own kit modelled. |
| 30 | Broad jump | `broad-jump` | bodyweight |  | 5 | not started | No finished clip in this family (jump) to start from. |
| 31 | Hollow body hold | `hollow-body-hold` | bodyweight |  | 4 | not started | Could start from `cable-crunch`. |
| 32 | Wall handstand hold | `handstand-hold` | bodyweight |  | 4 | not started | Could start from `overhead-press`. |
| 33 | Toes to bar | `toes-to-bar` | bodyweight |  | 4 | not started | Could start from `cable-crunch`. |
|  | Team sport | `sport-team` | bodyweight |  | 4 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Row | `row-distance` | machine |  | 3 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Ski erg | `ski-distance` | machine |  | 3 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 34 | Weighted sled push | `sled-push-distance` | other |  | 3 | not started | No finished clip in this family (carry) to start from. Needs its own kit modelled. |
| 35 | Weighted sled pull | `sled-pull-distance` | other |  | 3 | not started | Could start from `barbell-row`. Needs its own kit modelled. |
| 36 | Sandbag lunge | `sandbag-lunge` | other |  | 3 | not started | Could start from `forward-lunge`. Needs its own kit modelled. |
| 37 | Wall ball | `wall-ball` | other |  | 3 | not started | Could start from `back-squat`. Needs its own kit modelled. |
|  | Close-grip barbell bench press | `close-grip-bench` | barbell |  | 2 | done | Clip `close-grip-bench`. |
|  | Row | `row-calories` | machine |  | 2 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 38 | Incline barbell press | `incline-bb-press` | barbell |  | 0 | not started | Could start from `bench-press`. |
| 39 | Decline barbell press | `decline-bb-press` | barbell |  | 0 | not started | Could start from `bench-press`. |
| 40 | Machine chest press | `machine-chest-press` | machine |  | 0 | not started | Could start from `bench-press`. Needs a machine kit modelled. |
| 41 | Incline machine press | `incline-machine-press` | machine |  | 0 | not started | Could start from `bench-press`. Needs a machine kit modelled. |
| 42 | Weighted push-up | `weighted-push-up` | bodyweight |  | 0 | not started | Could start from `push-up`. |
| 43 | Chest dip | `chest-dip` | bodyweight |  | 0 | not started | No finished clip in this family (dip) to start from. |
| 44 | Low-to-high cable fly | `low-to-high-fly` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 45 | High-to-low cable fly | `high-to-low-fly` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 46 | Band chest press | `band-chest-press` | band |  | 0 | not started | Could start from `push-up`. Needs a band kit modelled. |
| 47 | Kettlebell floor press | `kb-floor-press` | kettlebell |  | 0 | not started | Could start from `bench-press`. Needs a kettlebell kit modelled. |
|  | Weighted pull-up | `weighted-pull-up` | bodyweight |  | 0 | done | Clip `pull-up`. Shown without the added weight. The library has no plain pull-up. |
|  | Chin-up | `chin-up` | bodyweight |  | 0 | done | Clip `chin-up`. |
| 48 | T-bar row | `t-bar-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 49 | Pendlay row | `pendlay-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 50 | Straight-arm pulldown | `straight-arm-pulldown` | cable |  | 0 | not started | Could start from `lat-pulldown`. |
| 51 | Inverted bodyweight row | `inverted-row` | bodyweight |  | 0 | not started | Could start from `barbell-row`. |
| 52 | Kettlebell gorilla row | `kb-gorilla-row` | kettlebell |  | 0 | not started | Could start from `barbell-row`. Needs a kettlebell kit modelled. |
| 53 | Seated band row | `band-row` | band |  | 0 | not started | Could start from `barbell-row`. Needs a band kit modelled. |
| 54 | Band lat pulldown | `band-pulldown` | band |  | 0 | not started | Could start from `lat-pulldown`. Needs a band kit modelled. |
| 55 | Barbell seal row | `seal-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 56 | Landmine single-arm row | `meadows-row` | barbell |  | 0 | not started | Could start from `barbell-row`. |
| 57 | 45-degree back extension | `back-extension` | bodyweight |  | 0 | not started | Could start from `romanian-deadlift`. |
|  | Barbell shrug | `bb-shrug` | barbell |  | 0 | done | Clip `barbell-shrug`. |
| 58 | Arnold dumbbell press | `arnold-press` | dumbbell |  | 0 | not started | Could start from `overhead-press`. |
| 59 | Machine shoulder press | `machine-shoulder-press` | machine |  | 0 | not started | Could start from `overhead-press`. Needs a machine kit modelled. |
| 60 | Half-kneeling landmine press | `landmine-press` | barbell |  | 0 | not started | Could start from `overhead-press`. |
| 61 | Single-arm kettlebell press | `kb-overhead-press` | kettlebell |  | 0 | not started | Could start from `overhead-press`. Needs a kettlebell kit modelled. |
| 62 | Cable lateral raise | `cable-lateral-raise` | cable |  | 0 | not started | No finished clip in this family (fly) to start from. |
| 63 | Machine lateral raise | `machine-lateral-raise` | machine |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| 64 | Band lateral raise | `band-lateral-raise` | band |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a band kit modelled. |
| 65 | Reverse pec deck fly | `reverse-pec-deck` | machine |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| 66 | Band pull-apart | `band-pull-apart` | band |  | 0 | not started | No finished clip in this family (fly) to start from. Needs a band kit modelled. |
| 67 | Cable upright row | `upright-row-cable` | cable |  | 0 | not started | Could start from `barbell-row`. |
|  | Dumbbell front raise | `front-raise-db` | dumbbell |  | 0 | done | Clip `front-raise`. |
|  | Barbell bicep curl | `bb-bicep-curl` | barbell |  | 0 | done | Clip `barbell-curl`. |
| 68 | EZ-bar curl | `ez-bar-curl` | barbell |  | 0 | not started | Could start from `dumbbell-curl`. |
|  | Dumbbell hammer curl | `hammer-curl` | dumbbell |  | 0 | done | Clip `hammer-curl`. |
| 69 | Machine preacher curl | `preacher-curl` | machine |  | 0 | not started | Could start from `dumbbell-curl`. Needs a machine kit modelled. |
| 70 | Cable bicep curl | `cable-bicep-curl` | cable |  | 0 | not started | Could start from `dumbbell-curl`. |
| 71 | Concentration curl | `concentration-curl` | dumbbell |  | 0 | not started | Could start from `dumbbell-curl`. |
| 72 | Band bicep curl | `band-bicep-curl` | band |  | 0 | not started | Could start from `dumbbell-curl`. Needs a band kit modelled. |
| 73 | Cable tricep pushdown | `cable-tricep-pushdown` | cable |  | 0 | not started | Could start from `overhead-cable-ext`. |
| 74 | Band tricep pushdown | `band-tricep-pushdown` | band |  | 0 | not started | Could start from `overhead-cable-ext`. Needs a band kit modelled. |
|  | Barbell reverse curl | `reverse-curl` | barbell |  | 0 | done | Clip `reverse-curl`. |
| 75 | Dumbbell wrist curl | `wrist-curl` | dumbbell |  | 0 | not started | Could start from `dumbbell-curl`. |
| 76 | Front squat | `front-squat` | barbell |  | 0 | not started | Could start from `back-squat`. |
| 77 | Kettlebell goblet squat | `kb-goblet-squat` | kettlebell |  | 0 | not started | Could start from `back-squat`. Needs a kettlebell kit modelled. |
| 78 | Pendulum squat | `pendulum-squat` | machine |  | 0 | not started | Could start from `back-squat`. Needs a machine kit modelled. |
| 79 | Barbell box squat | `box-squat` | barbell |  | 0 | not started | Could start from `back-squat`. |
| 80 | Dumbbell walking lunge | `walking-lunge` | dumbbell |  | 0 | not started | Could start from `forward-lunge`. |
| 81 | Dumbbell step-up | `step-up` | dumbbell |  | 0 | not started | Could start from `forward-lunge`. |
| 82 | Bodyweight split squat | `bw-split-squat` | bodyweight |  | 0 | not started | Could start from `forward-lunge`. |
| 83 | Nordic hamstring curl | `nordic-curl` | bodyweight |  | 0 | not started | Could start from `hip-abduction`. |
| 84 | Leg press calf raise | `leg-press-calf-raise` | machine |  | 0 | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| 85 | Cable pull-through | `cable-pull-through` | cable |  | 0 | not started | Could start from `romanian-deadlift`. |
| 86 | Kettlebell swing | `kb-swing` | kettlebell |  | 0 | not started | Could start from `romanian-deadlift`. Needs a kettlebell kit modelled. |
| 87 | Cable glute kickback | `cable-glute-kickback` | cable |  | 0 | not started | Could start from `forward-lunge`. |
| 88 | Banded monster walk | `banded-lateral-walk` | band |  | 0 | not started | Could start from `forward-lunge`. Needs a band kit modelled. |
| 89 | Sumo deadlift | `sumo-deadlift` | barbell |  | 0 | not started | Could start from `romanian-deadlift`. |
|  | Hanging straight-leg raise | `hanging-leg-raise` | bodyweight |  | 0 | done | Clip `hanging-leg-raise`. |
| 90 | Band Pallof press | `band-pallof-press` | band |  | 0 | not started | No finished clip in this family (twist) to start from. Needs a band kit modelled. |
| 91 | Cable woodchop | `cable-woodchop` | cable |  | 0 | not started | No finished clip in this family (twist) to start from. |
| 92 | Ab wheel rollout | `ab-wheel-rollout` | bodyweight |  | 0 | not started | Could start from `plank`. |
| 93 | Bicycle crunch | `bicycle-crunch` | bodyweight |  | 0 | not started | Could start from `cable-crunch`. |
| 94 | Russian twist | `russian-twist` | bodyweight |  | 0 | not started | No finished clip in this family (twist) to start from. |
| 95 | Dumbbell farmer’s carry | `farmers-carry` | dumbbell |  | 0 | not started | No finished clip in this family (carry) to start from. |
| 96 | Kettlebell suitcase carry | `suitcase-carry` | kettlebell |  | 0 | not started | No finished clip in this family (carry) to start from. Needs a kettlebell kit modelled. |
| 97 | Kettlebell overhead carry | `overhead-carry` | kettlebell |  | 0 | not started | No finished clip in this family (carry) to start from. Needs a kettlebell kit modelled. |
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
| 98 | Kettlebell clean & press | `kb-clean-press` | kettlebell |  | 0 | not started | Could start from `overhead-press`. Needs a kettlebell kit modelled. |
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
| 99 | Burpee broad jump | `burpee-broad-jump` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 100 | Loaded backpack carry | `backpack-carry` | other |  | 0 | not started | No finished clip in this family (carry) to start from. Needs its own kit modelled. |
| 101 | Walking lunge | `lunge-distance` | bodyweight |  | 0 | not started | Could start from `forward-lunge`. |
| 102 | Jump squat | `jump-squat` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 103 | Plyo push-up | `plyo-push-up` | bodyweight |  | 0 | not started | Could start from `push-up`. |
| 104 | Dumbbell snatch | `db-snatch` | dumbbell |  | 0 | not started | Could start from `romanian-deadlift`. |
| 105 | Box jump over | `box-jump-over` | other |  | 0 | not started | No finished clip in this family (jump) to start from. Needs its own kit modelled. |
| 106 | Burpee for reps | `burpee-reps` | bodyweight |  | 0 | not started | No finished clip in this family (jump) to start from. |
| 107 | Wall walk | `wall-walk` | bodyweight |  | 0 | not started | Could start from `push-up`. |
|  | Rowing machine | `row-minutes` | machine |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Boxing class | `sport-boxing` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Club run | `sport-run` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Fitness class | `sport-class` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Ride | `sport-ride` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Walk | `sport-walk` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Swim | `sport-swim` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
|  | Other sport | `sport-other` | bodyweight |  | 0 | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 108 | Benchmark: five-minute bike | `bench-bike-5` | machine |  | 0 | not started | No finished clip in this family (bike) to start from. Needs a machine kit modelled. |
| 109 | Benchmark: eight-minute thrusters | `bench-thruster-8` | dumbbell |  | 0 | not started | Could start from `back-squat`. |
