# Biceps curl (dumbbells, standing)

Status: **needs coach review**. Clip id: `dumbbell-curl`. Bodies: male and female.
Evidence: measured muscle activity across curl variants (Marcolin 2018) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/dumbbell-curl.md`.

## Positions

- **Start:** standing tall, a dumbbell in each hand at arm’s length, palms forward, elbows by the sides.
- **Curl:** the forearms rise. The upper arms stay by the sides and the trunk does not move.
- **Top:** elbows fully bent, dumbbells in front of the shoulders, wrists straight.
- **Lower:** slowly back to nearly straight arms.

## Bar or hand path

Each dumbbell follows an arc about the elbow. The elbows drift forward by no more than 5 cm.

## Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- Out on the curl (frame 0 to 1.0 s).
- In on the way down (1.3 to 3.3 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Swinging the trunk.
- Elbows drifting forward or flaring out.
- Wrists curling in.
- Dropping the weight on the way down.

## On these characters

Both arms curl together. The fingers close on the handles once and hold that grip for the whole clip.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 19 of 19 pass, female: 19 of 19 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| No swinging: trunk | -0.0 to -0.0 | 0.2 to 0.2 | -3 to 3, every frame |
| Upper arms by the sides (° forward of vertical) | -1.1 to 9.0 | -1.1 to 9.0 | -5 to 15, every frame |
| Elbows move little (cm) | 4.1 | 2.6 | at most 5.0 |
| Arms nearly straight at the bottom: elbow | 8.4 to 8.4 | 2.3 | 0 to 15 at bottom |
| Elbows fully bent at the top | 132 to 132 | 128 to 128 | peak 120 to 150 |
| Wrists neutral, from the side (° of bend between hand and forearm) | 0.1 to 3.6 | 0.1 to 6.7 | 0 to 10, every frame |
| Elbows close to the body (cm outside the shoulder joint) | 5.3 to 5.5 | 6.4 to 6.5 | -3 to 9, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 9.5 to 14 | 12 to 13 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 276°/s (pinky_03_l, frame 17) | 277°/s (pinky_03_r, frame 17) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Marcolin G, Panizzolo FA, Petrone N, et al. Differences in electromyographic activity of biceps brachii and brachioradialis while performing three variants of curl. *PeerJ* 2018;6:e5165. [PeerJ](https://peerj.com/articles/5165), doi:10.7717/peerj.5165
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, biceps curl. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
