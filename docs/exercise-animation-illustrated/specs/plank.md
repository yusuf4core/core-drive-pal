# Forearm plank

## Sources
- [Front Plank, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/32/front-plank/): lie face down, elbows close to the sides directly under the shoulders, palms down, legs straight, toes pulled towards the shins. Brace and lift the whole body, shoulders stacked over the elbows, straight line through the body. Faults: sagging or arching the low back, hips hiking up, bending the knees, shrugging.
- [Straight talk on planking, Harvard Health Publishing](https://www.harvardhealth.org/blog/straight-talk-on-planking-2019111318304): rest on the forearms, legs extended, feet together, straight line from head and neck to feet, gaze down, head and neck in line, hips neither rising nor sagging. Works abdominals, back, hips and buttocks.
- [Plank coaching card, University of Sussex Sport](https://www.sussex.ac.uk/sport/documents/plank.pdf): forearms on the floor, back flat in a straight line between shoulders, hips and ankles, head in line with the spine. Primary: obliques, rectus abdominis; secondary: erector spinae, latissimus dorsi, hip flexors.

Note: ExRx could not be loaded (403); no NASM page could be loaded.

## Where sources disagree
- Feet: together (Harvard) versus hip width (common coaching). Chosen: feet together to hip width, both fine.
- Hands: palms down (ACE) versus forearms parallel or hands lightly together. Chosen: forearms parallel, palms down, elbows under the shoulders (ACE).

## Start position
This is a static hold: start and end are the same pose. Face down, weight on the forearms and toes. Elbows directly under the shoulders, upper arms vertical (elbow about 90 degrees), forearms parallel, palms down. Body one straight line from head to heels: knees straight, hips level with the line (not piked, not sagging). Body slopes slightly up from heels to shoulders (shoulders about 30 cm off the floor), so the trunk is about 10 to 15 degrees short of flat. Spine neutral, head in line, eyes on the floor just ahead of the hands. Shoulders pushed away from the floor, not shrugged.

## End position
Same as the start (held).

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. The only thing that matters is the straight line from head to heels and the elbows under the shoulders, which show only from the side.

## Common faults
- Hips sagging (low back arched).
- Hips piked up.
- Knees bent or resting on the floor.
- Elbows in front of or behind the shoulders.
- Head dropped or craned up.
- Shoulders shrugged to the ears or chest sinking between the shoulder blades.

## Primary muscles
Abdominals, obliques.

## Confidence
High for alignment. Medium for the exact trunk tilt, which depends on forearm length (derived, coach to check).

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "The straight head-to-heel line and elbows under the shoulders show only from the side."},
  "figure_camera": {"view": "side, level with the floor", "azimuth": 90, "elevation": -5, "why": "Level with the floor the front of the trunk, which does the work, shows under the body and the straight line reads best."},
  "symmetric": true,
  "middle": false,
  "muscles": ["abdominals", "obliques"],
  "start": {"trunk": [72, 88], "hip": [165, 180], "knee": [170, 180], "elbow": [75, 100], "shoulder": [70, 100], "spine": "neutral", "advisory": ["shoulder", "trunk"]},
  "end": {"trunk": [72, 88], "hip": [165, 180], "knee": [170, 180], "elbow": [75, 100], "shoulder": [70, 100], "spine": "neutral", "advisory": ["shoulder", "trunk"]},
  "confidence": "high",
  "coach_to_check": ["trunk [72, 88]: derived from shoulder height on the forearms and body length, not measured", "shoulder [70, 100]: upper arm vertical with a slightly inclined trunk, derived"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 68, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 68, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Trunk 72 to 88 and shoulder 70 to 100 are geometry; elbows under the shoulders at about 90.
- Head neutral, ribs down, glutes braced, no sag or hip spike, normal breathing.
- Show one hold image or a labelled timed hold, not a repetition.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Exercise Library Front Plank; Harvard Health Straight talk on planking
Issues:
- Both: the abdominal tint is very small, especially on the woman, so the working muscles are hard to read (ACE Front Plank)
- Woman, both stills: hips look a touch higher than the shoulder to heel line; keep one straight line (Harvard Health)
Notes: Forearms down, elbows under shoulders, neutral neck, gaze down. Start and end are identical, which suits a hold. Sussex PDF could not be read.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `plank`. Bodies: male and female.
Evidence: measured muscle activity in the standard position (Schoenfeld 2014) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/plank.md`.

### Positions

- **Hold:** forearms flat on the floor, elbows under the shoulders and bent to a right angle, on the toes. One straight line from head to heels. Head in line with the body, eyes on the floor.
- Nothing else moves. The clip shows the hold with a slow breath: the trunk rises and settles by less than a centimetre.

### Bar or hand path

Elbows, hands and toes do not move.

### Tempo

A 3.0 s loop: one slow breath. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- In over the first 1.5 s, out over the next 1.5 s. Steady breathing, never held.

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Hips sagging.
- Hips piked up.
- Head hanging or craned up.
- Shoulders drifting behind the elbows.

### On these characters

The hands lie flat and apart, not clasped.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 17 pass, female: 17 of 17 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| One line from shoulders to ankles, from the side (° at the hip, 180 is straight) | 179 to 180 | 178 to 180 | 170 to 180, every frame |
| Hips level with the body: hip angle | 1.0 to 2.1 | 1.4 to 2.5 | -5 to 10, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 5, every frame |
| Elbows under the shoulders (cm) | -0.0 to 0.0 | -0.0 to 0.0 | -5 to 5, every frame |
| Elbows at a right angle | 87 to 87 | 87 to 88 | 80 to 100, every frame |
| Forearms flat on the floor (cm, lowest point) | -0.2 to -0.2 | -0.2 to -0.2 | -1 to 1, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Elbows and hands stay put (cm) | 0.0 | 0.0 | at most 0.3 |
| Head in line with the body (° between head and trunk) | 11 to 11 | 9.6 to 9.6 | 0 to 15, every frame |
| Only forearms and toes touch the floor: head, trunk and legs clear (cm) | 7.6 to 8.1 | 9.2 to 9.7 | 2 to 999, every frame |
| A hold: the shoulders barely move (cm) | 0.0 | 0.0 | at most 1.0 |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 17°/s (upperarm_l, frame 45) | 18°/s (scapula_l, frame 90) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.2 (forearm in mat, frame 44) | 0.2 (forearm in mat, frame 38) | at most 1.0 |
<!-- checks:end -->

### Sources

- Schoenfeld BJ, Contreras B, Tiryaki-Sonmez G, Willardson JM, Fontana F. An electromyographic comparison of a modified version of the plank with a long lever and posterior tilt versus the traditional plank exercise. *Sports Biomech* 2014;13(3):296-306. [PubMed](https://pubmed.ncbi.nlm.nih.gov/25325773/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
