# Sliding leg curl (bodyweight)

## Sources
- [Stability Ball Hamstring Curl, ACE Exercise Library](https://www.acefitness.org/exercise-library-details/7/59/): the same movement on a ball. Lie on the back, arms out on the floor palms down, abs braced; lift the hips until hips and legs are straight and in line with the torso (not higher, to avoid arching); curl the heels towards the hips, the hips rise further and the torso stays in line with the thighs; lower slowly. Muscles: glutes (hip extension), hamstrings (knee flexion), trunk stabilisers.
- [Eccentric slideboard leg curl, Tony Gentilcore (strength coach)](https://tonygentilcore.com/?p=3767): start supine in a bridge, toes up, knees bent, feet on the slider; slowly extend the legs until straight; advanced trainees keep the hips extended throughout, beginners drop the hips before curling back; hamstrings flex the knee, glute max holds hip extension isometrically.
- [Move of the Month: Slider Hamstring Curls, Craftsbury Outdoor Center](https://www.craftsbury.com/blog/move-of-the-month-slider-hamstring-curls): hold a hip bridge throughout; pressure through the heels, not the forefoot; knees fully straight at one end, fully flexed at the other; neutral spine, ribs stacked over the hips.
- Not opened (paywalled): Taberner, O'Keefe and Cohen, "The Sliding Leg Curl", Strength and Conditioning Journal (NSCA) 2016.

## Where sources disagree
- Hips during the extension: Gentilcore lets beginners drop the hips; ACE and Craftsbury keep the bridge throughout. Chosen: hips stay up the whole time (the standard and harder version).
- Which end is the "start": ACE starts with legs straight and curls in; Gentilcore starts curled and slides out. Chosen: start with legs straight and hips bridged, end curled in (the concentric curl).
- Hip height: ACE warns against pushing the hips too high. Chosen: hip at most straight (no arch).

## Start position
- On the back, shoulders and head on the floor, arms on the floor by the sides or out at 45 degrees, palms down.
- Heels on sliders, toes up, feet hip-width.
- Hips lifted so shoulders, hips and heels form a straight line: hip 160 to 180, knee 160 to 180. The body is nearly flat, sloping slightly from hips to shoulders (trunk about -100 to -85).
- Neutral spine, ribs down, head on the floor.

## End position
- Heels pulled in towards the glutes, knee 60 to 100, feet flat or heels down on the sliders.
- Hips higher, still extended: shoulders, hips and knees in a straight line, hip 160 to 180, trunk about -130 to -105 (head lower than hips).
- No arch, ribs down, shoulders and head on the floor.

## Middle position (if needed)
Not needed.

## Camera
Side, azimuth 90, elevation 10. Hip height, the body line and knee bend are sagittal; slight elevation keeps the near arm and slider from hiding the hips.

## Common faults
- Hips sagging to the floor as the legs extend (hip under 155).
- Over-arching at the top, hips pushed past the line.
- Pressing through the toes or forefoot instead of the heels.
- Short range: legs not reaching straight, or heels not pulled in.
- Feet drifting wide or knees caving.

## Primary muscles
hamstrings, glutes

## Confidence
Medium: positions agree across sources but no source gives measured angles, and the two core sources are a coach and the ball version from ACE.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 10, "why": "Hip height, body line and knee bend are sagittal; slight elevation clears the near arm and slider."},
  "figure_camera": {"view": "side, a little from the feet", "azimuth": 84, "elevation": 6, "why": "The hamstrings lead and both sliders show under the heels."},
  "symmetric": true,
  "middle": false,
  "muscles": ["hamstrings", "glutes"],
  "start": {"knee": [160, 180], "hip": [160, 180], "trunk": [-100, -85], "spine": "neutral", "advisory": ["trunk"]},
  "end": {"knee": [60, 105], "hip": [160, 180], "trunk": [-130, -105], "spine": "neutral", "advisory": ["trunk"]},
  "confidence": "medium",
  "coach_to_check": ["end knee 60 to 100 (sources say heels to the glutes, no number)", "trunk values are derived from geometry", "start direction: legs straight first, curl as the end"],
  "frames": {"start": 64, "end": 0},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 57, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- The clip starts curled in; the spec's start (legs straight) is the clip's end hold, so the two stills are swapped.

## Coach review, 21 December 2026 (page 57, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Legs nearly straight, the pelvis held slightly off the floor, heels on visible sliders, toes up as practical.
- Curl the heels towards the hips, keep the hips extended without a big arch; end knee about 60 to 105; trunk depends on the foot distance.
- A controlled return, never dropping the pelvis between frames.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Stability Ball Hamstring Curl (ACE), Eccentric slideboard leg curl (Tony Gentilcore), Move of the Month: Slider Hamstring Curls (Craftsbury), and the coach's note
Issues:
- Both, end: the discs stick out behind the heels. Move them slightly towards the toes so each is centred under its heel. (coach's note)
- Both, start and end: the discs are almost the same grey as the mat and hard to see. Give them more contrast so the sliding contact is clear. (coach's note: equipment contact unclear)
Notes: Coach's points: the discs are now under the heels at the start and move with the feet. The end position is only partly met. The pelvis is clear of the floor at the start and higher in the curl, as asked. Body form, knee bend and muscle tint are right.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `sliding-leg-curl`. Bodies: male and female.
Evidence: two short written guides (NISMAT and Stylist, read on 18 December 2026). Thin: StrengthLog, PureGym, Rowing Stronger and DMoose returned 404, Self could not be fetched, Livestrong and Outside redirected away, and Tom’s Guide gave no article text. Neither readable source gives a knee angle, tempo or arm position.

### Positions

- **In (start):** lying on the back, knees bent, the feet on sliders (NISMAT: a towel; Stylist: discs), hips pressed up into a bridge before the legs move (both). The clip uses the glute bridge’s top: shoulders, hips and knees in one line, arms by the sides, hands flat.
- **Out:** both heels slide away until the legs are almost straight (Stylist), the hips held up (NISMAT).
- **Return:** the heels curl back in to the start without the hips dropping (NISMAT).

### Bar or hand path

The heels slide straight along the mat, together; the hands stay put.

### Tempo

2.0 s out, 0.3 s out, 1.6 s in, 0.5 s in. Loop 4.4 s. Neither source gives numbers.

### Breathing cue points

Breathe out and brace as the hips lift (Stylist).

### Common faults the clip avoids

- Hips dropping on the way in (NISMAT): the hips stay at least 4 cm off the mat, and as high as the bend in the legs allows.

### On these characters

- **Built from the hamstring walkout:** the same bridge, the same rule for the hips (as high as leaves the knees bent, never above the bridge line), with both heels moving together and smoothly instead of walking.
- **Both legs together.** NISMAT slides both; Stylist alternates. Both together loops more simply.
- **Hips lower when the legs are out.** With the legs almost straight the bridge line cannot be kept: the hips come down to about halfway between the bridge and the mat, as in the walkout.
- **Knees about 15 degrees bent when out**: “almost straight”.
- **New kit: two slider discs** (18 cm across, 12 mm thick) in the plate colour, under the heels.

### Checks and what the clips measure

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

### Sources

- The Nicholas Institute of Sports Medicine and Athletic Trauma (NISMAT). Hamstring sliders. [nismat.org/2023/12/11/hamstring-sliders](https://nismat.org/2023/12/11/hamstring-sliders/amp/). Read 18 December 2026.
- Stylist. Slider exercises: 5 of the best PT-approved pilates slider moves. [stylist.co.uk](https://stylist.co.uk/fitness-health/workouts/pilates-slider-workout-pt-approved-strength-moves/868744). Dated 7 March 2024, read 18 December 2026.
