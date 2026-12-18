# Dumbbell rear delt fly

Status: **needs coach review**. Clip id: `rear-delt-fly`. Bodies: male and female.
Evidence: two written guides (Sweat and BarBend, read on 18 December 2026). StrengthLog, Coach and Healthline returned 404, Muscle & Strength refused the request (403), and the ACE library index had no entry.

## Positions

- **Start (bottom):** feet shoulder width, knees a little bent, hinged at the hips (Sweat, BarBend), back straight and braced (BarBend), torso about parallel to the floor (Sweat). A dumbbell in each hand, palms facing each other (BarBend), arms hanging below the chest (Sweat), elbows slightly bent (Sweat, BarBend).
- **Top:** the arms raised out and up until level with the floor (BarBend) at shoulder height (Sweat), the elbows leading (BarBend), shoulder blades squeezed (Sweat, BarBend).
- **Down:** lowered slowly, with control (BarBend).

## Bar or hand path

An arc out to each side, in line with the shoulders, from hanging to level.

## Tempo

1.2 s up, 0.4 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.9 s. Neither source gives numbers.

## Breathing cue points

Out on the way up, in on the way down (Sweat).

## Common faults the clip avoids

- Shrugging the shoulders to the ears (BarBend): the shoulder joints move under 3 cm.
- Arching the lower back and swinging (BarBend): the trunk holds still within 3 degrees.

## On these characters

- **Trunk angle.** 72 degrees from upright, a little above parallel, the same as the dumbbell row. Sweat says parallel. Other guides in the search say nearly parallel, not fully.
- **Start.** Hanging under the shoulders (Sweat). BarBend starts in front of the knees.
- **Built from the lateral raise.** The same arm path in the room, without the lateral raise’s turn of the hands at the top.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Hinged, trunk near parallel to the floor (° from upright) | 72 to 72 | 72 to 73 | 60 to 90, every frame |
| No swinging: trunk does not move | 0.3 | 0.2 | at most 3 |
| Knees a little bent | 25 to 25 | 25 to 25 | 10 to 35, every frame |
| Arms hang under the shoulders at the bottom (° out from hanging) | 0.2 to 0.2 | 0.2 to 0.2 | -5 to 15 at bottom |
| Arms level with the floor at the top (° out from hanging, 90 is level) | 90 to 90 | 90 to 90 | 80 to 100 at top |
| Elbows a little bent | 8.0 to 8.0 | 7.6 to 7.6 | 3 to 20, every frame |
| Arms rise out to the sides: wrists in line with the shoulders (cm in front) | -0.0 to 0.0 | 0.0 to 0.0 | -6 to 10, every frame |
| Palms face each other at the bottom: handles level (° of tilt) | 0.0 | 0.0 | 0 to 6 at bottom |
| Handles point front to back (° off, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Wrists neutral, from the front (° of bend between hand and forearm) | 0.2 to 0.2 | 0.3 to 0.3 | 0 to 10, every frame |
| No shrugging: shoulder joints move little (cm) | 0.8 | 0.6 | at most 3.0 |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 11 to 25 | 13 to 46 | 1.0 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the spine (° between head and trunk) | 14 to 14 | 13 to 13 | 0 to 25, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 214°/s (upperarm_twist_01_r, frame 23) | 213°/s (upperarm_twist_01_r, frame 23) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Sweat. Bent-over reverse fly. [sweat.com/exercises/bent-over-reverse-fly](https://sweat.com/exercises/bent-over-reverse-fly.md). Read 18 December 2026.
- BarBend. How to do the reverse flye. [barbend.com/reverse-flye](https://barbend.com/reverse-flye/). Read 18 December 2026.
