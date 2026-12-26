# Goblet squat

## Sources
- [Goblet squat, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/362/goblet-squat): feet about shoulder width, dumbbell held upright in front of the chest, elbows close to the ribs, back straight, lower until the hips drop below the knees, press through both feet.
- [The goblet squat: a trainer's coaching and programming guide, NASM](https://www.nasm.org/resource-center/blog/training/how-to-perform-goblet-squats): feet hip to shoulder width, toes straight to slightly out, dumbbell vertical against the chest, elbows tucked, chest tall and torso upright (front load counterbalances), knees track over toes, as deep as a neutral spine allows, sit between the knees; faults are forward lean, knees caving, feet turning out, shallow depth, lost brace; quads and glutes primary.
- [How to do a goblet squat, Human Kinetics (excerpt from Kevin Carr, Prescribing Movement as Medicine)](https://us.humankinetics.com/blogs/excerpt/how-to-do-a-goblet-squat): feet shoulder width or slightly wider, toes straight, weight held tight to the chest, tall chest, lower until the thighs are parallel, elbows come inside the knees at the bottom.
- [Straub and Powers 2024, A biomechanical review of the squat exercise, Int J Sports Phys Ther (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10987311/): front-loaded squats (front, goblet) are done with a more upright trunk than back squats; parallel depth is about 90 to 110 degrees of knee flexion, deep 110 to 135; trunk and tibia angles similar gives a balanced hip and knee demand.

## Where sources disagree
- Depth: ACE hips below knees, Human Kinetics thighs parallel, NASM as deep as a neutral spine allows. Chosen: thighs at or just below parallel (knee flexion about 100 to 130, inside angle about 50 to 80).
- Toes: Human Kinetics and NASM straight ahead (NASM allows slightly out). Chosen: straight to slightly turned out, up to about 15 degrees.
- Stance: hip to slightly wider than shoulder width; chosen shoulder width.

## Start position
Standing tall, feet shoulder width, toes forward or slightly out. Knees and hips straight (at least 170), trunk vertical, neutral spine, head level. Dumbbell held vertically against the sternum with both hands cupping the top end, elbows tucked down by the ribs. The load sits a little in front of the chest, in front of the midfoot.

## End position
Bottom of the squat: thighs at or just below parallel, hips sat down between the knees, knees out over the toes, heels down. Trunk upright, leaning forward only about as much as the shins (about 15 to 40 from vertical), neutral spine, chest up, head level with eyes forward. Elbows between or just inside the knees. Dumbbell still on the chest.

## Camera
Side view, azimuth 90, elevation 5 (with a small turn, 75 to 80, acceptable to show the elbows inside the knees). The side view is where depth, trunk angle, shin angle and heel contact are judged.

## Common faults
- Heels lifting, weight on the toes.
- Excessive forward lean, chest dropping, dumbbell drifting away from the chest.
- Rounded low back or tail tucking under at the bottom.
- Knees caving inward.
- Shallow squat (thighs well above parallel).
- Elbows flared out, dumbbell held at arm's length.

## Primary muscles
quadriceps, glutes (adductors assist; abdominals and upper back hold the trunk).

## Confidence
High for posture, stance and depth. Medium for the exact trunk and ankle ranges (the review is qualitative on trunk angle).

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Depth, trunk lean, shin angle and heel contact are all judged in the sagittal plane."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 40, "elevation": 10, "why": "From the side the hands hid the dumbbell. Turned to the front, the two palms on its top end, the elbows inside the knees and the depth all show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["quadriceps", "glutes"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "load_fwd_cm": [0, 20], "advisory": ["load_fwd_cm"]},
  "end": {"knee": [45, 90], "hip": [45, 90], "trunk": [10, 40], "ankle": [15, 45], "spine": "neutral", "load_fwd_cm": [0, 25], "advisory": ["load_fwd_cm"]},
  "confidence": "high",
  "coach_to_check": ["trunk [10, 40] and ankle [20, 45]: from the review's qualitative 'more upright' and trunk roughly parallel to tibia", "load_fwd_cm: the dumbbell is held on the chest, so it sits a little in front of the midfoot rather than over it"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 45, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 45, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Trunk about 10 to 40 and shin about 15 to 45.
- Dumbbell held vertically at the chest with both hands, elbows down, whole foot planted.
- The load alone is naturally in front: the fixed cm is replaced by a balanced body and load and a close-to-the-chest cue.

View asked for, after launch (Yusuf, 21 December 2026): front view for the knee-to-toe line at depth.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Goblet Squat, NASM goblet squat coaching guide
Issues:
- Both bodies, start and end: the hands and dumbbell sit near the chin or upper chest. Lower them to chest height with the elbows tucked to the ribs (ACE Goblet Squat, NASM goblet squat guide)
Notes: Tall start, deep squat with hips below the knees, upright chest and heels flat all match the sources. Glutes and quads tinted.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `goblet-squat`. Bodies: male and female.
Evidence: written guidance (ACE) and a review of squat mechanics (Schoenfeld 2010, abstract only read for this spec).

### Positions

- **Start:** standing tall, feet about shoulder width apart. One dumbbell held upright against the chest in both hands, cupping its top end, elbows down and close to the ribs.
- **Descent:** hips go back and down as the knees bend. Back straight, chest up, the dumbbell staying on the chest.
- **Bottom:** hips below the knees.
- **Ascent:** push back up to standing, the dumbbell still on the chest.

### Bar or hand path

The dumbbell does not move on the chest: it travels with the trunk. The shoulders stay over the feet all the way.

### Tempo

2.0 s down, 0.3 s at the bottom, 1.3 s up, 0.5 s standing. Loop 4.1 s. Every move eases in and out. Lowering is never faster than lifting. ACE gives no tempo: this one is the back squat’s.

### Breathing cue points

- In on the way down (frame 0 to 2.0 s).
- Out on the way up (2.3 to 3.6 s).

ACE gives no breathing cue for the goblet squat. These are from ACE’s bodyweight squat.

### Common faults the clip avoids

- The back rounding.
- Elbows flaring out.
- Heels lifting or feet shifting.
- Knees caving in.

### On these characters

- **Depth.** The thighs finish 5° (her) and 7° (him) past level, with the knees bent 125°. That is the least that puts the hip joints below the knee joints: ACE gives no number.
- **Feet.** The ankles are 0.85 of the shoulder joint width apart (39 cm for him, 30 cm for her), toes turned out 15°. ACE says “shoulder-width”: the first build had the ankles exactly under the shoulder joints, and his thighs then turned too fast as he stood up (431°/s against the 400°/s limit) and his shoulders sat 6.6 cm behind the midfoot against the 6 cm allowed. I narrowed the stance instead of changing either rule. The toe angle is mine.
- **Trunk.** Leans 23° (her) and 26° (him) at the bottom, and leans early on the way down so the shoulders stay over the feet. Standing, his shoulders are 5.1 cm behind the midfoot.
- **Standing knees.** With the feet this wide, the legs run outwards to them and reach their full length before the body has finished rising. The clip stands with the more bent knee 4.8° off straight (her knees 1.9° and 4.8°, his both 1.8°). Her legs differ by a few millimetres, which is what makes the two knees differ: evening them is an artist’s job.
- **Knee tracking rule.** I first wrote “knees track over the toes” for every frame. It cannot be measured when the leg is nearly straight (the knee has no direction then, and the measure reads up to 124°), so the rule here covers frames with the knees bent 30° or more, as the deadlift’s covers 20° or more. This is a rule I wrote and then narrowed before the clip passed: for you to accept or not.
- **Hands.** The heels of the hands sit under the top end, the fingers run up its sides and curl over it, thumbs open. The first build had flat palms with the fingers standing up past the dumbbell, which read badly, so I changed it. The fingers are placed by angle, not solved onto the surface: they sit within 1 mm of the top end at their closest, and an artist should check the grip close up.
- **Elbows.** Bent 116° (him) and 124° (her) throughout, pointing down and a little back, 2 cm inside to 5 cm outside the shoulder joints. At the bottom they stay 2.5 cm (him) and 6.7 cm (her) clear of the thighs, so they do not touch the inside of the knees as some coaches teach.
- **Dumbbell.** 1.2 to 1.3 cm off the chest, 3° from the line of the trunk, its top level with the shoulder joints.
- Schoenfeld 2010 reviews the barbell squat, not the goblet squat. It supports the general points (knees over the toes, heels down, a neutral spine), not the numbers.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 24 of 24 pass, female: 24 of 24 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Hips below the knees at the bottom (° the thighs sit above level: below 0 is past level) | -6.4 | -5.3 | -15 to 0 at bottom |
| Knee flexion at the bottom | 125 | 126 to 126 | peak 115 to 140 |
| Back straight, trunk lean never past 45° | 3.0 to 25 | 3.2 to 24 | -5 to 45, every frame |
| Weight over the feet: shoulders in front of the midfoot (cm) | -5.7 to 1.5 | -3.7 to 1.6 | -6 to 10, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees track over the toes while they are bent 30° or more (° from the foot line, seen from above) | 0.0 to 1.3 | 0.0 to 5.4 | 0 to 12, every frame |
| Knees do not cave in at the bottom (cm the knee sits outside the ankle) | 5.1 | 4.9 | 0 to 15 at bottom |
| Feet about shoulder width apart (ankle width / shoulder joint width) | 0.9 to 0.9 | 0.8 to 0.8 | 0.8 to 1.3, every frame |
| Standing tall at the top: knee | 4.8 to 4.8 | 4.8 | -5 to 5 at top |
| Head in line with the spine (° between head and trunk) | 1.2 to 13 | 0.1 to 11 | 0 to 25, every frame |
| Dumbbell upright against the chest (° between dumbbell and trunk) | 3.0 to 3.0 | 3.2 to 3.2 | 0 to 10, every frame |
| Dumbbell held at the chest (cm gap) | 1.2 | 1.3 | 0.3 to 4 at top |
| Dumbbell clears the body (cm) | 1.2 to 1.2 | 1.3 to 1.3 | 0.3 to 999, every frame |
| Both hands on the dumbbell (cm gap, palms to the top head) | -0.1 to -0.1 | -0.0 to -0.0 | -0.8 to 1.0, every frame |
| Elbows close to the ribs (cm outside the shoulder joints) | -1.8 to 2.3 | 1.5 to 4.9 | -10 to 6, every frame |
| Arms clear the legs (cm) | 2.9 to 21 | 6.7 to 19 | 0.3 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 182°/s (thigh_l, frame 99) | 139°/s (thigh_l, frame 99) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0.7 (forearm in trunk, frame 0) | 1.0 (forearm in trunk, frame 0) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: goblet squat. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/362/goblet-squat/). Read 17 December 2026.
- ACE Exercise Library: bodyweight squat (breathing only). [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/). Read 17 December 2026.
- Schoenfeld BJ. Squatting kinematics and kinetics and their application to exercise performance. *J Strength Cond Res* 2010;24(12):3497-3506. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20182386/), [doi:10.1519/JSC.0b013e3181bac2d7](https://doi.org/10.1519/JSC.0b013e3181bac2d7). A review of the loaded barbell squat: only the abstract was read for this spec.
