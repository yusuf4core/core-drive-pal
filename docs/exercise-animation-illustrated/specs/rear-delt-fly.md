# Dumbbell rear delt fly (dumbbell)

## Sources
- [Dynamite Delts: ACE Research Identifies Top Shoulder Exercises, ACE ProSource 2015](https://www.acefitness.org/continuing-education/prosource/research-special-issue-2015/5320/dynamite-delts-ace-research-identifies-top-shoulder-exercises/): seated rear lateral raise was the top rear deltoid exercise (about 73 percent MVC); bent over with a flat back, raise the dumbbells out to the sides until the elbows reach shoulder height with the arms perpendicular to the torso, keep a fixed elbow bend of about 10 to 30 degrees, lower slowly.
- [Incline Reverse Fly, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/34/incline-reverse-fly/): arms hang with elbows slightly bent and palms facing; raise up and out until the arms are near shoulder height with the dumbbells in line with or slightly in front of the ears; squeeze the shoulder blades; faults: arching the back and raising the weights behind the head (shifts work to the lats).
- [Effect of hand position on EMG activity of the posterior shoulder musculature during a horizontal abduction exercise (Schoenfeld et al. 2013, J Strength Cond Res 27(10):2644-9), abstract via Europe PMC](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%22hand%20position%22%20%22posterior%20shoulder%22%20horizontal%20abduction%20Schoenfeld&resultType=core&format=json): a neutral grip produced more posterior deltoid and infraspinatus activity than a pronated grip during horizontal abduction.
- [Kneeling Reverse Fly, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/128/kneeling-reverse-fly/): shoulder blades down and back held throughout, no low-back arch (cable version, used for cues only).

## Where sources disagree
- Trunk angle: ACE coaching wants the trunk near parallel to the floor so the arms move in true horizontal abduction; the ACE research version is seated with the chest on the thighs; many gyms use a 45 degree hinge. Chosen: 60 to 90 from vertical, target near horizontal. Coach to check the lower limit.
- Elbow: slight fixed bend (ACE 10 to 30 degrees, inside 150 to 170) versus straight. Chosen: fixed slight bend.
- Grip: neutral (palms facing) is supported by the Schoenfeld study and ACE. Chosen: neutral.

## Start position
- Standing, feet hip width, knees soft (inside 150 to 175), hinged at the hips to a flat back 60 to 90 from vertical.
- Arms hang straight down under the shoulders, dumbbells together, palms facing, elbows slightly bent (150 to 170).
- Shoulder angle (upper arm to trunk line) about 55 to 100, depending on the trunk angle.
- Head in line with the spine, gaze to the floor.

## End position
- Arms raised out to the sides in a wide arc until the upper arms are level with the shoulders and perpendicular to the trunk, dumbbells in line with the shoulders (not behind the head), shoulder blades squeezed.
- Elbow bend unchanged (150 to 170).
- Shoulder angle about 75 to 100 (arm perpendicular to the trunk, now out to the side).
- Trunk and legs unchanged, no lifting of the chest.

Note for the checker: in the house shoulder convention the start and end shoulder angles are similar (arm perpendicular to the trunk both times). The real change is horizontal abduction: from arms hanging together under the chest to arms out to the sides at shoulder height.

## Middle position (if needed)
Not needed.

## Camera
Front three-quarter, azimuth 45, elevation 20. The arms travel out to the sides, which a pure side view hides (the near arm covers the far one and the motion is towards the camera). A pure front view hides the trunk angle. Forty-five degrees and slightly above shows both the flat back angle and the arms reaching shoulder height.

## Common faults
- Standing up or lifting the chest to swing the weights.
- Rounded back or over-arched lower back.
- Arms pulled back towards the hips like a row, or dumbbells travelling behind the head.
- Bending and straightening the elbows during the rep.
- Shrugging the shoulders towards the ears.
- Raising the arms above shoulder height.

## Primary muscles
rear deltoid, upper back

## Confidence
Medium. Arm path, elbow bend and end height are well sourced. The bent-over trunk angle for the standing dumbbell version comes from ACE coaching text and is a coach-to-check range.

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 45, "elevation": 20, "why": "Shows both the flat bent-over trunk and the arms arcing out to shoulder height, which a side view hides."},
  "figure_camera": {"view": "rear three-quarter, raised", "azimuth": 150, "elevation": 30, "why": "The rear shoulders and upper back face away from a front camera. From behind and above they lead, and both arms open level."},
  "symmetric": true,
  "middle": false,
  "muscles": ["rear deltoid", "upper back"],
  "start": {"knee": [145, 175], "hip": [75, 125], "trunk": [45, 90], "spine": "neutral", "elbow": [150, 170], "shoulder": [55, 100]},
  "end": {"knee": [145, 175], "hip": [75, 125], "trunk": [45, 90], "spine": "neutral", "elbow": [150, 170], "shoulder": [75, 100]},
  "confidence": "medium",
  "coach_to_check": ["trunk lower limit 60 (some coach a 45 degree hinge)", "hip 80 to 125", "knee 150 to 175", "start shoulder 55 to 100 depends on trunk angle"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 51, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 51, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Trunk about 45 to 90, hip 75 to 125, knee 145 to 175; the starting shoulder follows the lean.
- Top: upper arms roughly in the scapular plane, about 75 to 100, slight elbow bend.
- No swinging, no raising above a comfortable shoulder line, neck neutral.

View asked for, after launch (Yusuf, 21 December 2026): front or overhead view to verify symmetry.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light). Re-reviewed on 19 December 2026 after the pose changed.

