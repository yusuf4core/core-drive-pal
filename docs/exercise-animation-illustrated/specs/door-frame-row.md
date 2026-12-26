# Door frame row

## Sources
- [TRX Back Row, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/84/trx-reg-back-row/): the closest standing, leaning-back row in ACE's library. Brace the core, shoulder blades down and back, lean back with arms straight at chest height, palms facing in, head and spine aligned, no sag in the low back. Pull the body to the hands keeping the elbows close to the ribs and the torso rigid. Moving the feet further under the anchor makes it easier; leaning further back makes it harder.
- [Can different variations of suspension exercises provide adequate loads and muscle activations for upper body training? (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10516423/): suspended inverted row with head, trunk and hips in a straight line, shoulder-width grip, isometric trials at a 90 degree elbow; the more horizontal the body, the higher the load. Trapezius and biceps both work.
- [Inverted Row / TRX row coaching card, University of Sussex Sport](https://www.sussex.ac.uk/sport/documents/inverted-row.pdf): entry level is feet close to under the hips (body near vertical); ankles, hips and shoulders aligned; start with arms extended and pull until the hands reach the chest. Primary: latissimus dorsi, trapezius, rhomboids, brachialis, brachioradialis; secondary: posterior deltoid, biceps.

Note: no NSCA, ACE or peer-reviewed source describes the door frame version itself, so this file uses the standing suspension (TRX) row, which is the same movement with the hands on the door frame instead of handles. ExRx could not be loaded (403).

## Where sources disagree
- Grip: palms facing in (ACE TRX row) versus overhand (Sussex, PMC on bars and straps). On a door frame the hands wrap the vertical edges, so palms face each other (neutral grip). Chosen: neutral grip at chest height.
- Elbow path: close to the ribs (ACE standard) versus elbows at shoulder height (ACE high row variation). Chosen: close to the ribs.
- Body angle: depends entirely on how close the feet are to the frame. Chosen: a moderate beginner lean of about 20 to 40 degrees back from vertical (coach to check).

## Start position
Standing in the doorway facing the frame, feet together or hip width with the toes just short of the frame line (or a split stance, ACE). Hands wrap both sides of the frame at about chest height, palms facing in. Arms straight, body leaning back as one straight line from heels to head (knee and hip straight), weight on the heels. Shoulder blades set down and back. Head in line, eyes forward.

## End position
Elbows bent and driven back close to the ribs until the chest is near the frame (elbow about 60 to 100 degrees), shoulder blades squeezed together, upper arms just behind the trunk. Body still straight from heels to head, a little more upright than the start because it has been pulled towards the frame. Wrists straight.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. The lean angle, straight body line and elbow bend are all sagittal. Place the camera on the open side of the doorway so the frame does not hide the arms.

## Common faults
- Hips sagging or piking (body not straight from heels to head).
- Shrugging the shoulders to the ears, or shoulders rolling forward at the bottom.
- Elbows flaring out to shoulder height (that is the high row variation, not this one).
- Leaning so far back the feet slide; feet too far through the doorway.
- Pulling with the head or neck jutting forward.

## Primary muscles
Lats, upper back, rear deltoid, biceps.

## Confidence
Medium. Technique cues are well sourced from the suspension row; the exact lean angle and end shoulder angle are coach to check.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Lean angle, straight body line and elbow bend are sagittal; camera on the open side of the doorway so the frame does not hide the arms."},
  "symmetric": false,
  "middle": false,
  "muscles": ["lats", "upper back", "rear deltoid", "biceps"],
  "start": {"knee": [170, 180], "hip": [165, 180], "trunk": [-45, -10], "ankle": [-45, -15], "elbow": [160, 180], "shoulder": [55, 100], "spine": "neutral"},
  "end": {"knee": [170, 180], "hip": [165, 180], "trunk": [-45, -10], "ankle": [-40, -10], "elbow": [50, 100], "shoulder": [0, 50], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["trunk and ankle lean ranges: depend on foot distance, no source gives a number for a door frame", "end shoulder [10, 50]: upper arm just behind the trunk, not measured in a source"],
  "sides": {"arm": "l"},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 15, "verdict": "VARIANT / SAFETY", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 15, VARIANT / SAFETY)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Not for launch (Yusuf, 21 December 2026): a trim-only door frame may not take the pull.
- If ever kept: one arm only, a secure rated anchor and a solid grip, otherwise a suspension or band row. Name it a single-arm standing supported row.
- Working elbow about 160 to 180 at the start and 50 to 100 at the end; upper arm 55 to 100 at the start, within 0 to 50 of the torso at the end.
- Trunk lean about 10 to 45 by foot placement; feet planted, body aligned, no torso rotation; mirror the side in the app.
- Never pull on decorative trim. The free arm is not checked for symmetry.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against ACE TRX Back Row (Exercise Library), PMC suspension exercise study (PMC10516423); Sussex PDF could not be read
Issues: none
Notes: Straight body leaning back with arms extended at the start, body pulled up to the frame with elbows bent and close to the sides at the end, rigid trunk and neutral head, back tinted. Only one hand shows in profile, which is expected.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `door-frame-row`. Bodies: male and female.
Evidence: two short written guides (BodBot and LoadMuscle, read on 18 December 2026). Both are thin. FitWill refused the request (HTTP 403) and BetterMe returned 404. GYMKY (a door handle row), BarBend (a bedsheet row) and House Gymnastics (a different move) were read but describe other exercises, so they are not used.

### Positions

- **Start:** one hand on the side of the door frame (BodBot) at about shoulder height (LoadMuscle), the feet shoulder-width or a little wider in front of the frame (BodBot). Leaning back until the arm is straight (LoadMuscle), the body straight (LoadMuscle).
- **Top:** the body pulled into the frame (BodBot) by bending the elbow and squeezing the shoulder blade back (LoadMuscle). A pause at the top (LoadMuscle).
- **Lower:** slowly back to a straight arm (LoadMuscle; BodBot: go slowly).

### Bar or hand path

The hand stays where it holds the frame. The body moves as one straight piece, turning about the ankles: from 28 degrees back to about 15 degrees back. The feet stay flat. The other arm hangs by the side.

### Tempo

1.2 s pulling in, 1.0 s held, 2.0 s lowering, 0.4 s with the arm straight. Loop 4.6 s. The sources give a pause and a slow lowering but no numbers: **the seconds are mine.**

### Breathing cue points

**No source gives a breathing cue.** Out on the pull (0 to 1.2 s) and in on the way back (2.2 to 4.2 s) are mine, for the coach to set.

### Common faults the clip avoids

- Using momentum (BodBot, LoadMuscle): the lowering takes longer than the pull.
- Not keeping the core on (LoadMuscle): the body stays straight from head to heels, within 10 degrees at the hips.
- The shoulder rising to the ear (LoadMuscle).

### On these characters

- **One hand or two.** BodBot describes one hand, one side at a time; LoadMuscle does not say. Other pages found in the search (not read in full) show both hands on the two sides of the frame. The clip uses one hand, the left, as BodBot does. **A coach may prefer the two-hand version; that is a different clip.**
- **How far back.** No source gives an angle. The clip starts 28 degrees back from upright, with the feet close to the frame. Walking the feet further from the frame makes it easier.
- **How far in.** The pull ends with the elbow bent 120 degrees, the body about 15 degrees back. **Both figures are mine.**
- **Where the hand is.** On the frame just outside the left shoulder and the left foot, so the frame clears the leg and the forearm clears the trunk. The hand is closed round the frame’s edge, drawn as a rounded edge 3.2 cm across.
- **The frame.** Drawn as a doorway outline: two posts 0.85 m apart and a header at 2.05 m, no wall, in the flat style of the bar and rack.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 19 of 19 pass, female: 19 of 19 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Leaning back with the arm straight at the start (° the body leans back) | 28 | 28 | 20 to 40 at bottom |
| Arm straight at the start: elbow | 6.0 | 6.0 | 0 to 12 at bottom |
| Body straight from head to heels (° bend at the hips) | 0.3 to 0.4 | 0.3 to 0.3 | 0 to 10, every frame |
| Never past upright (° the body leans back) | 15 to 28 | 15 to 28 | 0 to 45, every frame |
| Elbow bends well past a right angle at the top | 120 | 120 | peak 100 to 140 |
| Pulled in towards the frame at the top (cm from the trunk to the frame) | 13 | 10 | 0 to 30 at top |
| Elbow close to the side (cm outside the shoulder joint) | 3.4 to 5.5 | 3.6 to 5.0 | -8 to 10, every frame |
| Hand stays on the frame (cm gap) | -0.4 to -0.4 | -0.6 to -0.6 | -0.8 to 1.0, every frame |
| Hips square, no twisting (° the hip line tilts) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 5, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the trunk (° between them) | 0.5 to 0.6 | 1.7 to 1.8 | 0 to 20, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 95°/s (upperarm_twist_01_l, frame 17) | 101°/s (upperarm_twist_01_l, frame 17) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0.4 (hand in leg, frame 0) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0.3 (door_post_l in foot, frame 1) | at most 1.0 |
<!-- checks:end -->

### Sources

- BodBot. Door frame rows. [bodbot.com/Exercises/889/Door_Frame-Rows](https://bodbot.com/Exercises/889/Door_Frame-Rows). Read 18 December 2026.
- LoadMuscle. Bodyweight row in doorway. [loadmuscle.com/exercises/bodyweight-row-in-doorway](https://loadmuscle.com/exercises/bodyweight-row-in-doorway). Read 18 December 2026.
- Not read: FitWill’s bodyweight row in doorway (HTTP 403), BetterMe’s bodyweight rows article (HTTP 404).
