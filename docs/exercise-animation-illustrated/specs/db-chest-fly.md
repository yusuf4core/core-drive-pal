# Dumbbell chest fly

## Sources
- [Lying Chest Fly, ACE Exercise Library](https://www.acefitness.org/exercise-library-details/8/21/): lie on a flat bench, dumbbells pressed above the chest shoulder width, elbows slightly bent, palms facing in, wrists neutral, shoulder blades down and back, neutral spine, head on the bench, feet planted. Lower in a wide arc until the dumbbells are level with the shoulders or chest, keeping the elbow bend fixed; head, shoulders, buttocks and feet stay in contact.
- [A Comparison of Muscle Activation between Barbell Bench Press and Dumbbell Flyes in Resistance-Trained Males, Solstad et al., J Sports Sci Med 2020 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7675616/): head, shoulders and hips on the bench, knees about 90 degrees; elbow held at 150 to 160 degrees in the lowest position and kept nearly constant; lowered to bench-press depth. Pectoralis major and anterior deltoid were the main movers (lower than bench press); biceps worked more in the fly.
- [Dumbbell Flyes coaching card, University of Sussex Sport](https://www.sussex.ac.uk/sport/documents/dumbbell-flyes.pdf): feet firmly on the floor, arms above the chest palms facing, slight bend at the elbow, open from the shoulder, bring the arms down until they are parallel to the floor. Faults: arching the back, head lifting, feet leaving the floor, pressing instead of opening, uneven arms. Primary: pectoralis major, anterior deltoid, biceps.

Note: ExRx could not be loaded (403).

## Where sources disagree
- Grip: ACE starts pronated then rotates to palms in; Sussex starts palms facing. Chosen: palms facing each other throughout (most common).
- Depth: level with the shoulders or chest (ACE), upper arms parallel to the floor (Sussex), bench-press depth (Solstad). All amount to the elbows about level with the bench top. Chosen: dumbbells level with the chest, upper arms about level with the torso.

## Start position
Lying face up on a flat bench, head, upper back and buttocks on the bench, feet flat on the floor, knees about 90 degrees. Shoulder blades pulled down and back, small natural lumbar curve, no big arch. Arms straight up above the chest (upper arms vertical) with a slight elbow bend, dumbbells shoulder width apart, palms facing each other.

## End position
Arms opened out to the sides in a wide arc. Dumbbells level with the chest, elbows about level with the bench top (not lower), elbows still slightly bent (about 140 to 165 degrees) and fixed, palms facing up. Upper arms out to the side at roughly 60 to 80 degrees from the torso (not in line with the shoulders, not tight to the ribs). Head, shoulders, buttocks and feet still in contact.

## Middle position (if needed)
Not needed.

## Camera
Side view raised above eye level, azimuth 90, elevation 35. Elevation lets both arms show, the depth of the dumbbells relative to the bench reads, and the fixed elbow bend is visible. A flat side view hides the far arm; a head-end view hides the elbow angle.

## Common faults
- Bending the elbows more on the way down so it becomes a press.
- Locking the elbows straight.
- Lowering the dumbbells far below the bench line.
- Big lumbar arch, buttocks or head lifting, feet off the floor.
- Arms out of level with each other.
- Shoulders rolled forward off the bench at the bottom.

## Primary muscles
Pectorals, anterior deltoid.

## Confidence
High for posture, elbow bend and depth (ACE, PMC, Sussex agree). Medium for the shoulder angle numbers: the shoulder angle used here (upper arm against trunk line) is about 90 in both the start and end, so it cannot by itself tell the arms-up start from the arms-open end.

```pose-rules
{
  "camera": {"view": "from the feet, raised", "azimuth": 0, "elevation": 35, "why": "Both arms open to the sides in view. From the spec's raised side camera the far arm projected up and the near one below the bench: the independent review read it as one arm up and one hanging (FAIL)."},
  "figure_camera": {"view": "from the feet, turned", "azimuth": 20, "elevation": 20, "why": "Turned and lower than before: it reads as lying flat on a bench, both arms open out to the sides, and the soft elbow bend shows."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "anterior deltoid"],
  "start": {"trunk": [-95, -85], "knee": [70, 110], "elbow": [145, 175], "shoulder": [75, 100], "spine": "neutral"},
  "end": {"trunk": [-95, -85], "knee": [70, 110], "elbow": [145, 175], "shoulder": [60, 100], "spine": "neutral"},
  "confidence": "high",
  "coach_to_check": ["shoulder angle is about 90 in both frames: the checker needs another test (arms vertical versus out to the sides, dumbbells level with the chest) to tell start from end", "start elbow [150, 175]: 'slight bend', not measured"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 62, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- Camera moved to the feet end, raised 35 degrees, after the independent review (FAIL).

## Coach review, 21 December 2026 (page 62, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Elbow 145 to 175 and fixed; start with the arms vertical over the chest.
- End: arms out in controlled horizontal abduction, the weights about chest height or slightly above; shoulder comfort limits depth.
- Check the angle against the torso and the horizontal from above or the front and from the side; no pressing by bending the elbows.

View asked for, after launch (Yusuf, 21 December 2026): front or overhead and side views for the angle to the torso and the horizontal.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against Lying Chest Fly (ACE Exercise Library); Sussex coaching card PDF could not be read as text
Issues:
- Both bodies, end: arms look almost straight, with little visible elbow bend; keep a slight, fixed bend through the arc (ACE)
- Both bodies, start: dumbbells touch and sit beyond the head line in the top view, so arms read as angled toward the head, not vertical over the chest, shoulder-width apart (ACE)
- Both bodies, both stills: feet and knees are very wide and splayed; feet should sit firmly under the knees, hip-width or a little wider (ACE)
- Both bodies, end: only the chest is tinted; front shoulders could be lightly tinted as assisting muscles (ACE)
Notes: Bench lying, arc to bench level and palms-in grip read correctly. Overhead view makes depth hard to judge.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `db-chest-fly`. Bodies: male and female.
Evidence: two written guides (StrengthLog and PureGym, read on 18 December 2026). BarBend and NASM returned 404.

### Positions

- **Top (start):** lying on a flat bench, feet flat on the floor (both), shoulder blades squeezed back against the bench (both), a dumbbell in each hand over the chest, palms facing (PureGym), the dumbbells close but not touching (PureGym).
- **Bottom:** the arms opened out to the sides in an arc (both) until the upper arms are about level with the floor, no lower than the chest (PureGym; StrengthLog: as deep as is comfortable).
- **Return:** the same arc back to the top.
- Throughout: the same slight bend in the elbows (both: the movement comes from the shoulders, not the elbows).

### Bar or hand path

Each dumbbell swings on an arc about its shoulder, the upper arms angled 8 degrees towards the feet.

### Tempo

2.0 s down, 0.3 s at the bottom, 1.3 s up, 0.4 s at the top. Loop 4.0 s. PureGym: lower slowly. Neither gives counts.

### Breathing cue points

PureGym: breathe in before lowering, out as the chest squeezes. Not drawn.

### Common faults the clip avoids

- Bending the arms so it turns into a press (StrengthLog, PureGym): the elbow bend stays between 5 and 35 degrees.
- Going below chest height (PureGym): the elbows stop level with the shoulder joints.
- Knocking the dumbbells together (PureGym): they stop 0.5 to 8 cm apart.

### On these characters

- **Same body and bench as the barbell and dumbbell bench press:** upper back and glutes on the pad, the back of the head on it, the natural arch kept.
- **Elbow bend 18 degrees.** Neither source gives a number.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 13 of 13 pass, female: 13 of 13 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Slight elbow bend that does not change (°) | 13 to 13 | 13 to 13 | 5 to 35, every frame |
| Down until the upper arms are about level, not below (cm, elbow below the shoulder joint) | 0.1 | 0.3 | -4 to 2 at bottom |
| Back together over the chest, not touching (cm apart) | 2.5 | 1.6 | 0.5 to 8 at top |
| Body still on the bench: hips and shoulders (cm) | 0.0 | 0.0 | at most 0.5 |
| Hands closed on the dumbbells (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | 0 to 1.0, every frame |
| Dumbbells clear the body (cm) | 16 to 19 | 19 to 22 | 0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 142°/s (upperarm_twist_01_l, frame 101) | 135°/s (upperarm_twist_01_l, frame 102) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.8 (trunk in bench_pad, frame 0) | 0.6 (trunk in bench_pad, frame 32) | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Dumbbell chest fly. [strengthlog.com/dumbbell-chest-fly](https://www.strengthlog.com/dumbbell-chest-fly/). Read 18 December 2026.
- PureGym. Dumbbell chest fly. [puregym.com/exercises/chest/chest-fly/dumbbell-chest-fly](https://puregym.com/exercises/chest/chest-fly/dumbbell-chest-fly/). Read 18 December 2026.
