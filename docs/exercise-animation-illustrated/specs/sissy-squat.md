# Assisted sissy squat

Status: **needs coach review**. Clip id: `sissy-squat`. Bodies: male and female.
Evidence: three written guides (BarBend, GORNATION and Onnit, read on 18 December 2026). StrengthLog, Coach and Healthline returned 404.

## Positions

- **Start (top):** feet about hip to shoulder width (Onnit, GORNATION), weight on the balls of the feet, heels slightly up (GORNATION), a light hold on a sturdy upright in front (BarBend: a squat rack; GORNATION: hands only as much as needed for balance).
- **Down:** the knees push forward and down (GORNATION), far past the toes (BarBend), the heels rising further (BarBend, Onnit). The hips stay straight (Onnit: locked out; BarBend: in extension, glutes squeezed), so the body leans back in one line from the knees, just enough to balance (BarBend). Slow and controlled (all three).
- **Bottom:** as low as is comfortable and controlled (Onnit, BarBend), a moment’s pause (BarBend).
- **Up:** back to standing.

## Bar or hand path

One hand stays on the upright. The free arm rises in front as the knees bend, for balance (BarBend).

## Tempo

2.5 s down, 0.6 s at the bottom, 1.5 s up, 0.4 s at the top. Loop 5.0 s. The sources say slow, with no numbers.

## Breathing cue points

None of the sources gives one.

## Common faults the clip avoids

- Bending at the hips, which turns it into a squat (GORNATION, Onnit): hips straight within 15 degrees.
- Leaning too far back (BarBend): the lean is set so the body balances over the balls of the feet.
- Leaning on the hands (GORNATION): one hand only, the body balanced without it.

## On these characters

- **Depth.** Knees to 105 degrees. Onnit’s ideal is hamstrings on the calves, GORNATION’s knees near the floor; the clip shows a moderate, assisted depth that most people can reach.
- **Heels.** Raised 18 degrees at the top and 40 at the bottom.
- **Balance.** The shin angle at each depth is set so the body’s mean point sits over the balls of the feet.
- **Knees.** Onnit notes it can bother some knees; the app should say to stop short of pain.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 16 of 16 pass, female: 16 of 16 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Knees bend deeply at the bottom: knee | 105 to 105 | 105 | 90 to 130 at bottom |
| Nearly straight at the top: knee | 6.0 to 6.0 | 6.0 | 0 to 15 at top |
| Hips straight, no bend at the waist (° between thigh line and trunk line) | 0.2 to 0.2 | 0.3 to 0.4 | 0 to 15, every frame |
| Knees well past the toes at the bottom (cm in front of the balls of the feet) | 35 | 36 | 15 to 999 at bottom |
| Up on the balls of the feet: heels off the floor (cm) | 5.6 to 12 | 5.5 to 12 | 2 to 999, every frame |
| Balls of the feet stay put (cm) | 0.0 | 0.0 | at most 0.5 |
| Balanced over the balls of the feet (cm, body's mean point) | -1.2 to 1.6 | -3.5 to 3.0 | -4 to 4, every frame |
| One hand on the upright (cm gap) | -0.4 to -0.4 | -0.6 to -0.6 | -0.8 to 1.0, every frame |
| Head in line with the trunk (° between them) | 1.5 to 21 | 1.6 to 16 | 0 to 25, every frame |
| Lowering is slower than lifting | 2.5 s down, 1.5 s up | 2.5 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.1 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 205°/s (upperarm_r, frame 109) | 183°/s (upperarm_twist_02_r, frame 109) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- BarBend. How to do the sissy squat. [barbend.com/sissy-squat](https://barbend.com/sissy-squat/). Read 18 December 2026.
- GORNATION. The assisted sissy squat. [gornation.com/blogs/calisthenics-exercises/assisted-sissy-squat](https://www.gornation.com/blogs/calisthenics-exercises/assisted-sissy-squat). Read 18 December 2026.
- Onnit Academy. What is the sissy squat. [onnit.com/academy/what-is-the-sissy-squat-and-why-your-workout-needs-it](https://www.onnit.com/academy/what-is-the-sissy-squat-and-why-your-workout-needs-it). Read 18 December 2026.
