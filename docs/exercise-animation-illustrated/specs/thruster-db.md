# Dumbbell thruster

## Sources
- [Squat to Overhead Press, ACE Exercise Library (dumbbells)](https://acefitness.org/resources/everyone/exercise-library/357/squat-to-overhead-press): dumbbells in front of each shoulder, palms facing each other, elbows close to the body; push the hips back and squat until the hips are below the knees, back straight, weights kept on the shoulders; drive up and press overhead in one motion; return the weights to the shoulders.
- [Front Squat to Overhead Press, ACE Exercise Library (barbell)](https://www.acefitness.org/resources/everyone/exercise-library/315/front-squat-to-overhead-press/): load on the front of the shoulders, back straight in the squat, press through the feet to stand and quickly extend the arms overhead.
- [The Thruster, CrossFit Essentials](https://www.crossfit.com/essentials/the-thruster): feet about shoulder-width, toes slightly out; hip crease below the top of the knee; lumbar curve kept; knees track over the feet; heels down until hips and knees are fully extended; legs drive the load off the shoulders, then the arms press in a straight line; lockout with arms and knees straight, load over the hips and ankles; faults: pressing early, heels lifting early, knees caving, losing the lumbar curve.
- [Back squat quality criteria, Iljinaite et al. 2024, Int J Sports Phys Ther (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11534159/): neutral lumbar spine, trunk not leaning excessively, tibia roughly parallel to the trunk, hip-knee-ankle in line from the front, feet flat; depth target thighs at least parallel.

## Where sources disagree
- Depth: ACE and CrossFit both say hips below the knees; some popular guides say "as deep as comfortable". Chosen: hip crease below the knee (knee 50 to 95).
- Press timing: ACE says stand and press at the same time; CrossFit says the legs finish extending first, then the arms press. Chosen: legs drive, arms finish the press after hip extension (no press from the squat).
- Rack: ACE has elbows close to the body, CrossFit (barbell) high elbows. For dumbbells chosen: dumbbells on the front of the shoulders, palms in, elbows forward and down.

## Start position
- Standing tall: knee and hip at least 170, trunk within 5 of vertical, neutral spine, head neutral, eyes forward.
- Feet about shoulder-width, toes slightly out.
- Dumbbells resting on the front of the shoulders, palms facing each other: elbow 20 to 60, shoulder 10 to 70 (elbows in front of and below the shoulders).
- Load over the midfoot from the side: load_fwd_cm -5 to 10.

## End position
- Standing tall, fully extended: knee and hip at least 170, trunk within 5 of vertical, neutral spine (no lean back).
- Arms locked overhead: elbow 165 to 180, shoulder 160 to 180, biceps by the ears, dumbbells over the shoulders, hips and midfoot (load_fwd_cm -8 to 8), palms facing in or forward.

## Middle position (if needed)
Needed, because start and end are both standing: the bottom of the front squat with the dumbbells still on the shoulders.
- Hip crease below the knee: knee 50 to 95, hip 40 to 85.
- Trunk 15 to 45 forward (upright front-loaded squat), tibia roughly parallel to the trunk: ankle 20 to 45.
- Neutral spine, heels down, knees over the toes, elbows not dropping onto the knees.

## Camera
Side-oblique, azimuth 60, elevation 5. Squat depth, trunk angle and the vertical dumbbell path are sagittal, so the view needs to be mostly from the side; turning 30 degrees towards the front separates the two arms so both dumbbells and the lockout are visible.

## Common faults
- Squat too shallow (hip above the knee).
- Heels lifting, knees caving in.
- Rounded or over-arched lower back; leaning back to press.
- Pressing from the squat before the hips extend; elbows dropping so the dumbbells fall forward.
- Dumbbells finishing in front of the head (load not over midfoot), elbows soft at lockout.

## Primary muscles
quadriceps, glutes, anterior deltoid, triceps

## Confidence
Medium-high: positions and depth are well sourced; squat bottom angles are standard coaching numbers rather than measured for this lift.

```pose-rules
{
  "camera": {"view": "side-oblique", "azimuth": 60, "elevation": 5, "why": "Depth, trunk angle and vertical dumbbell path are sagittal; a 30 degree turn separates the two arms for the lockout."},
  "symmetric": true,
  "middle": {"knee": [45, 95], "hip": [40, 90], "trunk": [15, 45], "ankle": [15, 45], "spine": "neutral"},
  "muscles": ["quadriceps", "glutes", "anterior deltoid", "triceps"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [20, 70], "shoulder": [10, 70], "load_fwd_cm": [-5, 10]},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [165, 180], "shoulder": [160, 180], "load_fwd_cm": [-8, 8]},
  "confidence": "medium",
  "coach_to_check": ["squat bottom angle ranges (sources give depth only as hip crease below knee)", "rack elbow 20 to 60 and shoulder 10 to 70"],
  "frames": {"start": 0, "middle": 44, "end": 90},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 53, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- Three stills (Yusuf, December 2026): standing with the dumbbells at the shoulders, the bottom of the squat, and the dumbbells overhead at lockout. The middle rules are the spec's own bottom-position words as ranges.
- Three stills (Yusuf, December 2026): standing with the dumbbells at the shoulders, the bottom of the squat, and the dumbbells overhead at lockout.

## Coach review, 21 December 2026 (page 53, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Squat hip about 40 to 90, knee about 45 to 95, trunk about 15 to 45 and shin about 15 to 45.
- Rack elbow about 20 to 70 and shoulder about 10 to 70, by where the dumbbells sit; dumbbells supported near the shoulders.
- Squat, then drive the hips and knees and carry the momentum into the press: never press from the bottom, never hyperextend.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Squat to Overhead Press (dumbbells), CrossFit Essentials: The Thruster
Issues:
- Both bodies, end: the end still is the bottom of the squat with the dumbbells still racked on the shoulders. The overhead press finish is never shown, so the pair reads as a dumbbell front squat. Add the overhead lockout as the end or a middle still (ACE, CrossFit)
- Both bodies, start: feet look close together. Set them about shoulder width, toes slightly out (CrossFit)
Notes: Squat depth (hips at or below the knees), upright trunk, elbows in front and tinted quads, glutes and shoulders are all right. Becomes PASS once the press is shown.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `thruster-db`. Bodies: male and female.
Evidence: three written guides (Coach, Experience Life and BarBend, read on 18 December 2026). StrengthLog and Sweat returned 404, Fitbod and MasterClass 403, and Men’s Health could not be fetched. A web search turned up the other guides.

### Positions

- **Rack (start and end):** standing tall, a dumbbell in each hand at the shoulders, palms facing (Coach), feet about hip to shoulder width (Experience Life: about hip width), heels down throughout (Experience Life).
- **Bottom:** a squat until the hips are level with or below the knees (Coach; Experience Life: parallel or below), chest up, spine neutral (Experience Life), the dumbbells still at the shoulders.
- **Drive and press:** one movement, not a front squat then a press (Coach): the legs and hips drive up and, as they straighten, the arms press the dumbbells straight overhead (BarBend, Coach).
- **Top:** arms, hips and knees fully extended (Experience Life), the dumbbells over the shoulders (Coach: locked out over the shoulder and hip, not forward).
- **Lower:** the dumbbells come back to the shoulders under control and the next squat follows straight on (Experience Life).

### Bar or hand path

The dumbbells ride at the shoulders through the squat, then travel up in front of the face to straight arms over the shoulders. Palms face each other the whole way.

### Tempo

1.4 s down, 0.15 s at the bottom, 0.8 s driving up with the press starting halfway, 0.5 s finishing the press, 0.3 s at the top, 1.0 s lowering to the shoulders. Loop 4.15 s. No source gives numbers; Experience Life says fluid, with no lingering at the bottom or top.

### Breathing cue points

In on the way down, out standing up and pressing (Experience Life).

### Common faults the clip avoids

- Pressing forward (Coach): the dumbbells finish within 6 cm of over the shoulder joints.
- Not squatting low enough (Coach): the hips go below the knees.
- A separate squat and press (Coach): the press starts while the knees are still bent.
- Slumping or overarching (Experience Life): the trunk stays within 45 degrees of upright.

### On these characters

- **The squat is the goblet squat’s.** Same stance (feet a little inside shoulder width, toes out 15 degrees), depth and balance. Coach gives no stance; Experience Life says about hip width.
- **Arms at the top 7 degrees short of straight.** Any straighter and the elbows jump as they start to bend. Each arm is set on its own, as the shoulders are not a mirror pair.
- **Rack position.** The handles sit 13 to 14 cm in front of the shoulder joints and 10 to 11 cm above them, as close as leaves the dumbbells clear of the chest and shoulders.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Hips level with or below the knees at the bottom (° the thighs sit above level) | -6.4 | -5.3 | -15 to 2 at bottom |
| Knee flexion at the bottom | 125 | 126 to 126 | peak 115 to 140 |
| Chest up: trunk lean never past 45° | 3.0 to 25 | 3.2 to 24 | -5 to 45, every frame |
| Weight over the feet: shoulders in front of the midfoot (cm) | -5.7 to 1.5 | -3.7 to 1.6 | -6 to 10, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees track over the toes while they are bent 30° or more (° from the foot line, seen from above) | 0.0 to 1.3 | 0.0 to 5.0 | 0 to 12, every frame |
| Feet hip to shoulder width apart (ankle width / shoulder joint width) | 0.9 to 0.9 | 0.8 to 0.8 | 0.7 to 1.3, every frame |
| Dumbbells at the shoulders in the rack (cm, wrist above the shoulder joint) | 2.7 to 2.7 | 1.5 to 1.5 | -5 to 15 at rack |
| Arms straight overhead at the top: elbow | 7.0 to 7.0 | 7.0 to 7.0 | 0 to 10 at top |
| Dumbbells over the shoulders at the top (cm, wrist in front of the shoulder joint) | -0.7 to -0.6 | -0.7 to -0.7 | -6 to 6 at top |
| Hips and knees fully extended at the top: knee | 4.8 to 4.8 | 4.8 | 0 to 8 at top |
| One movement: the press starts before the legs are straight (knee when the dumbbells start up) | 26 | 24 | 8 to 60 |
| Hands closed on the dumbbells (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | 0 to 1.0, every frame |
| Dumbbells clear the body (cm) | 1.8 to 35 | 2.0 to 27 | 0.5 to 999, every frame |
| Dumbbells clear each other (cm) | 33 to 39 | 24 to 30 | 0.5 to 999, every frame |
| Head in line with the spine (° between head and trunk) | 1.2 to 13 | 0.1 to 11 | 0 to 25, every frame |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 360°/s (upperarm_twist_01_l, frame 69) | 365°/s (upperarm_twist_01_l, frame 68) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Coach. How to do the thruster (dumbbell section). [coachweb.com/full-body-exercises/6500/how-to-do-the-thruster](https://www.coachweb.com/full-body-exercises/6500/how-to-do-the-thruster). Read 18 December 2026.
- Experience Life (Life Time). How to do the thruster. [experiencelife.lifetime.life/article/how-to-do-the-thruster](https://experiencelife.lifetime.life/article/how-to-do-the-thruster/). Read 18 December 2026.
- BarBend. Dumbbell thruster. [barbend.com/dumbbell-thruster](https://barbend.com/dumbbell-thruster/). Read 18 December 2026.
