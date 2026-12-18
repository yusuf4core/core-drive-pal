# Table inverted row

Status: **needs coach review**. Clip id: `table-row`. Bodies: male and female.
Evidence: two written guides with usable content (Coach and StrengthLog, read on 18 December 2026). Coach names a table as a home option; StrengthLog describes the same row from a bar in a rack. BarBend has no table section, and Nerd Fitness returned 404.

## Positions

- **Start (bottom):** lying under a sturdy table, hands on its edge, overhand, slightly wider than the shoulders (StrengthLog). Arms straight, heels on the floor (StrengthLog, Coach), body in “a straight line from your head to your heels” (Coach).
- **Top:** pulled up until the chest touches the edge (Coach, StrengthLog). The clip stops 1 cm short.
- **Down:** lowered slowly to straight arms (Coach), with control (StrengthLog).

## Bar or hand path

The hands stay on the table edge. The body swings about the heels.

## Tempo

1.2 s up, 0.5 s held, 2.0 s down, 0.4 s at the bottom. Loop 4.1 s. Coach and StrengthLog say only “slowly” and “with control” on the way down. BarBend’s general bodyweight-row tempo is 2 seconds each way with 2-second holds.

## Breathing cue points

In on the way up, out on the way down (StrengthLog).

## Common faults the clip avoids

- Chin jab (Coach): the head stays in line with the trunk.
- Hip sag and hip thrust (Coach): the body stays straight from head to heels.

## On these characters

- **Safety.** Coach stresses that the table must be sturdy and heavy enough not to tip. Drawn as a solid four-legged table; the app should repeat that warning.
- **Which way round.** The legs go under the table and the head is out past the edge, so the head cannot hit the tabletop as the chest comes up.
- **Body angle.** Set by the table height (76 cm): about 4 to 21 degrees from the floor for him and 7 to 23 for her.
- **Uneven arms.** The male model’s right arm reaches a little shorter than his left, so the body hangs turned half a degree to even the elbows. Not visible.
- **Knees.** Straight (Coach: a bent knee “will halve the resistance”, which is the easier version).

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 17 pass, female: 17 of 17 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Straight from head to heels: no hip sag or thrust (° bend at the hips) | 0.3 to 0.3 | 0.3 to 0.4 | 0 to 10, every frame |
| Arms straight at the bottom: elbow | 3.9 to 3.9 | 12 to 12 | 0 to 12 at bottom |
| Chest pulled up to the table at the top (cm gap) | 0.9 | 1.0 | 0 to 3 at top |
| Back clear of the floor (cm) | 3.9 to 30 | 7.9 to 31 | 1 to 999, every frame |
| Heels on the floor (cm, lowest point of the feet) | -0.4 to 0.4 | -0.2 to 0.3 | -0.6 to 0.6, every frame |
| Hands slightly wider than the shoulders (grip width / shoulder width) | 1.2 to 1.2 | 1.2 to 1.2 | 1.05 to 1.5, every frame |
| Hands closed on the table edge (cm gap, palm and fingers) | -0.7 to -0.7 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Both hands move together: elbows (° apart) | 0.0 to 0.3 | 0.0 to 0.2 | 0 to 5, every frame |
| Head in line with the trunk, no chin jab (° between them) | 0.6 to 0.6 | 1.7 to 1.8 | 0 to 20, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 3.0 | 0 to 10, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.4 | -0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 135°/s (upperarm_twist_01_r, frame 22) | 134°/s (upperarm_twist_01_r, frame 21) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Coach. How to do the inverted row. [coachweb.com/back-exercises/6907/how-to-do-the-inverted-row](https://www.coachweb.com/back-exercises/6907/how-to-do-the-inverted-row). Read 18 December 2026.
- StrengthLog. Inverted row. [strengthlog.com/inverted-row](https://www.strengthlog.com/inverted-row/). Read 18 December 2026.
- BarBend. Inverted rows at home (tempo only). [barbend.com/inverted-rows-home-bodyweight](https://barbend.com/inverted-rows-home-bodyweight). Read 18 December 2026.
