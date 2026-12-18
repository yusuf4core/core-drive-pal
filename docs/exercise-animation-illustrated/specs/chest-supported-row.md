# Chest-supported dumbbell row

Status: **needs coach review**. Clip id: `chest-supported-row`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). Coach and PureGym returned 404.

## Positions

- **Bottom (start):** chest and stomach on a bench set at 45 degrees (BarBend; StrengthLog: about 45, 30 to 45 in general), toes pressed into the floor (BarBend), head neutral and looking a little forward (StrengthLog), a dumbbell in each hand with the palms facing (BarBend), arms hanging straight down (StrengthLog).
- **Top:** elbows pulled up towards the ceiling (BarBend) and back towards the lower ribs (StrengthLog), upper arms tucked to the body (BarBend; StrengthLog: elbows close), shoulder blades squeezed together, a brief pause (both).
- **Return:** lower slowly to straight arms (both). The chest stays on the pad throughout (BarBend).

## Bar or hand path

The hands travel up and back from under the shoulders to beside the waist, the forearms hanging straight down once the row starts.

## Tempo

1.0 s up, 0.5 s pause at the top, 1.6 s down, 0.3 s at the bottom. Loop 3.4 s. Both sources say pause and lower slowly; neither gives numbers.

## Breathing cue points

Neither source gives one.

## Common faults the clip avoids

- Elbows flaring (StrengthLog): the elbows stay within 10 cm outside the shoulder joints.
- Chest peeling off the bench (BarBend): the chest stays within 1.5 cm of the pad.
- Momentum (both): the trunk does not move.

## On these characters

- **New kit: a chest-supported row bench.** A pad at 45 degrees from the hips to the shoulders, on two posts and floor feet, in the flat style. Its surface is fitted to the chest (6 mm in), and it stops at the shoulders so the arms hang past its sides. No seat: the legs run straight back to the toes.
- **Elbows a little out on the female body.** Her elbows sit up to 30 cm out along the upper arm’s sideways lean, as far as keeps the dumbbells clear of her hips at the top. The male body needs 12.
- **Straight legs on the toes.** BarBend says toes into the floor; neither source says whether the knees bend.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Chest stays on the pad (cm gap) | -0.6 to -0.6 | -0.6 to -0.6 | -0.8 to 1.5, every frame |
| Trunk does not move | 0.0 | 0.0 | at most 3 |
| Trunk along the 45° bench (° from upright) | 45 to 45 | 45 to 45 | 35 to 55, every frame |
| Arms straight at the bottom: elbow | 5.0 to 5.0 | 6.2 to 6.2 | 0 to 15 at bottom |
| Elbows past the back at the top (cm above the back's line) | 15 | 13 | 0 to 999 at top |
| Elbows bent at the top | 79 to 79 | 80 to 80 | peak 75 to 120 |
| Forearms hang straight down at the top (° from vertical) | 3.6 to 3.6 | 9.8 to 9.8 | 0 to 20 at top |
| Arms hang down at the bottom (° from vertical, shoulder to wrist) | 11 to 11 | 21 to 21 | 0 to 25 at bottom |
| Upper arms tucked: elbows close to the body (cm outside the shoulder joint) | 3.7 to 4.7 | 4.9 to 8.5 | -4 to 10, every frame |
| Feet stay put on the toes: ankle and ball drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Head in line with the spine (° between head and trunk) | 9.5 to 9.5 | 8.2 to 8.3 | 0 to 25, every frame |
| Hands closed on the dumbbells (cm gap) | 0.7 to 0.7 | 0.1 to 0.2 | 0 to 1.0, every frame |
| Dumbbells clear the body (cm) | 1.1 to 26 | 1.3 to 30 | 0.5 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.0 s up | 1.6 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.1 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 153°/s (lowerarm_r, frame 20) | 160°/s (lowerarm_l, frame 20) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (trunk in row_pad, frame 0) | 0.6 (trunk in row_pad, frame 19) | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Chest-supported dumbbell row. [strengthlog.com/chest-supported-dumbbell-row](https://www.strengthlog.com/chest-supported-dumbbell-row/). Read 18 December 2026.
- BarBend. Chest-supported row. [barbend.com/chest-supported-row](https://barbend.com/chest-supported-row/). Read 18 December 2026.