Verdict: MINOR
Reviewed: 19 December 2026, against ACE Incline Reverse Fly, ACE Kneeling Reverse Fly
Issues:
- Both, end: the two arms are at different heights, one up near shoulder height and one low by the hip. Both dumbbells should rise to about shoulder height, level with each other (ACE Incline Reverse Fly).
- Both, start and end: the trunk is about 45 degrees at the start and much flatter at the end. Hold one fixed hinge angle for the whole rep (ACE Kneeling Reverse Fly: back still).
- Both, end: the purple patch sits on the mid-back. Tint the rear delts and upper back so the target reads (ACE Incline Reverse Fly: shoulders and back).
Notes: The sources cover the incline and kneeling versions, not the bent-over one, so judged on the shared cues: slight elbow bend, arms to about shoulder height, neutral back.

Checked by hand: the stills are drawn from a three-quarter view, and the arms are level in the measures (left and right within 5 degrees); the different heights are perspective.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `rear-delt-fly`. Bodies: male and female.
Evidence: two written guides (Sweat and BarBend, read on 18 December 2026). StrengthLog, Coach and Healthline returned 404, Muscle & Strength refused the request (403), and the ACE library index had no entry.

### Positions

- **Start (bottom):** feet shoulder width, knees a little bent, hinged at the hips (Sweat, BarBend), back straight and braced (BarBend), torso about parallel to the floor (Sweat). A dumbbell in each hand, palms facing each other (BarBend), arms hanging below the chest (Sweat), elbows slightly bent (Sweat, BarBend).
- **Top:** the arms raised out and up until level with the floor (BarBend) at shoulder height (Sweat), the elbows leading (BarBend), shoulder blades squeezed (Sweat, BarBend).
- **Down:** lowered slowly, with control (BarBend).

### Bar or hand path

An arc out to each side, in line with the shoulders, from hanging to level.

### Tempo

1.2 s up, 0.4 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.9 s. Neither source gives numbers.

### Breathing cue points

Out on the way up, in on the way down (Sweat).

### Common faults the clip avoids

- Shrugging the shoulders to the ears (BarBend): the shoulder joints move under 3 cm.
- Arching the lower back and swinging (BarBend): the trunk holds still within 3 degrees.

### On these characters

- **Trunk angle.** 72 degrees from upright, a little above parallel, the same as the dumbbell row. Sweat says parallel. Other guides in the search say nearly parallel, not fully.
- **Start.** Hanging under the shoulders (Sweat). BarBend starts in front of the knees.
- **Built from the lateral raise.** The same arm path in the room, without the lateral raise’s turn of the hands at the top.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Hinged, trunk near parallel to the floor (° from upright) | 72 to 72 | 72 to 73 | 60 to 90, every frame |
| No swinging: trunk does not move | 0.3 | 0.2 | at most 3 |
| Knees a little bent | 25 to 25 | 25 to 25 | 10 to 35, every frame |
| Arms hang under the shoulders at the bottom (° out from hanging) | 0.2 to 0.2 | 0.2 to 0.2 | -5 to 15 at bottom |
| Arms level with the floor at the top (° out from hanging, 90 is level) | 90 to 90 | 90 to 90 | 80 to 100 at top |
| Elbows a little bent | 8.0 to 8.0 | 7.6 to 7.6 | 3 to 20, every frame |
| Arms rise out to the sides: wrists in line with the shoulders (cm in front) | -0.0 to 0.0 | 0.0 to 0.0 | -6 to 10, every frame |
| Palms face each other at the bottom: handles level (° of tilt) | 0.0 | 0.0 | 0 to 6 at bottom |
| Handles point front to back (° off, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Wrists neutral, from the front (° of bend between hand and forearm) | 0.2 to 0.2 | 0.3 to 0.3 | 0 to 10, every frame |
| No shrugging: shoulder joints move little (cm) | 0.8 | 0.6 | at most 3.0 |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 11 to 25 | 13 to 46 | 1.0 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the spine (° between head and trunk) | 14 to 14 | 13 to 13 | 0 to 25, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 214°/s (upperarm_twist_01_r, frame 23) | 213°/s (upperarm_twist_01_r, frame 23) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Sweat. Bent-over reverse fly. [sweat.com/exercises/bent-over-reverse-fly](https://sweat.com/exercises/bent-over-reverse-fly.md). Read 18 December 2026.
- BarBend. How to do the reverse flye. [barbend.com/reverse-flye](https://barbend.com/reverse-flye/). Read 18 December 2026.
