# Seated hip abduction machine

## Sources
- [Hip Muscle Activity during Isometric Contraction of Hip Abduction, J Phys Ther Sci 2014 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3944285/): abduction tested at 0 to 80 degrees of hip flexion. Upper and lower gluteus maximus activity rose as hip flexion increased (peak at 80 degrees), tensor fasciae latae fell, gluteus medius stayed about the same. Supports the seated, hip-flexed position working the glutes as well as gluteus medius.
- [Hip Abduction Machine, StrengthLog](https://www.strengthlog.com/hip-abduction-machine/): adjust the machine, sit, hold the handles, push the pads out as far as possible, return with control. Primary: hip abductors; secondary: glutes.
- [Machine seated hip abduction, Weight Training Guide](https://weighttraining.guide/exercises/machine-seated-hip-abduction): sit with legs inside the pads, lie back against the pad and hold the handles, push the knees out to full abduction, hold for two, control the return without letting the stack drop. Sit upright or lean slightly forward to bias gluteus maximus, sit back to bias gluteus medius. Synergists: gluteus medius, minimus, maximus, piriformis.

Note: ExRx, ACE and NASM pages for this machine could not be loaded or found (ExRx returned 403). No source gives measured joint angles for the machine itself, so the angles below are mostly set by the machine geometry.

## Where sources disagree
- Trunk: back against the pad (Weight Training Guide default, StrengthLog) versus a slight forward lean to bias gluteus maximus (Weight Training Guide tip, consistent with the PMC study's higher glute max activity at more hip flexion). Chosen: back against the pad, sitting tall, which is the default machine setup.

## Start position
Seated tall, back and pelvis against the backrest, hands on the side handles. Thighs roughly horizontal on the seat, knees bent about 90 degrees, feet on the foot rests, pads against the outside of the knees or lower thighs. Legs together (or at the narrowest machine setting). Spine neutral, head in line, eyes forward.

## End position
Same trunk, hip flexion and knee bend. Knees pushed apart as far as is controlled, about 30 to 45 degrees per leg (coach to check: not measured in a source), thighs moving out in the horizontal plane. Pelvis stays on the seat, back stays on the pad. Feet stay on the foot rests and rotate out with the arms of the machine.

## Middle position (if needed)
Not needed.

## Camera
Front view from slightly above, azimuth 0, elevation 40. With the hips bent to 90 degrees, abduction swings the thighs apart in a near-horizontal plane, so a front view raised above eye level shows the gap between the knees opening. A side view would hide the movement completely.

## Common faults
- Pelvis lifting or rocking off the seat, or the trunk swinging forward and back to throw the pads out.
- Hunching or slumping the back off the pad.
- Letting the weight stack slam at the end of each rep (legs snapping together).
- Partial range.

## Primary muscles
Hip abductors, glutes.

## Confidence
Medium for posture and range of motion cues. Low for the numeric abduction angle and exact hip and knee angles, which are set by the machine (coach to check).

```pose-rules
{
  "camera": {"view": "front three-quarter, raised", "azimuth": 28, "elevation": 34, "why": "With the hips flexed, abduction opens the thighs in a near-horizontal plane: a raised view from the front shows the knees spreading. Turned 28 degrees (third-pass review, 22 December 2026, page 20) so the knee pads, levers and foot rests read as one moving assembly in both poses, not flat shapes against the seat."},
  "figure_camera": {"view": "front three-quarter, raised", "azimuth": 60, "elevation": 28, "why": "From the front and side, raised: both knees and both pads show opening, and the outside of the near hip, which does the work, leads. From behind only one leg showed (independent review, 26 December 2026)."},
  "symmetric": true,
  "middle": false,
  "muscles": ["hip abductors", "glutes"],
  "start": {"knee": [75, 115], "hip": [75, 115], "trunk": [-20, 5], "spine": "neutral"},
  "end": {"knee": [75, 115], "hip": [75, 115], "trunk": [-20, 5], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["hip and knee about 90 come from the machine seat, not a measured source", "end abduction about 30 to 45 degrees per leg (not a checker key, describe in the pose)", "trunk [-20, 5]: backrest recline varies by machine"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 41, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 41, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Seat hip and knee about 75 to 115, trunk -20 to +5; abduction about 25 to 45 each side as an adjustable pose target, not a required maximum.
- Padded levers on the outer knees or thighs, feet supported, pelvis against the pad.
- Open the thighs evenly, not by moving only the feet out.
- Measure femur abduction separately, in the transverse plane.

View asked for, after launch (Yusuf, 21 December 2026): a front or overhead view to show the thighs opening.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Hip Abduction Machine (StrengthLog), Machine seated hip abduction (Weight Training Guide), and the coach's note of 22 December
Issues:
- Both, start and end: the working muscle tint is almost invisible, only a sliver at one hip. Show the outer hip and glute tint, or turn the view so it can be seen. (StrengthLog: abductors primary, glutes secondary; coach's note)
- Both, start and end: the elbows flare high and wide, like a dip. Lower the elbows and relax the shoulders, with the hands still on the side handles. (coaching judgement; the sources only say to hold the handles)
Notes: Coach's points met: pads sit outside the knees and thighs in both stills, the levers match, the feet are supported, the hands stay on the handles and the legs open evenly.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `hip-abduction`. Bodies: male and female.
Evidence: three written how-to guides (PureGym, Gravitus and StrengthLog, read on 18 December 2026). Muscle & Strength’s guide refused the request (HTTP 403). No source gives an angle for how far the knees go apart.

### Positions

- **Start:** sitting upright, all the way back on the seat, back against the back pad, hips over the machine’s pivots (Gravitus). Hands on the handles at the sides (PureGym, StrengthLog, Gravitus). Pads on the outside of the knees, feet on the foot rests, knees together (PureGym, Gravitus).
- **Widest:** the knees pushed apart as far as is comfortable (PureGym), with control (Gravitus), held for a second (Gravitus, PureGym).
- **Return:** the knees come back together slowly (PureGym), over two to three seconds (Gravitus).

### Bar or hand path

The hands do not move. Each leg turns outwards as one piece, thigh, shin and foot, about an upright line through its hip joint, carried by the machine’s arm, knee pad and foot rest. The upper body stays still (PureGym).

### Tempo

1.2 s pushing out, 1.0 s held, 2.5 s returning, 0.3 s with the knees together. Loop 5.0 s. Every move eases in and out. Gravitus gives a one-second hold and a two to three second return; PureGym a pause and a slow return.

### Breathing cue points

**No source gives a breathing cue.** Out as the knees push apart (0 to 1.2 s) and in on the return (2.2 to 4.7 s) are mine, for the coach to set.

### Common faults the clip avoids

- Rocking the trunk, or leaning back (Gravitus). PureGym: keep the upper body still.
- Half reps (Gravitus): the knees go from together to wide.
- Letting the weights slam on the return (Gravitus): the return is the slow half.
- Pushing past what is comfortable (PureGym).

### On these characters

- **How far apart.** “As far as you can comfortably go” (PureGym), “as far as possible” (StrengthLog), “as far as you can with control” (Gravitus). The clip turns each thigh 40 degrees out from straight ahead. **This number is mine, for the coach.**
- **Trunk.** Gravitus says upright is the default and leaning forward is a choice; leaning back is a fault. The clip sits upright.
- **Knees together.** Both bodies’ knees start 2 cm or more apart with the legs pointing straight ahead, so they start there.
- **The machine.** A seat, a back pad, two handles at the sides, and two arms that turn about the hip joints, each with a pad outside the knee and a rest under the foot. The back pad stops below her hair.
- **Weight.** The clip shows no weight stack.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 18 of 18 pass, female: 18 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Sitting upright, no rocking: trunk | -0.0 to -0.0 | 0.3 to 0.3 | -3 to 3, every frame |
| Upper body still (cm): pelvis, neck, head | 0.0 | 0.0 | at most 0.5 |
| Knees together to start (cm between the knee joints) | 19 | 17 | 0 to 25 at start |
| Knees pushed apart at the widest (° each thigh turned out from straight ahead) | 41 | 41 | 30 to 50 at hold |
| Both legs move together (° between them) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 3, every frame |
| Knees bent near a right angle: knee | 88 to 88 | 88 to 88 | 70 to 110, every frame |
| Sitting on the seat (cm gap) | -0.4 to -0.0 | -0.4 to 0.3 | -0.8 to 1.0, every frame |
| Back on the back pad (cm gap) | 0.4 to 0.4 | 0.4 to 1.0 | -0.8 to 2.5, every frame |
| Knees against the pads (cm gap) | 0.4 to 0.4 | 0.4 to 0.4 | -0.8 to 1.5, every frame |
| Feet on the foot rests (cm gap) | 0.0 to 0.0 | -0.0 to 0.0 | -0.8 to 1.0, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.4 to -0.4 | -0.6 to -0.6 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 2.5 s down, 1.2 s up | 2.5 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 4.0 | 4.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 86°/s (thigh_twist_01_l, frame 18) | 85°/s (thigh_twist_01_l, frame 18) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (abd_knee_pad_r in leg, frame 83) | 0.5 (abd_knee_pad_r in leg, frame 18) | at most 1.0 |
<!-- checks:end -->

### Sources

- PureGym. Seated hip abduction. [puregym.com/exercises/legs/inner-outer-thigh/seated-hip-abduction](https://www.puregym.com/exercises/legs/inner-outer-thigh/seated-hip-abduction/). Read 18 December 2026.
- Gravitus (Bryan Alger). Seated hip abduction: the ultimate guide. [gravitus.com/guides/exercises/seated-hip-abduction](https://gravitus.com/guides/exercises/seated-hip-abduction). Read 18 December 2026.
- StrengthLog. How to do hip abduction machine. [strengthlog.com/hip-abduction-machine](https://www.strengthlog.com/hip-abduction-machine/). Read 18 December 2026.
- Muscle & Strength’s hip abduction machine guide refused the request (HTTP 403) and was not read.
