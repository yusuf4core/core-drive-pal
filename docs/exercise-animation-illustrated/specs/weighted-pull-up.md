# Weighted pull-up

Clip `weighted-pull-up` (22 December 2026), drawn for the third-pass review's missing redraw (page 28: "show actual added weight ... verify grip and chin clearance"). It replaces the `pull-up` clip, which showed no load and folded the elbow to 18 at the top. A plate hangs on two chains from a belt round the waist; the overhand grip is 1.55 times the shoulder joints' width.

## Sources
- [Pull-up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/pull-up): grip slightly wider than the shoulders, start from a free hang with straight arms, set the shoulder blades down, drive the elbows down, pull until the chin clears the bar or the chest nears it, core stable, controlled lowering; faults are kipping, pulling with the arms only, partial range, uncontrolled descent; primary lats and rhomboids, secondary biceps, middle trapezius, rear deltoid.
- [Prinold and Bull 2016, Scapula kinematics of pull-up techniques, J Sci Med Sport (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4916995): standard ("front") pull-up uses palms forward about shoulder width; the wide grip reaches about 90 degrees of abduction with external rotation and reduced scapular motion, linked to higher shoulder impingement risk.
- [Garavaglia et al. 2023, Biomechanical characterisation of the pull-up exercise, Sport Sciences for Health](https://www.springermedizin.de/biomechanical-characterisation-of-the-pull-up-exercise/25821538): pronated grip about 15 cm wider than shoulder width, start in a hang, a rep counts only when the chin passes above the bar; left and right elbows should move symmetrically.
- [Weighted pull-up, BarBend (Eric Bugera, CSCS)](https://barbend.com/weighted-pull-up) (extra source): overhand grip, load on a weight belt with plates, a dumbbell or a vest; brace glutes and core, do not jump into the hang or let the load sway; pull until the chin is about level with the bar; lats prime movers, biceps and forearms assist.

## Where sources disagree
- Grip width: shoulder width (Prinold), slightly wider (NASM), 15 cm wider than shoulders (Garavaglia). Chosen: slightly wider than shoulder width, palms forward. Very wide grips are avoided (impingement risk).
- Top: chin over the bar (Garavaglia, NASM) or chest near the bar (NASM); BarBend chin about level. Chosen: chin clearly above the bar.

## Start position
Dead hang from an overhead bar, palms forward, hands slightly wider than the shoulders. Elbows straight (165 to 180), arms overhead (shoulder 160 to 180), shoulder blades just set down (not fully shrugged to the ears). Body vertical, legs straight and together or knees bent with ankles crossed, feet off the floor. Belt round the hips with the plate hanging between the thighs. Neutral spine, head neutral, looking forward.

## End position
Chin above the bar, elbows bent and pulled down and slightly back toward the ribs (elbow about 40 to 90), upper arms near the sides (shoulder 15 to 60), chest up toward the bar, shoulder blades down and back. Body still close to vertical with at most a slight lean back, no kip. Plate still hanging under the hips. Neck neutral, not craned to get the chin over.

## Camera
Front three-quarter, azimuth 32, elevation 0. Eye level with the bar shows whether the chin clears it. The three-quarter angle shows the grip width and both elbows, plus the elbow bend and body line that a pure front view hides.

## Common faults
- Chin short of the bar, or neck craned to reach it.
- Kipping, swinging or legs kicking; the plate swinging.
- Half hang at the bottom (elbows still bent).
- Shoulders shrugged to the ears at the bottom or rolled forward at the top.
- Very wide grip, or uneven pull (one elbow lower).
- Large back arch or excessive lean back.

## Primary muscles
lats, upper back, biceps (rear deltoid, forearms assist).

## Confidence
Medium. Positions are well sourced; joint angles at the top were not reported numerically in the studies found.

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 32, "elevation": 0, "why": "Nearer the front: the belt, chains and plate, the grip width, both elbows and the chin over the bar all show."},
  "figure_camera": {"view": "rear", "azimuth": 177, "elevation": 6, "why": "From behind, both hands show on the bar and the plate hangs on its chain in the middle, between the legs (26 December 2026 notes)."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lats", "upper back", "biceps"],
  "start": {"elbow": [165, 180], "shoulder": [160, 180], "trunk": [-10, 10], "hip": [160, 180], "spine": "neutral"},
  "end": {"elbow": [25, 90], "shoulder": [10, 65], "trunk": [-25, 5], "hip": [150, 180], "spine": "neutral", "advisory": ["elbow", "shoulder"]},
  "confidence": "medium",
  "coach_to_check": ["end elbow [40, 90] and shoulder [15, 60]: not given as numbers in the studies opened", "end trunk [-25, 5]: a slight lean back is normal, not measured", "hip ranges assume straight legs; crossed bent knees are also acceptable"],
  "symmetry_advisory": ["start"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 29, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"},
  "coach_review_dec22": {"file": "4Core_Exercise_Correction_Review_22_December_2026.pdf", "page": 28, "verdict": "MISSING REDRAW"}
}
```

## Coach review, 21 December 2026 (page 29, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- A standard bodyweight pull-up, or a belt with a visible, secure weight.
- Controlled overhand hang, then the chin just above the bar, head neutral, elbows down rather than curling the wrists.
- Elbow about 25 to 90 and shoulder about 10 to 65 are advisory; test the grip and clearance before accepting 18.
- Mild lean -25 to +5; straight or bent legs. Fix the rig's symmetry and recheck from the front; no 5 degree rule near straight elbows.

View asked for, after launch (Yusuf, 21 December 2026): front view to recheck symmetry.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Pull-up (NASM Exercise Library), Weighted pull-up (BarBend)
Issues:
- Both, start and end: the lats are the prime movers but are barely tinted. At the end the purple shows almost only on the upper arms, so it reads as an arm exercise. Show the lat tint from the front edge or use a rear view (NASM, BarBend)
- Woman, end: her chin is only about level with the bar and hard to read. Raise her slightly so it clearly clears (NASM; level is enough for BarBend)
Notes: Coach's main point is met: a dip belt with a hanging plate is clear in every still. Straight-arm hang, grip just wider than the shoulders and still body are good. Man's chin clears the bar. Palm direction is hard to confirm at this size.
