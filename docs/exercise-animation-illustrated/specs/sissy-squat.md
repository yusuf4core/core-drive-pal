# Assisted sissy squat

Note: no NSCA, ACE, NASM, ACSM or peer-reviewed source describes the sissy squat that I could find or open. The three sources below are coach-written guides (NASM-certified authors) and a physiotherapy exercise page. Treat all numbers as derived from their descriptions.

## Sources
- [Sissy Squat, BarBend (Jake Dickson, NASM-CPT, USAW-L2)](https://barbend.com/sissy-squat/): light grip on a rack or frame, heels lift as you descend, knees travel well past the toes, hips kept extended by squeezing the glutes, lean back only enough to balance, depth to tolerance; quadriceps prime movers; faults: leaning too far back, not bracing, rocking the shoulders to stand.
- [Sissy Squat, Garage Gym Reviews (Shane McLean, CPT)](https://www.garagegymreviews.com/sissy-squat): assisted version holding a rack or doorframe, feet hip to shoulder-width, rise on to the toes, knees forward over the toes, hips locked in extension, torso leans back as the knees bend; faults: hips bending, leaning too far back.
- [Assisted Sissy Squat, Rehab Hero](https://www.rehabhero.ca/exercise/assisted-sissy-squat-1): hold supports, heels rise with the balls of the feet planted, hips and spine neutral, lean back while bending the knees, return to fully upright.

## Where sources disagree
- Depth: "to tolerance" (BarBend), "until the knees pass the toes" (Garage Gym Reviews), "all the way to the mat" (Rehab Hero). Chosen: a moderate assisted depth, knee about 50 to 100 degrees inside angle.
- Heels: some start on flat feet and rise as they descend, others start on the toes. Chosen: flat feet standing, heels up at the bottom.

## Start position
- Standing tall, feet hip-width, one hand (or both) lightly holding an upright support at about hip to chest height.
- Knees and hips straight, trunk vertical, spine neutral, head neutral.

## End position
- Heels off the floor, weight on the balls of the feet. Knees driven far forward past the toes (shin angle about 35 to 70 degrees forward of vertical).
- Hips stay extended: a straight line from knees through hips to shoulders (hip inside angle about 150 to 180).
- Because the thighs tilt back, the whole trunk leans back about 15 to 60 degrees from vertical.
- Knee inside angle about 50 to 100. Hand still on the support, arm reaching forward for balance.
- Spine neutral, head in line with the trunk (chin not jutting).

## Middle position (if needed)
Not needed.

## Camera
Side view (azimuth 90, elevation 5). The defining features, knees forward, heels up and the straight knee-to-shoulder line leaning back, are all sagittal.

## Common faults
- Hips bending so the bottom moves back: this turns it into a normal squat.
- Leaning back further than needed, or arching the lower back.
- Heels staying flat at the bottom (restricts knee travel).
- Hanging off the support or pulling with the arms to stand.
- Dropping fast into the bottom.

## Primary muscles
quadriceps

## Confidence
Low. The shape is consistent across sources, but no source gives angles; all ranges are derived from geometry (coach to check).

```pose-rules
{
  "camera": {
    "view": "side",
    "azimuth": 90,
    "elevation": 5,
    "why": "Knees forward, heels up and the straight knee-to-shoulder line leaning back are all sagittal."
  },
  "symmetric": "legs",
  "middle": false,
  "muscles": [
    "quadriceps"
  ],
  "start": {
    "standing": true,
    "knee": [
      170,
      180
    ],
    "hip": [
      170,
      180
    ],
    "trunk": [
      -5,
      5
    ],
    "spine": "neutral"
  },
  "end": {
    "knee": [
      50,
      100
    ],
    "hip": [
      150,
      180
    ],
    "trunk": [
      -60,
      -15
    ],
    "ankle": [
      35,
      70
    ],
    "spine": "neutral"
  },
  "confidence": "low",
  "coach_to_check": [
    "end knee 50 to 100",
    "end hip 150 to 180",
    "end trunk -60 to -15",
    "end ankle 35 to 70"
  ]
}
```

## Integration notes

- One hand holds the support, so only the legs are checked as a pair.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: FAIL
Reviewed: 2026-12-19, against BarBend (Sissy Squat), Rehab Hero (Assisted Sissy Squat)
Issues:
- Both, end still: hips are bent and sat back, with the thigh near horizontal behind the knee. The sources want hips kept in extension (glutes squeezed) so knee, hip and shoulder form one leaning line, with knees travelling far forward over the toes. Move the knees forward and open the hips (BarBend, Rehab Hero)
- Man, end still: the trunk leans back about 60 degrees from vertical, far more than "just enough to balance"; it reads as a falling-back squat, not a sissy squat (BarBend)
- Both, end still: heels are barely visibly lifted; the sources say heels up, weight on the balls of the feet. Show a clear heel raise (BarBend, Rehab Hero)
- Both, end still: knees stop only just ahead of the toes and the range is short of the "far ahead of toes" or mat depth described (BarBend, Rehab Hero)
- Man, end still: the second hand reaches out past the pole with the arm well behind the other, which looks like flailing; keep a light grip on the support with the other arm forward for balance (BarBend)
Notes: Start still (upright, light hand on a pole, quads tinted) is fine. The support pole and quad highlight are right; the end shape is the problem.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `sissy-squat`. Bodies: male and female.
Evidence: three written guides (BarBend, GORNATION and Onnit, read on 18 December 2026). StrengthLog, Coach and Healthline returned 404.

### Positions

- **Start (top):** feet about hip to shoulder width (Onnit, GORNATION), weight on the balls of the feet, heels slightly up (GORNATION), a light hold on a sturdy upright in front (BarBend: a squat rack; GORNATION: hands only as much as needed for balance).
- **Down:** the knees push forward and down (GORNATION), far past the toes (BarBend), the heels rising further (BarBend, Onnit). The hips stay straight (Onnit: locked out; BarBend: in extension, glutes squeezed), so the body leans back in one line from the knees, just enough to balance (BarBend). Slow and controlled (all three).
- **Bottom:** as low as is comfortable and controlled (Onnit, BarBend), a moment’s pause (BarBend).
- **Up:** back to standing.

### Bar or hand path

One hand stays on the upright. The free arm rises in front as the knees bend, for balance (BarBend).

### Tempo

2.5 s down, 0.6 s at the bottom, 1.5 s up, 0.4 s at the top. Loop 5.0 s. The sources say slow, with no numbers.

### Breathing cue points

None of the sources gives one.

### Common faults the clip avoids

- Bending at the hips, which turns it into a squat (GORNATION, Onnit): hips straight within 15 degrees.
- Leaning too far back (BarBend): the lean is set so the body balances over the balls of the feet.
- Leaning on the hands (GORNATION): one hand only, the body balanced without it.

### On these characters

- **Depth.** Knees to 105 degrees. Onnit’s ideal is hamstrings on the calves, GORNATION’s knees near the floor; the clip shows a moderate, assisted depth that most people can reach.
- **Heels.** Raised 18 degrees at the top and 40 at the bottom.
- **Balance.** The shin angle at each depth is set so the body’s mean point sits over the balls of the feet.
- **Knees.** Onnit notes it can bother some knees; the app should say to stop short of pain.

### Checks and what the clips measure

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

### Sources

- BarBend. How to do the sissy squat. [barbend.com/sissy-squat](https://barbend.com/sissy-squat/). Read 18 December 2026.
- GORNATION. The assisted sissy squat. [gornation.com/blogs/calisthenics-exercises/assisted-sissy-squat](https://www.gornation.com/blogs/calisthenics-exercises/assisted-sissy-squat). Read 18 December 2026.
- Onnit Academy. What is the sissy squat. [onnit.com/academy/what-is-the-sissy-squat-and-why-your-workout-needs-it](https://www.onnit.com/academy/what-is-the-sissy-squat-and-why-your-workout-needs-it). Read 18 December 2026.
