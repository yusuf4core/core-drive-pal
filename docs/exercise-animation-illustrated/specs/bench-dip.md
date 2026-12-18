# Bench tricep dip

Status: **needs coach review**. Clip id: `bench-dip`. Bodies: male and female.
Evidence: three written guides (StrengthLog, NASM and ATHLEAN-X, read on 18 December 2026). PureGym and BarBend
returned 404. The clip passes its checks; its WebPs were not finished when the overnight run was stopped.

## Positions

- **Set-up:** back to a sturdy bench, hands on its edge about shoulder width (StrengthLog; ATHLEAN-X: a little wider than the hips), fingers forward, legs out in front with the heels on the floor (StrengthLog, NASM).
- **Bottom:** elbows about 90 degrees (NASM, ATHLEAN-X), upper arms about parallel to the floor (ATHLEAN-X), elbows pointing straight back (NASM, ATHLEAN-X), shoulder blades down and back (ATHLEAN-X), torso upright (NASM).
- **Top:** arms straight without locking the elbows (NASM).

## Bar or hand path

The hands stay on the bench; the hips travel straight down and up, close in front of its edge.

## Tempo

1.8 s down, 0.3 s at the bottom, 1.2 s up, 0.4 s at the top. All three: controlled, no counts.

## Breathing cue points

None of the three gives one.

## Common faults the clip avoids

- Shrugging (NASM, ATHLEAN-X): the shoulders’ height below the neck changes by at most 2 cm.
- Elbows flaring (NASM, ATHLEAN-X): at most 6 cm outside the shoulder joints.
- Going too deep (ATHLEAN-X): the elbows never rise above the shoulders.
- Leaning forward (NASM): trunk 2 to 3 degrees forward.

## On these characters

- **Kit:** a flat bench, side-on behind the body, top 45 cm (scaled to height).
- Back and buttocks 3 cm in front of the bench edge at the bottom; knees 5 degrees bent at the top; heels on the floor, toes up 30 degrees.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Elbows about 90 degrees at the bottom | 90 to 90 | 90 to 90 | 80 to 100 at bottom |
| Upper arms about parallel at the bottom, elbows not above the shoulders (° below level) | 0.3 | -4.7 | -5 to 25 at bottom |
| Arms straight at the top, elbows not locked | 8.0 to 8.0 | 8.0 to 8.0 | 3 to 15 at top |
| Elbows point back, not flared (cm outside the shoulder joints) | 0.6 to 3.8 | 0.3 to 3.8 | -10 to 6, every frame |
| No shrugging: shoulders keep their height below the neck (cm it changes) | 0.0 | 0.0 | at most 2.0 |
| Torso upright, little forward lean: trunk | 2.6 to 3.6 | 2.8 to 3.8 | -3 to 15, every frame |
| Back close to the bench (cm in front of its edge) | 2.8 to 3.8 | 2.7 to 4.0 | 1 to 8, every frame |
| Hands flat on the bench (cm, palms off the pad) | -0.2 to -0.2 | -0.2 to -0.1 | -0.5 to 1.0, every frame |
| Heels on the floor (cm) | 0.2 to 0.3 | 0.2 to 0.3 | -0.5 to 1.0, every frame |
| Hips clear of the floor (cm) | 13 to 14 | 13 to 13 | 3 to 999, every frame |
| Legs out in front, knees nearly straight | 17 to 44 | 20 to 45 | 5 to 45, every frame |
| Head in line with the spine (° between head and trunk) | 0.8 to 1.1 | 0.4 to 0.7 | 0 to 25, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.2 | 0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 144°/s (upperarm_twist_01_l, frame 80) | 153°/s (upperarm_twist_01_l, frame 80) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Bench dip. [strengthlog.com/bench-dip](https://www.strengthlog.com/bench-dip/). Read 18 December 2026.
- NASM. Bench dips. [nasm.org/resource-center/exercise-library/bench-dips](https://www.nasm.org/resource-center/exercise-library/bench-dips). Read 18 December 2026.
- ATHLEAN-X. How to do bench dips. [learn.athleanx.com/articles/how-to-do-bench-dips](https://learn.athleanx.com/articles/how-to-do-bench-dips). Read 18 December 2026.
