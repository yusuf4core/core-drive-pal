# Dumbbell Bulgarian split squat

Status: **needs coach review**. Clip id: `split-squat`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). Coach and PureGym returned 404.

## Positions

- **Top (start and end):** a dumbbell in each hand by the sides (StrengthLog), palms in. The back foot on a bench behind, top of the foot down (StrengthLog; BarBend allows either the toes or the flat foot). The front foot about one long step ahead (StrengthLog; BarBend: a few feet), the feet about hip width (StrengthLog). Standing tall, the front leg nearly straight.
- **Bottom:** both knees bent until the back knee is just off the floor (StrengthLog: stop right before it touches), the body upright with a slight forward lean (StrengthLog: avoid leaning too far; BarBend allows more), the front knee in line with the toes (StrengthLog), the front foot flat.
- **Return:** push back up through the front leg, not the back one (StrengthLog).

## Bar or hand path

The dumbbells hang at arm’s length by the sides and move only with the body.

## Tempo

1.6 s down, 0.3 s at the bottom, 1.2 s up, 0.5 s at the top. Loop 3.6 s. StrengthLog says with control; neither source gives numbers.

## Breathing cue points

In on the way down, out on the way up (StrengthLog).

## Common faults the clip avoids

- Knee caving in (StrengthLog): the front knee stays within 12 degrees of the line of the foot.
- Leaning too far forward (StrengthLog): the trunk stays within 20 degrees of upright.
- Pushing up with the back leg (StrengthLog): the back foot stays where it is on the bench.

## On these characters

- **Bench a little under knee height.** StrengthLog says about knee height. The bench top sits under the back foot, 43 to 48 cm up; at full knee height these bodies’ back knees could not get within 12 cm of the floor before the front knee passed 135 degrees.
- **Step length.** 0.29 of body height between the ankles (49 to 52 cm): a longer step kept the back knee off the floor, a shorter one looked like sitting on the bench.
- **Hips move back and down.** At the top the hips sit over the back knee and the front shin slants forward to the foot; at the bottom the front knee is bent about 119 to 125 degrees.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Back knee just off the floor at the bottom (cm) | 10 | 11 | 1 to 12 at bottom |
| Front knee well bent at the bottom | 125 | 119 | peak 100 to 135 |
| Front leg nearly straight at the top: knee | 10 | 10.0 | 0 to 15 at top |
| Body upright, a slight forward lean at most | 3.0 to 14 | 3.2 to 14 | -2 to 20, every frame |
| Front knee in line with the toes at the bottom (° from the foot line, seen from above) | 3.2 | 2.8 | 0 to 12 at bottom |
| Front foot flat and planted: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Back foot stays on the bench: ankle and ball drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Top of the back foot rests on the bench (cm gap) | -0.0 to 0.3 | 0.0 to 0.3 | -0.6 to 1.0, every frame |
| Back foot one long step behind the front (cm, ankle to ankle) | 52 | 49 | 45 to 80 at top |
| Feet about hip width (ankle width / shoulder joint width) | 0.4 to 0.4 | 0.5 to 0.5 | 0.4 to 0.9, every frame |
| Hands closed on the dumbbells (cm gap) | 0.7 to 0.7 | 0.3 to 0.3 | 0 to 1.0, every frame |
| Dumbbells clear the body (cm) | 3.8 to 5.5 | 1.5 to 3.7 | 0.5 to 999, every frame |
| Dumbbells clear the floor (cm) | 28 to 73 | 28 to 66 | 1.0 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.2 s up | 1.6 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 111°/s (calf_r, frame 74) | 101°/s (calf_r, frame 74) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Bulgarian split squat. [strengthlog.com/bulgarian-split-squat](https://www.strengthlog.com/bulgarian-split-squat/). Read 18 December 2026.
- BarBend. Bulgarian split squat. [barbend.com/bulgarian-split-squat](https://barbend.com/bulgarian-split-squat/). Read 18 December 2026.
