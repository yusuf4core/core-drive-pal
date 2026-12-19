# Side plank (forearm, hold)

This is a hold. The start still is the set-up on the forearm with the hips down on the floor. The end still is the held position with the hips lifted into one straight line. The two stills show the lift into the hold, not a repeated movement.

## Sources
- [Side Plank, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/side-plank): lie on the side in a straight line from head to feet, feet stacked or staggered; forearm on the floor with the elbow directly under the shoulder; brace and lift the hips; head, torso and legs in one line, hips not sagging or rotating, torso not turning forward or back; faults are sagging hips, torso rotation, elbow too far forward or back, holding the breath. Primary: external obliques and quadratus lumborum; secondary: rectus abdominis, transversus abdominis, lateral hip stabilisers. Beginner holds 20 to 30 seconds.
- [Side plank on elbow, University of Calgary SHRED Injuries](https://ucalgary.ca/shred-injuries/all-sports/soccer/side-plank): straight line from head to ankles, elbow directly under the shoulders, free hand on the hip or reaching up; cues "raise hips slightly towards the ceiling" for sagging hips, "proud chest" and "pinch shoulders back" for a rolled shoulder, "long, strong neck" for a hanging head; faults are low hips, upper shoulder rolling in, elbow tucked too far back, head hanging. Work up to 20 to 30 seconds a side.
- [Side plank, Healthline](https://www.healthline.com/health/side-plank): legs straight and feet stacked, elbow under the shoulder with the forearm pointing away from the body, neutral neck, brace the core, lift the hips so the body is a straight line from ankles to head with the hips stacked and facing forward; faults are sagging hips, rotating, holding too long with poor form. Holds of 15 to 60 seconds; knees-down regression for beginners.

## Where sources disagree
- Feet: stacked or staggered (NASM) versus stacked (Healthline). Chosen: stacked, straight legs.
- Free arm: on the hip or reaching up (Calgary); NASM and Healthline do not specify. Chosen: free hand on the hip, which keeps the body line clear in the render.
- Hold time: 15 to 60 seconds (Healthline), 20 to 30 (NASM beginner, Calgary). Not drawn, only noted.
- No source gives the set-up pose with the hips down, so the start still is derived: the same side-lying position, forearm down, with the hips resting on the floor and the upper body propped.

## Start position
Lying on the side, legs straight and stacked. Lower forearm flat on the floor pointing across the body, elbow directly under the shoulder, elbow bent about 90. Hips resting on the floor, so the upper body is propped up on an incline and the body is not yet in one line: the hip angle between trunk and legs is about 145 to 172. Free hand on the hip. Head in line with the spine, hips and chest facing forward, not rolled.

## End position
Hips lifted off the floor into one straight line from the head through the hips to the ankles: hip about 170 to 180, knees straight. Elbow still directly under the shoulder, forearm on the floor, elbow about 90. Only the forearm and the side of the lower foot touch the floor. Hips and chest face forward, no rotation. Head neutral.

## Camera
Front view of the person, azimuth 0, elevation 8, the figure lying on its side facing the camera. The body line, hip sag and the height of the hips read best when the body runs left to right across the picture. A little elevation shows the forearm and elbow under the shoulder. In a pure side view the body points at the camera and the hip height cannot be judged. Coach to confirm azimuth 0 matches the rig's own forward axis.

## Common faults
- Hips sagging toward the floor.
- Torso or hips rotating forward or back.
- Elbow too far forward or back of the shoulder.
- Upper shoulder rolling in; head hanging.
- Hips piking up behind the line.
- Holding the breath.

## Primary muscles
obliques, abdominals (the quadratus lumborum is the other main worker and is not highlighted)

## Confidence
Medium. The held position and the elbow under the shoulder are agreed by all three sources. The hips-down start and every number are derived from body geometry; no source gives an angle.

```pose-rules
{
  "camera": {"view": "front", "azimuth": 0, "elevation": 8, "why": "The body runs across the picture, so hip height, the straight line and the elbow under the shoulder all read; a side view would point the body at the camera."},
  "symmetric": false,
  "middle": false,
  "muscles": ["obliques", "abdominals"],
  "start": {"knee": [170, 180], "hip": [145, 172], "trunk": [55, 75], "elbow": [80, 100], "shoulder": [50, 80], "spine": "neutral"},
  "end": {"knee": [170, 180], "hip": [170, 180], "trunk": [78, 90], "elbow": [80, 100], "shoulder": [70, 100], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": [
    "start hip [145, 172]: the side bend at the hips with the hips down and the trunk propped, derived from an incline of about 20 to 35 degrees, no source gives it",
    "start trunk [55, 75] and end trunk [78, 90]: derived from shoulder height over the floor, trunk measured from vertical in the line of the body",
    "shoulder [50, 80] and [70, 100]: upper arm vertical from the elbow to the shoulder, so it equals 90 minus the trunk's rise from horizontal, derived",
    "elbow 80 to 100: elbow under the shoulder with the forearm flat is described, the 90 is derived",
    "hip measured in the frontal plane (side bend), check the rig reports it that way",
    "azimuth 0 matches the rig's forward axis for a figure lying on its side"
  ],
  "sides": {"arm": "r"}
}
```

The ranges apply to the supporting side. The free arm rests on the hip and is not checked. Muscle tint on the obliques of the lifted side and the abdominals.
