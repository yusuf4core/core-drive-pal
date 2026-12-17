# Barbell row (bent over)

Status: **needs coach review**. Clip id: `barbell-row`. Bodies: male and female.
Evidence: written guidance (ACE, NSCA). Fenwick 2009 measured spine motion and load, which supports the still trunk, and gives no limb angles.
Builds on the 2D spec `docs/exercise-animation-pilot/specs/barbell-row.md`.

## Positions

- **Start:** hinged forward with the trunk a little above parallel, knees soft, back flat, bar hanging at arm’s length, overhand grip a little wider than the shoulders.
- **Pull:** the bar comes to the upper abdomen, elbows travelling back past the trunk.
- **Top:** bar against the body, shoulder blades squeezed.
- **Lower:** back to long arms. The trunk does not move.

## Bar or hand path

From under the shoulders up and back to the upper abdomen (56% of the way from hip to shoulder). It stays within 5 cm of the midfoot.

## Tempo

0.9 s up, 0.3 s squeeze, 1.4 s down, 0.4 s at the bottom. Loop 3.0 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- Out on the pull (frame 0 to 0.9 s).
- In on the way down (1.2 to 2.6 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Standing up as the bar rises.
- Rounding the back.
- Short reps that stop before the body.
- Shrugging the bar up with the arms only.

## On these characters

The trunk is 63° from upright (27° above parallel), at the upright end of the rule, so the bar stays near the midfoot with these arm lengths.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Trunk a little above parallel | 63 to 63 | 63 to 63 | 60 to 80, every frame |
| Trunk does not move | 0.0 | 0.1 | at most 3 |
| Knees soft | 33 to 33 | 33 to 33 | 15 to 35, every frame |
| Arms straight at the bottom: elbow | 6.0 to 6.0 | 5.9 to 6.0 | 0 to 12 at bottom |
| Bar touches the torso at the top (cm gap) | 1.3 | 1.3 | 0 to 3 at top |
| Elbows bend past a right angle at the top | 129 to 130 | 133 to 134 | peak 95 to 150 |
| Bar near the midfoot (cm, + is forward) | 4.4 to 5.0 | 4.2 to 5.0 | -18 to 6, every frame |
| Bar clears the legs (cm) | 4.3 to 9.5 | 4.8 to 12 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the trunk (° between them) | 25 to 25 | 23 to 23 | 0 to 30, every frame |
| Knees over the toes (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Grip a little wider than the shoulders (grip width / shoulder width) | 1.3 to 1.3 | 1.3 to 1.3 | 1.1 to 1.6, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.4 s down, 0.9 s up | 1.4 s down, 0.9 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 142°/s (upperarm_twist_01_r, frame 13) | 153°/s (upperarm_twist_01_r, frame 13) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- ACE Exercise Library: bent-over row. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/)
- Fenwick CMJ, Brown SHM, McGill SM. Comparison of different rowing exercises: trunk muscle activation and lumbar spine motion, load, and stiffness. *J Strength Cond Res* 2009;23(2):350-358. [PubMed](https://pubmed.ncbi.nlm.nih.gov/19197209/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, bent-over row. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
