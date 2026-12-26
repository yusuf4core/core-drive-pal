# Dumbbell bent-over row

The app names the two-arm, standing bent-over row with a dumbbell in each hand. Researched as that (not the one-arm bench-supported row).

## Sources
- [4 Upper-body Movements for Beginners, ACE](https://www.acefitness.org/resources/everyone/blog/5241/4-upper-body-movements-for-beginners/): dumbbell bent-over row: feet slightly wider than shoulder width, slight knee bend, a dumbbell in each hand with palms facing, hinge at the hips with a straight line from head to hips, pull the dumbbells to the abdomen; advanced version bends until the torso is parallel to the floor.
- [Bent-Over Row, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/): barbell version: slight knee bend, bend forward at the hips, back flat, lower until the elbows are completely straight, pull towards the belly button.
- [ACE-Sponsored Research: What Is the Best Back Exercise?, ACE Certified, April 2018](https://www.acefitness.org/continuing-education/certified/april-2018/6959/ace-sponsored-research-what-is-the-best-back-exercise/): bent-over row with slight knee bend, flat back, hinged at the hips; best for erector spinae and among the best for middle and lower trapezius and infraspinatus; lats lower than pull-ups.
- [Dumbbell Row, StrengthLog](https://www.strengthlog.com/dumbbell-row/): back flat and parallel to the ground, neck neutral looking at the floor, drive the elbow up close to the body, pull towards the hip for back emphasis; primary lats, traps, rear delts.

## Where sources disagree
- Trunk angle: ACE advanced and StrengthLog say parallel to the floor (trunk about 90); ACE beginner gives no angle; other coaching uses about 45 degrees. A Baechle and Earle textbook excerpt (seen in a search snippet only, not opened) puts the shoulders 10 to 30 degrees above the hips. Chosen: trunk 45 to 85 degrees from vertical, ideal about 60 to 75.
- Grip: ACE dumbbell version uses palms facing (neutral); the barbell version is overhand. Chosen: neutral grip, palms facing.
- Pull target: abdomen (ACE), belly button (ACE barbell), towards the hip (StrengthLog). Chosen: dumbbells to the lower ribs or upper abdomen, elbows close to the sides.

## Start position
Feet hip to shoulder width, knees softly bent, hinged at the hips with a flat back, trunk about 60 to 75 degrees forward. A dumbbell in each hand, palms facing, arms hanging straight down under the shoulders. Shoulder blades set, neck neutral, eyes to the floor a little ahead of the feet. Dumbbells over the mid-foot to just in front of it.

## End position
Same hinge and leg position (no standing up). Elbows driven back and up close to the sides, bent about 70 to 100 degrees, dumbbells at the lower ribs or upper abdomen, upper arms in line with or just behind the trunk. Shoulder blades squeezed together. Back still flat.

## Middle position (if needed)
Not needed.

## Camera
Side view, slightly above: azimuth 80, elevation 10. The hinge angle, flat back, knee bend and elbow path are sagittal; turning 10 degrees from pure side and raising slightly keeps the far arm visible.

## Common faults
- Rounded lower or upper back.
- Torso rising up during the pull (standing up to row).
- Knees locked straight or deep squat.
- Shrugging, or elbows flaring wide (becomes a rear-delt row).
- Head craned up to look forward.
- Dumbbells drifting far in front of the feet.

## Primary muscles
lats, upper back, rear deltoid, biceps

## Confidence
Medium. Hinge, grip, flat back and pull path are well sourced. Trunk range reflects a real disagreement. Knee, hip, shoulder and load numbers are estimates.

```pose-rules
{
  "camera": {"view": "side, turned slightly to the front", "azimuth": 80, "elevation": 10, "why": "Hinge angle, flat back, knee bend and elbow path are sagittal; slight turn and elevation show both arms."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 137, "elevation": 22, "why": "As the barbell row: from behind and above the working back leads, and both hands show on the handles."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lats", "upper back", "rear deltoid", "biceps"],
  "start": {"knee": [140, 175], "hip": [75, 135], "trunk": [45, 85], "elbow": [160, 180], "shoulder": [40, 90], "spine": "neutral", "load_fwd_cm": [-5, 12], "advisory": ["load_fwd_cm"]},
  "end": {"knee": [140, 175], "hip": [75, 135], "trunk": [45, 85], "elbow": [65, 105], "shoulder": [0, 40], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["trunk range 45 to 85 (sources split between about 45 and parallel)", "knee range", "hip range (follows from trunk and knee)", "shoulder angles: start roughly equals trunk lean with arms hanging; end upper arm in line with or just behind the trunk, measured unsigned", "load_fwd_cm"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 50, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 50, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Trunk about 45 to 85, knee about 140 to 175 and hip about 75 to 135 go together.
- Arms hang straight down, then pull towards the lower ribs; torso still.
- Top shoulder about 0 to 40 of extension; the load over the midfoot is not judged on its own.
- No shrugging, no big lower-back movement.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light). Re-reviewed on 19 December 2026 after the pose changed.

Verdict: PASS
Reviewed: 19 December 2026, against ACE Bent-Over Row, StrengthLog Dumbbell Row
Issues: none
Notes: Hinged torso, flat back, soft knees, dumbbells hang under the shoulders then pull to the hips with elbows back. Lats and mid-back tinted. Woman's head looks slightly dropped at the end; fine for a teaching image.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `dumbbell-row`. Bodies: male and female. Redone on 17 December 2026 to Yusuf’s brief.

**Sources, plainly.** No page from ACE, NASM, the NSCA or ExRx that I could read describes the two-dumbbell bent-over row. ACE’s bent-over row is the barbell one, NASM has no page at the addresses tried, and ExRx and the NSCA refuse automated reading. The only descriptions of this exercise I found are on commercial training sites (Sweat, Nike, Generation Iron, PureGym), listed under Sources. They agree on a neutral grip, elbows kept near the sides and a still, flat back. None gives an angle. The numbers below come from Yusuf’s brief, and they are for the coach to confirm.

### Positions

- **Start:** hinged forward with the trunk a little above parallel, knees soft, back flat. A dumbbell in each hand, palms facing each other, arms hanging straight under the shoulders.
- **Pull:** the elbows travel back close to the ribs. The trunk does not move.
- **Top:** upper arms 40° from the trunk, the dumbbells beside the lower ribs, halfway between hip and shoulder. Wrists neutral.
- **Lower:** back to long arms, by the same path.

### Bar or hand path

Each hand travels a straight line from under the shoulder to beside the lower ribs. The dumbbells never reach the hips or thighs: they stay at least 2.2 cm clear of the legs on both bodies. Both hands move together.

### Tempo

0.9 s up, 0.3 s held, 1.4 s down, 0.4 s at the bottom. Loop 3.0 s, as the barbell row. Every move eases in and out.

### Breathing cue points

- Out on the pull (0 to 0.9 s).
- In on the way down (1.2 to 2.6 s).

As the barbell row’s spec. None of the pages read gives a different cue.

### Common faults the clip avoids

- Dumbbells swinging back into the hips or thighs (the fault in the first version of this clip).
- Elbows flaring wide.
- Trunk rising with the pull (Fenwick 2009 supports the still trunk for the barbell row).
- Wrists curling.
- Rounded back.

### On these characters

- **What “30 to 45° from the torso” is taken to mean.** The angle between the upper arm and the line from shoulder to hip, measured in space at the top: 40° on both bodies. Most of that is the elbow travelling back, behind the trunk. Seen from above the back, the elbows are 12° out from the trunk. If the brief meant the flare seen from above (elbows 30 to 45° out to the sides), the elbows would sit 14 to 19 cm outside the shoulders, which is not close to the ribs, so I took the first reading. This is the one judgement in the clip that is mine. Say if you meant the other.
- **Where the dumbbells finish.** The handle centres are halfway between the hip joints and the shoulder joints, level with the front of the lower ribs (9 to 10 cm below the line from hip to shoulder, which runs through the middle of the body).
- **Trunk.** 72° from upright on both bodies, held within 0.1°. The first version was at 63°.
- **Forearms.** 13° forward of plumb at the top, so the hand ends under the lower ribs and not beside the hip.
- **Grip.** Neutral: palms facing each other, handles fore and aft. Wrists within 2.1° of straight.
- **Seen from the app’s camera,** the camera was moved 10° towards the front so the dumbbells read as outside the thighs.
- **Rules.** The rules for this clip were rewritten to the brief before the clip was rebuilt (upper arm angle, elbows close in every frame, where the dumbbells finish, clear of the legs, wrists within 15°). Nothing was loosened afterwards. The first build of the new solver put the dumbbells beside the hip crease and failed the “beside the lower ribs” rule; the forearm angle was changed, not the rule.
- **Knee bend and stance** are the barbell row’s.

### Still pose guides

- **Camera:** side (azimuth 90 degrees from the front, elevation 5), orthographic.
- **Start:** arms hanging, frame 0 of the clip. **End:** the dumbbells pulled in, frame 31.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/dumbbell-row-<body>-<start|end>.png`.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 27 of 27 pass, female: 27 of 27 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Trunk a little above parallel | 72 to 72 | 72 to 72 | 60 to 80, every frame |
| Trunk does not move | 0.0 | 0.1 | at most 3 |
| Knees soft | 30 to 30 | 30 to 30 | 15 to 35, every frame |
| Arms straight at the bottom: elbow | 6.0 to 6.0 | 6.0 to 6.0 | 0 to 12 at bottom |
| Hands hang under the shoulders at the bottom (cm, + is towards the feet) | 0.4 to 0.4 | 0.3 to 0.3 | -4 to 4 at bottom |
| Elbows bend past a right angle at the top | 119 to 119 | 119 to 119 | peak 95 to 150 |
| Upper arms 30 to 45° from the trunk at the top (° between the upper arm and the line from shoulder to hip) | 40 to 40 | 40 to 40 | 30 to 45 at top |
| Elbows stay close to the ribs (cm outside the shoulder joints) | 0.7 to 5.5 | 1.4 to 5.3 | -6 to 10, every frame |
| Dumbbells finish beside the lower ribs (handle centre: 0 at the hip joints, 1 at the shoulder joints) | 0.5 | 0.5 | 0.35 to 0.6 at top |
| Hands come up beside the trunk at the top (cm below the line from hip to shoulder) | 9.2 to 9.2 | 9.6 to 9.8 | -4 to 12 at top |
| Dumbbells never reach the hips or thighs (cm clear of the legs) | 2.1 to 10.0 | 2.2 to 11 | 1.5 to 999, every frame |
| Both hands move together: wrist heights (cm apart) | 0.3 to 0.3 | 0.2 to 0.2 | 0 to 1.5, every frame |
| Palms face each other (° from facing straight inwards) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 20, every frame |
| Wrists neutral, seen from the side (° of bend between hand and forearm) | 0.0 to 1.9 | 0.0 to 2.1 | 0 to 15, every frame |
| Dumbbells clear the body (cm) | 2.1 to 10.0 | 2.2 to 11 | 0.5 to 999, every frame |
| Hands closed on the handles (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the trunk (° between them) | 28 to 28 | 27 to 27 | 0 to 30, every frame |
| Knees over the toes (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Lowering is slower than lifting | 1.4 s down, 0.9 s up | 1.4 s down, 0.9 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 188°/s (upperarm_twist_01_l, frame 13) | 187°/s (upperarm_twist_01_l, frame 13) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Sweat: dumbbell bent-over row. [sweat.com](https://sweat.com/exercises/dumbbell-bent-over-row). A commercial training app. Read 17 December 2026.
- Nike: three dumbbell row variations. [nike.com](https://www.nike.com/il/a/three-dumbbell-row-variations-to-challenge-your-upper-body-strength). A commercial article. Read 17 December 2026.
- Generation Iron: two-arm dumbbell row exercise guide. [generationiron.com](https://generationiron.com/two-arm-dumbbell-row-exercise-guide/). A commercial site. Read 17 December 2026.
- PureGym: dumbbell bent-over row. [one.puregym.com](https://one.puregym.com/exercises/back/rows/dumbbell-bent-over-row). A gym chain’s guide. Read 17 December 2026.
- ACE Exercise Library: bent-over row (barbell, not this exercise). [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/). Read 17 December 2026.
- Fenwick CMJ, Brown SHM, McGill SM. Comparison of different rowing exercises: trunk muscle activation and lumbar spine motion, load, and stiffness. *J Strength Cond Res* 2009;23(2):350-358. [PubMed](https://pubmed.ncbi.nlm.nih.gov/19197209/). About the barbell row and two other rows, not this one. As cited in the barbell row’s spec, not re-read.
- Sevilmiş E, and others. 2024. A study that measured a “dumbbell row” but gives no technique. According to PubMed. [doi:10.1177/00315125241279086](https://doi.org/10.1177/00315125241279086)
