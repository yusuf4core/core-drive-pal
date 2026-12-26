# Reverse lunge (dumbbell)

## Sources
- [Reverse Lunge, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/319/reverse-lunge): feet hip width, step back slowly, push back into the front hip and lower the back knee towards the floor, chest lifted, front knee stays over the front foot, press through the front foot to return.
- [5 Lunge Variations for Leaner Legs, ACE](https://www.acefitness.org/resources/everyone/blog/6971/5-lunge-variations-for-leaner-legs/): step back and lower the back knee towards the floor until both knees are at about 90 degrees; core engaged, torso tall.
- [Kinetic comparison of single-leg squat, forward lunge and reverse lunge, J Athl Train 2015 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4641539/): reverse lunge as deep as possible, front leg peak hip flexion 99 plus or minus 7 degrees and peak knee flexion about 115 degrees; reverse lunge has lower knee demand than the forward lunge.
- [Reverse Lunge with Rotation, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/360/reverse-lunge-with-rotation): dumbbell version of the step back, back straight, rear knee almost to the ground.

Note: ExRx could not be loaded (403).

## Where sources disagree
- Depth: ACE says both knees at about 90 degrees with the back knee near the floor; the J Athl Train study lunged as deep as possible (front knee inside angle about 65). Chosen: front knee about 90 degrees, accept 70 to 105.
- Trunk: ACE barbell version says "push back into your hip" (small forward lean) and "chest lifted"; the blog says torso tall. Chosen: upright to about 20 degrees forward lean.
- Stance: feet together (ACE blog) versus hip width (ACE library). Chosen: hip width, and the step back keeps that width (no tightrope).

## Start position
Standing tall, feet hip width, knees and hips straight, trunk vertical. A dumbbell in each hand, arms hanging by the sides, palms in, dumbbells beside the thighs over the midfoot. Shoulders down, head neutral, eyes forward.

## End position
One foot has stepped straight back (about two foot lengths), landing on the ball of the foot, still hip width from the front foot. Front (working) leg: whole foot flat, knee about 90 degrees over the middle of the foot, shin near vertical, thigh about level with the floor. Rear leg: knee just above the floor directly under or slightly behind the hip, rear knee about 80 to 110 degrees, rear thigh near vertical. Trunk upright or a slight forward lean, spine neutral, chest up. Dumbbells hang straight down by the sides. Numbers below are for the front leg.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. Front knee angle, shin angle, rear knee depth and trunk lean are all sagittal. Put the camera on the side of the front (working) leg so it is not hidden.

## Common faults
- Step too short (front knee shoots far past the toes, heel lifts) or too long (front shin slants back, rear hip stays extended).
- Rear knee slamming the floor.
- Trunk folding forward or leaning back.
- Front knee caving inwards.
- Feet in one line (tightrope) causing wobble.
- Shoulders rounded or shrugged under the dumbbells.

## Primary muscles
Quadriceps, glutes.

## Confidence
High for cues and the 90/90 bottom. Medium for trunk and ankle ranges.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Front knee angle, shin angle, rear knee depth and trunk lean are sagittal; camera on the working-leg side."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 65, "elevation": 8, "why": "The same view as the bodyweight one: the front leg’s thigh and hip lead, and both knees show."},
  "figure_frames": {"middle": 14},
  "symmetric": false,
  "middle": false,
  "muscles": ["quadriceps", "glutes"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "load_fwd_cm": [-5, 5]},
  "end": {"knee": [70, 105], "hip": [75, 115], "trunk": [0, 25], "ankle": [0, 30], "spine": "neutral", "knee_other": [70, 110], "advisory": ["knee_other"]},
  "confidence": "high",
  "coach_to_check": ["end trunk [0, 20] and front ankle [0, 25]: not measured in a source", "rear knee about 80 to 110 (no checker key, describe in the pose)"],
  "sides": {"leg": "l"},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 56, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- The left leg is the front leg: leg ranges are for the left.

## Coach review, 21 December 2026 (page 56, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Trunk 0 to 25, shin 0 to 30 and rear knee about 70 to 110 are descriptive.
- A step-back marker or transition; dumbbells close to the sides; upright controlled torso, front foot flat.
- Natural forward knee travel over the toes and variable depth are fine.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Reverse Lunge, PMC Kinetic comparison of single-leg squat, forward lunge and reverse lunge
Issues:
- Both bodies, end: the rear shin lies almost flat along the floor, like a kneeling position. The rear foot should be on the ball of the foot with the heel up and the shin angled up from the knee (ACE)
- Both bodies, end: the rear knee is very low and the stance very long. Shorten the step slightly so the front knee stays near 90 degrees over the ankle (PMC, about 115 degrees peak knee flexion)
Notes: Upright trunk, front heel down, front thigh about level, dumbbells at the sides, glutes and quads tinted. The start is correct.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `reverse-lunge`. Bodies: male and female.
Evidence: three written guides (Sweat, Coach and BarBend, read on 18 December 2026). BarBend’s page is the barbell version; it is used only for the step length and the trunk. StrengthLog and PureGym returned 404.

### Positions

- **Standing (start):** tall, feet about hip width, a dumbbell in each hand (Sweat) hanging by the sides.
- **Step:** the right foot takes a big step straight back (Sweat, Coach), in its own lane, hip to shoulder width from the front foot (Coach), landing on its ball.
- **Bottom:** both knees bent to about a right angle (Sweat; Coach: the front knee a little past it), the back knee just off the floor (Sweat) and in line with or behind the front heel (BarBend), the front knee over the ankle (Sweat), the trunk upright (Coach, BarBend; a slight lean allowed).
- **Return:** push through the front foot (Coach, BarBend) and step the back foot forward to standing (Sweat).

### Bar or hand path

The dumbbells hang straight down from the shoulders all the way, moving only with the body.

### Tempo

1.1 s step, 1.3 s down, 0.4 s at the bottom, 1.0 s up, 1.1 s step in, 0.5 s standing. Loop 5.4 s. Coach: lower the back knee slowly. Neither gives numbers.

### Breathing cue points

Breathe in stepping back and lowering, out driving up (Sweat, Coach).

### Common faults the clip avoids

- Too short a step (Coach): the back knee comes down in line with or behind the front heel.
- Weight on the back foot (Coach): the front foot carries the body, the back foot on its ball.
- Front knee caving (Sweat search results): the knee stays over the foot.

### On these characters

- **Built from the curtsy lunge:** the same step, landing and depth search, with the back foot in its own lane instead of crossing, and a near-upright front shin (8 degrees forward) so the knee stays over the ankle.
- **Front knee 102 to 108 degrees bent** at the bottom: a little past a right angle, which is what brings the back knee down to 14 to 15 cm (the knee joint) with the step this length. Coach asks for slightly past 90.
- **Right leg steps back only.** Sweat alternates; one side loops cleanly.
- **Smaller WebPs.** At 5.4 s this is a long loop: the opaque WebPs fit the size limit at 360 px.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Front knee bent to about a right angle at the bottom | 108 | 102 | peak 80 to 115 |
| Back knee bent to about a right angle at the bottom | 90 | 91 | peak 75 to 120 |
| Back knee just off the floor at the bottom (cm) | 7.7 | 9.7 | 1 to 12 at bottom |
| Back knee in line with or behind the front heel at the bottom (cm behind the front ankle) | 31 | 27 | -2 to 999 at bottom |
| Back foot in its own lane (cm between the ankles, side to side) | 20 | 18 | 12 to 40 at bottom |
| Front knee over the ankle at the bottom (cm, + ahead of the ankle) | 5.7 | 5.2 | -5 to 12 at bottom |
| Trunk upright, at most a slight lean | 1.0 to 6.0 | 1.2 to 6.2 | -2 to 15, every frame |
| Front knee over the foot at the bottom (° from the foot line, seen from above) | 9.5 | 8.5 | 0 to 15 at bottom |
| Front foot stays planted: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.3 to 0.3 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 3.1 to 4.4 | 1.5 to 4.0 | 0.5 to 999, every frame |
| Dumbbells clear the floor (cm) | 32 to 75 | 32 to 68 | 1.0 to 999, every frame |
| Standing tall between reps: knee | 3.0 to 3.0 | 3.0 | 0 to 8 at stand |
| Feet together again between reps (cm between the ankles, front to back) | 0.0 | 0.0 | 0 to 2 at stand |
| Lowering is slower than lifting | 1.3 s down, 1.0 s up | 1.3 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 242°/s (calf_r, frame 134) | 244°/s (calf_r, frame 134) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Sweat. Dumbbell reverse lunge. [sweat.com/exercises/dumbbell-reverse-lunge](https://sweat.com/exercises/dumbbell-reverse-lunge). Read 18 December 2026.
- Coach. How to do the reverse lunge. [coachweb.com/leg-exercises/2336/how-to-do-the-reverse-lunge](https://www.coachweb.com/leg-exercises/2336/how-to-do-the-reverse-lunge). Updated 8 February 2024, read 18 December 2026.
- BarBend. Reverse lunge. [barbend.com/reverse-lunge](https://barbend.com/reverse-lunge/). Updated 9 August 2023, read 18 December 2026.
