# Single-arm dumbbell row

Status: **needs coach review**. Clip id: `single-arm-db-row`. Bodies: male and female.
Evidence: two written how-to guides (PureGym and Gravitus, read on 18 December 2026). ACE, StrengthLog and an older PureGym address returned 404 and were not read.

## Positions

- **Start:** the right knee and right hand on a flat bench, the left foot flat on the floor (PureGym, Gravitus). The trunk hinged close to parallel to the floor (Gravitus), back flat, spine neutral (PureGym, Gravitus). The dumbbell in the left hand, palm facing in (Gravitus; PureGym: a neutral grip), the arm hanging straight down from the shoulder (PureGym, Gravitus).
- **Top:** the elbow pulled back towards the hip (PureGym, Gravitus), close to the side with the forearm upright (Gravitus), until it is just past the trunk (Gravitus); the upper arm about parallel to the floor (PureGym). The dumbbell comes to the waist (PureGym) or hip (Gravitus).
- **Lower:** back to a straight arm, slowly (PureGym), over two seconds (Gravitus).

## Bar or hand path

Straight up and down beside the trunk, the forearm upright. The bench hand presses into the bench (PureGym) and does not move. Shoulders and hips stay square to the floor (Gravitus).

## Tempo

1.0 s up, 1.0 s held at the top, 2.0 s down, 0.4 s at the bottom. Loop 4.4 s. Gravitus gives a one-second pause at the top and a two-second lowering.

## Breathing cue points

**No source gives a breathing cue.** Out on the pull (0 to 1.0 s) and in on the way down (2.0 to 4.0 s) are mine, for the coach to set.

## Common faults the clip avoids

- Twisting the trunk to lift (Gravitus): the hip line stays within 5 degrees of level and the trunk angle within 3.
- Standing too upright (Gravitus): the trunk is 75 to 78 degrees from upright.
- Curling the weight up (Gravitus): the forearm stays upright and the elbow bends to about a right angle.
- Shrugging at the top (Gravitus) and cutting the bottom short (Gravitus): the arm is straight at the bottom.
- Throwing the weight (PureGym): the lowering is twice as long as the pull.

## On these characters

- **The bench.** Its height comes from the body: the standing knee bent 20 degrees and the other knee resting on the pad, which gives 0.48 m for him and 0.43 m for her, about a gym bench. The bench hand sits under the shoulder, and the trunk angle is what leaves that arm 10 degrees short of straight. The shin lies along the pad and the foot hangs off the end.
- **How far up.** “Just past the torso” (Gravitus) and “triceps parallel with the floor” (PureGym). The clip puts the upper arm 18 degrees from the line down the trunk. **That figure is mine.**
- **The dumbbell** is placed as near the body as leaves it 2 cm clear all the way up.
- **Side.** The right knee and hand on the bench, the dumbbell in the left hand, as in PureGym’s description. The camera is on the dumbbell side.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 28 of 28 pass, female: 28 of 28 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Trunk close to parallel to the floor | 78 to 78 | 76 to 76 | 65 to 90, every frame |
| Trunk does not move | 0.0 | 0.1 | at most 3 |
| Hips and head still (cm): pelvis, neck, head | 0.0 | 0.0 | at most 1.0 |
| Hips square to the floor, no twisting (° the hip line tilts) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 5, every frame |
| Arm straight at the bottom: elbow | 6.0 | 6.0 | 0 to 12 at bottom |
| Hand hangs under the shoulder at the bottom (cm, + is towards the feet) | 0.4 | 0.4 | -5 to 5 at bottom |
| Elbow bends to about a right angle at the top | 95 | 91 | peak 80 to 120 |
| Elbow just past the trunk at the top (° between the upper arm and the line from shoulder to hip) | 18 | 18 | 10 to 30 at top |
| Dumbbell to the waist (handle centre: 0 at the hip joints, 1 at the shoulder joints) | 0.3 | 0.3 | 0.15 to 0.6 at top |
| Elbow close to the side (cm outside the shoulder joint) | 1.5 to 4.2 | 2.0 to 5.4 | -6 to 10, every frame |
| Palm faces in (° from facing straight inwards) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 20, every frame |
| Wrist neutral, seen from the side (° of bend between hand and forearm) | 0.0 to 0.9 | 0.0 to 0.9 | 0 to 15, every frame |
| Dumbbell clears the body (cm) | 2.5 to 24 | 2.8 to 23 | 0.5 to 999, every frame |
| Dumbbell clears the legs (cm) | 2.5 to 24 | 2.8 to 23 | 1.5 to 999, every frame |
| Hand closed on the handle (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Knee on the bench (cm gap) | -0.3 to -0.3 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Other hand flat on the bench (cm gap) | -0.5 to -0.5 | -0.5 to -0.5 | -0.8 to 1.0, every frame |
| Bench arm nearly straight: right elbow | 10 to 10 | 10 to 10 | 0 to 20, every frame |
| Standing foot flat on the floor (cm gap) | -0.0 to -0.0 | -0.0 to -0.0 | -0.8 to 1.0, every frame |
| Standing foot planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the trunk (° between them) | 25 to 25 | 23 to 23 | 0 to 30, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 158°/s (upperarm_twist_01_l, frame 12) | 152°/s (upperarm_twist_01_l, frame 12) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.3 (leg in bench_pad, frame 0) | 0.3 (leg in bench_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

## Sources

- PureGym. Single arm dumbbell row. [puregym.com/exercises/back/rows/single-arm-dumbbell-row](https://www.puregym.com/exercises/back/rows/single-arm-dumbbell-row/). Read 18 December 2026.
- Gravitus (Bryan Alger). One-arm dumbbell row. [gravitus.com/guides/exercises/one-arm-dumbbell-row](https://gravitus.com/guides/exercises/one-arm-dumbbell-row). Read 18 December 2026.
- Not read: ACE’s dumbbell list, StrengthLog’s one-arm row and PureGym’s older address (HTTP 404).
