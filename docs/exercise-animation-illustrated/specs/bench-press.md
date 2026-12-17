# Bench press (barbell, flat)

Status: **needs coach review**. Clip id: `bench-press`. Bodies: male and female.
Evidence: measured bar path (Madsen and McLaughlin 1984) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/bench-press.md`.

## Positions

- **Start:** lying on the bench with head, upper back and hips on the pad and both feet flat on the floor. Bar at arm’s length over the shoulder joints, grip a little wider than the shoulders.
- **Descent:** the bar comes down and slightly towards the feet, elbows about 55° from the body.
- **Bottom:** the bar touches the lower chest lightly, forearms close to upright under it.
- **Press:** up and back to over the shoulders. Head, back and hips stay on the bench, feet stay down.

## Bar or hand path

From over the shoulder joints to the lower chest, 11 cm towards the feet, and back. Never over the face.

## Tempo

2.0 s down, 0.3 s at the chest, 1.3 s up, 0.5 s at the top. Loop 4.1 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- In on the way down (frame 0 to 2.0 s).
- Out through the middle of the press (from about 2.8 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Bouncing the bar off the chest.
- Elbows flared straight out to the sides.
- Hips lifting off the bench.
- Bar drifting over the face or neck.

## On these characters

The woman’s ponytail would hold her head 5 cm off the pad. It is pressed flat against the pad with a shape key for this clip (3,315 points move), so the back of her head rests on the bench. A spotter and a rack are not drawn.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar touches the lower chest (cm gap) | 1.6 | 1.4 | 0 to 3 at bottom |
| Touch point from the shoulder joints, towards the feet (cm) | 11 | 11 | 6 to 18 at bottom |
| Lockout over the shoulder joints (cm, + towards the head) | -0.0 | -0.0 | -4 to 4 at top |
| Elbows at lockout | 4.9 to 4.9 | 5.0 to 5.0 | 0 to 12 at top |
| Bar never over the face (cm towards the head from the shoulder joints) | -11 to 0.1 | -11 to 0.0 | -99 to 3, every frame |
| Forearms upright at the touch (° from vertical) | 13 to 16 | 13 to 14 | 0 to 20 at bottom |
| Elbows tucked at the touch (° between upper arm and trunk) | 57 to 57 | 55 to 56 | 45 to 75 at bottom |
| Upper back on the bench (cm) | -0.7 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Hips on the bench (cm) | -0.6 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Head on the bench (cm, hair included) | 0.4 to 0.4 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees bent, feet under them | 90 to 90 | 90 to 90 | 75 to 105, every frame |
| Grip a little wider than the shoulders (grip width / shoulder width) | 1.6 to 1.6 | 1.6 to 1.6 | 1.2 to 1.6, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Bar clears the body elsewhere (cm) | 1.6 to 35 | 1.4 to 38 | -0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 121°/s (upperarm_l, frame 90) | 131°/s (upperarm_l, frame 89) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.7 (trunk in bench_pad, frame 5) | 0.6 (trunk in bench_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

## Sources

- Madsen N, McLaughlin T. Kinematic factors influencing performance and injury risk in the bench press exercise. *Med Sci Sports Exerc* 1984;16(4):376-381. [PubMed](https://pubmed.ncbi.nlm.nih.gov/6493018/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, flat barbell bench press. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
