# Conventional deadlift (barbell)

Status: **needs coach review**. Clip id: `deadlift`. Bodies: male and female.
Evidence: written guidance (ACE) and measured stance and grip in competition lifters (Escamilla 2000, abstract only).

## Positions

- **Start:** bar on the floor over the middle of the feet, shins almost touching it. Feet about hip to shoulder width apart, toes turned out a little. Hips back, chest lifted, back flat, arms straight, hands just outside the legs.
- **Lift:** the feet press into the floor. Hips and shoulders rise together until the bar passes the knees, then the hips come through.
- **Top:** standing tall, legs straight, shoulders back. No lean back.
- **Lower:** hips go back first with a flat back, then the knees bend once the bar has passed them. The plates come to rest on the floor.

## Bar or hand path

Close to the legs all the way, and close to vertical. Over the midfoot on the floor. At the top it rests against the thighs.

## Tempo

1.5 s up, 0.5 s standing, 2.0 s down, 0.5 s on the floor. Loop 4.5 s. Every move eases in and out. Lowering is never faster than lifting. ACE gives no tempo: this one is mine.

## Breathing cue points

- In and brace on the floor, before the bar moves.
- Out as the hips come through (from about 1.0 s).
- In at the top, before lowering.

ACE gives no breathing cue for this exercise. These follow the general rule in the NSCA text (brace, and breathe out through the hardest part), taken from the 2D specs and not re-read for this one.

## Common faults the clip avoids

- Rounding the back.
- Hips shooting up first, so the lift turns into a stiff-legged pull.
- Bar drifting away from the legs.
- Leaning back at the top.
- Bending the arms.

## On these characters

- **Short arms change the start.** These arms are short for the bodies (as the sheets draw them), so reaching a bar 22.5 cm off the floor takes a flatter back and a deeper knee bend than on a real lifter: trunk 65° (her) to 70° (him) from upright, knees bent 82°, hips only 5 to 6 cm above the knees. A coach may read this as hips too low or back too flat. It is the best these proportions allow with the shoulders no more than 7 cm in front of the bar.
- **Shins nearly upright on the floor** (3°). On these bodies the ankle joint sits far forward in the foot, so a bar over the midfoot is already at the shin.
- **Grip.** ACE describes a mixed grip (one palm up, one down). The clip uses both palms down, the usual teaching grip. Escamilla’s lifters held the bar 55 ± 10 cm apart: here 57 cm (her) and 61 cm (him), as wide as the legs and shorts need.
- **Stance.** 32 cm between the ankles on the 1.80 m body (scaled for hers), feet turned out 14°: Escamilla’s averages for conventional lifters. ACE says about shoulder width.
- **Shoulder blades** slide 8° forward round the ribs while the trunk leans, as loaded arms hang long. That is my choice, to give the arms reach.
- **Lockout.** The bar rests 7 cm in front of the midfoot at the top, because the thighs and shorts are thick. The legs lean back 2° to keep that inside the 8 cm the Romanian deadlift’s rule allows.
- “Hips and shoulders rise together” and “shoulders over or just in front of the bar” are common coaching rules that I wrote from memory of the NSCA text. Neither ACE nor Escamilla’s abstract states them. Their limits (15°, 0 to 8 cm) are mine.
- The knees-over-toes rule counts only frames where the knees are bent 20° or more. With straight legs the measure has no meaning: the knee sits between hip and ankle, not on the line of the foot.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 26 of 26 pass, female: 26 of 26 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar stays over the midfoot (cm, + is forward) | -0.0 to 7.1 | 0.3 to 5.2 | -4 to 8, every frame |
| Bar over the midfoot on the floor (cm) | -0.0 | 0.3 | -2 to 2 at floor |
| Plates on the floor at the bottom (cm) | 0.2 | 0.0 | -0.2 to 0.5 at floor |
| Shins almost touching the bar on the floor (cm gap) | 1.1 | 0.8 | 0.2 to 4 at floor |
| Bar stays close to the legs (cm gap, cloth included) | 0.8 to 3.4 | 0.8 to 2.5 | 0.0 to 9, every frame |
| Shoulders over or just in front of the bar on the floor (cm in front) | 7.2 | 7.3 | 0 to 8 at floor |
| Hips above the knees on the floor (cm) | 5.0 | 5.8 | 5 to 45 at floor |
| Hips below the shoulders on the floor (cm) | 20 to 21 | 21 to 21 | 10 to 60 at floor |
| Hips and shoulders rise together until the bar passes the knees (° the trunk angle changes) | 8.0 | 7.1 | at most 15 |
| Arms straight: elbow | 4.5 to 4.6 | 4.6 to 4.7 | 0 to 6, every frame |
| Standing tall at the top: knee | 1.8 | 1.9 | -5 to 5 at top |
| Standing tall at the top, no lean back: trunk | 2.5 | 3.6 | -3 to 5 at top |
| Head in line with the spine (° between head and trunk) | 0.5 to 21 | 0.1 to 19 | 0 to 25, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees over the toes while they are bent 20° or more (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Hands outside the legs (cm between hand and the side of the leg) | 0.9 to 6.1 | 0.8 to 6.0 | 0.5 to 15, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Bar clears the body elsewhere (cm) | 0.8 to 3.4 | 0.8 to 2.5 | -0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.5 s up | 2.0 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 150°/s (clavicle_r, frame 32) | 151°/s (clavicle_l, frame 33) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- ACE Exercise Library: deadlift. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/6/deadlift/). Read 17 December 2026.
- Escamilla RF, Francisco AC, Fleisig GS, et al. A three-dimensional biomechanical analysis of sumo and conventional style deadlifts. *Med Sci Sports Exerc* 2000;32(7):1265-1275. [PubMed](https://pubmed.ncbi.nlm.nih.gov/10912892/), [doi:10.1097/00005768-200007000-00013](https://doi.org/10.1097/00005768-200007000-00013). Abstract read: stance, foot angle and grip width. Its joint angles are in the full text, which was not read.
