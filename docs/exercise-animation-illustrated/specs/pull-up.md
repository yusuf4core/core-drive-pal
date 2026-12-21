# Weighted pull-up

Clip id `pull-up`. The app names the weighted pull-up. Body positions match a standard pull-up; the difference is a weight belt with a plate (or a dumbbell) hanging from the hips. Check the clip carries the load.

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
Front-side three-quarter, azimuth 60, elevation 0. Eye level with the bar shows whether the chin clears it. The three-quarter angle shows the grip width and both elbows, plus the elbow bend and body line that a pure front view hides.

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
  "camera": {"view": "front three-quarter", "azimuth": 60, "elevation": 0, "why": "At bar height it shows the chin clearing the bar, grip width and both elbows bending evenly."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lats", "upper back", "biceps"],
  "start": {"elbow": [165, 180], "shoulder": [160, 180], "trunk": [-10, 10], "hip": [160, 180], "spine": "neutral"},
  "end": {"elbow": [25, 90], "shoulder": [10, 65], "trunk": [-25, 5], "hip": [150, 180], "spine": "neutral", "advisory": ["elbow", "shoulder"]},
  "confidence": "medium",
  "coach_to_check": ["end elbow [40, 90] and shoulder [15, 60]: not given as numbers in the studies opened", "end trunk [-25, 5]: a slight lean back is normal, not measured", "hip ranges assume straight legs; crossed bent knees are also acceptable"],
  "symmetry_advisory": ["start"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 29, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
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

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against NASM Exercise Library Pull-up; BarBend Weighted pull-up
Issues:
- Both, all stills: the clip is a weighted pull-up but no belt, dumbbell or vest is drawn. Add the load or rename the clip (BarBend)
- Man, end: chin is only about level with the bar; it should clear it (NASM, BarBend)
- Grip looks overhand and slightly wider than shoulders, which is correct (NASM)
Notes: Dead hang start with straight arms is good; lats tinted. Slight lean back at the top is acceptable.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `pull-up`. Bodies: male and female.
Evidence: measured elbow motion (Youdas 2010) and muscle activity (Dickie 2017).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/pull-up.md`.

### Positions

- **Start:** a full hang, overhand grip a little wider than the shoulders, legs still.
- **Pull:** shoulder blades draw down first, then the elbows drive down to the sides.
- **Top:** chin over the bar, chest towards it.
- **Lower:** under control to a full hang. No drop.

### Bar or hand path

The body rises almost straight up under the bar. The hands do not move on it.

### Tempo

1.2 s up, 0.3 s at the top, 1.8 s down, 0.5 s hanging. Loop 3.8 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- Out on the way up (frame 0 to 1.2 s).
- In on the way down (1.5 to 3.3 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Kipping or swinging the legs.
- Half reps that stop short of a full hang.
- Craning the chin over the bar instead of pulling higher.
- Shrugged shoulders at the top.

### On these characters

None beyond the general notes in the report.

### Still pose guides

- **Camera:** front three-quarter (azimuth 30 degrees from the front, elevation 8), orthographic.
- **Start:** the dead hang, frame 0 of the clip. **End:** the top, chin over the bar, frame 40.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/pull-up-<body>-<start|end>.png`.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 17 pass, female: 17 of 17 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Full hang at the bottom: elbow | 2.2 to 2.3 | 2.3 to 9.3 | 0 to 15 at hang |
| Chin clears the bar at the top (cm above the top of the bar) | 3.0 | 3.0 | 0.5 to 12 at top |
| Elbow range of motion (3D, Youdas 2010: 93 ± 15 to a lower top) | 154 to 154 | 150 to 157 | 90 to 160 |
| No kipping: hip angle change | 5.7 | 6.1 | at most 10 |
| No swinging: trunk angle change | 8.3 | 7.9 | at most 15 |
| Head and body stay clear of the bar (cm) | 2.7 to 31 | 4.0 to 28 | 0.5 to 999, every frame |
| Feet off the floor (cm) | 6.6 to 66 | 9.5 to 65 | 5 to 999, every frame |
| Grip a little wider than the shoulders (grip width / shoulder width) | 1.3 to 1.3 | 1.3 to 1.3 | 1.1 to 1.6, every frame |
| Hands stay put on the bar: knuckle drift (cm) | 0.2 | 0.0 | at most 1.5 |
| Hands closed on the bar (cm gap, palm and fingers) | -0.7 to -0.7 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 6.6 | 9.5 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 261°/s (index_03_r, frame 2) | 205°/s (lowerarm_l, frame 28) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Youdas JW, Amundson CL, Cicero KS, Hahn JJ, Harezlak DT, Hollman JH. Surface electromyographic activation patterns and elbow joint motion during a pull-up, chin-up, or perfect-pullup rotational exercise. *J Strength Cond Res* 2010;24(12):3404-3414. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21068680/)
- Dickie JA, Faulkner JA, Barnes MJ, Lark SD. Electromyographic analysis of muscle activation during pull-up variations. *J Electromyogr Kinesiol* 2017;32:30-36. [PubMed](https://pubmed.ncbi.nlm.nih.gov/28011412/)
