# Dumbbell pullover (dumbbell)

## Sources
- [Lying Pullovers, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/37/lying-pullovers): lie face up on a bench, feet on the floor, arms straight above the chest, move the arms up and back over the head under control, then pull back to above the chest.
- [Pullover with barbell or dumbbell does not change muscle activation, Revista Brasileira de Medicina do Esporte (SciELO)](https://www.scielo.br/j/rbme/a/hgLVvr5bbPXfTmnJFrjmDFy/): supine on a flat bench, feet on the floor, glutes, upper back and head on the bench; start with arms extended vertically above the shoulders, lower the load behind the head by shoulder flexion, return over the chest; 2 s down, 2 s up; pectoralis major more active than latissimus dorsi, long head of triceps highly active; dumbbell and barbell equal.
- [Pullover versus pulldown across shoulder angles, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9362894): supine on a flat bench, elbows extended; shoulder flexion measured from the arm by the side (0) to overhead (180); pectoralis major activity peaks between about 90 and 135 degrees of shoulder flexion, and the pullover produces relatively high force at 135 and 180 degrees.
- ExRx and the NSCA pages could not be read (HTTP 403), so they are not cited.

## Where sources disagree
- Implement and grip: ACE uses two dumbbells, palms facing; the classic gym version and the SciELO study use one dumbbell held in both hands. Chosen: one dumbbell held vertically with both palms cupping the inner plate (the app names one dumbbell).
- Elbows: ACE and the PMC study keep them straight; most coaching uses a slight fixed bend to spare the elbow. Chosen: slight fixed bend, elbow inside angle about 150 to 175, unchanged through the rep.
- Bench orientation: lengthwise (both studies, ACE) versus across the bench with only the upper back supported (older bodybuilding style). Chosen: lengthwise, as in all three sources.

## Start position
Lying lengthwise on a flat bench, head, upper back and glutes on the bench, feet flat on the floor about hip width, knees bent about 80 to 110 degrees. Neutral spine with ribs down. One dumbbell held over the chest (above the lower part of the sternum) with both hands cupping the top plate, arms vertical (shoulder about 80 to 100), elbows slightly bent and locked in that bend. Head resting on the bench, eyes up.

## End position
Dumbbell lowered in an arc behind the head until the upper arms are about level with the ears and in line with the trunk (shoulder about 155 to 180), elbows still with the same slight bend. The weight sits behind and slightly below the top of the head, not far below bench level. Ribs stay down: the lower back does not arch off the bench, hips stay on the bench.

## Middle position (if needed)
Not needed.

## Camera
Third-pass review, 22 December 2026: now three-quarter side, azimuth 62, elevation 18. Both palms under the dumbbell's top end, the gap to the head and the arc behind it all show. The text below is the earlier choice.

Side view, azimuth 90, elevation 15. The arc of the arms from vertical to overhead is sagittal; a little elevation shows the bench top, the hands on the dumbbell and whether the hips stay down.

## Common faults
- Elbows bending and straightening through the rep (turns into a triceps extension).
- Lower back arching and ribs flaring as the weight goes overhead.
- Hips lifting off the bench.
- Weight dropped far below bench level (shoulder forced past its range).
- Dumbbell held loosely by the handle with the plates in line with the face.
- Head lifting off the bench.

## Primary muscles
Pectorals, lats, triceps (long head).

## Confidence
Medium. Start and end shapes and the angle convention are directly sourced; elbow bend and the end shoulder range follow the most common coaching standard and are marked coach to check.

```pose-rules
{
  "camera": {"view": "three-quarter side", "azimuth": 62, "elevation": 18, "why": "Both palms under the dumbbell's top end, the gap to the head and the arc behind it all show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "lats", "triceps"],
  "start": {"trunk": [-95, -85], "spine": "neutral", "knee": [80, 110], "hip": [145, 180], "shoulder": [80, 100], "elbow": [150, 178]},
  "end": {"trunk": [-95, -85], "spine": "neutral", "knee": [80, 110], "hip": [145, 180], "shoulder": [135, 180], "elbow": [150, 178]},
  "confidence": "medium",
  "coach_to_check": ["elbow 150 to 178 (slight fixed bend)", "end shoulder 155 to 180", "hip 145 to 180 with feet on the floor"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 55, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 55, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Elbow 150 to 178 and fixed, top shoulder 80 to 100, end about 135 to 180 only as mobility allows; feet flat, hip 145 to 180.
- The dumbbell held securely with both hands, ending slightly above the bench line if needed; ribs down, no lumbar arch, no shoulder pain; 180 is never forced.
- The dumbbell never clips the head.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Lying Pullovers (ACE), Pullover with barbell or dumbbell does not change muscle activation (SciELO), Pullover versus pulldown across shoulder angles (PMC)
Issues: none
Notes: Coach's points met as far as visible: both hands hold one dumbbell under the top plate, it clears the head, the overhead range is controlled and the ribs and low back stay down. ACE shows two dumbbells; the single dumbbell is a normal version. The man's near arm hides part of his face at the end.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `db-pullover`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym and WebMD returned 404.

### Positions

- **Top (start):** lying face up on a flat bench (BarBend), feet planted (BarBend), one dumbbell held at one end in both hands (BarBend), pressed up over the chest (BarBend) on almost straight arms (StrengthLog) with a slight bend in the elbows (both).
- **Stretch:** the dumbbell lowered behind the head (StrengthLog) until a stretch is felt in the chest and lats, as far as is comfortable (BarBend). The clip takes this to the upper arms close to in line with the trunk, 85 degrees back from straight up.
- **Return:** pulled back over the chest with the lats (BarBend).
- Throughout: the slight elbow bend does not change (both), the hips stay on the bench and the lower back is not over-arched (BarBend).

### Bar or hand path

An arc about the shoulders, from over the chest to behind the head.

### Tempo

2.0 s down, 0.4 s at the stretch, 1.4 s up, 0.4 s at the top. Loop 4.2 s. BarBend asks for slow, controlled reps; neither source gives numbers.

### Breathing cue points

Neither source gives one.

### Common faults the clip avoids

- Hips coming off the bench (BarBend): the hips stay within 1.5 cm of the pad.
- Forcing the range (BarBend): the stretch stops with the upper arms in line with the trunk.
- Bending the elbows to move the weight: the bend stays within 8 degrees.

### On these characters

- **Grip.** The goblet squat’s hold: palms on the sides of the dumbbell’s top end, fingers up it, thumbs opened so they stay out of its rim. Neither source describes the grip beyond “at one end with both hands”.
- **The dumbbell stays close to upright.** Held along the forearms, its lower end ran into the face at 55 to 60 degrees. It hangs within 3 degrees of upright until the arms are 75 degrees back, then turns 20 degrees with them; the wrists bend back to about 65 degrees at the stretch. Mapped on both bodies so it passes the face, crown and hair with at least 1.3 cm to spare.
- **Elbows 12 degrees bent** (“slight”), the same on both arms: the dumbbell sits 1.4 to 1.6 cm to one side so the two arms, which are not quite alike, bend the same.
- **Shorter pad.** The flat bench ends 6 cm past where the back of the head rests, leaving room behind the head for the dumbbell.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Elbows slightly bent | 12 to 12 | 12 to 12 | 8 to 30, every frame |
| Elbow bend stays the same | 0.0 to 0.0 | 0.0 to 0.0 | at most 8 |
| Dumbbell over the chest at the top (° upper arm from straight up, + towards the head) | -12 to -12 | -12 to -11 | -20 to 8 at top |
| Lowered behind the head to the stretch (° upper arm from straight up) | 89 to 89 | 91 to 92 | 70 to 100 at stretch |
| Upper back on the bench (cm) | -0.9 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Hips stay on the bench (cm) | -0.6 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Head on the bench (cm, hair included) | 0.4 to 0.4 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees bent, feet under them | 90 to 90 | 90 to 90 | 75 to 105, every frame |
| Hands on the top end of the dumbbell (cm gap) | -0.1 to -0.1 | -0.6 to -0.6 | -0.8 to 1.0, every frame |
| Dumbbell clears the head and trunk (cm) | 11 to 99 | 11 to 99 | 1.0 to 999, every frame |
| Dumbbell clears the bench (cm) | 35 to 99 | 38 to 99 | 1.0 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.4 s up | 2.0 s down, 1.4 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 281°/s (upperarm_twist_01_r, frame 103) | 279°/s (upperarm_twist_01_r, frame 104) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.9 (trunk in bench_pad, frame 0) | 0.6 (trunk in bench_pad, frame 62) | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Dumbbell pullover. [strengthlog.com/dumbbell-pullover](https://www.strengthlog.com/dumbbell-pullover/). Read 18 December 2026.
- BarBend. Dumbbell pullover. [barbend.com/dumbbell-pullover](https://barbend.com/dumbbell-pullover/). Updated 26 November 2024, read 18 December 2026.
