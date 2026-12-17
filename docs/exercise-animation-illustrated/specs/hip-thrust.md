# Hip thrust (barbell)

Status: **needs coach review**. Clip id: `hip-thrust`. Bodies: male and female.
Evidence: written technique (Contreras, Cronin and Schoenfeld 2011, read in full on 17 December 2026) and measured joint motion (Brazil 2021: hip range 75 ± 19°, knee 21 ± 7°, lift time 0.83 ± 0.15 s at 70% of maximum).

## Positions

- **Start:** upper back across a padded bench, just below the shoulder blades. Feet flat, about shoulder width apart. A padded bar in the crease of the hips, hands on the bar. Hips low.
- **Thrust:** the hips drive up. The back hinges over the edge of the bench without sliding along it.
- **Top:** trunk level with the floor, hips fully extended, knees at a right angle with the shins upright. Held for a count.
- **Lower:** under control to the start.

## Bar or hand path

The bar rises and falls with the hips, 36 cm in Brazil 2021. It stays in the hip crease.

## Tempo

1.0 s up, 0.6 s held at the top, 1.6 s down, 0.3 s at the bottom. Loop 3.5 s. Contreras gives a 1 count up, 1 count held and 1 count down. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- A big breath in and brace at the bottom, before the thrust (Contreras).
- Out at the top or on the way down.

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Arching the lower back instead of extending the hips.
- Feet too far away (shins sloping) or too close.
- Knees caving in.
- Sliding up and down the bench.
- Stopping short of level.

## On these characters

Contreras has the plates touch the floor between reps. In the clip the hips stop about 20 cm above the floor and the plates stay off it, which is the paper’s constant tension method. Head and neck stay in line with the spine, as the paper asks. Earlier in the night the clip tucked the chin by 22° and a rule required it. That rule had no source, so both were changed to match the paper.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Hips fully extended at the top: hip angle | 2.0 | 1.8 | -5 to 8 at top |
| Shoulders, hips and knees level at the top (° from level) | 2.7 to 2.7 | 0.7 to 1.0 | 0 to 10 at top |
| Shins upright at the top (° from vertical) | 1.9 | 1.9 | 0 to 10 at top |
| Knees near a right angle at the top | 96 to 96 | 94 to 94 | 80 to 100 at top |
| No arching past level: hip angle | 2.0 to 93 | 1.8 to 94 | -8 to 999, every frame |
| Hips lowered at the bottom: hip angle | 93 to 93 | 94 to 94 | 40 to 100 at bottom |
| Hips stay off the floor (cm) | 18 to 42 | 13 to 39 | 2 to 999, every frame |
| Upper back stays on the bench (cm) | -0.4 to -0.1 | -0.8 to -0.1 | -1.5 to 1.5, every frame |
| Bar pad stays on the hips (cm gap) | -0.7 to -0.1 | -0.7 to -0.1 | -1.5 to 1.0, every frame |
| Head in line with the spine (° between head and trunk) | 8.2 to 8.3 | 9.5 to 9.5 | 0 to 20, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees stay over the feet (cm outside the ankle; the shins are upright, so there is no line to compare) | -2.4 to 0.3 | -2.8 to 0.2 | -4 to 6, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.0 s up | 1.6 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 92°/s (upperarm_twist_01_r, frame 13) | 122°/s (thigh_twist_02_l, frame 18) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.7 (leg in barpad, frame 0) | 0.8 (trunk in bench_pad, frame 30) | at most 1.0 |
<!-- checks:end -->

## Sources

- Contreras B, Cronin J, Schoenfeld B. Barbell hip thrust. *Strength Cond J* 2011;33(5):58-61. [Author copy](https://www.lookgreatnaked.com/articles/barbell_hip_thrust.pdf)
- Brazil A, Needham L, Palmer JL, Bezodis IN. A comprehensive biomechanical analysis of the barbell hip thrust. *PLoS One* 2021;16(3):e0249307. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8006986/), doi:[10.1371/journal.pone.0249307](https://doi.org/10.1371/journal.pone.0249307)
