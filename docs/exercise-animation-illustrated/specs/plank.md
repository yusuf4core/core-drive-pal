# Plank (front, on the forearms)

Status: **needs coach review**. Clip id: `plank`. Bodies: male and female.
Evidence: measured muscle activity in the standard position (Schoenfeld 2014) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/plank.md`.

## Positions

- **Hold:** forearms flat on the floor, elbows under the shoulders and bent to a right angle, on the toes. One straight line from head to heels. Head in line with the body, eyes on the floor.
- Nothing else moves. The clip shows the hold with a slow breath: the trunk rises and settles by less than a centimetre.

## Bar or hand path

Elbows, hands and toes do not move.

## Tempo

A 3.0 s loop: one slow breath. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- In over the first 1.5 s, out over the next 1.5 s. Steady breathing, never held.

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Hips sagging.
- Hips piked up.
- Head hanging or craned up.
- Shoulders drifting behind the elbows.

## On these characters

The hands lie flat and apart, not clasped.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 17 pass, female: 17 of 17 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| One line from shoulders to ankles, from the side (° at the hip, 180 is straight) | 179 to 180 | 178 to 180 | 170 to 180, every frame |
| Hips level with the body: hip angle | 1.0 to 2.1 | 1.4 to 2.5 | -5 to 10, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 5, every frame |
| Elbows under the shoulders (cm) | -0.0 to 0.0 | -0.0 to 0.0 | -5 to 5, every frame |
| Elbows at a right angle | 87 to 87 | 87 to 88 | 80 to 100, every frame |
| Forearms flat on the floor (cm, lowest point) | -0.2 to -0.2 | -0.2 to -0.2 | -1 to 1, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Elbows and hands stay put (cm) | 0.0 | 0.0 | at most 0.3 |
| Head in line with the body (° between head and trunk) | 11 to 11 | 9.6 to 9.6 | 0 to 15, every frame |
| Only forearms and toes touch the floor: head, trunk and legs clear (cm) | 7.6 to 8.1 | 9.2 to 9.7 | 2 to 999, every frame |
| A hold: the shoulders barely move (cm) | 0.0 | 0.0 | at most 1.0 |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 17°/s (upperarm_l, frame 45) | 18°/s (scapula_l, frame 90) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.2 (forearm in mat, frame 44) | 0.2 (forearm in mat, frame 38) | at most 1.0 |
<!-- checks:end -->

## Sources

- Schoenfeld BJ, Contreras B, Tiryaki-Sonmez G, Willardson JM, Fontana F. An electromyographic comparison of a modified version of the plank with a long lever and posterior tilt versus the traditional plank exercise. *Sports Biomech* 2014;13(3):296-306. [PubMed](https://pubmed.ncbi.nlm.nih.gov/25325773/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
