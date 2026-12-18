# Seated hip abduction machine

Status: **needs coach review**. Clip id: `hip-abduction`. Bodies: male and female.
Evidence: three written how-to guides (PureGym, Gravitus and StrengthLog, read on 18 December 2026). Muscle & Strength’s guide refused the request (HTTP 403). No source gives an angle for how far the knees go apart.

## Positions

- **Start:** sitting upright, all the way back on the seat, back against the back pad, hips over the machine’s pivots (Gravitus). Hands on the handles at the sides (PureGym, StrengthLog, Gravitus). Pads on the outside of the knees, feet on the foot rests, knees together (PureGym, Gravitus).
- **Widest:** the knees pushed apart as far as is comfortable (PureGym), with control (Gravitus), held for a second (Gravitus, PureGym).
- **Return:** the knees come back together slowly (PureGym), over two to three seconds (Gravitus).

## Bar or hand path

The hands do not move. Each leg turns outwards as one piece, thigh, shin and foot, about an upright line through its hip joint, carried by the machine’s arm, knee pad and foot rest. The upper body stays still (PureGym).

## Tempo

1.2 s pushing out, 1.0 s held, 2.5 s returning, 0.3 s with the knees together. Loop 5.0 s. Every move eases in and out. Gravitus gives a one-second hold and a two to three second return; PureGym a pause and a slow return.

## Breathing cue points

**No source gives a breathing cue.** Out as the knees push apart (0 to 1.2 s) and in on the return (2.2 to 4.7 s) are mine, for the coach to set.

## Common faults the clip avoids

- Rocking the trunk, or leaning back (Gravitus). PureGym: keep the upper body still.
- Half reps (Gravitus): the knees go from together to wide.
- Letting the weights slam on the return (Gravitus): the return is the slow half.
- Pushing past what is comfortable (PureGym).

## On these characters

- **How far apart.** “As far as you can comfortably go” (PureGym), “as far as possible” (StrengthLog), “as far as you can with control” (Gravitus). The clip turns each thigh 40 degrees out from straight ahead. **This number is mine, for the coach.**
- **Trunk.** Gravitus says upright is the default and leaning forward is a choice; leaning back is a fault. The clip sits upright.
- **Knees together.** Both bodies’ knees start 2 cm or more apart with the legs pointing straight ahead, so they start there.
- **The machine.** A seat, a back pad, two handles at the sides, and two arms that turn about the hip joints, each with a pad outside the knee and a rest under the foot. The back pad stops below her hair.
- **Weight.** The clip shows no weight stack.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 18 of 18 pass, female: 18 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Sitting upright, no rocking: trunk | -0.0 to -0.0 | 0.3 to 0.3 | -3 to 3, every frame |
| Upper body still (cm): pelvis, neck, head | 0.0 | 0.0 | at most 0.5 |
| Knees together to start (cm between the knee joints) | 19 | 17 | 0 to 25 at start |
| Knees pushed apart at the widest (° each thigh turned out from straight ahead) | 41 | 41 | 30 to 50 at hold |
| Both legs move together (° between them) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 3, every frame |
| Knees bent near a right angle: knee | 88 to 88 | 88 to 88 | 70 to 110, every frame |
| Sitting on the seat (cm gap) | -0.4 to -0.0 | -0.4 to 0.3 | -0.8 to 1.0, every frame |
| Back on the back pad (cm gap) | 0.4 to 0.4 | 0.4 to 1.0 | -0.8 to 2.5, every frame |
| Knees against the pads (cm gap) | 0.4 to 0.4 | 0.4 to 0.4 | -0.8 to 1.5, every frame |
| Feet on the foot rests (cm gap) | 0.0 to 0.0 | -0.0 to 0.0 | -0.8 to 1.0, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.4 to -0.4 | -0.6 to -0.6 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 2.5 s down, 1.2 s up | 2.5 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 4.0 | 4.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 86°/s (thigh_twist_01_l, frame 18) | 85°/s (thigh_twist_01_l, frame 18) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (abd_knee_pad_r in leg, frame 83) | 0.5 (abd_knee_pad_r in leg, frame 18) | at most 1.0 |
<!-- checks:end -->

## Sources

- PureGym. Seated hip abduction. [puregym.com/exercises/legs/inner-outer-thigh/seated-hip-abduction](https://www.puregym.com/exercises/legs/inner-outer-thigh/seated-hip-abduction/). Read 18 December 2026.
- Gravitus (Bryan Alger). Seated hip abduction: the ultimate guide. [gravitus.com/guides/exercises/seated-hip-abduction](https://gravitus.com/guides/exercises/seated-hip-abduction). Read 18 December 2026.
- StrengthLog. How to do hip abduction machine. [strengthlog.com/hip-abduction-machine](https://www.strengthlog.com/hip-abduction-machine/). Read 18 December 2026.
- Muscle & Strength’s hip abduction machine guide refused the request (HTTP 403) and was not read.
