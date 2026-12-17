# Overhead press (barbell, standing)

Status: **needs coach review**. Clip id: `overhead-press`. Bodies: male and female.
Evidence: written guidance (NSCA). Saeterbakken 2013 compares standing and seated, barbell and dumbbell presses, and gives no joint angles.
Builds on the 2D spec `docs/exercise-animation-pilot/specs/overhead-press.md`.

## Positions

- **Start:** standing, bar resting on the front of the shoulders just under the chin, hands just outside the shoulders, forearms upright, elbows a little in front of the bar.
- **Press:** the head moves back a little to let the bar pass the face, then comes through as the bar clears the forehead.
- **Top:** arms straight, bar over the shoulder joints and the midfoot, trunk upright.
- **Lower:** the same path back to the shoulders. Knees stay straight throughout: no leg drive.

## Bar or hand path

Close to vertical over the midfoot. It starts 11 cm in front of the shoulder joints and finishes over them.

## Tempo

1.2 s up, 0.4 s at the top, 1.6 s down, 0.4 s at the shoulders. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- In at the shoulders before the press.
- Out as the bar passes the forehead (about 0.6 s).
- In on the way down.

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Leaning back to turn it into an incline press.
- Pressing the bar forward around the face.
- Bending the knees to start the bar.
- Stopping short of straight arms.

## On these characters

The trunk leans back up to 9° while the bar passes the face. The rule allows 10°. On a real lifter with longer upper arms the lean would be smaller. Ask the coach whether 9° reads as too much.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar stays over the midfoot (cm, + is forward) | -1.4 to 3.4 | -1.0 to 5.9 | -6 to 7, every frame |
| Bar starts in front of the shoulder joints (cm) | 11 | 11 | 3 to 12 at rack |
| Bar rests on the front of the shoulders (cm gap) | 1.6 | 1.6 | 0 to 3 at rack |
| Lockout over the shoulder joints (cm) | -1.6 | -1.7 | -5 to 5 at top |
| Elbows at lockout | 4.5 to 4.5 | 4.5 to 4.5 | 0 to 10 at top |
| Forearms upright in the rack position (° from vertical) | 4.8 to 7.3 | 6.1 to 7.0 | 0 to 20 at rack |
| Bar clears the head (cm) | 2.1 to 32 | 1.2 to 27 | 0.5 to 999, every frame |
| Trunk: a small lean back at most | -9.0 to -0.4 | -8.7 to 0.0 | -10 to 3, every frame |
| No leg drive: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 5, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Hands just outside the shoulders (grip width / shoulder width) | 1.2 to 1.2 | 1.2 to 1.2 | 1.05 to 1.5, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.2 s up | 1.6 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 264°/s (upperarm_twist_01_l, frame 22) | 264°/s (lowerarm_r, frame 4) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, standing shoulder press. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
- Saeterbakken AH, Fimland MS. Effects of body position and loading modality on muscle activity and strength in shoulder presses. *J Strength Cond Res* 2013;27(7):1824-1831. [PubMed](https://pubmed.ncbi.nlm.nih.gov/23096062/), doi:[10.1519/JSC.0b013e318276b873](https://doi.org/10.1519/JSC.0b013e318276b873)
