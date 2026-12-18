# Seated leg extension

Status: **needs coach review**. Clip id: `leg-extension`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym returned 404.

## Positions

- **Bottom (start):** seated, back pressed against the back pad (both), the knees in line with the machine’s pivot (StrengthLog), bent at a right angle with the pad on the fronts of the lower shins (BarBend), hands on the handles at the sides (BarBend).
- **Top:** the knees straightened (StrengthLog: completely; BarBend: without locking or snapping them). The clip stops 5 degrees short of straight.
- **Return:** lower slowly with control (both).
- Throughout: no arch in the back (both), the hips down on the seat.

## Bar or hand path

The shin pad swings about the knees with the shins. The hands stay on the handles.

## Tempo

1.2 s up, 0.5 s at the top, 1.8 s down, 0.3 s at the bottom. Loop 3.8 s. Neither source gives counts.

## Breathing cue points

BarBend: breathe in to brace, breathe out as you straighten. Not drawn.

## Common faults the clip avoids

- Locking or snapping the knees (BarBend): the top stops short of straight.
- Arching the back (both): the back stays on the pad.
- Dropping the weight (BarBend): the lowering takes longer than the lift.

## On these characters

- **New kit: a seated leg machine,** shared with the seated leg curl. Seat, back pad, handles at the sides of the seat, a weight stack behind, and levers turning about pivots in line with the knees, carrying the shin pad, in the flat style.
- **Pad fitted** to the shins on each body: within 0.4 cm all the way.
- **Seat height:** the feet hang clear of the floor with the knees at a right angle.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 15 of 15 pass, female: 15 of 15 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Knees at a right angle at the bottom | 90 to 90 | 90 to 90 | 80 to 100 at bottom |
| Knees straight at the top, not locked hard (knee) | 5.0 to 5.0 | 5.0 | 0 to 12 at top |
| Knees in line with the machine's pivot (cm) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 3, every frame |
| Back against the pad (cm gap) | -0.4 to -0.4 | -0.4 to -0.4 | -1.0 to 1.0, every frame |
| Hips stay down on the seat (cm) | 0.0 | 0.0 | at most 0.5 |
| Pad on the fronts of the shins (cm gap) | 0.0 to 0.4 | 0.0 to 0.4 | -0.6 to 1.0, every frame |
| Feet clear of the floor (cm) | 12 to 55 | 11 to 50 | 1.0 to 999, every frame |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 12 | 11 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 166°/s (calf_l, frame 34) | 153°/s (calf_l, frame 34) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (leg in seat_pad, frame 10) | 0.6 (leg in seat_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Leg extension. [strengthlog.com/leg-extension](https://www.strengthlog.com/leg-extension/). Read 18 December 2026.
- BarBend. Leg extension. [barbend.com/leg-extension](https://barbend.com/leg-extension/). Read 18 December 2026.
