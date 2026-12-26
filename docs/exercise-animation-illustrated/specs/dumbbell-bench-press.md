# Dumbbell bench press

## Sources
- [Chest Press, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/19/chest-press/): flat bench, five points of contact (head, shoulders, buttocks, feet), shoulder blades down and back, dumbbells pressed to straight elbows level with or just below the eyes, lowered to mid-chest slightly wider towards the armpits, neutral wrists, no low back arch.
- [How to perform a dumbbell bench press, Human Kinetics (Tapp and Wludyga, Exercises for Resistance Training)](https://us.humankinetics.com/blogs/excerpt/how-to-perform-a-dumbbell-bench-press): feet flat, dumbbells over the shoulders, pronated grip, lower until the dumbbells line up with the chest, hands slightly closer at the top; muscles pectoralis major, anterior deltoid, triceps.
- [Noteboom et al. 2024, Effects of bench press technique variations on musculoskeletal shoulder loads, Frontiers in Physiology](https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2024.1393235/full): tested shoulder abduction of 45, 70 and 90 degrees; 45 raised superior shear, larger angles raised total joint load; small angles and narrow grips may suit people with pain above the joint. No single recommendation.

## Where sources disagree
- Elbow flare: ACE allows elbows close (triceps) or flared (chest); popular coaching uses about 45 degrees; Noteboom shows 45 and 70 both have trade-offs and 90 raises load. Chosen: upper arm about 40 to 75 degrees from the trunk at the bottom, never flared to 90.
- Grip: pronated (ACE, Human Kinetics) or neutral (Human Kinetics option). Chosen: pronated.
- Top: ACE presses to eye level, Human Kinetics over the shoulders. Chosen: arms vertical over the shoulders.

## Start position
- Lying flat on a bench, head, upper back and buttocks on the bench, feet flat on the floor. Shoulder blades pulled down and back. Neutral spine with no exaggerated arch.
- Dumbbells pressed up over the shoulders, elbows straight but not snapped, palms facing the feet, dumbbells close but not touching.
- Head resting on the bench.

## End position
- Dumbbells lowered to the sides of mid-chest, forearms roughly vertical under the dumbbells.
- Elbows bent to about 60 to 100 degrees and slightly below the bench line; upper arms about 40 to 75 degrees out from the trunk (seen from above, an arrow shape, not a T).
- Same five points of contact, head on the bench, wrists straight.

## Middle position (if needed)
Not needed.

## Camera
Third-pass review, 22 December 2026: now raised, near the foot end, azimuth 10, elevation 36. Both wrists over both elbows and the two handles at one height show side by side. The text below is the earlier choice.

Three-quarter elevated view from the foot end and side (azimuth 60, elevation 30). A pure side view hides the elbow flare; this angle shows the press height and the arrow shape of the arms.

## Common faults
- Elbows flared to 90 degrees (T shape) or wrists bent back.
- Dumbbells drifting over the face or down over the belly.
- Head, hips or feet leaving the bench or floor; big lumbar arch.
- Bouncing off the chest or stopping well short of chest level.
- Shoulders rolled forward off the bench at the top.

## Primary muscles
pectorals, anterior deltoid, triceps

## Confidence
Medium. Positions are well sourced. Bottom elbow and shoulder angle ranges are coaching standard, not measured for dumbbells (coach to check).

```pose-rules
{
  "camera": {"view": "raised, near the foot end", "azimuth": 10, "elevation": 36, "why": "Both wrists over both elbows and the two handles at one height show side by side."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "anterior deltoid", "triceps"],
  "start": {"trunk": [-95, -80], "elbow": [160, 180], "shoulder": [75, 100], "spine": "neutral"},
  "end": {"trunk": [-95, -80], "elbow": [65, 105], "shoulder": [40, 75], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["end elbow 60 to 100", "end shoulder 40 to 80", "trunk -95 to -80 allows a small natural arch"],
  "frame_warnings": ["Hands wider at the bottom"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 12, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 12, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Move the handles out and slightly up for vertical forearms; do not just lower the range.
- Elbow about 65 to 105, upper arm 40 to 75 to the torso; hand spacing follows anatomy, not 1.8 times the joint centres.
- Dumbbells at chest level, controlled stretch, wrists neutral, shoulders supported, feet flat; check front and side.
- Trunk -95 to -80 is fine.

View asked for, after launch (Yusuf, 21 December 2026): front and side views for the forearm stack.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Chest Press (ACE), How to perform a dumbbell bench press (Human Kinetics)
Issues:
- Both, start and end: the view from the foot end foreshortens the trunk, so the flat bench can read as an incline. Use a clearer angle that shows the body lying flat (ACE: lie on a flat bench)
- Both, end: the two dumbbells and elbows still sit at different heights on the page, so equal depth at mid-chest is not clear. Use a squarer or higher view (coach's note; ACE: lower together to mid-chest)
Notes: Wrists now read as stacked over elbows on both sides, palms face the feet and the arms are straight at the top. The height difference looks like camera angle, not a proven pose fault. True depth needs a side view.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `dumbbell-bench-press`. Bodies: male and female.
Evidence: written guidance (ACE, “chest press”) and measured muscle activity against the barbell bench press (Welsch 2005 and van den Tillaar 2012, abstracts).
Builds on `specs/bench-press.md`: the same bench, set-up and tempo.

### Positions

- **Start:** lying on the bench with head, shoulders and hips on the pad and both feet flat on the floor. Shoulder blades down and back. A dumbbell in each hand at arm’s length, palms towards the feet, thumbs round the handles, wrists straight.
- **Descent:** slowly down towards the middle of the chest, the hands moving a little wider, towards the armpits.
- **Bottom:** handles level with the chest. No bounce.
- **Press:** back up to straight elbows. Head, shoulders, hips and feet keep their contact. The lower back does not arch further.

### Bar or hand path

Down and a little towards the feet and outwards; up and a little inwards. Never over the face.

### Tempo

2.0 s down, 0.3 s at the bottom, 1.3 s up, 0.5 s at the top. Loop 4.1 s. Every move eases in and out. Lowering is never faster than lifting. ACE says “slowly” and “controlled” and gives no numbers: these are the bench press clip’s.

### Breathing cue points

- In on the way down (frame 0 to 2.0 s).
- Out on the press (from 2.3 s).

From ACE: breathe in while lowering, out while pressing.

### Common faults the clip avoids

- Bouncing the dumbbells off the chest.
- Arching the lower back or lifting the hips.
- Wrists bending back.
- Dumbbells drifting over the face.

### On these characters

- **Top position.** ACE puts the dumbbells “level with or just below the eyes” at the top. The clip finishes over the shoulder joints, with the arms upright, as the barbell bench press spec does. That is roughly 20 to 25 cm nearer the feet than ACE’s words (my estimate from the head joint: the eyes are not measured). For the coach to decide.
- **Depth.** ACE says the dumbbells touch the chest. With the hands this wide, a dumbbell’s head sits outside the chest, and lowering until it touched took his hands 9 cm below his chest and his elbows far under the bench. So the handles stop level with the chest, 1.2 cm above it, where a bar would touch. The heads are then 5 cm (her) and 10 cm (him) from the body.
- **Elbows.** ACE allows elbows close (more triceps) or flared (more chest). The clip is between: upper arms about 55° from the trunk, inside the bench press’s 45 to 75°.
- **Hand width.** 1.25 times the shoulder joints at the top and 1.6 at the bottom. My numbers, for ACE’s “slightly wider toward the armpits”.
- **No spotter** is drawn. ACE describes one.
- Welsch 2005 found chest and front-shoulder activity alike in the barbell and dumbbell bench press and called them interchangeable in a programme. van den Tillaar 2012 found lifters pressed about 16% less with dumbbells than with a bar. Neither describes positions.
- As in the bench press, the woman’s ponytail is pressed flat against the pad so her head rests on the bench.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 24 of 24 pass, female: 24 of 24 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Handles come down level with the chest (cm above the chest, as a bar would touch it) | 1.2 | 1.2 | 0 to 3 at bottom |
| Handles level with the middle of the chest: from the shoulder joints, towards the feet (cm) | 11 | 11 | 6 to 18 at bottom |
| Lockout over the shoulder joints (cm, + towards the head) | -0.0 | 0.0 | -4 to 4 at top |
| Elbows at lockout | 4.9 to 4.9 | 5.0 to 5.0 | 0 to 12 at top |
| Dumbbells never over the face (cm towards the head from the shoulder joints) | -11 to 0.1 | -11 to 0.1 | -99 to 3, every frame |
| Forearms upright at the bottom (° from vertical) | 13 to 15 | 13 to 14 | 0 to 20 at bottom |
| Elbows tucked at the bottom (° between upper arm and trunk) | 57 to 57 | 56 to 56 | 45 to 75 at bottom |
| Hands a little wider than the shoulders at the top (hand width / shoulder width) | 1.3 | 1.2 | 1.1 to 1.4 at top |
| Hands wider at the bottom, towards the armpits (hand width / shoulder width) | 1.6 | 1.6 | 1.4 to 1.8 at bottom |
| Upper back on the bench (cm) | -0.7 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Hips on the bench (cm) | -0.6 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Head on the bench (cm, hair included) | 0.4 to 0.4 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees bent, feet under them | 90 to 90 | 90 to 90 | 75 to 105, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 10 to 35 | 3.7 to 38 | 0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 135°/s (upperarm_l, frame 89) | 142°/s (upperarm_l, frame 89) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.7 (trunk in bench_pad, frame 9) | 0.6 (trunk in bench_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: chest press. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/19/chest-press/). Read 17 December 2026.
- Welsch EA, Bird M, Mayhew JL. Electromyographic activity of the pectoralis major and anterior deltoid muscles during three upper-body lifts. *J Strength Cond Res* 2005;19(2):449-452. [PubMed](https://pubmed.ncbi.nlm.nih.gov/15903389/), [doi:10.1519/14513.1](https://doi.org/10.1519/14513.1). Abstract read.
- van den Tillaar R, Sæterbakken A. The sticking region in three chest-press exercises with increasing degrees of freedom. *J Strength Cond Res* 2012;26(11):2962-2969. [PubMed](https://pubmed.ncbi.nlm.nih.gov/22158100/), [doi:10.1519/JSC.0b013e3182443430](https://doi.org/10.1519/JSC.0b013e3182443430). Abstract read.
