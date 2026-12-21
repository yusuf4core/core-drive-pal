# Prone Y-T-W raise

Added 21 December 2026 for bodyweight plans (floor back work with nothing to pull on). Not in the first coach review.

## Sources
- [Prone scapular stabilization series (I, Y, T, W, O formation), ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/249/prone-scapular-shoulder-stabilization-series/): face down, arms placed in each letter shape; the lift comes from the shoulder blades, not the low back, with only mild arching; slow, controlled, a few repetitions of each shape.
- [Prone Y's, Fitbod](https://fitbod.me/exercises/prone-y-s): face down, arms overhead in a Y, thumbs up; squeeze the shoulder blades to lift the arms just off the floor, pause, lower; head and chest stay still.
- [Shoulder W raise in prone, Physitrack](https://us.physitrack.com/home-exercise-video/shoulder-w-raise-in-prone): face down, elbows bent to about 90 in a W; squeeze the shoulder blades back and down to lift the arms; small and smooth.
- [How to do the Y raise, Livestrong](https://livestrong.com/article/13767627-y-raise-exercise) (extra source): lower and middle trapezius and rotator cuff; neck relaxed, not cranked up.

## Where sources disagree
- How many shapes: ACE adds I and O; the others give Y, T and W. Chosen: Y, T, W (the app's name).
- Head: ACE and Livestrong keep the head down in line; some videos lift it. Chosen: forehead over a folded towel, looking at the floor.

## Start position
Y: face down on a mat, legs long, forehead over a folded towel. Arms straight overhead, about 30 to 45 degrees out from the line of the body, lifted just off the floor (shoulder about 135 to 150). Chest and hips stay down.

## Middle position
T: arms straight out to the sides, lifted just off the floor (shoulder about 90).

## End position
W: elbows bent to about 90, upper arms out and down towards the ribs, hands level with the head, all lifted just off the floor; shoulder blades squeezed back and down.

## Camera
Three-quarter from above (azimuth 50, elevation 28): the arm shapes are made in the floor plane, so a side view would hide them.

## Common faults
- Shrugging; lifting from the low back; cranking the neck up; swinging the arms high.

## Primary muscles
trapezius (middle and lower), upper back (rhomboids), rear deltoids.

## Confidence
Medium. The shapes are agreed by all sources; the angles are read from the letters, not measured.

```pose-rules
{
  "camera": {"view": "three-quarter, raised", "azimuth": 50, "elevation": 28, "why": "The Y, T and W are made in the floor plane: only a raised view shows them."},
  "symmetric": true,
  "muscles": ["trapezius", "upper back", "rear deltoid"],
  "start": {"trunk": [82, 98], "hip": [160, 180], "knee": [160, 180], "shoulder": [125, 165], "elbow": [155, 180], "spine": "neutral", "advisory": ["trunk", "hip"]},
  "middle": {"trunk": [82, 98], "shoulder": [75, 110], "elbow": [155, 180], "spine": "neutral"},
  "end": {"trunk": [82, 98], "hip": [160, 180], "knee": [160, 180], "shoulder": [25, 80], "elbow": [65, 115], "spine": "neutral", "advisory": ["trunk", "hip"]},
  "frames": {"middle": 36},
  "confidence": "medium",
  "coach_to_check": ["all angles read from the letter shapes, not measured; not in the first coach review"]
}
```

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 21 December 2026, against Prone scapular stabilization series (ACE Exercise Library); Shoulder W raise in prone (Physitrack)
Issues:
- Both, end (W): elbows sit out near shoulder height, closer to a goalpost than a W; draw the elbows down to about 45 degrees from the sides, hands near the shoulders (ACE; Physitrack)
Notes: Start Y (arms overhead in a Y) and middle T (straight arms at 90, thumbs up) read well. Head stays on the pad, legs and hips down, upper back highlighted. Arm hover height is hard to judge from this camera but nothing looks over-lifted.
