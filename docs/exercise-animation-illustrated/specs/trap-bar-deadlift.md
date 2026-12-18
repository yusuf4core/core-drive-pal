# Trap bar deadlift

Status: **needs coach review**. Clip id: `trap-bar-deadlift`. Bodies: male and female.
Evidence: two written guides (StrengthLog’s low-handles page and BarBend, read on 18 December 2026). StrengthLog’s
main trap bar page covers benefits only; PureGym returned 404.

## Positions

- **Set-up:** standing inside the bar, feet hip width, toes forward (BarBend), the handles in line with the middle of the feet (both). Hinge down and grip the low handles, palms facing in (StrengthLog), shoulder blades down and back (BarBend), back straight (StrengthLog).
- **On the floor:** hips about level with the knees, shoulders over or just in front of the handles, trunk more upright than the conventional deadlift (StrengthLog’s benefits page, BarBend).
- **The lift:** push the floor away (BarBend), hips and shoulders rising together (BarBend), the bar straight up (BarBend), arms straight (StrengthLog).
- **Top:** standing straight (both), shoulders down, no lean back (BarBend).
- **Lowering:** back to the floor with control (both).

## Bar or hand path

Straight up and down over the middle of the feet, between the legs’ sides.

## Tempo

1.5 s up, 0.5 s standing, 2.0 s down, 0.5 s on the floor. Loop 4.5 s, as the conventional deadlift. Both sources: controlled lowering, no counts. StrengthLog: a fresh breath before each rep, so the bar settles on the floor.

## Breathing cue points

Breathe in before bending down, hold it through the lift (StrengthLog: a deep belly breath, BarBend).

## Common faults the clip avoids

- Hips rising faster than the shoulders (BarBend): the trunk angle changes by less than 15 degrees until the handles pass the knees.
- Bent arms (StrengthLog): elbows within 8 degrees of straight all the way.
- Leaning back at the top (both): trunk within 3 degrees behind upright.

## On these characters

- **Kit:** a new trap bar: a hexagon of 32 mm tube round the lifter at the plates’ centre height, low handles 20 cm long inside it, sleeves and 45 cm plates to the sides. Still: `out/character-review/final/kit/trap-bar-light.png` and `-dark.png`.
- **Low handles**, as StrengthLog’s page. Neither source gives a hip height or trunk angle. On these bodies, with straight arms to handles 22.5 cm up, shoulders directly over the handles would put the hips 7 cm below the knees; the clip sets the hips 1 cm above the knees, which leaves the shoulders 5 cm in front of the handles and the trunk at 54 to 59 degrees (the conventional deadlift: 63 to 66).
- **The arms differ by a few millimetres in length:** the bar rolls by that much (under 1 cm across the handles) so both arms are straight, as the deadlift’s bar tilts.
- Stance: ankles 0.55 times the shoulder width either side, toes out 5 degrees.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Plates on the floor at the bottom (cm) | 0.0 | 0.0 | -0.2 to 0.5 at floor |
| Shoulders over or just in front of the handles on the floor (cm in front) | 5.4 | 4.6 | 0 to 7 at floor |
| Hips no lower than the knees on the floor (cm above) | 1.0 | 1.0 | -1 to 40 at floor |
| Hips below the shoulders on the floor (cm) | 25 to 25 | 27 to 27 | 10 to 70 at floor |
| More upright than the conventional deadlift on the floor: trunk | 59 | 54 | 25 to 59 at floor |
| Hips and shoulders rise together until the handles pass the knees (° the trunk angle changes) | 12 | 7.8 | at most 15 |
| Arms straight: elbow | 2.3 to 4.5 | 2.3 to 4.1 | 0 to 8, every frame |
| Standing straight at the top: knee | 2.7 to 2.7 | 5.4 to 5.4 | -5 to 8 at top |
| Standing straight at the top, no lean back: trunk | 2.9 | 3.6 | -3 to 5 at top |
| Feet about hip width (ankle width / shoulder joint width) | 0.6 to 0.6 | 0.6 to 0.6 | 0.4 to 0.9, every frame |
| Head in line with the spine (° between head and trunk) | 0.7 to 24 | 0.2 to 20 | 0 to 25, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.1 to 0.2 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.5 s up | 2.0 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 103°/s (thigh_twist_01_l, frame 23) | 102°/s (thigh_twist_01_l, frame 22) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Trap bar deadlift with low handles. [strengthlog.com/trap-bar-deadlift-with-low-handles](https://www.strengthlog.com/trap-bar-deadlift-with-low-handles/). Read 18 December 2026.
- StrengthLog. Trap bar deadlift benefits. [strengthlog.com/trap-bar-deadlift](https://www.strengthlog.com/trap-bar-deadlift/). Read 18 December 2026.
- BarBend. Trap bar deadlift. [barbend.com/trap-bar-deadlift](https://barbend.com/trap-bar-deadlift/). Read 18 December 2026.
