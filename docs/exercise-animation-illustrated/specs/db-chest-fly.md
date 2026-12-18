# Dumbbell chest fly

Status: **needs coach review**. Clip id: `db-chest-fly`. Bodies: male and female.
Evidence: two written guides (StrengthLog and PureGym, read on 18 December 2026). BarBend and NASM returned 404.

## Positions

- **Top (start):** lying on a flat bench, feet flat on the floor (both), shoulder blades squeezed back against the bench (both), a dumbbell in each hand over the chest, palms facing (PureGym), the dumbbells close but not touching (PureGym).
- **Bottom:** the arms opened out to the sides in an arc (both) until the upper arms are about level with the floor, no lower than the chest (PureGym; StrengthLog: as deep as is comfortable).
- **Return:** the same arc back to the top.
- Throughout: the same slight bend in the elbows (both: the movement comes from the shoulders, not the elbows).

## Bar or hand path

Each dumbbell swings on an arc about its shoulder, the upper arms angled 8 degrees towards the feet.

## Tempo

2.0 s down, 0.3 s at the bottom, 1.3 s up, 0.4 s at the top. Loop 4.0 s. PureGym: lower slowly. Neither gives counts.

## Breathing cue points

PureGym: breathe in before lowering, out as the chest squeezes. Not drawn.

## Common faults the clip avoids

- Bending the arms so it turns into a press (StrengthLog, PureGym): the elbow bend stays between 5 and 35 degrees.
- Going below chest height (PureGym): the elbows stop level with the shoulder joints.
- Knocking the dumbbells together (PureGym): they stop 0.5 to 8 cm apart.

## On these characters

- **Same body and bench as the barbell and dumbbell bench press:** upper back and glutes on the pad, the back of the head on it, the natural arch kept.
- **Elbow bend 18 degrees.** Neither source gives a number.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 13 of 13 pass, female: 13 of 13 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Slight elbow bend that does not change (°) | 13 to 13 | 13 to 13 | 5 to 35, every frame |
| Down until the upper arms are about level, not below (cm, elbow below the shoulder joint) | 0.1 | 0.3 | -4 to 2 at bottom |
| Back together over the chest, not touching (cm apart) | 2.5 | 1.6 | 0.5 to 8 at top |
| Body still on the bench: hips and shoulders (cm) | 0.0 | 0.0 | at most 0.5 |
| Hands closed on the dumbbells (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | 0 to 1.0, every frame |
| Dumbbells clear the body (cm) | 16 to 19 | 19 to 22 | 0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 142°/s (upperarm_twist_01_l, frame 101) | 135°/s (upperarm_twist_01_l, frame 102) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.8 (trunk in bench_pad, frame 0) | 0.6 (trunk in bench_pad, frame 32) | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Dumbbell chest fly. [strengthlog.com/dumbbell-chest-fly](https://www.strengthlog.com/dumbbell-chest-fly/). Read 18 December 2026.
- PureGym. Dumbbell chest fly. [puregym.com/exercises/chest/chest-fly/dumbbell-chest-fly](https://puregym.com/exercises/chest/chest-fly/dumbbell-chest-fly/). Read 18 December 2026.
