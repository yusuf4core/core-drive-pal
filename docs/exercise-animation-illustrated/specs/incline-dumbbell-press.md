# Incline dumbbell press

## Sources
- [Incline chest press, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/25/incline-chest-press/): bench 45 to 60 degrees, closed pronated grip, shoulder blades down and back, press to full elbow extension with the dumbbells over the eyes or slightly higher, lower to the upper chest slightly wide toward the armpits, elbows under the wrists, head, shoulders, buttocks and feet stay in contact.
- [Two-arm incline dumbbell chest press, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/two-arm-incline-dumbbell-chest-press): bench 45 degrees (steeper shifts work to the front deltoid), feet flat slightly wider than shoulder width, elbows about 45 degrees from the torso, lower to chest level, press up and slightly forward without locking the elbows; faults are bench too steep, elbows flared or tucked, bouncing, arching, locking out.
- [Rodriguez-Ridao et al. 2020, Effect of five bench inclinations on the EMG of the pectoralis major, anterior deltoid and triceps, IJERPH (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7579505): upper pectoralis peaks at 30 degrees incline; anterior deltoid dominates at 45 and 60 degrees; shoulders abducted about 45 degrees in the lowering; elbows extended at the top without hyperextension.

ExRx refused automated access (HTTP 403), so it is not cited.

## Where sources disagree
- Bench angle: ACE 45 to 60, NASM 45 (and warns against steeper), the EMG study finds 30 best for the upper chest. Chosen: 30 to 45 degrees, drawn at about 35 to 40. This gives trunk -45 to -60 from vertical.
- Top lockout: ACE full extension, NASM just short of lockout. Range 160 to 180 covers both.
- Elbow flare: ACE allows elbows close or flared; NASM and the study use about 45 degrees from the torso. Chosen: about 45 degrees.

## Start position
Lying back on a 30 to 45 degree incline bench: head, upper back and buttocks on the pad, feet flat on the floor a little wider than the hips. Shoulder blades pulled down and back, natural low back curve (not a big arch), head on the pad. Dumbbells pressed up with straight arms (elbow 160 to 180), above the upper chest or eyes, arms vertical, pronated grip (palms toward the feet), wrists straight, dumbbells close together but not clashing.

## End position
Bottom of the press: dumbbells lowered to the sides of the upper chest, about level with it, forearms close to vertical with the elbows under the wrists, elbows about 45 degrees out from the torso and a little below bench level. Elbow about 70 to 100. Body contact unchanged.

## Camera
Side view, azimuth 80, elevation 10. A small turn off pure side (80, not 90) lets the far dumbbell show, while still reading the bench angle, the vertical forearm, the elbow angle and the press line from the upper chest. Elevation 10 keeps the near arm from hiding the chest.

## Common faults
- Bench near upright (looks like a shoulder press) or flat.
- Elbows flared straight out to 90 degrees or tucked to the ribs.
- Wrists bent back, forearms not vertical at the bottom.
- Big lumbar arch, buttocks off the bench, feet off the floor.
- Dumbbells finishing over the face or stomach rather than over the upper chest.
- Shoulders shrugged up off the pad at the top.

## Primary muscles
pectorals (upper or clavicular part), anterior deltoid, triceps.

## Confidence
Medium to high. Bench angle and elbow flare are well sourced. Shoulder angle values are derived geometry, marked to check.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 80, "elevation": 10, "why": "Reads bench angle, vertical forearms and elbow bend; the slight turn shows both dumbbells."},
  "figure_camera": {"view": "raised three-quarter", "azimuth": 35, "elevation": 20, "why": "From the side the dumbbells hid both hands and merged into one row of discs. Turned towards the front both grips, the chest and the bench's angle show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "anterior deltoid", "triceps"],
  "start": {"trunk": [-62, -42], "elbow": [160, 180], "shoulder": [110, 145], "spine": "neutral"},
  "end": {"trunk": [-62, -42], "elbow": [60, 105], "shoulder": [40, 80], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["shoulder [110, 140] at the top: derived from vertical arms on a 30 to 45 degree bench", "shoulder [40, 80] at the bottom: derived from 45 degree elbow flare", "end elbow [65, 105]: from forearms vertical, not measured in a study"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 39, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 39, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Top shoulder 110 to 145, bottom arm 40 to 80 (true flare kept apart from the sagittal angle), bottom elbow about 60 to 105 if the forearms are vertical.
- Bench about 30 to 45 degrees to the floor; head, back and buttocks supported; hands over the elbows and upper chest; feet planted; no bouncing or over-stretching.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light). Re-reviewed on 19 December 2026 after the pose changed.

Verdict: MINOR
Reviewed: 2026-12-19, against Incline chest press (ACE Exercise Library); Two-arm incline dumbbell chest press (NASM Exercise Library)
Issues:
- Both, end: dumbbells sit up beside the face or head, not over the upper chest; the woman's left dumbbell is almost at her cheek. Lower to upper-chest level, slightly wide toward the armpits (ACE, NASM)
- Both, both stills: bench looks about 55 to 60 degrees; 45 degrees is the standard, steeper shifts work to the front delts (NASM)
- Woman, end: upper arm tucked tight against the ribs; aim for elbows about 45 degrees from the torso (NASM)
Notes: Start is right: arms straight over the shoulders, closed grip, feet flat, back on the bench, chest tinted. Fine to show once the end position and bench angle are tidied.

Checked by hand: the spec notes that with upright forearms on a 45 degree bench the handles finish beside the shoulders, not over the chest; the bench is set at 45 degrees and the trunk lies 43 back from upright (check 37 to 53).

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `incline-dumbbell-press`. Library id: `incline-db`. Bodies: male and female.
Evidence: three written descriptions (a University of Nebraska Medical Center exercise transcript, a Peloton
article quoting an instructor and a physiotherapist, and a Breaking Muscle article) and two measured studies of bench
angle (Trebs 2010 and Coratella 2020, abstracts, found through PubMed). ACE, NASM and ExRx have no page for this
exercise that I could read. Two of the three written sources are commercial.
Builds on `specs/dumbbell-bench-press.md`: the same hands, tempo and breathing.

### Positions

- **Set-up:** bench back at 45°. Sitting back against it with head, upper back and hips on the pad and both feet flat
  on the floor. Shoulder blades squeezed into the bench.
- **Start:** a dumbbell in each hand at arm’s length over the shoulders, arms upright, palms towards the feet, a full
  grip, wrists straight over the elbows. The dumbbells are close together and do not touch.
- **Descent:** slowly down and outwards, forearms upright, elbows about 45° from the trunk.
- **Bottom:** the dumbbells beside the upper chest and shoulders, the elbows level with the shoulders or a little
  behind them. No bounce.
- **Press:** straight up to locked-out arms. Head, back, hips and feet keep their contact.

### Bar or hand path

Straight up and down in the room, not square to the bench: down and a little forward and outward, up and a little
inward. Never over the face.

### Bench angle

45°. UNMC says 45°. Peloton says about 30°, with 30 to 45° typical. Trebs 2010 measured the press at 0, 28, 44 and
56°: the upper (clavicular) chest worked harder at 44° than at 0 or 28°, and the front of the shoulder worked harder
at every incline than flat. Coratella 2020 found the same for the upper chest at 45° against flat, in ten
bodybuilders. Both used a barbell or did not say. 30° is also defensible: for the coach to decide.

### Tempo

2.0 s down, 0.3 s at the bottom, 1.3 s up, 0.5 s at the top. Loop 4.1 s. Every move eases in and out. Lowering is
never faster than lifting. The sources say “slowly” and give no numbers: these are the flat press clip’s.

### Breathing cue points

- In on the way down (frame 0 to 2.0 s).
- Out on the press (from 2.3 s).

From Peloton: breathe out pressing up, in lowering.

### Common faults the clip avoids

- Letting the dumbbells bounce together at the top (UNMC).
- Dumbbells drifting out to the sides or over the face.
- Bouncing out of the bottom.
- Hips or head lifting off the bench.

### On these characters

- **Depth.** “Back to the chest” (UNMC), “chest level” (Peloton), “approximately flush alongside your chest”
  if mobility allows (Breaking Muscle). None gives a measure. With the forearms upright on a 45° bench, the handles
  cannot come down to the chest itself: the forearm is longer than the drop the elbow has. So the clip sets the depth
  by the elbows: 4 cm behind the shoulder joints, measured square to the bench, which puts the dumbbells beside the
  shoulders and upper chest. The 4 cm and the check’s 0 to 8 cm are mine.
- **A rule dropped before any clip was measured.** My first draft copied the flat press: handles within 3 cm of the
  chest, 2 to 12 cm below the shoulder joints. The first build to that target folded the elbows to 142° with the
  forearms nowhere near upright, and the build stopped before any check ran. I replaced the two rules with the elbow
  rule above, and dropped “hands 1.4 to 1.8 shoulder widths at the bottom”, which no source gives: the hand width
  now follows from upright forearms.
- **Elbows.** All three say about 45° from the trunk and none says how it is measured. The check measures the angle
  between the upper arm and the trunk’s line in space. That choice is mine.
- **Hand width.** 1.25 times the shoulder joints at the top, as in the flat press. Peloton has the dumbbells “almost
  touching” at the top and Breaking Muscle has them “nearly meet”; the clip leaves them further apart than that.
- **Back arch.** Peloton allows an arch. The clip keeps a small one: upper back and hips both on the pad.
- **The bench** is a plain one in the kit’s style with a flat seat. Breaking Muscle suggests tilting the seat up so
  the body does not slide. Not drawn.
- **Getting the dumbbells up** from the thighs is not shown.
- The woman’s ponytail is pressed flat against the pad so her head rests on the bench, as in the flat press.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 24 of 24 pass, female: 24 of 24 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Lying back at the bench’s angle, 45°: trunk (° back from upright) | 43 to 43 | 44 to 44 | 37 to 53, every frame |
| Down until the elbows are level with the shoulders or a little behind them (cm behind, square to the bench) | 3.9 to 4.1 | 4.0 to 4.0 | 0 to 8 at bottom |
| Lockout over the shoulder joints, arms upright (cm, + towards the head) | 0.0 | 0.0 | -4 to 4 at top |
| Elbows at lockout | 2.3 to 2.3 | 2.6 to 3.1 | 0 to 12 at top |
| Dumbbells never over the face (cm towards the head from the shoulder joints) | -14 to 0.0 | -13 to 0.0 | -99 to 3, every frame |
| Forearms upright at the bottom (° from vertical) | 0.9 to 0.9 | 0.3 to 0.3 | 0 to 20 at bottom |
| Elbows about 45° from the trunk at the bottom (° between upper arm and trunk, in space) | 44 to 45 | 45 to 45 | 35 to 55 at bottom |
| Hands a little wider than the shoulders at the top, dumbbells apart (hand width / shoulder width) | 1.3 | 1.2 | 1.1 to 1.4 at top |
| Upper back on the bench (cm) | -0.6 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Hips against the bench’s back (cm) | -0.6 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Head on the bench (cm, hair included) | 0.4 to 0.4 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Seated on the bench (cm gap) | -0.6 to -0.6 | -0.6 to -0.6 | -0.6 to 1.5, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees bent, feet under them | 88 to 88 | 88 to 88 | 75 to 105, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 11 to 36 | 12 to 40 | 0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 150°/s (upperarm_twist_01_l, frame 90) | 150°/s (upperarm_l, frame 89) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (trunk in seat_pad, frame 0) | 0.6 (trunk in back_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

### Sources

- University of Nebraska Medical Center, Center for Healthy Living. [Incline dumbbell bench press, transcript](https://www.unmc.edu/cfhl/_documents/incline_dumbbell_bench_press_transcript.txt). Read 17 December 2026. Bench at 45°, feet flat, full grip, elbows at 45°, press straight overhead to lockout, lower slowly to the chest, no bouncing the dumbbells together.
- Peloton. [Incline dumbbell chest press](https://www.onepeloton.com/blog/incline-dumbbell-chest-press) (L. Mazzo, 22 August 2024). Read 17 December 2026. A commercial article. 30 to 45°, feet planted, shoulder blades into the bench, elbows about 45° from the trunk, arms perpendicular to the floor at the top, breathing.
- Breaking Muscle. [Incline dumbbell bench press](https://breakingmuscle.com/incline-dumbbell-bench-press/). Read 17 December 2026. A commercial article. Backrest about 45°, upper arms roughly 45° from the trunk, dumbbells lowered until about flush alongside the chest, brought together at the top until they nearly meet.
- Trebs AA, Brandenburg JP, Pitney WA. An electromyography analysis of 3 muscles surrounding the shoulder joint during the performance of a chest press exercise at several angles. *J Strength Cond Res* 2010;24(7):1925-1930. Found through PubMed, abstract read. [DOI](https://doi.org/10.1519/JSC.0b013e3181ddfae7)
- Coratella G, Tornatore G, Longo S, Esposito F, Cè E. Specific prime movers’ excitation during free-weight bench press variations and chest press machine in competitive bodybuilders. *Eur J Sport Sci* 2020;20(5):571-579. Found through PubMed, abstract read. [DOI](https://doi.org/10.1080/17461391.2019.1655101)
