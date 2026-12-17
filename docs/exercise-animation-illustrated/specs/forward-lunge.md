# Forward lunge (bodyweight)

Status: **needs coach review**. Clip id: `forward-lunge`. Bodies: male and female.
Evidence: measured angles (Comfort 2015) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/lunge.md`.

## Positions

- **Start:** standing tall, feet hip width apart, arms by the sides.
- **Step:** one long step forward (0.80 m for him, 0.73 m for her), landing heel first, then the whole foot.
- **Descent:** both knees bend. The trunk stays upright. The back heel lifts and the back knee drops towards the floor.
- **Bottom:** front thigh about level, front shin a little forward of upright, back knee just off the floor.
- **Ascent and return:** push back off the front foot to standing, feet together.

## Bar or hand path

The hips travel forward and down, then back and up. The front knee stays over the foot.

## Tempo

0.8 s step, 1.0 s down, 0.2 s at the bottom, 0.8 s up, 0.8 s step back, 0.45 s standing. Loop 4.0 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- In as the step lands and the hips lower (0.8 to 1.8 s).
- Out on the push back (from 2.0 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Front knee collapsing inwards.
- Front heel lifting.
- Trunk folding forward.
- A short step that sends the knee far past the toes.
- Back knee hitting the floor.

## On these characters

Only the left leg steps. The clip does not alternate sides. The hands hang by the sides, with no weights.

## Checks and what the clips measure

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

## Sources

- Comfort P, Jones PA, Smith LC, Herrington L. Joint kinetics and kinematics during common lower limb rehabilitation exercises. *J Athl Train* 2015;50(10):1011-1018. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC4641539/), doi:10.4085/1062-6050-50.9.05
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, forward step lunge. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
