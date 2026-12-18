# Cable Pallof press

Status: **needs coach review**. Clip id: `pallof-press`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym returned 404; ACE’s
library has no Pallof press.

## Positions

- **Start:** standing side-on to a cable machine (both), the handle on the cable at chest height (both), feet hip width (StrengthLog), knees slightly bent (both), chest up (BarBend), the handle in both hands at the chest (both).
- **Pressed:** the arms straight out in front of the chest (both), held briefly (StrengthLog).
- **Return:** back to the chest under control (both).
- Throughout: the torso and hips do not turn (both), the shoulders stay back (BarBend), and the handle does not drift towards the machine (BarBend).

## Bar or hand path

Straight out from the chest and back, square to the cable, which runs level from the machine on the left.

## Tempo

1.0 s out, 1.2 s held, 1.4 s back, 0.4 s at the chest. Loop 4.0 s. BarBend: a very slow, controlled tempo; neither gives counts.

## Breathing cue points

Neither source gives one.

## Common faults the clip avoids

- Torso or hips turning (both): shoulders and hips move less than 1 cm.
- Pressing towards the machine (BarBend): the handle stays within 2 cm of the body’s middle line.
- Shoulders slouching forward (BarBend): the collarbones are held at rest instead of following the arms.

## On these characters

- **Kit:** one tower of the cable station, side-on, its pulley at mid-chest height, 1 m to the left. A single upright handle.
- **Both hands on the handle, one above the other,** palms facing it from either side. BarBend describes interlocked fingers on a band; a stacked grip on a handle reads more clearly.
- **The handle leans forward a little once pressed out** (by the forearms’ mean slope, about 15 degrees) so it lies square across both palms; held upright, it ran into the lower palm.
- Stands 1 m from the machine; neither source gives a distance (BarBend: far enough for tension, not so far that form breaks).

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 14 of 14 pass, female: 14 of 14 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Arms straight at the press (elbow) | 5.3 to 6.7 | 2.3 to 9.7 | 0 to 15 at hold |
| Pressed straight out, not towards the machine (cm, handle off the middle) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 2, every frame |
| Knees slightly bent | 10.0 to 10 | 10.0 to 10.0 | 4 to 25, every frame |
| Feet about hip width (ankle width / shoulder joint width) | 0.4 to 0.4 | 0.5 to 0.5 | 0.4 to 0.9, every frame |
| Torso and hips do not turn: shoulders and hips stay put (cm) | 0.0 | 0.0 | at most 1.0 |
| Hands closed on the handle (cm gap) | -0.7 to -0.7 | -0.3 to -0.1 | -0.8 to 1.0, every frame |
| Hands clear the chest (cm) | 1.9 to 900 | 2.0 to 900 | 0.5 to 999, every frame |
| Lowering is slower than lifting | 1.4 s down, 1.0 s up | 1.4 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 167°/s (upperarm_twist_01_l, frame 29) | 178°/s (upperarm_twist_01_l, frame 29) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0.1 (forearm in trunk, frame 14) | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Pallof press. [strengthlog.com/pallof-press](https://www.strengthlog.com/pallof-press/). Read 18 December 2026.
- BarBend. Pallof press. [barbend.com/pallof-press](https://barbend.com/pallof-press/). Read 18 December 2026.
