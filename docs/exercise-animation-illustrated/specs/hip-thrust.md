# Barbell hip thrust

## Sources
- [Barbell Hip Thrust, Contreras, Cronin and Schoenfeld, NSCA Strength and Conditioning Journal 33(5) 2011, hosted copy](https://www.lookgreatnaked.com/articles/barbell_hip_thrust.pdf): the NSCA Exercise Technique column. Upper back across a padded bench slightly below the low-bar squat position, bar padded and placed at the hip crease, feet about shoulder width at a distance that gives a 90 degree knee with a vertical shin at the top, spine and pelvis neutral (slight arch fine, no excessive lumbar hyperextension), knees track over toes, head and neck stay in line with the spine, hips rise until the torso is parallel with the ground (optionally a little higher into hyperextension), 1-count hold, bar lightly returns to the floor. Muscles: gluteus maximus, hamstrings, adductor magnus, erector spinae, quadriceps.
- [A comprehensive biomechanical analysis of the barbell hip thrust, Brazil et al., PLoS ONE 2021 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8006986/): 19 trained men at 70% 1RM. Hip extensor range 75 plus or minus 19 degrees, knee extension only 21 plus or minus 7 degrees, knee flexion about 108 degrees at peak hip moment (near the bottom), pelvic-trunk near neutral. Hip extensor demand far exceeds knee and pelvic-trunk demand; ankle negligible.
- [Understanding the barbell hip thrust, ACE (American Council on Exercise)](https://www.acefitness.org/continuing-education/certified/november-2019/7403/understanding-the-barbell-hip-thrust/): shoulders on a bench, knees bent, feet flat, bar across the top of the hips on a pad, move to full hip extension. Targets the gluteal complex.
- [Barbell glute hip thrust, Human Kinetics excerpt (Contreras)](https://us.humankinetics.com/blogs/excerpt/barbell-glute-hip-thrust): mid back on a 30 to 40 cm bench, feet about hip width, knees about 90 degrees, hips driven up until parallel to the floor, chin tucked, lower until the backside is 2.5 to 5 cm above the floor; do not cut the last 10 to 15% of range for load.

## Where sources disagree
- Foot width: shoulder width (NSCA column) versus hip width (Human Kinetics excerpt). Both are normal; the image should show roughly hip to shoulder width.
- Head: NSCA says the head tracks in line with the spine; the later Contreras excerpt says tuck the chin. Chosen: neutral neck, slight chin tuck, eyes forward towards the knees at the top (not looking at the ceiling).
- Top position: torso parallel to the floor with hips at neutral (NSCA, HK) versus a little extra hip hyperextension (NSCA allows about 10 degrees). Chosen: hips at neutral, which is the standard.

## Start position
Bottom of the rep, bar about to leave the floor. Upper back (just below the shoulder blades) across the long edge of a bench about 30 to 40 cm high. Bar padded and sitting in the hip crease. Feet flat, hip to shoulder width, toes forward or slightly out. Hips low, buttocks a few cm above the floor. Torso slopes down from the bench to the hips (about 45 to 70 degrees back from vertical, coach to check: derived from bench height and torso length, not measured in a source). Knee more bent than at the top (about 60 to 85 degrees inside angle, from Brazil et al. 108 degree knee flexion at peak moment and about 20 degrees of knee extension through the lift). Hip about 85 to 120 degrees. Spine neutral, neck in line. Hands holding the bar either side of the hips.

## End position
Lockout. Hips fully extended (hip about 175 to 180 degrees), torso parallel to the floor, so trunk about -90 (lying-on-back direction). Knees at about 90 degrees with shins vertical (ankle about 0). Ribs down: the extension comes from the hips, not the lower back. Knees over the toes, not caved in. Head in line, chin slightly tucked. Bar directly over the hips.

## Middle position (if needed)
Not needed.

## Camera
Third-pass review, 22 December 2026: now three-quarter side, azimuth 55, elevation 14. The padded bar in the hip crease, both hands on it, the bench under the shoulder blades and the level finish all show. The text below is the earlier choice.

Side view, azimuth 90, elevation 5. The movement is entirely sagittal: knee angle, vertical shin, torso parallel to the floor and hip extension all read from the side.

## Common faults
- Lumbar hyperextension at the top (ribs flare, back arches over the bench instead of the hips extending).
- Feet too far away (knee well over 90, shin slanting forwards of vertical, work moves to hamstrings) or too close (knee well under 90, heels lift).
- Stopping short of full hip extension.
- Knees caving inwards.
- Head thrown back looking at the ceiling, or chin jammed to the chest.
- Back sliding up or down the bench; bar sitting on the stomach rather than the hip crease.

## Primary muscles
Glutes. (Hamstrings, quadriceps and erector spinae assist; the bent knee reduces hamstring contribution.)

## Confidence
High for the top position (90 degree knee, vertical shin, torso parallel to the floor, hip neutral: NSCA plus two others). Medium for the bottom position numbers.

```pose-rules
{
  "camera": {"view": "three-quarter side", "azimuth": 55, "elevation": 14, "whole": ["plate"], "why": "The padded bar in the hip crease, both hands on it, the bench under the shoulder blades and the level finish all show."},
  "figure_camera": {"view": "rear side", "azimuth": 104, "elevation": 9, "whole": ["plate", "sleeve"], "why": "Close to the side: the bench under the shoulder blades, the head clear of it with the chin tucked, the bar in the hip crease, and the glutes leading in both pictures."},
  "symmetric": true,
  "middle": false,
  "muscles": ["glutes"],
  "start": {"knee": [60, 95], "hip": [85, 120], "trunk": [-70, -45], "spine": "neutral"},
  "end": {"knee": [80, 100], "hip": [170, 180], "trunk": [-100, -80], "ankle": [-10, 10], "spine": "neutral"},
  "confidence": "high",
  "coach_to_check": ["start trunk [-70, -45]: derived from a 30 to 40 cm bench and torso length, not measured in a source", "start knee [60, 85] and hip [85, 120]: derived from Brazil et al. ranges of motion"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 37, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 37, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Start trunk -70 to -45, knee about 60 to 95 and hip about 85 to 120, depending on bench and proportions.
- Lower shoulder blades on a secured bench, a padded bar centred on the hip crease, feet flat, shins about vertical at the top.
- Chin slightly tucked, ribs down; stop at hip extension, not a lumbar arch.
- Hands steady the bar; plates not cropped.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against A comprehensive biomechanical analysis of the barbell hip thrust (Brazil et al., PMC), Barbell glute hip thrust (Human Kinetics), Understanding the barbell hip thrust (ACE), and the coach's note
Issues:
- Both, end: the padded bar reads slightly high, near the waistband. Move it a little towards the thighs so it clearly sits in the hip crease. (coach's note; ACE: weight directly over the hip joint)
- Both, start: the hips look a little high above the floor. Lower them slightly towards the 2.5 to 5 cm the source gives. (Human Kinetics)
Notes: Coach's points: padded bar, stable bench, two-hand grip and head in line are now shown. Hip crease contact is nearly met. The top is good: hips level with the torso, shins near vertical, knees about 90 degrees, feet flat. Glutes are rightly tinted. Bar height is judged from an angled view, so confirm it from the side.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `hip-thrust`. Bodies: male and female.
Evidence: written technique (Contreras, Cronin and Schoenfeld 2011, read in full on 17 December 2026) and measured joint motion (Brazil 2021: hip range 75 ± 19°, knee 21 ± 7°, lift time 0.83 ± 0.15 s at 70% of maximum).

### Positions

- **Start:** upper back across a padded bench, just below the shoulder blades. Feet flat, about shoulder width apart. A padded bar in the crease of the hips, hands on the bar. Hips low.
- **Thrust:** the hips drive up. The back hinges over the edge of the bench without sliding along it.
- **Top:** trunk level with the floor, hips fully extended, knees at a right angle with the shins upright. Held for a count.
- **Lower:** under control to the start.

### Bar or hand path

The bar rises and falls with the hips, 36 cm in Brazil 2021. It stays in the hip crease.

### Tempo

1.0 s up, 0.6 s held at the top, 1.6 s down, 0.3 s at the bottom. Loop 3.5 s. Contreras gives a 1 count up, 1 count held and 1 count down. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- A big breath in and brace at the bottom, before the thrust (Contreras).
- Out at the top or on the way down.

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Arching the lower back instead of extending the hips.
- Feet too far away (shins sloping) or too close.
- Knees caving in.
- Sliding up and down the bench.
- Stopping short of level.

### On these characters

Contreras has the plates touch the floor between reps. In the clip the hips stop about 20 cm above the floor and the plates stay off it, which is the paper’s constant tension method. Head and neck stay in line with the spine, as the paper asks. Earlier in the night the clip tucked the chin by 22° and a rule required it. That rule had no source, so both were changed to match the paper.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Hips fully extended at the top: hip angle | 2.0 | 1.8 | -5 to 8 at top |
| Shoulders, hips and knees level at the top (° from level) | 2.7 to 2.7 | 0.7 to 1.0 | 0 to 10 at top |
| Shins upright at the top (° from vertical) | 1.9 | 1.9 | 0 to 10 at top |
| Knees near a right angle at the top | 96 to 96 | 94 to 94 | 80 to 100 at top |
| No arching past level: hip angle | 2.0 to 93 | 1.8 to 94 | -8 to 999, every frame |
| Hips lowered at the bottom: hip angle | 93 to 93 | 94 to 94 | 40 to 100 at bottom |
| Hips stay off the floor (cm) | 18 to 42 | 13 to 39 | 2 to 999, every frame |
| Upper back stays on the bench (cm) | -0.4 to -0.1 | -0.8 to -0.1 | -1.5 to 1.5, every frame |
| Bar pad stays on the hips (cm gap) | -0.7 to -0.1 | -0.7 to -0.1 | -1.5 to 1.0, every frame |
| Head in line with the spine (° between head and trunk) | 8.2 to 8.3 | 9.5 to 9.5 | 0 to 20, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees stay over the feet (cm outside the ankle; the shins are upright, so there is no line to compare) | -2.4 to 0.3 | -2.8 to 0.2 | -4 to 6, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.0 s up | 1.6 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 92°/s (upperarm_twist_01_r, frame 13) | 122°/s (thigh_twist_02_l, frame 18) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.7 (leg in barpad, frame 0) | 0.8 (trunk in bench_pad, frame 30) | at most 1.0 |
<!-- checks:end -->

### Sources

- Contreras B, Cronin J, Schoenfeld B. Barbell hip thrust. *Strength Cond J* 2011;33(5):58-61. [Author copy](https://www.lookgreatnaked.com/articles/barbell_hip_thrust.pdf)
- Brazil A, Needham L, Palmer JL, Bezodis IN. A comprehensive biomechanical analysis of the barbell hip thrust. *PLoS One* 2021;16(3):e0249307. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8006986/), doi:[10.1371/journal.pone.0249307](https://doi.org/10.1371/journal.pone.0249307)
