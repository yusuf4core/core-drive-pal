# Prone back extension

Added 21 December 2026 for bodyweight plans (floor back work with nothing to pull on). Not in the first coach review.

## Sources
- [Supermans, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/9/supermans): face down, lift slowly and lower with control; no jerking; stop with any low-back pain.
- [Prone upper back extension, Physitrack](https://us.physitrack.com/home-exercise-video/prone-upper-back-extension): face down, lift the head and chest a little off the floor, looking at the floor, then lower with control.
- [Active prone back extensions, arms in W, Physitrack](https://us.physitrack.com/home-exercise-video/active-prone-back-extensions): trunk extension with the arms bent and the shoulder blades squeezed together; hands come off the floor with the chest.
- [Prone back extension, arms by your side, Physitrack](https://ca.physitrack.com/home-exercise-video/prone-back-extension---arms-by-your-side) (extra source): a few centimetres of lift, hips and legs stay on the floor.

## Where sources disagree
- Arms: by the sides, in a W or fingertips at the temples. Chosen: fingertips at the temples, elbows out (the app's cues).
- Height: all keep it small. Chosen: the chest a few centimetres up (trunk about 15 degrees off the floor).

## Start position
Face down, legs long on the toes, forehead over a folded towel, fingertips at the temples, elbows out to the sides.

## End position
Chest and head lifted a few centimetres (trunk about 60 to 82 from vertical), neck in line, looking at the floor; pelvis and legs stay on the floor; elbows stay out.

## Camera
Front three-quarter from above (azimuth 55, elevation 32): shows the chest lift and the elbows out.

## Common faults
- Throwing the head back; pushing up with the hands; lifting too high; legs coming up.

## Primary muscles
lower back (erector spinae), upper back (trapezius) holding the elbows back; glutes secondary.

## Confidence
Medium. The lift height is "a few centimetres" in every source; the trunk angle is derived.

```pose-rules
{
  "camera": {"view": "front three-quarter, raised", "azimuth": 55, "elevation": 32, "why": "Shows the chest lift off the mat and the elbows out."},
  "figure_camera": {"view": "rear three-quarter, raised", "azimuth": 118, "elevation": 35, "why": "The lower back leads and the lift of the chest off the mat shows."},
  "symmetric": true,
  "muscles": ["lower back", "trapezius"],
  "start": {"trunk": [82, 98], "hip": [160, 180], "knee": [160, 180], "elbow": [15, 80], "shoulder": [60, 135], "spine": "neutral", "advisory": ["hip"]},
  "end": {"trunk": [60, 82], "hip": [145, 180], "knee": [160, 180], "elbow": [15, 80], "shoulder": [60, 135], "spine": "neutral", "advisory": ["hip"]},
  "confidence": "medium",
  "coach_to_check": ["end trunk 60 to 82: derived from a lift of a few centimetres; not in the first coach review"]
}
```

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 21 December 2026, against Supermans (ACE Exercise Library); Prone upper back extension (Physitrack); Active prone back extensions, arms in W (Physitrack)
Issues: none
Notes: Hands by the temples with elbows wide, a small chest lift, head in line looking at the floor, hips and legs on the mat, back extensors highlighted. In the end still the head pad is left uncovered in front of the head; harmless, but it could sit under the forehead at the start only or be removed.
