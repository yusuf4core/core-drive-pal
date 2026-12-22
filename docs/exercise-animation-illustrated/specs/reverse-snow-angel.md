# Reverse snow angel

Added 21 December 2026 for bodyweight plans (floor back work with nothing to pull on). Not in the first coach review.

## Sources
- [Reverse snow angels, BodBot](https://www.bodbot.com/Exercises/1098/Reverse-snow-angels): face down, arms just off the floor; sweep them in a wide arc from the sides to overhead and back without touching down; upper back and rear shoulders.
- [Reverse snow angel, The Prehab Guys](https://library.theprehabguys.com/vimeo-video/reverse-snow-angel/): face down, forehead on a towel; arms hover and sweep from the hips to overhead, shoulder blades back and down, no shrug.
- [I did a reverse snow angel every day for a week, Tom's Guide](https://www.tomsguide.com/features/i-did-a-reverse-snow-angel-every-day-for-a-week-heres-what-happened): sweep the arms from overhead to the hips and back, hovering; beginners may keep the chest on the floor or bend the elbows slightly; lower and middle trapezius and rhomboids.

## Where sources disagree
- Start: BodBot and Tom's Guide start overhead, The Prehab Guys at the hips. Chosen: at the sides (the still order does not change the movement).
- Chest: some lift it slightly. Chosen: chest on the floor (the beginner version).

## Start position
Face down, legs long, forehead over a folded towel. Arms by the sides, palms down, hovering just off the floor (shoulder 0 to 35).

## Middle position
Arms straight out to the sides, still hovering (shoulder about 90).

## End position
Arms overhead, still hovering (shoulder 145 to 180), elbows straight or a little bent.

## Camera
Three-quarter from above (azimuth 50, elevation 28): the sweep is in the floor plane.

## Common faults
- Arms touching down; shrugging overhead; lifting the chest high and arching the low back.

## Primary muscles
trapezius (middle and lower), upper back, rear deltoids (lats secondary).

## Confidence
Medium: the path is agreed; the hover height is not given as a number.

```pose-rules
{
  "camera": {"view": "side, high", "azimuth": 90, "elevation": 55, "why": "The sweep is in the floor plane: only a high view shows it. Side-on and high (third-pass review, 22 December 2026, page 24) so the overhead finish reads as arms by the ears, not a V foreshortened from the head end."},
  "symmetric": true,
  "muscles": ["trapezius", "upper back", "rear deltoid"],
  "start": {"trunk": [82, 98], "hip": [160, 180], "knee": [160, 180], "shoulder": [0, 35], "elbow": [150, 180], "spine": "neutral", "advisory": ["trunk", "hip"]},
  "middle": {"trunk": [82, 98], "shoulder": [75, 110], "elbow": [150, 180], "spine": "neutral"},
  "end": {"trunk": [82, 98], "hip": [160, 180], "knee": [160, 180], "shoulder": [145, 180], "elbow": [150, 180], "spine": "neutral", "advisory": ["trunk", "hip"]},
  "frames": {"middle": 30},
  "confidence": "medium",
  "coach_to_check": ["hover height and the shoulder ranges read from the descriptions; not in the first coach review"]
}
```

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 21 December 2026, against Reverse snow angels (BodBot); Reverse snow angel (The Prehab Guys)
Issues:
- Both, end: arms stop in a wide V about 30 to 45 degrees off the head line; carry them further so they finish overhead, close to the ears (The Prehab Guys; BodBot)
Notes: Start with hands by the hips, middle with straight arms out to the sides, head resting on the pad, hips and legs down, and the upper back and rear shoulders highlighted all match the sources.
