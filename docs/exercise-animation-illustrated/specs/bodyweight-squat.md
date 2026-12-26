# Bodyweight squat

## Sources
- [Bodyweight Squat, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/): feet slightly wider than hip width, toes slightly out, brace, chest up, hips back and down with hips and knees hinging together, lower until the thighs are parallel or nearly, or until the heels lift or the back rounds; at the bottom the shin and torso are roughly parallel, knees over the second toe, feet flat.
- [Prisoner Squat, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/prisoner-squat): feet about hip width, torso upright, chest lifted, thighs roughly parallel, knees not caving in, drive through the heels; faults: valgus knees, excessive forward lean, shallow depth. Primary: quadriceps and glutes.
- [Exercise Technique module 3.0 to 3.3 (TSAC), NSCA](https://www.nsca.com/contentassets/24f7e187e9aa4a588439c9612231c7fd/tsac-module-3.0--3.3.pdf): squat key points: neutral spine, descend until the thighs reach parallel; errors: rounded or arched back, knee varus or valgus, heels rising.
- [Relationship among the COM motion, the lower extremity and the trunk during the squat, Kasahara et al., J Hum Kinet 2024 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11307177/): parallel bodyweight squat, feet shoulder width, heels down: knee flexion ROM 107 +/- 11, hip flexion 83 +/- 6, ankle dorsiflexion 33 +/- 6, trunk inclination 35 +/- 12 degrees.
- [How are squat timing and kinematics related to squat depth, Zawadka et al., J Sports Sci Med 2020 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7429430): maximal-depth bodyweight squat, feet shoulder width, arms forward parallel to the floor: knee ROM about 119 to 125, hip about 99, ankle about 30 degrees.

## Where sources disagree
- Stance: hip width (NASM), slightly wider than hip width (ACE), shoulder width (both studies). Chosen: about shoulder width, toes turned out slightly.
- Arms: by the sides (ACE), behind the head (NASM prisoner), forward (Zawadka). Chosen: arms reaching forward at the bottom as a counterbalance (most common for bodyweight squats); arms at the sides at the start.
- Depth: parallel (ACE, NASM, NSCA) versus maximal (Zawadka). Chosen: thighs at or just below parallel.

## Start position
- Standing tall: knees and hips 170 to 180, trunk within 5 of vertical, neutral spine, head level, weight over midfoot.

## End position
- Thighs about parallel, knee 60 to 100, hip 45 to 95.
- Trunk leaning forward 20 to 50, roughly parallel to the shin (ankle 20 to 45).
- Heels flat, knees tracking over the second toe, neutral spine, chest up, eyes forward.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5: depth, trunk-shin parallel, heel contact and neutral spine are all sagittal. (A three-quarter view would show knee tracking but blurs the angles.)

## Common faults
- Heels lifting, knees caving in, rounding the lower back ("butt wink") or over-arching.
- Excessive forward lean (trunk much steeper than the shin), chest collapsing.
- Shallow depth (knee above 100).

## Primary muscles
quadriceps, glutes

## Confidence
High.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Depth, trunk-to-shin parallel, heel contact and spine position are sagittal."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 62, "elevation": 8, "why": "The front of the thighs leads, and depth and trunk angle still read."},
  "symmetric": true,
  "middle": false,
  "muscles": ["quadriceps", "glutes"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "ankle": [-3, 5], "spine": "neutral"},
  "end": {"knee": [60, 100], "hip": [45, 95], "trunk": [20, 50], "ankle": [20, 45], "spine": "neutral"},
  "confidence": "high",
  "coach_to_check": []
}
```

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Bodyweight Squat (Exercise Library), NASM Prisoner Squat (Exercise Library)
Issues:
- Both bodies, end still: hands rest on the shins. Show arms reaching forward for balance or hands clasped at the chest, not pushing on the legs (ACE Bodyweight Squat, NASM Prisoner Squat)
Notes: Thighs parallel or just below, heels flat, torso and shin roughly parallel, neutral head and glute and quad tint all match ACE. Foot turn-out cannot be judged from the side.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `bodyweight-squat`. Bodies: male and female.
Evidence: written guidance (ACE) and a review of squat mechanics (Schoenfeld 2010, abstract only read for this spec).

### Positions

- **Start:** standing tall, feet a little wider than the hips, toes turned out slightly, arms by the sides with the palms in, chest up.
- **Descent:** hips go back and down as the knees bend. Knees track over the second toe, heels stay down, back flat.
- **Bottom:** thighs level with the floor or nearly. Seen from the side, shins and trunk are roughly parallel.
- **Ascent:** push through the heels. Hips and chest rise together to standing.

### Bar or hand path

No bar. The shoulders stay over the feet all the way. The hands hang under the shoulders and pass outside the knees.

### Tempo

2.0 s down, 0.3 s at the bottom, 1.3 s up, 0.5 s standing. Loop 4.1 s. Every move eases in and out. Lowering is never faster than lifting. ACE gives no tempo: this one is the back squat’s.

### Breathing cue points

- In on the way down (frame 0 to 2.0 s).
- Out on the way up (2.3 to 3.6 s).

This is ACE’s instruction for this exercise.

### Common faults the clip avoids

- Heels lifting.
- Knees caving in, or ankles rolling in or out.
- The back rounding or the chest folding forward.
- Feet shifting.

### On these characters

- ACE describes the arms only at the start (by the sides). Here they hang straight down under the shoulders throughout and move 3 to 5 cm outwards on the way down so the hands pass outside the knees. Many coaches teach reaching the arms forward as a counterweight: for the coach to decide.
- The thighs stop 5° above level, which is ACE’s “nearly parallel”. The clip does not go below parallel.
- At the bottom the shins lean 30° and the trunk 26° (her) to 28° (him).
- Standing, the whole body leans 4° forward from the ankles so the shoulders sit over the foot. Even so his shoulders are 5.8 cm behind the midfoot when he stands, close to the 6 cm the balance rule allows.
- His legs are not the same length, so standing his right knee is 4° off straight and his left 2°.
- The knees move onto the line of the feet smoothly as the legs leave straight. An earlier build let them step 2 cm sideways in one frame there; the “no joint jumps” rule now covers it.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Thighs level or nearly at the bottom (° above level) | 4.7 | 4.7 | -5 to 15 at bottom |
| Knee flexion at the bottom | 115 | 115 to 115 | peak 100 to 125 |
| Shins and trunk roughly parallel at the bottom (° between them, side view) | 1.6 | 2.7 | 0 to 12 at bottom |
| Trunk lean never past 50° | 3.0 to 28 | 3.2 to 26 | -5 to 50, every frame |
| Weight over the feet: shoulders in front of the midfoot (cm) | -5.6 to 1.4 | -4.6 to 1.7 | -6 to 10, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees track over the toes (° between knee line and foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 12, every frame |
| Knees do not cave in at the bottom (cm the knee sits outside the ankle) | 3.5 | 3.2 | 0 to 15 at bottom |
| Feet a little wider than the hips (ankle width / hip width) | 1.5 to 1.5 | 1.5 to 1.5 | 1.2 to 1.8, every frame |
| Standing tall at the top: knee | 1.8 | 1.9 | -5 to 5 at top |
| Head in line with the spine (° between head and trunk) | 1.2 to 15 | 0.1 to 13 | 0 to 25, every frame |
| Hands clear the legs (cm) | 1.5 to 7.9 | 1.5 to 6.3 | 1.0 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 121°/s (thigh_l, frame 99) | 120°/s (thigh_l, frame 89) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: bodyweight squat. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/). Read 17 December 2026.
- Schoenfeld BJ. Squatting kinematics and kinetics and their application to exercise performance. *J Strength Cond Res* 2010;24(12):3497-3506. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20182386/), [doi:10.1519/JSC.0b013e3181bac2d7](https://doi.org/10.1519/JSC.0b013e3181bac2d7). A review of the loaded squat: only the abstract was read for this spec, and the numbers here are ACE’s.
