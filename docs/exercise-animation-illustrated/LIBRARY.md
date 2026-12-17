# Exercise library: animation status

Written by `bun tools/library_table.ts` from the app’s library (`packages/core/src/exercises.ts`), the clip map in
`tools/muscle-weights.json` and the frame checks in `out/checks.json`. Every clip is still marked needs coach review.

215 exercises: 16 done, 0 failed, 199 not started.

The order is the library’s own. There is no usage data in the repository to rank by, so “most common first” was read
as the big compound lifts and the bodyweight basics, which is the proving set.

| Exercise | Library id | Kit | Status | Notes |
| --- | --- | --- | --- | --- |
| Barbell bench press | `bench-press` | barbell | done | Clip `bench-press`. |
| Incline dumbbell press | `incline-db` | dumbbell | not started | Could start from `bench-press`. |
| Dumbbell bench press | `db-bench-press` | dumbbell | not started | Could start from `bench-press`. |
| Incline barbell press | `incline-bb-press` | barbell | not started | Could start from `bench-press`. |
| Decline barbell press | `decline-bb-press` | barbell | not started | Could start from `bench-press`. |
| Machine chest press | `machine-chest-press` | machine | not started | Could start from `bench-press`. Needs a machine kit modelled. |
| Incline machine press | `incline-machine-press` | machine | not started | Could start from `bench-press`. Needs a machine kit modelled. |
| Push-up | `push-up` | bodyweight | done | Clip `push-up`. |
| Incline push-up | `incline-push-up` | bodyweight | not started | Could start from `push-up`. |
| Decline push-up | `decline-push-up` | bodyweight | not started | Could start from `push-up`. |
| Weighted push-up | `weighted-push-up` | bodyweight | not started | Could start from `push-up`. |
| Chest dip | `chest-dip` | bodyweight | not started | No finished clip in this family (dip) to start from. |
| Cable chest fly | `cable-chest-fly` | cable | not started | No finished clip in this family (fly) to start from. Needs a cable kit modelled. |
| Low-to-high cable fly | `low-to-high-fly` | cable | not started | No finished clip in this family (fly) to start from. Needs a cable kit modelled. |
| High-to-low cable fly | `high-to-low-fly` | cable | not started | No finished clip in this family (fly) to start from. Needs a cable kit modelled. |
| Pec deck machine fly | `pec-deck-fly` | machine | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| Dumbbell chest fly | `db-chest-fly` | dumbbell | not started | No finished clip in this family (fly) to start from. |
| Dumbbell floor press | `floor-press-db` | dumbbell | not started | Could start from `bench-press`. |
| Band chest press | `band-chest-press` | band | not started | Could start from `push-up`. Needs a band kit modelled. |
| Kettlebell floor press | `kb-floor-press` | kettlebell | not started | Could start from `bench-press`. Needs a kettlebell kit modelled. |
| Barbell row | `barbell-row` | barbell | done | Clip `barbell-row`. |
| Lat pulldown | `lat-pulldown` | cable | done | Clip `lat-pulldown`. |
| Weighted pull-up | `weighted-pull-up` | bodyweight | done | Clip `pull-up`. Shown without the added weight. The library has no plain pull-up. |
| Neutral-grip pull-up | `neutral-pullup` | bodyweight | not started | Could start from `pull-up`. |
| Chin-up | `chin-up` | bodyweight | not started | Could start from `pull-up`. |
| Machine assisted pull-up | `assisted-pullup` | machine | not started | Could start from `pull-up`. Needs a machine kit modelled. |
| Table inverted row | `table-row` | bodyweight | not started | Could start from `barbell-row`. |
| Towel door row | `towel-door-row` | bodyweight | not started | Could start from `barbell-row`. |
| Door frame row | `door-frame-row` | bodyweight | not started | Could start from `barbell-row`. |
| Chest-supported DB row | `chest-supported-row` | dumbbell | not started | Could start from `barbell-row`. |
| Single-arm dumbbell row | `single-arm-db-row` | dumbbell | not started | Could start from `barbell-row`. |
| Dumbbell bent-over row | `db-bent-over-row` | dumbbell | not started | Could start from `barbell-row`. |
| Seated cable row | `cable-seated-row` | cable | not started | Could start from `barbell-row`. Needs a cable kit modelled. |
| T-bar row | `t-bar-row` | barbell | not started | Could start from `barbell-row`. |
| Pendlay row | `pendlay-row` | barbell | not started | Could start from `barbell-row`. |
| Seated machine row | `machine-row` | machine | not started | Could start from `barbell-row`. Needs a machine kit modelled. |
| Straight-arm pulldown | `straight-arm-pulldown` | cable | not started | Could start from `lat-pulldown`. Needs a cable kit modelled. |
| Inverted bodyweight row | `inverted-row` | bodyweight | not started | Could start from `barbell-row`. |
| Kettlebell gorilla row | `kb-gorilla-row` | kettlebell | not started | Could start from `barbell-row`. Needs a kettlebell kit modelled. |
| Seated band row | `band-row` | band | not started | Could start from `barbell-row`. Needs a band kit modelled. |
| Band lat pulldown | `band-pulldown` | band | not started | Could start from `lat-pulldown`. Needs a band kit modelled. |
| Barbell seal row | `seal-row` | barbell | not started | Could start from `barbell-row`. |
| Landmine single-arm row | `meadows-row` | barbell | not started | Could start from `barbell-row`. |
| 45-degree back extension | `back-extension` | bodyweight | not started | Could start from `romanian-deadlift`. |
| Dumbbell pullover | `db-pullover` | dumbbell | not started | No finished clip in this family (fly) to start from. |
| Barbell shrug | `bb-shrug` | barbell | not started | No finished clip in this family (carry) to start from. |
| Overhead press | `ohp` | barbell | done | Clip `overhead-press`. |
| Seated dumbbell press | `seated-db-press` | dumbbell | not started | Could start from `overhead-press`. |
| Arnold dumbbell press | `arnold-press` | dumbbell | not started | Could start from `overhead-press`. |
| Machine shoulder press | `machine-shoulder-press` | machine | not started | Could start from `overhead-press`. Needs a machine kit modelled. |
| Half-kneeling landmine press | `landmine-press` | barbell | not started | Could start from `overhead-press`. |
| Barbell push press | `push-press` | barbell | not started | Could start from `overhead-press`. |
| Single-arm kettlebell press | `kb-overhead-press` | kettlebell | not started | Could start from `overhead-press`. Needs a kettlebell kit modelled. |
| Pike push-up | `pike-push-up` | bodyweight | not started | Could start from `push-up`. |
| Lateral raise | `lateral-raise` | dumbbell | not started | No finished clip in this family (fly) to start from. |
| Cable lateral raise | `cable-lateral-raise` | cable | not started | No finished clip in this family (fly) to start from. Needs a cable kit modelled. |
| Machine lateral raise | `machine-lateral-raise` | machine | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| Band lateral raise | `band-lateral-raise` | band | not started | No finished clip in this family (fly) to start from. Needs a band kit modelled. |
| Cable face pull | `face-pull` | cable | not started | Could start from `barbell-row`. Needs a cable kit modelled. |
| Dumbbell rear delt fly | `rear-delt-fly` | dumbbell | not started | No finished clip in this family (fly) to start from. |
| Reverse pec deck fly | `reverse-pec-deck` | machine | not started | No finished clip in this family (fly) to start from. Needs a machine kit modelled. |
| Band pull-apart | `band-pull-apart` | band | not started | No finished clip in this family (fly) to start from. Needs a band kit modelled. |
| Cable upright row | `upright-row-cable` | cable | not started | Could start from `barbell-row`. Needs a cable kit modelled. |
| Dumbbell front raise | `front-raise-db` | dumbbell | not started | Could start from `overhead-press`. |
| Barbell bicep curl | `bb-bicep-curl` | barbell | done | Clip `barbell-curl`. |
| EZ-bar curl | `ez-bar-curl` | barbell | not started | Could start from `dumbbell-curl`. |
| Alternating dumbbell curl | `db-bicep-curl` | dumbbell | done | Clip `dumbbell-curl`. |
| Dumbbell hammer curl | `hammer-curl` | dumbbell | not started | Could start from `dumbbell-curl`. |
| Incline dumbbell curl | `incline-db-curl` | dumbbell | not started | Could start from `dumbbell-curl`. |
| Machine preacher curl | `preacher-curl` | machine | not started | Could start from `dumbbell-curl`. Needs a machine kit modelled. |
| Cable bicep curl | `cable-bicep-curl` | cable | not started | Could start from `dumbbell-curl`. Needs a cable kit modelled. |
| Concentration curl | `concentration-curl` | dumbbell | not started | Could start from `dumbbell-curl`. |
| Band bicep curl | `band-bicep-curl` | band | not started | Could start from `dumbbell-curl`. Needs a band kit modelled. |
| Cable tricep pushdown | `cable-tricep-pushdown` | cable | not started | No finished clip in this family (tricep) to start from. Needs a cable kit modelled. |
| Rope tricep pushdown | `rope-tricep-pushdown` | cable | not started | No finished clip in this family (tricep) to start from. Needs a cable kit modelled. |
| Overhead cable tricep extension | `overhead-cable-ext` | cable | not started | No finished clip in this family (tricep) to start from. Needs a cable kit modelled. |
| Dumbbell overhead tricep extension | `db-overhead-tricep` | dumbbell | not started | No finished clip in this family (tricep) to start from. |
| EZ-bar skullcrusher | `skullcrusher` | barbell | not started | No finished clip in this family (tricep) to start from. |
| Close-grip barbell bench press | `close-grip-bench` | barbell | done | Clip `close-grip-bench`. |
| Bench tricep dip | `bench-dip` | bodyweight | not started | No finished clip in this family (dip) to start from. |
| Diamond push-up | `diamond-push-up` | bodyweight | not started | Could start from `push-up`. |
| Band tricep pushdown | `band-tricep-pushdown` | band | not started | No finished clip in this family (tricep) to start from. Needs a band kit modelled. |
| Barbell reverse curl | `reverse-curl` | barbell | not started | Could start from `dumbbell-curl`. |
| Dumbbell wrist curl | `wrist-curl` | dumbbell | not started | Could start from `dumbbell-curl`. |
| Back squat | `back-squat` | barbell | done | Clip `back-squat`. |
| Front squat | `front-squat` | barbell | not started | Could start from `back-squat`. |
| Goblet squat | `goblet-squat` | dumbbell | not started | Could start from `back-squat`. |
| Kettlebell goblet squat | `kb-goblet-squat` | kettlebell | not started | Could start from `back-squat`. Needs a kettlebell kit modelled. |
| Machine hack squat | `hack-squat` | machine | not started | Could start from `back-squat`. Needs a machine kit modelled. |
| 45-degree leg press | `leg-press` | machine | not started | Could start from `back-squat`. Needs a machine kit modelled. |
| Pendulum squat | `pendulum-squat` | machine | not started | Could start from `back-squat`. Needs a machine kit modelled. |
| Bodyweight squat | `bodyweight-squat` | bodyweight | done | Clip `bodyweight-squat`. |
| Barbell box squat | `box-squat` | barbell | not started | Could start from `back-squat`. |
| Romanian deadlift | `rdl` | barbell | done | Clip `romanian-deadlift`. |
| Dumbbell Romanian deadlift | `db-rdl` | dumbbell | not started | Could start from `romanian-deadlift`. |
| Conventional deadlift | `conv-deadlift` | barbell | done | Clip `deadlift`. Short arms make the start flatter-backed and deeper-kneed than on a real lifter: see the spec. |
| Trap bar deadlift | `trap-bar-deadlift` | barbell | not started | Could start from `romanian-deadlift`. |
| Single-leg dumbbell RDL | `single-leg-rdl` | dumbbell | not started | Could start from `romanian-deadlift`. |
| Bulgarian split squat | `split-squat` | dumbbell | not started | Could start from `forward-lunge`. |
| Dumbbell walking lunge | `walking-lunge` | dumbbell | not started | Could start from `forward-lunge`. |
| Reverse lunge | `reverse-lunge` | dumbbell | not started | Could start from `forward-lunge`. |
| Dumbbell step-up | `step-up` | dumbbell | not started | Could start from `forward-lunge`. |
| Seated leg extension | `leg-extension` | machine | not started | No finished clip in this family (leg_ext) to start from. Needs a machine kit modelled. |
| Seated leg curl | `leg-curl` | machine | not started | No finished clip in this family (leg_ext) to start from. Needs a machine kit modelled. |
| Lying leg curl | `lying-leg-curl` | machine | not started | No finished clip in this family (leg_ext) to start from. Needs a machine kit modelled. |
| Bodyweight split squat | `bw-split-squat` | bodyweight | not started | Could start from `forward-lunge`. |
| Bodyweight reverse lunge | `bw-reverse-lunge` | bodyweight | done | Clip `forward-lunge`. The clip steps forward, not back: the same bottom position and muscles. The library has no forward lunge. |
| Rear-foot-elevated split squat | `chair-split-squat` | bodyweight | not started | Could start from `forward-lunge`. |
| Assisted sissy squat | `sissy-squat` | bodyweight | not started | Could start from `back-squat`. |
| Bodyweight single-leg RDL | `bw-single-leg-rdl` | bodyweight | not started | Could start from `romanian-deadlift`. |
| Sliding leg curl | `sliding-leg-curl` | bodyweight | not started | No finished clip in this family (leg_ext) to start from. |
| Nordic curl negative | `nordic-negative` | bodyweight | not started | No finished clip in this family (leg_ext) to start from. |
| Hamstring walkout | `hamstring-walkout` | bodyweight | not started | Could start from `romanian-deadlift`. |
| Nordic hamstring curl | `nordic-curl` | bodyweight | not started | No finished clip in this family (leg_ext) to start from. |
| Standing calf raise | `calf-raise` | machine | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| Seated calf raise | `seated-calf-raise` | machine | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| Single-leg dumbbell calf raise | `single-leg-db-calf-raise` | dumbbell | not started | No finished clip in this family (calf) to start from. |
| Leg press calf raise | `leg-press-calf-raise` | machine | not started | No finished clip in this family (calf) to start from. Needs a machine kit modelled. |
| Barbell hip thrust | `hip-thrust` | barbell | done | Clip `hip-thrust`. |
| Bodyweight glute bridge | `glute-bridge` | bodyweight | not started | Could start from `romanian-deadlift`. |
| Single-leg glute bridge | `single-leg-bridge` | bodyweight | not started | Could start from `romanian-deadlift`. |
| Cable pull-through | `cable-pull-through` | cable | not started | Could start from `romanian-deadlift`. Needs a cable kit modelled. |
| Kettlebell swing | `kb-swing` | kettlebell | not started | Could start from `romanian-deadlift`. Needs a kettlebell kit modelled. |
| Cable glute kickback | `cable-glute-kickback` | cable | not started | Could start from `forward-lunge`. Needs a cable kit modelled. |
| Seated hip abduction machine | `hip-abduction` | machine | not started | No finished clip in this family (leg_ext) to start from. Needs a machine kit modelled. |
| Banded monster walk | `banded-lateral-walk` | band | not started | Could start from `forward-lunge`. Needs a band kit modelled. |
| Sumo deadlift | `sumo-deadlift` | barbell | not started | Could start from `romanian-deadlift`. |
| Dumbbell curtsy lunge | `curtsy-lunge` | dumbbell | not started | Could start from `forward-lunge`. |
| Forearm plank | `front-plank` | bodyweight | done | Clip `plank`. |
| Side plank | `side-plank` | bodyweight | not started | Could start from `plank`. |
| Dead bug | `dead-bug` | bodyweight | not started | No finished clip in this family (crunch) to start from. |
| Hollow body hold | `hollow-body-hold` | bodyweight | not started | No finished clip in this family (crunch) to start from. |
| Hanging knee raise | `hanging-knee-raise` | bodyweight | not started | Could start from `pull-up`. |
| Hanging straight-leg raise | `hanging-leg-raise` | bodyweight | not started | Could start from `pull-up`. |
| Kneeling cable crunch | `cable-crunch` | cable | not started | No finished clip in this family (crunch) to start from. Needs a cable kit modelled. |
| Cable Pallof press | `pallof-press` | cable | not started | No finished clip in this family (twist) to start from. Needs a cable kit modelled. |
| Band Pallof press | `band-pallof-press` | band | not started | No finished clip in this family (twist) to start from. Needs a band kit modelled. |
| Cable woodchop | `cable-woodchop` | cable | not started | No finished clip in this family (twist) to start from. Needs a cable kit modelled. |
| Ab wheel rollout | `ab-wheel-rollout` | bodyweight | not started | Could start from `plank`. |
| Bicycle crunch | `bicycle-crunch` | bodyweight | not started | No finished clip in this family (crunch) to start from. |
| Russian twist | `russian-twist` | bodyweight | not started | No finished clip in this family (twist) to start from. |
| Dumbbell farmer’s carry | `farmers-carry` | dumbbell | not started | No finished clip in this family (carry) to start from. |
| Kettlebell suitcase carry | `suitcase-carry` | kettlebell | not started | No finished clip in this family (carry) to start from. Needs a kettlebell kit modelled. |
| Kettlebell overhead carry | `overhead-carry` | kettlebell | not started | No finished clip in this family (carry) to start from. Needs a kettlebell kit modelled. |
| Threshold intervals (4 x 1km) | `run-thresh` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Zone 2 aerobic run | `run-z2` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Tempo run (20 min) | `tempo-run` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Hill sprints | `hill-sprints` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Zone 2 stationary bike | `zone2-bike` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Air bike intervals | `assault-bike-intervals` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Rowing machine (2km / intervals) | `rowing-erg` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| SkiErg intervals | `ski-erg` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Skipping rope | `skipping-rope` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Box jump | `box-jump` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Burpee | `burpee` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Sled push | `sled-push` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Kettlebell clean & press | `kb-clean-press` | kettlebell | not started | Could start from `overhead-press`. Needs a kettlebell kit modelled. |
| Dumbbell thruster | `thruster-db` | dumbbell | not started | Could start from `back-squat`. |
| World’s greatest stretch | `worlds-greatest-stretch` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Cat-cow thoracic flow | `cat-cow` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| 90/90 hip switches | `90-90-hip-switch` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Kneeling couch stretch | `couch-stretch` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Side-lying thoracic open book | `thoracic-open-book` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Band shoulder pass-through | `band-shoulder-dislocate` | band | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Knee-to-wall ankle mobilisation | `ankle-knee-to-wall` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Glute pigeon stretch | `pigeon-stretch` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Downward dog calf & hamstring stretch | `downward-dog` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Child’s pose lat stretch | `childs-pose-lat` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Run | `run-distance` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Run | `run-minutes` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Row | `row-distance` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Ski erg | `ski-distance` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Row | `row-calories` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Bike | `bike-calories` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Shuttle run | `shuttle-run` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Weighted sled push | `sled-push-distance` | other | not started | No finished clip in this family (carry) to start from. Needs its own kit modelled. |
| Weighted sled pull | `sled-pull-distance` | other | not started | Could start from `barbell-row`. Needs its own kit modelled. |
| Burpee broad jump | `burpee-broad-jump` | bodyweight | not started | No finished clip in this family (jump) to start from. |
| Farmer’s carry | `farmers-carry-distance` | dumbbell | not started | No finished clip in this family (carry) to start from. |
| Loaded backpack carry | `backpack-carry` | other | not started | No finished clip in this family (carry) to start from. Needs its own kit modelled. |
| Sandbag lunge | `sandbag-lunge` | other | not started | Could start from `forward-lunge`. Needs its own kit modelled. |
| Walking lunge | `lunge-distance` | bodyweight | not started | Could start from `forward-lunge`. |
| Wall ball | `wall-ball` | other | not started | Could start from `back-squat`. Needs its own kit modelled. |
| Medicine ball slam | `med-ball-slam` | other | not started | No finished clip in this family (crunch) to start from. Needs its own kit modelled. |
| Medicine ball rotational throw | `med-ball-rotation` | other | not started | No finished clip in this family (twist) to start from. Needs its own kit modelled. |
| Jump squat | `jump-squat` | bodyweight | not started | No finished clip in this family (jump) to start from. |
| Broad jump | `broad-jump` | bodyweight | not started | No finished clip in this family (jump) to start from. |
| Plyo push-up | `plyo-push-up` | bodyweight | not started | Could start from `push-up`. |
| Power clean | `power-clean` | barbell | not started | Could start from `romanian-deadlift`. |
| Dumbbell snatch | `db-snatch` | dumbbell | not started | Could start from `romanian-deadlift`. |
| Box jump over | `box-jump-over` | other | not started | No finished clip in this family (jump) to start from. Needs its own kit modelled. |
| Burpee for reps | `burpee-reps` | bodyweight | not started | No finished clip in this family (jump) to start from. |
| Mountain climber | `mountain-climber` | bodyweight | not started | Could start from `plank`. |
| Wall walk | `wall-walk` | bodyweight | not started | Could start from `push-up`. |
| Wall handstand hold | `handstand-hold` | bodyweight | not started | Could start from `overhead-press`. |
| Toes to bar | `toes-to-bar` | bodyweight | not started | No finished clip in this family (crunch) to start from. |
| Conditioning round | `conditioning-round` | bodyweight | not started | No finished clip in this family (bike) to start from. |
| Bike ride | `ride-minutes` | other | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Pool swim | `swim-minutes` | other | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Brisk walk | `walk-minutes` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Hike | `hike-minutes` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Rowing machine | `row-minutes` | machine | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Mobility flow | `mobility-flow` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Boxing class | `sport-boxing` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Club run | `sport-run` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Fitness class | `sport-class` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Ride | `sport-ride` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Walk | `sport-walk` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Swim | `sport-swim` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Team sport | `sport-team` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Other sport | `sport-other` | bodyweight | not started | Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show. |
| Benchmark: twelve-minute rounds | `bench-rounds-12` | bodyweight | not started | Could start from `back-squat`. |
| Benchmark: ten-minute row | `bench-row-10` | machine | not started | No finished clip in this family (row_erg) to start from. Needs a machine kit modelled. |
| Benchmark: five-minute bike | `bench-bike-5` | machine | not started | No finished clip in this family (bike) to start from. Needs a machine kit modelled. |
| Benchmark: eight-minute thrusters | `bench-thruster-8` | dumbbell | not started | Could start from `back-squat`. |
