# Rear-foot-elevated split squat

Status: **needs coach review**. Clip id: `chair-split-squat`. Bodies: male and female.
Evidence: two written guides (Peloton and Sweat, read on 18 December 2026). Nerd Fitness and Healthline returned 404;
Fitwill returned 403; Tom’s Guide’s article body could not be reached.

## Positions

- **Top (start):** standing facing away from a sturdy chair, the top of the back foot on the seat (Sweat), the seat at knee height or lower (both), the front foot far enough out to lower with its heel down (Sweat), arms by the sides.
- **Bottom:** the back knee hovering just off the floor (Peloton), the front thigh about level (Sweat), chest up (both) with a small forward lean (Sweat), the front knee in line with the toes (both), the whole front foot planted (Peloton).
- **Return:** push up through the front foot to a nearly straight front leg.

## Bar or hand path

No weights. The hands hang by the sides and move down and up with the body.

## Tempo

2.2 s down, 0.8 s at the bottom, 1.0 s up, 0.4 s at the top. Loop 4.4 s. Peloton gives three counts down, two at the bottom and one up; the lowering and the pause are shortened a little to keep the loop within size.

## Breathing cue points

Neither source gives one.

## Common faults the clip avoids

- Standing too close to the chair (Sweat): the front heel stays down.
- Front heel or toes lifting (Sweat): the front foot does not move.
- Knee collapsing inward (Sweat): the front knee stays within 12 degrees of the foot line.
- Dropping or bouncing (Sweat): the lowering takes over twice as long as the rise.

## On these characters

- **New kit: a plain chair.** Four legs, a slatted back on the far side, the seat facing the person, in the flat style. The seat is fitted under the back foot on each body (47.5 cm male, 42.8 cm female), at or below knee height.
- **Hands by the sides:** neither source says where the hands go without weights (Peloton: a free hand can steady you). They hang relaxed, at least 0.5 cm clear of the body.
- Built from the same model as the dumbbell Bulgarian split squat, without the dumbbells.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 18 of 18 pass, female: 18 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Back knee just off the floor at the bottom (cm) | 10 | 11 | 1 to 12 at bottom |
| Front knee well bent at the bottom | 125 | 119 | peak 100 to 135 |
| Front leg nearly straight at the top: knee | 10 | 10.0 | 0 to 15 at top |
| Chest up, a small forward lean at most | 3.0 to 14 | 3.2 to 14 | -2 to 20, every frame |
| Front knee in line with the toes at the bottom (° from the foot line, seen from above) | 3.2 | 2.8 | 0 to 12 at bottom |
| Front foot flat and planted: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Back foot stays on the chair: ankle and ball drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Top of the back foot rests on the seat (cm gap) | -0.0 to 0.3 | 0.0 to 0.3 | -0.6 to 1.0, every frame |
| Seat at knee height or lower (seat top / standing knee height) | 0.8 | 0.8 | 0.6 to 1.05 at top |
| Feet about hip width (ankle width / shoulder joint width) | 0.4 to 0.4 | 0.5 to 0.5 | 0.4 to 0.9, every frame |
| Hands hang clear of the body (cm) | 3.3 to 7.4 | 1.7 to 5.5 | 0.5 to 999, every frame |
| Lowering is slower than lifting | 2.2 s down, 1.0 s up | 2.2 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 134°/s (calf_r, frame 104) | 121°/s (calf_r, frame 104) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Peloton. Rear-foot elevated split squat. [onepeloton.com/en-GB/blog/rear-foot-elevated-split-squat](https://www.onepeloton.com/en-GB/blog/rear-foot-elevated-split-squat). Read 18 December 2026.
- Sweat. Bulgarian split squat. [sweat.com/blogs/fitness/bulgarian-split-squat](https://sweat.com/blogs/fitness/bulgarian-split-squat). Published 18 August 2026, read 18 December 2026.
