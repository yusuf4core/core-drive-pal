# Incline dumbbell curl

Status: **needs coach review**. Clip id: `incline-db-curl`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym returned 404.

## Positions

- **Bottom (start):** seated back against an incline bench (BarBend: 45 to 65 degrees, never under about 40), a dumbbell in each hand, the arms hanging straight down (both; BarBend: perpendicular to the floor), so behind the body, palms forward.
- **Top:** curled as high as the elbows allow without them drifting forward (BarBend).
- **Return:** lower with control to hanging arms (both).
- Throughout: the upper arms stay where they are, behind the body (BarBend).

## Bar or hand path

The dumbbells swing up and forward about the elbows, which stay below the shoulders.

## Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s, as the standing dumbbell curl. Neither source gives counts.

## Breathing cue points

Neither source gives one.

## Common faults the clip avoids

- Elbows drifting forward (BarBend): the upper arms never pass 5 degrees forward of straight down.
- Bench too low (BarBend): the clip uses 55 degrees.

## On these characters

- **Same body and adjustable bench as the incline dumbbell press,** set to 55 degrees, the middle of BarBend’s range.
- **Both arms together.** BarBend also allows alternating; both together reads more clearly in a loop.
- **The arms hang a little wide** (the dumbbells 13 to 14 cm outside the shoulder joints) so the dumbbells clear the hips and thighs on the way up.
- **The bottom keeps a 12 degree bend:** a straighter arm left the elbow wobbling as the curl began.
- **Head:** the male’s head tips back to rest on the pad, as in the incline press.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 14 of 14 pass, female: 14 of 14 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Arms hanging straight at the bottom (elbow) | 14 to 14 | 14 to 14 | 0 to 15 at bottom |
| Curled high at the top (elbow) | 130 to 130 | 126 to 126 | 110 to 145 at top |
| Upper arms stay down and back, never drifting forward (° forward of straight down) | -4.3 to -0.1 | -5.5 to 0.2 | -8 to 5, every frame |
| Back stays against the bench: hips and shoulders (cm) | 0.5 | 0.5 | at most 1.0 |
| Hands closed on the dumbbells (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 1.0 to 15 | 1.6 to 16 | 0.5 to 999, every frame |
| Dumbbells clear the floor (cm) | 35 to 95 | 32 to 89 | 1.0 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 231°/s (pinky_01_r, frame 15) | 233°/s (index_02_l, frame 15) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (trunk in seat_pad, frame 0) | 0.6 (trunk in back_pad, frame 30) | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Incline dumbbell curl. [strengthlog.com/incline-dumbbell-curl](https://www.strengthlog.com/incline-dumbbell-curl/). Read 18 December 2026.
- BarBend. Incline dumbbell curl. [barbend.com/incline-dumbbell-curl](https://barbend.com/incline-dumbbell-curl/). Read 18 December 2026.
