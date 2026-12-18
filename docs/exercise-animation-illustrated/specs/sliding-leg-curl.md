# Sliding leg curl

Status: **needs coach review**. Clip id: `sliding-leg-curl`. Bodies: male and female.
Evidence: two short written guides (NISMAT and Stylist, read on 18 December 2026). Thin: StrengthLog, PureGym, Rowing Stronger and DMoose returned 404, Self could not be fetched, Livestrong and Outside redirected away, and Tom’s Guide gave no article text. Neither readable source gives a knee angle, tempo or arm position.

## Positions

- **In (start):** lying on the back, knees bent, the feet on sliders (NISMAT: a towel; Stylist: discs), hips pressed up into a bridge before the legs move (both). The clip uses the glute bridge’s top: shoulders, hips and knees in one line, arms by the sides, hands flat.
- **Out:** both heels slide away until the legs are almost straight (Stylist), the hips held up (NISMAT).
- **Return:** the heels curl back in to the start without the hips dropping (NISMAT).

## Bar or hand path

The heels slide straight along the mat, together; the hands stay put.

## Tempo

2.0 s out, 0.3 s out, 1.6 s in, 0.5 s in. Loop 4.4 s. Neither source gives numbers.

## Breathing cue points

Breathe out and brace as the hips lift (Stylist).

## Common faults the clip avoids

- Hips dropping on the way in (NISMAT): the hips stay at least 4 cm off the mat, and as high as the bend in the legs allows.

## On these characters

- **Built from the hamstring walkout:** the same bridge, the same rule for the hips (as high as leaves the knees bent, never above the bridge line), with both heels moving together and smoothly instead of walking.
- **Both legs together.** NISMAT slides both; Stylist alternates. Both together loops more simply.
- **Hips lower when the legs are out.** With the legs almost straight the bridge line cannot be kept: the hips come down to about halfway between the bridge and the mat, as in the walkout.
- **Knees about 15 degrees bent when out**: “almost straight”.
- **New kit: two slider discs** (18 cm across, 12 mm thick) in the plate colour, under the heels.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 19 of 19 pass, female: 19 of 19 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| In: shoulders, hips and knees in one line (hip angle) | 3.2 to 3.2 | 3.7 to 3.8 | -5 to 8 at in |
| Hips no higher than that line, no arching: hip angle | 0.3 to 32 | 0.0 to 28 | -8 to 999, every frame |
| Hips stay up off the floor (cm) | 12 to 25 | 12 to 23 | 4 to 999, every frame |
| Out: legs almost straight (knee) | 16 to 16 | 19 to 19 | 5 to 20 at out |
| In: knees well bent (knee) | 116 to 116 | 115 to 115 | 60 to 120 at in |
| Both heels slide together (cm apart, front to back) | 0.0 to 0.1 | 0.0 to 0.1 | 0 to 2, every frame |
| Heels on the sliders (cm, lowest point of the foot over the slider to its top) | -0.4 to 0.9 | -0.2 to 0.6 | -0.6 to 1.0, every frame |
| Heels on the sliders, not off their edges (cm in from the edge) | 4.0 to 4.1 | 4.0 to 4.1 | 1.0 to 99, every frame |
| Upper back stays on the floor (cm gap) | -0.5 to -0.4 | -0.5 to -0.5 | -0.8 to 1.5, every frame |
| Head stays on the floor (cm gap, hair included) | 0.2 to 0.2 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Feet never pass into the floor (cm) | 0.6 to 2.1 | 0.9 to 1.8 | -0.6 to 999, every frame |
| Hands stay put on the floor: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Lowering is slower than lifting | 2.0 s down, 1.6 s up | 2.0 s down, 1.6 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.5 | -0.5 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 365°/s (calf_r, frame 86) | 223°/s (ball_r, frame 88) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.9 (foot in slider_l, frame 13) | 0.4 (trunk in mat, frame 42) | at most 1.0 |
<!-- checks:end -->

## Sources

- The Nicholas Institute of Sports Medicine and Athletic Trauma (NISMAT). Hamstring sliders. [nismat.org/2023/12/11/hamstring-sliders](https://nismat.org/2023/12/11/hamstring-sliders/amp/). Read 18 December 2026.
- Stylist. Slider exercises: 5 of the best PT-approved pilates slider moves. [stylist.co.uk](https://stylist.co.uk/fitness-health/workouts/pilates-slider-workout-pt-approved-strength-moves/868744). Dated 7 March 2024, read 18 December 2026.
