# Nordic curl negative (bodyweight, kneeling)

## Sources
- [Nordic hamstring curl, Human Kinetics (excerpt from the NSCA manual)](https://us.humankinetics.com/blogs/excerpt/nordic-hamstring-curl): padded kneeling, ankles flexed with toes on the floor, a partner or fixed equipment holds the ankles, feet and lower legs; torso upright, hips extended, glutes on, a straight line from ear to hip to knee, arms hanging at the sides or resting on the thighs; brace, let the knees extend so the body falls slowly forward, resist with the hamstrings; lower until the chest is within 2 inches (5 cm) of the floor, hands reach out near the bottom to slow the fall like the bottom of a push-up; no joint angles given. Primary: hamstrings and posterior chain, glutes for hip extension.
- [Nordic hamstring curl, University of Calgary SHRED Injuries](https://ucalgary.ca/shred-injuries/all-sports/soccer/nordic-hamstring-curl): partner holds just below the calf; brace the trunk and squeeze the glutes; hands in front ready to catch; lean forward slowly from the knees until the tension is felt, then fall the rest of the way and catch with the hands; straight line from head to knees, hips not bent; faults are falling too quickly and bending at the hips. Level 1, 3 to 5 reps.
- [Kinematic and electromyographic analysis of variations in Nordic hamstring exercise, Sarabon, Marusic, Markovic, Kozinc, PLoS One 2019;14(10):e0223437](https://pmc.ncbi.nlm.nih.gov/articles/PMC6808554): standard exercise with the lower leg flat and a neutral hip instruction; peak hip plus knee torque came at about 56 degrees of knee extension from the start (so most people lose control around halfway down); the hip stayed near neutral (about 9 degrees of flexion at peak torque); hands rest along the body at the start. Knee angle there is measured from 0 at the kneeling start, not the inside angle used here.

## Where sources disagree
- How far down: Human Kinetics lowers until the chest is within 5 cm of the floor with the hands catching like a push-up bottom; Calgary lowers under control only as far as the person can, then falls and catches; the PLoS data show control commonly ends about 56 degrees into the range. Chosen: the full-range bottom (chest about 5 cm off the floor, hands down), because the stills show the end of the lowering, with the note that real lifters may stop earlier.
- Hands: held at the sides or on the thighs (Human Kinetics) versus held in front ready to catch (Calgary). Chosen: arms hanging at the sides at the start, hands on the floor at the end.
- Hips: strict straight line (Human Kinetics, Calgary) versus a small hip flexion seen in measured trials (PLoS, about 9 degrees). Chosen: straight, hip 165 to 180, which allows a little give.
- Support: a partner (Calgary, Human Kinetics) or fixed equipment (Human Kinetics). Chosen: no partner or anchor is drawn on the figure; the ankles are simply fixed to the floor. Coach to confirm whether an anchor prop is wanted.

## Start position
Kneeling upright on a pad, thighs vertical, shins flat on the floor, ankles held and toes on the floor. Knees about 90. Hips extended (170 to 180), glutes on, trunk upright (about 0), ear, hip and knee in one vertical line. Arms hang at the sides, shoulders back. Head neutral, eyes forward.

## End position
Body still one straight line from the head to the knees, tipped forward to nearly horizontal, trunk about 72 to 90 from vertical. Knees extended to about 155 to 180 (thighs near horizontal), hips still straight (165 to 180). Chest about 5 cm above the floor, hands on the floor under the shoulders with the elbows bent about 70 to 110, as at the bottom of a push-up. Head in line with the spine.

## Camera
Side view, azimuth 90, elevation 5. The straight line from head to knees, the lack of hip bend and the forward tilt all read in the sagittal plane. A small elevation stops the near arm hiding the far one.

## Common faults
- Bending at the hips (bottom pushed back, pike) instead of staying tall from head to knees.
- Falling too fast instead of lowering under control.
- Lumbar arching or sagging in the lower back.
- Head craned up or dropped.
- Not holding the ankles down, so the heels lift.

## Primary muscles
hamstrings, glutes

## Confidence
Medium. The positions and the 5 cm depth are sourced (Human Kinetics, Calgary). No source gives a joint angle in the inside-angle convention, so all numbers below are derived from the described geometry and the PLoS knee data.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "The straight line from head to knees, hip bend and forward tilt are sagittal; slight elevation separates the arms."},
  "symmetric": true,
  "middle": false,
  "muscles": ["hamstrings", "glutes"],
  "start": {"knee": [80, 100], "hip": [170, 180], "trunk": [-5, 8], "elbow": [150, 180], "shoulder": [0, 30], "spine": "neutral"},
  "end": {"knee": [155, 180], "hip": [165, 180], "trunk": [72, 90], "elbow": [70, 110], "shoulder": [5, 50], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": [
    "start knee [80, 100]: thighs vertical and shins on the floor gives 90, derived from the kneeling description",
    "end knee [155, 180]: derived from chest 5 cm off the floor and body length, no source gives an angle",
    "end trunk [72, 90]: derived from the 5 cm chest height, no source gives an angle",
    "end elbow [70, 110] and shoulder [5, 50]: borrowed from the push-up bottom that Human Kinetics names",
    "whether to draw a partner or anchor on the ankles"
  ]
}
```
