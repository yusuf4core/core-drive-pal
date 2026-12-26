# Bodyweight reverse lunge

Clip `bw-reverse-lunge` (22 December 2026). It replaces the `forward-lunge` clip, which the app showed as the bodyweight reverse lunge although its front foot stepped forward and its rear heel lifted. The third-pass review (page 16) saw the front foot travel, and the world-space contact checks measured it: 74 cm forward. The new clip is built from the dumbbell reverse lunge's legs (`reverse-lunge`), with the arms hanging free: the left foot stays planted and the right foot steps straight back onto its ball. This file researches the reverse lunge (step back). The end pose of a reverse lunge and a forward lunge is similar; the difference is that the rear foot moves and the front foot stays put, and the trunk tends to stay more upright with weight on the front heel.

## Sources
- [Reverse Lunge, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/319/reverse-lunge/): step back, feet about hip width apart, push back into the front hip, lower the rear knee towards the floor with the chest lifted, press through the front foot to return.
- [Reverse Lunge with Rotation, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/360/reverse-lunge-with-rotation/): back straight, lower until the rear knee is almost on the ground, torso tall at the bottom.
- [Squat Alternatives, NASM blog](https://www.nasm.org/resource-center/blog/squat-alternatives): stand tall, feet hip width, step one foot back keeping the weight in the front leg, push through the front mid-foot to stand; quads, glutes and groin worked.
- [Comfort et al. 2015, Joint kinetics and kinematics during common lower limb rehabilitation exercises, J Athl Train, PMC4641539](https://pmc.ncbi.nlm.nih.gov/articles/PMC4641539): reverse lunge to full depth, front leg peak knee flexion 114.9 plus or minus 7.9 degrees and hip flexion 99.3 plus or minus 6.7 degrees (0 = standing); forward lunge similar angles but higher hip moments.

## Where sources disagree
- Depth: ACE says rear knee almost to the floor; Comfort measured maximal depth (front knee about 115 degrees of flexion, inside angle about 65). Common coaching is "both knees about 90 degrees". Chosen: front knee inside angle 60 to 105, rear knee just above the floor.
- Trunk: ACE and NASM keep the chest up and tall; a small forward lean is normal and loads the glutes more. Chosen: trunk 0 to 25 degrees forward.
- The Comfort table and text disagree on knee values (table about 62 to 67 degrees); the text values agree with coaching depth, so they are used.

## Start position
Standing tall, feet hip width, weight even, arms by the sides or hands on hips. Knees and hips straight, trunk vertical, neutral spine, eyes forward.

## End position
One foot stepped back about a long stride, on the ball of the foot; feet stay hip width apart (not on a tightrope). Front foot flat, front shin near vertical to slightly forward, front knee over the mid-foot and in line with the toes. Front knee about 90 degrees (60 to 105 inside angle), rear knee bent about 90 degrees and just above the floor, rear thigh near vertical. Most weight on the front leg. Trunk upright or slightly forward, neutral spine, head in line.

## Middle position (if needed)
Not needed.

## Camera
Side view, near eye level: azimuth 90, elevation 5. Knee angles, shin angle, stride length and trunk lean are all sagittal. Slight rotation towards the front leg side keeps both legs visible if they overlap.

## Common faults
- Front knee caving inwards or travelling far past the toes with the heel lifting.
- Rear knee slamming into the floor, or a shallow lunge.
- Trunk collapsed forward or leaning back.
- Feet in one line (narrow base) causing a wobble.
- Too short a step (front heel lifts) or too long (rear hip extended, rear knee straight).

## Primary muscles
quadriceps, glutes

## Confidence
Medium to high. Depth, knee and hip numbers come from Comfort et al. and match coaching. Ankle and trunk ranges are coaching estimates.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Front and rear knee angles, shin angle, stride length and trunk lean are all sagittal."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 65, "elevation": 8, "why": "The front leg’s thigh and hip lead, and both knees show."},
  "symmetric": false,
  "middle": "The right foot stepping back, the left foot planted",
  "muscles": ["quadriceps", "glutes"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral"},
  "end": {"knee": [60, 105], "hip": [70, 115], "trunk": [0, 25], "ankle": [0, 30], "spine": "neutral", "knee_other": [70, 110], "advisory": ["ankle", "hip", "knee", "knee_other", "trunk"]},
  "confidence": "medium",
  "coach_to_check": ["end knee, hip and ankle values are for the FRONT (working) leg; rear knee should be about 70 to 110 with the knee just above the floor", "front ankle (shin) range", "trunk lean upper limit of 25"],
  "sides": {"leg": "l"},
  "frames": {"middle": 14},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 46, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"},
  "coach_review_dec22": {"date": "22 December 2026", "file": "4Core_Exercise_Correction_Review_22_December_2026.pdf", "page": 16, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- The left leg is the front leg: leg ranges are for the left.

## Coach review, 21 December 2026 (page 46, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Reverse lunge (the display title): the rear leg steps back, shown by a middle still.
- Front knee about 60 to 105, hip 70 to 115, shin 0 to 30, lean about 0 to 25 and rear knee about 70 to 110 are descriptive.
- Front foot flat; the rear knee near the floor if comfortable, no forced depth.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Reverse Lunge and Reverse Lunge with Rotation (both ACE Exercise Library)
Issues: none
Notes: Coach's points met: the front foot stays on the same spot in all three stills, the other foot lifts and travels back, and the ball of the rear foot is on the floor at the end. Rear knee is just off the floor, trunk tall, front shin near vertical. It now reads as a reverse lunge. The NASM page could not be opened.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `forward-lunge`. Bodies: male and female.
Evidence: measured angles (Comfort 2015) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/lunge.md`.

### Positions

- **Start:** standing tall, feet hip width apart, arms by the sides.
- **Step:** one long step forward (0.80 m for him, 0.73 m for her), landing heel first, then the whole foot.
- **Descent:** both knees bend. The trunk stays upright. The back heel lifts and the back knee drops towards the floor.
- **Bottom:** front thigh about level, front shin a little forward of upright, back knee just off the floor.
- **Ascent and return:** push back off the front foot to standing, feet together.

### Bar or hand path

The hips travel forward and down, then back and up. The front knee stays over the foot.

### Tempo

0.8 s step, 1.0 s down, 0.2 s at the bottom, 0.8 s up, 0.8 s step back, 0.45 s standing. Loop 4.0 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- In as the step lands and the hips lower (0.8 to 1.8 s).
- Out on the push back (from 2.0 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Front knee collapsing inwards.
- Front heel lifting.
- Trunk folding forward.
- A short step that sends the knee far past the toes.
- Back knee hitting the floor.

### On these characters

Only the left leg steps. The clip does not alternate sides. The hands hang by the sides, with no weights.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 18 of 18 pass, female: 18 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Front knee flexion at the bottom (Comfort 2015: 117 ± 6) | 122 | 122 | peak 105 to 125 |
| Front hip flexion at the bottom (Comfort 2015: 93 ± 7) | 99 | 99 | peak 75 to 105 |
| Front ankle dorsiflexion at the bottom (Comfort 2015: 25 ± 4) | 29 | 29 | peak 16 to 33 |
| Trunk upright | 1.0 to 6.0 | 1.2 to 6.2 | -2 to 15, every frame |
| Back knee just off the floor at the bottom (cm) | 7.9 | 6.7 | 1 to 10 at bottom |
| Front knee no more than 6 cm past the toes at the bottom (cm) | -0.4 | -0.2 | -99 to 6 at bottom |
| Front knee over the foot at the bottom (° from the foot line, seen from above) | 4.9 | 4.8 | 0 to 12 at bottom |
| Front foot flat and planted from landing to push-off: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Back foot pivots on its ball: ball drift (cm) | 0.0 | 0.0 | at most 1.0 |
| Standing tall between reps: knee | 3.0 to 3.0 | 3.0 | 0 to 8 at stand |
| Feet together again between reps (cm between the ankles, front to back) | 0.0 | 0.0 | 0 to 2 at stand |
| Lowering is slower than lifting | 1.0 s down, 0.8 s up | 1.0 s down, 0.8 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 307°/s (calf_l, frame 24) | 305°/s (calf_l, frame 24) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Comfort P, Jones PA, Smith LC, Herrington L. Joint kinetics and kinematics during common lower limb rehabilitation exercises. *J Athl Train* 2015;50(10):1011-1018. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC4641539/), doi:10.4085/1062-6050-50.9.05
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, forward step lunge. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
