# Dead bug

## Sources
- [Dead bug, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/dead-bug): on the back, arms toward the ceiling perpendicular to the torso, hips and knees at 90 degrees, low back pressed to the floor; extend one arm overhead and the opposite leg, stop just short of the floor; faults are low back arching, jerky or fast reps, over-reaching, breath holding; primary rectus abdominis and transverse abdominis.
- [Supine dead bug, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/147/supine-dead-bug/): knees bent to 90 degrees directly over the hips, elbows over the shoulders, hands to the ceiling; lower one heel and the opposite hand toward the floor until they lightly touch, without arching or lifting the hips; shoulder blades down and back.
- [The many benefits of the dead bug, Harvard Health Publishing](https://www.harvardhealth.org/exercise-and-fitness/the-many-benefits-of-the-dead-bug): knees and hips at 90, hands above the shoulders; extend one leg until parallel to and a few inches above the floor while the opposite arm goes back past the head; do not let the back arch; works rectus abdominis, obliques and transversus abdominis.
- [Good form: the perfect deadbug, Nike Training](https://www.nike.com/a/perfect-deadbug-form) (extra source): tabletop legs with knees over hips, arms straight over the shoulders, pelvis tucked so the low back presses into the floor, arm and opposite leg hover above the floor.

## Where sources disagree
- Leg action: NASM, Harvard and Nike extend the knee so the leg is long and hovers above the floor; ACE lowers the heel toward the floor and does not insist the knee straightens. Chosen: leg extends long (knee straight), hovering just above the floor.
- How far: NASM stops just short of the floor, ACE lightly touches, Harvard a few inches above. Chosen: just above the floor (a hover).
- All agree on contralateral limbs: right leg with left arm.

## Start position
Lying on the back, trunk flat on the floor (-90). Hips flexed to 90 with the knees stacked over the hips, knees bent to 90, shins parallel to the floor (tabletop). Both arms straight up toward the ceiling, hands over the shoulders (shoulder 90, elbow straight). Low back flat to the floor, ribs down, head resting on the floor in line with the trunk, chin slightly tucked, looking at the ceiling.

## End position
One side extended: one leg straight (knee 160 to 180, hip 150 to 180) hovering a few centimetres above the floor; the opposite arm straight overhead past the head (shoulder 150 to 180), hand just above the floor. The other arm and leg stay in the start position (shoulder 90, hip 90, knee 90). Low back still flat on the floor, no rib flare, head still down.

## Camera
Front-side three-quarter from slightly above, azimuth 60, elevation 25. In a pure side view the moving arm and leg overlap the still ones and the opposite-side pattern is lost; from 25 degrees up and a three-quarter angle both legs and both arms separate, and the flat back is still readable.

## Common faults
- Low back arching off the floor, ribs flaring.
- Same-side arm and leg moving together.
- Leg lowered too far and dropped to the floor, or barely moved.
- Head and shoulders lifted off the floor (turning it into a crunch).
- Bent arms, or the resting leg drifting from 90/90.
- Hips rotating or hiking.

## Primary muscles
abdominals, obliques (hip flexors work isometrically as the leg lowers; not highlighted).

## Confidence
High for positions (all four sources give 90/90 tabletop and contralateral reach). Medium for the end hip range, which is inferred from "parallel to and just above the floor".

```pose-rules
{
  "camera": {"view": "front three-quarter, raised", "azimuth": 60, "elevation": 25, "why": "Separates the four limbs so the opposite arm and leg pattern and the flat back both read."},
  "figure_camera": {"view": "front three-quarter, raised", "azimuth": 60, "elevation": 25, "why": "The abdominals lead and the opposite arm and leg read apart."},
  "symmetric": false,
  "middle": false,
  "muscles": ["abdominals", "obliques"],
  "start": {"trunk": [-95, -85], "hip": [80, 100], "knee": [80, 100], "shoulder": [80, 100], "elbow": [165, 180], "spine": "neutral, low back flat on the floor"},
  "end": {"trunk": [-95, -85], "hip": [150, 180], "knee": [160, 180], "shoulder": [150, 180], "elbow": [165, 180], "spine": "neutral, low back flat on the floor", "hip_other": [80, 100], "knee_other": [80, 100]},
  "confidence": "high",
  "coach_to_check": ["end hip [150, 180]: inferred from a leg hovering a few inches above the floor"],
  "sides": {"leg": "l", "arm": "r"},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 42, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

End rule values for hip, knee and shoulder apply to the moving leg and the opposite moving arm. The other leg keeps hip and knee 80 to 100, the other arm keeps shoulder 80 to 100.

## Integration notes

- The clip reaches the left leg and the right arm: ranges are for those limbs.

## Coach review, 21 December 2026 (page 42, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Extended hip 150 to 180 only while the pelvis and ribs stay stable and the leg hovers clear of the floor; the other hip and knee about 90.
- Opposite arm overhead, opposite leg out; label the sides or use a camera that makes the pairing clear.
- Breathe out and keep comfortable low-back contact without arching; no hard lowering depth.

View asked for, after launch (Yusuf, 21 December 2026): a camera (or labels) that makes the opposite arm and leg pairing clear.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against Dead bug (NASM Exercise Library), Supine dead bug (ACE Exercise Library)
Issues: none
Notes: Start is arms up and knees and hips bent to 90 degrees. End is one arm overhead with the opposite leg reaching long, near the floor. The lower back cannot be judged from this angle, and the abdominal tint is small but present.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `dead-bug`. Bodies: male and female.
Evidence: written guidance (NASM, read on 17 December 2026) and two measured studies of trunk muscle activity (Kim 2016 and Pereira 2017, according to PubMed, abstracts only). NASM gives the right angles at the hips and knees; nothing else has a number.

### Positions

- **Start (table-top):** lying on the back. Arms straight up over the shoulders. Hips and knees at right angles, shins level. Lower back pressed into the floor.
- **Reach:** one arm goes back overhead while the opposite leg straightens, both stopping just short of the floor (6 cm in the clip). The other arm and leg do not move. The lower back stays down.
- **Return:** both come back to the table-top.
- **Other side:** the same with the other arm and leg.

### Bar or hand path

The reaching hand travels an arc about the shoulder, from over the shoulder to just above the floor beyond the head. The reaching foot goes from the table-top to just above the floor with the leg nearly straight. The trunk, hips and head do not move.

### Tempo

1.4 s out, 0.3 s held, 1.2 s back, 0.2 s at the table-top, then the other side. Loop 6.2 s. Every move eases in and out. NASM says to move slowly and deliberately and gives no numbers.

### Breathing cue points

- Out as the arm and leg reach (0 to 1.4 s, and 3.1 to 4.5 s).
- In on the way back (1.7 to 2.9 s, and 4.8 to 6.0 s).

**No source gives a breathing cue.** NASM lists holding the breath as a fault and says no more. These cue points are mine and are for the coach to set.

### Common faults the clip avoids

NASM’s list, in its order:

- Lower back arching off the floor.
- Jerky or uncontrolled limbs.
- Moving too fast.
- Reaching too far (the limbs stop short of the floor).
- Holding the breath (not something a clip can show).

### On these characters

- **Which pair first.** NASM’s example is the right arm with the left leg, and the clip starts with that pair.
- **How near the floor.** NASM says just short of touching. The clip stops the lowest point of the foot, and of the hand and forearm, 6 cm above it. That figure is mine.
- **The straight leg** keeps 10° of bend at the knee at full reach, so the leg never runs out of length between frames.
- **The lower back.** The checks measure the lowest point of the trunk under the hips and under the upper back against the floor. They cannot see the hollow of the lower back itself, which is the thing NASM asks about. The trunk’s bones do not move at all in the clip, so nothing arches, but the brace is not shown.
- **Hips on the mat.** A leg that straightens takes the flesh under the hip down with it. The hips are set so that flesh sinks 5 mm into the mat at the worst moment, which leaves the hips up to 0.4 cm (him) and 0.9 cm (her) clear of it in the table-top. The first build set the hips from the table-top alone and failed the floor rules by a centimetre; the rules did not change.
- **The trunk stays put.** The first build kept the shoulder joints over one spot, and the whole trunk slid 3.6 cm along the mat as each arm reached, because the shoulder joint travels when the arm goes overhead. A rule written before the build caught it (trunk and head move at most 0.5 cm). The hips are now pinned.
- **Head.** His head tips back about 20° to rest on the mat, as in the glute bridge. Her hair is pressed flat under her head.
- **Hands** are loosely curled, not flat.
- **Kim 2016** graded the dead bug into five levels of difficulty and found trunk muscle activity rose with the level; the abstract does not describe the levels. **Pereira 2017** found the dead bug worked the obliques more than the rectus abdominis and multifidus. Both support what the exercise is for, not the positions.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 29 of 29 pass, female: 29 of 29 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Table-top: knees at right angles | 90 to 90 | 90 to 90 | 80 to 100 at table-top |
| Table-top: knees over the hips (cm) | 0.0 | 0.0 | -6 to 6 at table-top |
| Table-top: hands over the shoulders (cm) | 0.0 | 0.0 | -6 to 6 at table-top |
| Reach, right arm and left leg: the leg nearly straight (knee) | 10.0 | 10 | 0 to 20 at out |
| Reach, right arm and left leg: the foot just short of the floor (cm, lowest point) | 6.0 | 6.0 | 2 to 12 at out |
| Reach, right arm and left leg: the hand and forearm just short of the floor (cm, lowest point) | 6.3 | 6.2 | 2 to 12 at out |
| Reach, right arm and left leg: the other knee stays at a right angle | 90 | 90 | 80 to 100 at out |
| Reach, right arm and left leg: the other knee stays over the hip (cm) | 0.0 | 0.0 | -6 to 6 at out |
| Reach, right arm and left leg: the other arm stays over the shoulder (cm) | 0.0 | 0.0 | -6 to 6 at out |
| Reach, left arm and right leg: the leg nearly straight (knee) | 10 | 10 | 0 to 20 at out-other |
| Reach, left arm and right leg: the foot just short of the floor (cm, lowest point) | 6.0 | 6.0 | 2 to 12 at out-other |
| Reach, left arm and right leg: the hand and forearm just short of the floor (cm, lowest point) | 6.0 | 6.0 | 2 to 12 at out-other |
| Reach, left arm and right leg: the other knee stays at a right angle | 90 | 90 | 80 to 100 at out-other |
| Reach, left arm and right leg: the other knee stays over the hip (cm) | 0.0 | 0.0 | -6 to 6 at out-other |
| Reach, left arm and right leg: the other arm stays over the shoulder (cm) | 0.0 | 0.0 | -6 to 6 at out-other |
| Arms straight: elbow | 8.0 to 8.0 | 8.0 to 8.0 | 0 to 15, every frame |
| Hands and forearms never touch the floor (cm) | 6.0 to 36 | 6.0 to 33 | 2 to 999, every frame |
| Feet never touch the floor (cm) | 6.0 to 37 | 6.0 to 35 | 2 to 999, every frame |
| Lower back and hips stay on the floor (cm gap) | -0.5 to 0.9 | -0.5 to 1.1 | -0.8 to 1.5, every frame |
| Upper back stays on the floor (cm gap) | -0.5 to -0.5 | -0.5 to -0.5 | -0.8 to 1.5, every frame |
| Head stays on the floor (cm gap, hair included) | 0.2 to 0.2 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Trunk and head do not move (cm): pelvis, hips, neck, head | 0.0 | 0.0 | at most 0.5 |
| Lowering is slower than lifting | 2.8 s down, 2.4 s up | 2.8 s down, 2.4 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.5 | -0.5 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 253°/s (thumb_03_l, frame 162) | 252°/s (pinky_02_r, frame 69) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.4 (trunk in mat, frame 116) | 0.4 (trunk in mat, frame 119) | at most 1.0 |
<!-- checks:end -->

### Sources

- NASM Exercise Library: dead bug. [nasm.org](https://www.nasm.org/resource-center/exercise-library/dead-bug). Read 17 December 2026.
- Kim CR, Park DK, Lee ST, Ryu JS. Electromyographic changes in trunk muscles during graded lumbar stabilization exercises. *PM R* 2016;8(10):979-989. [PubMed](https://pubmed.ncbi.nlm.nih.gov/27317910/), [doi:10.1016/j.pmrj.2016.05.017](https://doi.org/10.1016/j.pmrj.2016.05.017). Abstract read.
- Pereira ILR, Queiroz B, Loss J, Amorim C, Sacco ICN. Trunk muscle EMG during intermediate Pilates mat exercises in beginner healthy and chronic low back pain individuals. *J Manipulative Physiol Ther* 2017;40(5):350-357. [PubMed](https://pubmed.ncbi.nlm.nih.gov/28413116/), [doi:10.1016/j.jmpt.2017.02.010](https://doi.org/10.1016/j.jmpt.2017.02.010). Abstract read.
