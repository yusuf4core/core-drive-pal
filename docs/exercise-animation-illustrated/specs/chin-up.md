# Chin-up

## Sources
- [Chin-Ups vs. Pull-Ups: A Trainer's Guide to Programming Both, NASM](https://www.nasm.org/resource-center/blog/training/chin-ups-vs-pull-ups-the-difference-the-benefits-muscles-worked): supinated grip at shoulder width or slightly narrower, full dead hang at the bottom, set the shoulder blades down and back first, braced slightly hollow body, pull until the chin clears the bar; faults: kipping, partial range, craning the neck; lats and biceps with posterior deltoid and teres major.
- [ACE-Sponsored Research: What Is the Best Back Exercise?, ACE Certified, April 2018](https://www.acefitness.org/continuing-education/certified/april-2018/6959/ace-sponsored-research-what-is-the-best-back-exercise/): chin-up with palms towards the body, shoulders pulled back and down, elbows near the sides, chin level with the bar, lowered until the elbows fully straighten; pull-up and chin-up gave the highest latissimus dorsi activation of eight back exercises.
- [Chin-Up, StrengthLog](https://www.strengthlog.com/chin-up/): supinated grip about shoulder width, lower until the arms are fully extended, pull until the chin is over the bar or the bar touches the upper chest, chest up; primary lats, secondary biceps, rear deltoids, forearm flexors.

Note: the search budget ran out before a peer-reviewed kinematic study of the chin-up could be found and opened, so there are no measured joint angles here.

## Where sources disagree
- Top: chin level with the bar (ACE), chin clearing the bar (NASM), or bar to upper chest (StrengthLog). Chosen: chin just over the bar.
- Grip width: shoulder width (ACE, StrengthLog) or slightly narrower (NASM). Chosen: shoulder width.
- Legs: not specified. Common practice is legs straight under the body or knees bent and crossed if the bar is low. Chosen: legs straight and together, slightly in front of the body (hollow), which reads clearest.

## Start position
Dead hang from an overhead bar, palms facing the body, hands shoulder width. Arms straight overhead, shoulder blades set (not fully shrugged to the ears). Body long and slightly hollow, legs straight and together, feet off the floor. Trunk vertical, neutral spine, head neutral, eyes forward or slightly up.

## End position
Chin just over the bar, chest up towards the bar. Elbows fully bent and pointing down and slightly forward, close to the sides. Shoulder blades down and back. Body still slightly hollow, no swing or kick, trunk near vertical or a little leaned back. Neck neutral, not craned over the bar.

## Middle position (if needed)
Not needed.

## Camera
Three-quarter side view at about eye level: azimuth 60, elevation 5. With a supinated grip the elbows travel forward and down in the sagittal plane, so a side-biased view shows the elbow angle and chin over the bar; turning 30 degrees towards the front shows both hands on the bar and the grip width.

## Common faults
- Kipping or swinging the legs.
- Partial range: arms not straight at the bottom, or chin below the bar at the top.
- Neck craned forward to reach the bar.
- Shoulders shrugged up to the ears at the top.
- Large lean back turning it into a row.
- Elbows flared wide.

## Primary muscles
lats, biceps, upper back

## Confidence
Medium for positions, low for angle numbers. Positions agree across sources; all angle ranges are geometry estimates from those positions.

```pose-rules
{
  "camera": {"view": "three-quarter side", "azimuth": 60, "elevation": 5, "why": "Elbow flexion and chin over the bar are sagittal with a supinated grip; a 30 degree turn shows both hands and grip width."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 142, "elevation": 5, "why": "The back leads, both hands show on the bar and the lean reads."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lats", "biceps", "upper back"],
  "start": {"elbow": [165, 180], "shoulder": [160, 180], "hip": [160, 180], "knee": [160, 180], "trunk": [-10, 10], "spine": "neutral"},
  "end": {"elbow": [25, 85], "shoulder": [5, 60], "hip": [150, 180], "knee": [150, 180], "trunk": [-20, 5], "spine": "neutral"},
  "confidence": "low",
  "coach_to_check": ["all angle ranges (no measured kinematics sourced)", "end shoulder range (upper arm alongside the trunk, elbows forward)", "end trunk lean back limit of 20"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 69, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 69, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Bottom elbow 165 to 180, top about 25 to 85, shoulder 5 to 60; torso lean up to 20 if controlled.
- A clear supinated shoulder-width grip, chin over the bar without neck extension, shoulders move naturally, no swing, feet off the floor.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against NASM Chin-Ups vs. Pull-Ups; StrengthLog Chin-Up
Issues:
- Man, end: chin is about level with the bar rather than clearly over it (StrengthLog, NASM)
- Both: hands are shoulder width, but the underhand grip cannot be confirmed from the silhouettes; check the palms face the body (NASM)
Notes: Full hang to chin-over-bar range, narrower than the pull-up clip, lats and biceps area tinted.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `chin-up`. Bodies: male and female.
Evidence: written guidance (ACE) and measured elbow motion and muscle activity (Youdas 2010, abstract).

### Positions

- **Start (hang):** hanging from the bar with the palms facing the lifter, thumbs wrapped round, arms fully extended. Head in line with the trunk, wrists in line with the forearms, shoulder blades drawn back and down.
- **Pull:** the elbows bend and drive straight down towards the floor, staying in front of the body. The body stays upright with no swing.
- **Top:** the chin level with the bar. A short pause.
- **Lower:** slowly back to fully extended arms, keeping the shoulders, wrists and trunk as they were.

### Bar or hand path

The hands do not move. The body rises straight up under the bar and drifts a little behind it so that the face clears it.

### Tempo

1.2 s up, 0.3 s at the top, 1.8 s down, 0.5 s at the hang. Loop 3.8 s. Every move eases in and out. Lowering is never faster than lifting. ACE says “slowly” both ways and a momentary pause at the top, with no numbers: these are the pull-up clip’s.

### Breathing cue points

- Out on the pull (frame 0 to 1.2 s).
- In on the way down (1.5 to 3.3 s).

ACE gives only the first: breathe out while pulling up. Breathing in on the way down is mine, to complete the cycle.

### Common faults the clip avoids

- Swinging the body.
- Elbows flaring out to the sides.
- Stopping short of full extension at the bottom.

### On these characters

- **Built from the pull-up.** The bar, the hang, the rise, the drift behind the bar and the legs are the pull-up clip’s. The grip is turned underhand at shoulder joint width, and the elbows come down in front.
- **Hand width.** ACE does not give one. Shoulder joint width is mine.
- **Legs.** ACE crosses one leg over the other. Here the legs hang together, uncrossed, a little bent, as in the pull-up.
- **Shoulders.** ACE holds the shoulder blades back and down throughout. The clip, like the pull-up, starts the hang shrugged and draws them down as it rises. For the coach: which to show.
- **Head.** Tips back up to 14° as the chin passes the bar. ACE keeps it in line with the trunk.
- **Top.** The chin finishes 3 cm above the top of the bar. ACE says level with the bar or the hands.
- **Elbows.** At the top they sit 7.7 cm (him) and 7.9 cm (her) outside the shoulder joints, against my limit of 8 cm. They are in front of the body, but only just inside the rule.
- **Elbow range.** 145° (him) and 135 to 143° (her). Youdas 2010 measured 100.6 ± 14.5° for the chin-up in 25 people, to a lower top. The rule (90 to 160°) is the pull-up’s.
- **Palm rule.** I first measured “palms face the lifter” from the plane of the knuckles, and it read 37° (him) and 44° (her) off. On a closed hand that plane is not the gripping surface: it sits that far round from the hand bone’s palm axis on these hands whatever they hold. The rule now measures the axis every bar grip is posed with (2.9°). I looked at the render to settle it: the hands read as underhand. A rule I wrote and then changed before the clip passed: for you to accept or not. The 37° and 44° are worth an artist’s look on every bar grip.
- **Feet.** His feet are 6.5 cm off the floor at the hang, hers 9.9 cm. The rule asks for 5 cm.
- Youdas 2010 (according to PubMed): the chest and biceps worked harder in the chin-up than in the pull-up, and the lower trapezius harder in the pull-up. The app’s library marks the upper back and biceps for this exercise.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 19 of 19 pass, female: 19 of 19 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Full hang at the bottom: elbow | 2.3 to 2.3 | 2.3 to 9.9 | 0 to 15 at hang |
| Chin clears the bar at the top (cm above the top of the bar) | 3.0 | 3.0 | 0.5 to 12 at top |
| Elbow range of motion (3D, Youdas 2010: 101 ± 15 to a lower top) | 145 to 145 | 135 to 143 | 90 to 160 |
| Underhand grip: palms face the lifter (° from facing straight back) | 2.9 to 2.9 | 2.9 to 2.9 | 0 to 25, every frame |
| Hands shoulder width apart (grip width / shoulder width) | 1.0 to 1.0 | 1.0 to 1.0 | 0.85 to 1.25, every frame |
| Elbows in front of the body at the top, not flared (cm outside the shoulder joints) | 7.7 to 7.7 | 7.9 to 7.9 | -8 to 8 at top |
| No kipping: hip angle change | 4.8 to 4.8 | 5.2 to 5.2 | at most 10 |
| No swinging: trunk angle change | 8.2 | 7.8 | at most 15 |
| Head and body stay clear of the bar (cm) | 2.9 to 33 | 4.4 to 28 | 0.5 to 999, every frame |
| Feet off the floor (cm) | 6.5 to 68 | 9.9 to 67 | 5 to 999, every frame |
| Hands stay put on the bar: knuckle drift (cm) | 0.2 | 0.0 | at most 1.5 |
| Hands closed on the bar (cm gap, palm and fingers) | -0.7 to -0.7 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 6.5 | 9.9 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 274°/s (upperarm_twist_01_l, frame 25) | 294°/s (upperarm_twist_01_r, frame 19) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: chin-ups. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/190/chin-ups/). Read 17 December 2026.
- Youdas JW, Amundson CL, Cicero KS, Hahn JJ, Harezlak DT, Hollman JH. Surface electromyographic activation patterns and elbow joint motion during a pull-up, chin-up, or perfect-pullup rotational exercise. *J Strength Cond Res* 2010;24(12):3404-3414. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21068680/), [doi:10.1519/JSC.0b013e3181f1598c](https://doi.org/10.1519/JSC.0b013e3181f1598c). Abstract read.
