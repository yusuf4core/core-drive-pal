# Barbell row (bent-over barbell row)

## Sources
- [Exercise Technique module 3.0 to 3.3 (TSAC), NSCA](https://www.nsca.com/contentassets/24f7e187e9aa4a588439c9612231c7fd/tsac-module-3.0--3.3.pdf): bent-over row key points: feet slightly wider than shoulder width, flex at the hip with the torso near parallel to the floor, stationary neutral spine, knees slightly flexed, pull the bar to the upper abdomen. Errors: rounding the back, swinging, shrugging, heels rising. Primary muscles: lats, teres major, middle trapezius, rhomboids, posterior deltoid, elbow flexors.
- [Bent-Over Row, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/): pronated grip, wrists, elbows and shoulders in line, bend forward at the hips with a straight back and slight knee bend, lower until the elbows are straight, pull the bar towards the belly button with a flat back.
- [Barbell Row: Muscles Worked and Proper Form, StrengthLog](https://strengthlog.com/barbell-row): feet about shoulder width, double overhand grip slightly wider than shoulder width, neutral back, a more horizontal torso targets the mid and upper back, pull to the lower abdomen or low chest, scapulae protract at the bottom and retract at the top, avoid swinging.
- [Barbell row transcript, University of Nebraska Medical Center](https://www.unmc.edu/cfhl/_documents/barbell_row_transcript.txt): feet under the hips, hands just outside the shoulders, hinge so the chest is "between 40 to 60 degrees", pull the elbows straight back to the upper abdomen, eyes on the floor a short way ahead.
- [Comparison of different rowing exercises, Fenwick, Brown and McGill, J Strength Cond Res 2009 (full text PDF)](https://www.backfitpro.com/medical-scientific-articles/2009/[80]Fenwick,C.M.J.(2009)Comparison-of-different-rowing-exercises[J.Strength-and-Cond.].pdf): standing bent-over row done with the trunk flexed over the hips and a neutral-spine instruction still showed 22.9 degrees of lumbar flexion and the largest lumbar load of the rows tested. Supports keeping the spine neutral in the images and not showing a rounded back.

## Where sources disagree
- Trunk angle: NSCA says near parallel to the floor; UNMC gives 40 to 60 degrees (reference line not stated); StrengthLog says more horizontal for back emphasis. Chosen: clearly bent over, 50 to 85 degrees from vertical, ideal about 70 (between the "45 degree" and "parallel" schools).
- Stance: NSCA slightly wider than shoulder width, UNMC under the hips, StrengthLog shoulder width. Chosen: about hip to shoulder width.
- Bar target: upper abdomen (NSCA, UNMC) versus belly button (ACE) versus low chest (StrengthLog). Chosen: upper abdomen / lower ribs.

## Start position
- Bent over at the hips, trunk about 70 degrees from vertical (50 to 85), spine neutral, head in line with the spine, eyes on the floor a little ahead.
- Knees slightly bent (about 140 to 170 inside angle, coach to check), shins near vertical, weight over midfoot.
- Arms straight, hanging vertically from the shoulders, bar under the shoulders and over the midfoot, scapulae slightly protracted.
- Grip: pronated, slightly wider than shoulder width.

## End position
- Same trunk angle, hips and knees unchanged (no swing).
- Bar touching the upper abdomen, elbows pulled back past the torso, about 60 to 105 degrees at the elbow, scapulae retracted, shoulders not shrugged.
- Bar path roughly vertical, staying over the midfoot.

## Middle position (if needed)
Not needed.

## Camera
Third-pass review, 22 December 2026: now three-quarter side, azimuth 58, elevation 12. Past the smaller plates: the grip, the bar's gap to the thighs and abdomen, and the flat back. The text below is the earlier choice.

Side view, azimuth 90, elevation 5: shows trunk angle, neutral spine, knee bend, the vertical bar path and the elbow driving past the torso.

## Common faults
- Rounded or over-arched back; trunk rising towards upright during the pull; swinging with the hips.
- Bar pulled to the chest with flared elbows, or to the thighs.
- Shrugged shoulders; heels lifting; bar drifting forward of the midfoot; head cranked up.

## Primary muscles
lats, upper back, rear deltoid, trapezius

## Confidence
Medium. Trunk and spine guidance is well sourced; knee, hip and shoulder numbers are geometric estimates from the sourced posture (coach to check).

```pose-rules
{
  "camera": {"view": "three-quarter side", "azimuth": 58, "elevation": 12, "whole": ["plate"], "why": "Past the smaller plates: the grip, the bar's gap to the thighs and abdomen, and the flat back."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 125, "elevation": 20, "whole": ["plate", "sleeve"], "why": "From in front the back muscles were out of sight. From behind and above they lead, with both hands on the bar and the flat back."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lats", "upper back", "rear deltoid", "trapezius"],
  "start": {"knee": [140, 170], "hip": [85, 130], "trunk": [60, 80], "ankle": [3, 20], "elbow": [165, 180], "shoulder": [45, 90], "spine": "neutral", "load_fwd_cm": [-5, 10], "advisory": ["trunk", "load_fwd_cm"]},
  "end": {"knee": [140, 170], "hip": [85, 130], "trunk": [60, 80], "ankle": [3, 20], "elbow": [50, 110], "shoulder": [0, 50], "spine": "neutral", "load_fwd_cm": [-5, 10], "advisory": ["elbow", "shoulder", "trunk", "load_fwd_cm"]},
  "confidence": "medium",
  "coach_to_check": ["knee 140 to 170", "hip 85 to 130", "shoulder angles", "load_fwd_cm", "end elbow 60 to 105"],
  "frame_warnings": ["Bar near the midfoot", "Elbows bend past a right angle at the top"],
  "frame_dropped": ["Bar touches the torso at the top"],
  "coach_review_dec22": {"date": "22 December 2026", "file": "4Core_Exercise_Correction_Review_22_December_2026.pdf", "page": 26, "verdict": "VERIFY / FIX", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Third-pass review, 22 December 2026 (page 26 and page 29, VERIFY / FIX)

From `4Core_Exercise_Correction_Review_22_December_2026.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings.

- Bar approaches the abdomen as is comfortable; no forced touch, no overshooting elbow travel.
- Close bar path with no thigh collision, balanced stance, braced spine, neutral head.
- Trunk about 60 to 80 from vertical is descriptive.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Bent-Over Row (ACE Exercise Library); Barbell Row: Muscles Worked and Proper Form (StrengthLog)
Issues:
- Both, start and end: the lats show only as a small patch at the waist, while the side of the trunk stays grey. They are a primary muscle, so extend the tint (StrengthLog)
- Woman, start and end: purple still spills on to the back of the neck and hair. Keep it on the back and rear shoulder (coach's note)
- Both, start and end: the near hand looks laid along the bar, with no clear finger wrap. Close it into a plain overhand grip (ACE, StrengthLog)
- Man, start and end: the head still sits slightly forward of the trunk line. Draw it back a little (coach's note)
Notes: Hip hinge, soft knees, straight arms at the start and a pull to the lower abdomen are right, and the trunk stays steady. The plates no longer hide the hands. The bar looks clear of the thighs, but this angle cannot prove it: check from the side.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `barbell-row`. Bodies: male and female.
Evidence: written guidance (ACE, NSCA). Fenwick 2009 measured spine motion and load, which supports the still trunk, and gives no limb angles.
Builds on the 2D spec `docs/exercise-animation-pilot/specs/barbell-row.md`.

### Positions

- **Start:** hinged forward with the trunk a little above parallel, knees soft, back flat, bar hanging at arm’s length, overhand grip a little wider than the shoulders.
- **Pull:** the bar comes to the upper abdomen, elbows travelling back past the trunk.
- **Top:** bar against the body, shoulder blades squeezed.
- **Lower:** back to long arms. The trunk does not move.

### Bar or hand path

From under the shoulders up and back to the upper abdomen (56% of the way from hip to shoulder). It stays within 5 cm of the midfoot.

### Tempo

0.9 s up, 0.3 s squeeze, 1.4 s down, 0.4 s at the bottom. Loop 3.0 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- Out on the pull (frame 0 to 0.9 s).
- In on the way down (1.2 to 2.6 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Standing up as the bar rises.
- Rounding the back.
- Short reps that stop before the body.
- Shrugging the bar up with the arms only.

### On these characters

The trunk is 63° from upright (27° above parallel), at the upright end of the rule, so the bar stays near the midfoot with these arm lengths.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Trunk a little above parallel | 63 to 63 | 63 to 63 | 60 to 80, every frame |
| Trunk does not move | 0.0 | 0.1 | at most 3 |
| Knees soft | 33 to 33 | 33 to 33 | 15 to 35, every frame |
| Arms straight at the bottom: elbow | 6.0 to 6.0 | 5.9 to 6.0 | 0 to 12 at bottom |
| Bar touches the torso at the top (cm gap) | 1.3 | 1.3 | 0 to 3 at top |
| Elbows bend past a right angle at the top | 129 to 130 | 133 to 134 | peak 95 to 150 |
| Bar near the midfoot (cm, + is forward) | 4.4 to 5.0 | 4.2 to 5.0 | -18 to 6, every frame |
| Bar clears the legs (cm) | 4.3 to 9.5 | 4.8 to 12 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the trunk (° between them) | 25 to 25 | 23 to 23 | 0 to 30, every frame |
| Knees over the toes (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Grip a little wider than the shoulders (grip width / shoulder width) | 1.3 to 1.3 | 1.3 to 1.3 | 1.1 to 1.6, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.4 s down, 0.9 s up | 1.4 s down, 0.9 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 142°/s (upperarm_twist_01_r, frame 13) | 153°/s (upperarm_twist_01_r, frame 13) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: bent-over row. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/)
- Fenwick CMJ, Brown SHM, McGill SM. Comparison of different rowing exercises: trunk muscle activation and lumbar spine motion, load, and stiffness. *J Strength Cond Res* 2009;23(2):350-358. [PubMed](https://pubmed.ncbi.nlm.nih.gov/19197209/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, bent-over row. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
