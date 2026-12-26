# Seated cable row

## Sources
- [Seated Row, ACE Exercise Library](https://www.acefitness.org/exerciselibrary/48/seated-row): narrow handle, feet on the platform with knees bent, back straight and chest lifted, pull the elbows back close to the ribs until the handle touches the stomach, pause, avoid any lean back.
- [Seated Machine Row Close Grip, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/seated-machine-row-close-grip): neutral close grip, shoulders back and down, drive the elbows back, retract the shoulder blades, stop the return just short of full extension; faults: pulling with the arms, rounding, leaning forward too far, momentum; primary lats and rhomboids, secondary middle trapezius, rear delt, biceps.
- [Seated Cable Row, NFPT](https://nfpt.com/seated-cable-row/): allows a start with the trunk forward about 45 degrees, finishing upright, chest out, shoulder blades squeezed; faults: rounding the back when reaching forward.
- [Pulling Exercises for Strength Training and Rehabilitation, J Funct Morphol Kinesiol 2017](https://mdpi.com/2411-5142/2/3/33): seated cable row shoulder sagittal range about 79 to 82 degrees; thoracic and lumbar curvature changes small (about 5 to 8 degrees), so the spine stays near neutral.

## Where sources disagree
- Trunk at the start: NFPT allows reaching forward to about 45 degrees; ACE and NASM keep the back upright and list leaning as a fault. Chosen: upright or slight forward lean (up to about 20 degrees) at full reach, upright at the finish.
- End: handle to the stomach (ACE) vs towards the torso (NASM). Chosen: handle to the upper abdomen.

## Start position
- Seated on the bench, feet on the platform, knees slightly bent (about 140 to 175).
- Trunk upright or a little forward, spine neutral, chest up. Arms straight forward, neutral grip on a V handle.
- Shoulders allowed to come slightly forward but not rounded. Head neutral.

## End position
- Trunk vertical (no lean back past about 10 degrees), chest up.
- Elbows pulled back close to the ribs and behind the trunk, elbow inside angle about 50 to 100. Handle touching the upper abdomen.
- Shoulder blades squeezed together and down. Head neutral. Knees unchanged.

## Middle position (if needed)
Not needed.

## Camera
Side view (azimuth 90, elevation 5). Shows trunk lean, the straight arm at the start and the elbow passing behind the trunk at the finish.

## Common faults
- Rowing by swinging the trunk back (lean back past vertical).
- Rounded back while reaching forward.
- Shrugging; elbows flaring wide.
- Short range: arms not straight at the start or handle not reaching the abdomen.
- Locking the knees straight.

## Primary muscles
lats, upper back, rear deltoid, biceps

## Confidence
Medium. High for the positions; elbow and shoulder end ranges are coaching standard (coach to check).

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Trunk angle, straight arm reach and the elbow passing behind the trunk are all sagittal."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 120, "elevation": 14, "why": "From behind the side the lats and mid back lead, and both hands show on the V-handle at the belly."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lats", "upper back", "rear deltoid", "biceps"],
  "start": {"trunk": [-5, 20], "hip": [70, 115], "knee": [140, 175], "elbow": [160, 180], "shoulder": [70, 100], "spine": "neutral"},
  "end": {"trunk": [-10, 5], "hip": [70, 115], "knee": [140, 175], "elbow": [50, 105], "shoulder": [0, 45], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["start trunk up to 20 forward", "end elbow 50 to 100", "end shoulder 0 to 45", "hip ranges"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 66, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 66, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Start trunk -5 to +20, end -10 to +5; hips about 70 to 115; elbow 50 to 105; upper arm 0 to 45 of extension.
- Feet secure, knees soft; reach with the shoulder blades forward without lower-back rounding; pull to the lower ribs; no rocking.
- Footplates clearly distinct from the base.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against ACE Exercise Library Seated Row; NFPT Seated Cable Row
Issues: none
Notes: Feet on the plate, knees soft, arms extended at start, handle to the midsection with an upright chest at the end, lats and mid back tinted. Start trunk is a little more upright than the 45 degree hinge NFPT describes, which is acceptable.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `cable-seated-row`. Bodies: male and female.
Evidence: three written guides (PureGym, REP Fitness and BarBend, read on 18 December 2026). StrengthLog returned
404; ACE’s library has no seated row page.

### Positions

- **Set-up:** seated on the bench facing the low pulley (all three), feet braced on the foot plate (PureGym, REP), knees slightly bent (REP, BarBend), a V-handle in both hands with a neutral grip (REP, BarBend).
- **Stretch:** arms extended in front with a slight bend at the elbows (REP), the shoulders drawn a little forward, not forced (PureGym), torso mainly upright (all three).
- **Squeeze:** the handle rowed to the belly (PureGym: the belly button; REP: the abdomen), elbows driven back close to the body (REP, BarBend), shoulder blades squeezed together (PureGym, REP), chest up (BarBend, REP).
- **Return:** arms extended slowly back to the start (PureGym, REP), without slumping (REP).

### Bar or hand path

Along the cable, from in front of the knees back to the belly, the cable running from the pulley between the feet.

### Tempo

1.0 s pull, 0.5 s squeeze, 1.6 s return, 0.4 s at the stretch. Loop 3.5 s. PureGym and REP: return slowly; none give counts.

### Breathing cue points

None of the three gives one.

### Common faults the clip avoids

- Leaning back to move the load (all three): the trunk never goes past 4 degrees behind upright.
- Too much forward lean at the stretch (PureGym, REP): at most 15 degrees.
- Elbows flaring (REP): at most 6 cm outside the shoulder joints at the squeeze.

### On these characters

- **Kit:** a new low-row station: bench, a floor rail to the cable tower, two foot plates 70 degrees up (one per foot, the cable between them), the pulley low in front, and a V-handle (upright grips 11 cm apart, struts to the clip). Still: `out/character-review/final/kit/seated-row-station-light.png` and `-dark.png`.
- **Handle height at the squeeze:** the grips are upright, so the fists sit below the handle’s middle. The middle comes in 21 cm above the hip joints so the fists, not the handle’s centre, land at the belly button and clear the thighs.
- **Elbows:** each body turns the elbows out only as far as keeps the forearms out of the waist at the squeeze (the pass-through check’s own measure): 0.3 on the female, 0.425 on the male.
- **The stretch** ends where the more bent elbow is at 12 degrees: the arms differ by a few millimetres.
- Ankles 18 cm below the hip joints, knees 25 degrees bent.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Arms extended at the stretch (elbow) | 2.3 to 12 | 8.8 to 12 | 0 to 15 at stretch |
| Handle to the belly at the squeeze (cm, fists off the belly) | 2.2 | 2.4 | 0.5 to 4 at squeeze |
| Handle at belly height at the squeeze (cm above the hip joints) | 21 | 20 | 12 to 28 at squeeze |
| Elbows drawn back behind the shoulders at the squeeze (cm) | 7.1 | 9.0 | 5 to 40 at squeeze |
| Elbows close to the body at the squeeze (cm outside the shoulder joints) | 5.2 | 4.8 | -10 to 6 at squeeze |
| Torso upright at the squeeze, no leaning back: trunk | 2.4 | 2.2 | -4 to 5 at squeeze |
| Shoulders forward a little at the stretch, not forced: trunk | 4.0 | 5.2 | 2 to 15 at stretch |
| Never leaning back: trunk | 2.4 to 4.0 | 2.2 to 5.2 | -4 to 15, every frame |
| Knees slightly bent | 25 to 25 | 25 to 25 | 12 to 40, every frame |
| Feet on the foot plate (cm, soles off the plate) | -0.0 to 0.0 | -0.0 to 0.0 | -0.8 to 1.0, every frame |
| Seated on the bench (cm, hips off the pad) | -0.6 to -0.5 | -0.6 to -0.6 | -1.0 to 1.0, every frame |
| Head in line with the spine (° between head and trunk) | 0.3 to 4.5 | 0.2 to 4.8 | 0 to 25, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Hands closed on the handle (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.0 s up | 1.6 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 19 | 17 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 141°/s (upperarm_r, frame 14) | 142°/s (upperarm_r, frame 14) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0.3 (forearm in trunk, frame 29) | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (leg in bench_pad, frame 29) | 0.6 (leg in bench_pad, frame 27) | at most 1.0 |
<!-- checks:end -->

### Sources

- PureGym. Seated cable row. [puregym.com/exercises/back/rows/seated-cable-row](https://www.puregym.com/exercises/back/rows/seated-cable-row/). Read 18 December 2026.
- REP Fitness. How to do a seated cable low row. [repfitness.com/blogs/training/how-to-do-a-seated-cable-low-row](https://repfitness.com/blogs/training/how-to-do-a-seated-cable-low-row). Read 18 December 2026.
- BarBend. Seated cable row. [barbend.com/seated-cable-row](https://barbend.com/seated-cable-row/). Read 18 December 2026.
