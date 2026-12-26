# Incline push-up (bodyweight)

## Sources
- [Incline Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/incline-push-up): hands slightly wider than shoulder width on a bench, feet back, straight line head to heels, neutral spine, elbows about 45 degrees from the body, lower until the chest nearly touches the bench, faults include sagging hips and flared elbows; primary pectorals and triceps.
- [Incline push-ups, University of Calgary SHRed Injuries programme](https://ucalgary.ca/shred-injuries/all-sports/ice-hockey/scap-push-ups): hands on a bench edge, elbows about 45 degrees from the torso and not flared to 90, body straight head to ankles, lower until the chest is level with the bench edge, chin tucked so the neck stays in line.
- [Perfecting the Push-up for All Levels, ACE](https://www.acefitness.org/resources/pros/expert-articles/7265/perfecting-the-push-up-for-all-levels/): hands a little wider than shoulder width, elbows rotated to point back towards the feet, feet about hip width, glutes and thighs squeezed to keep trunk and hips still; pectorals, deltoids and triceps move the body.
- [San Juan et al., Push-up plus in traditional and modified positions, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC4327800): push-up range from about 100 degrees of elbow flexion (inside angle about 80) to full extension, depth standardised by sternum contact on a block, about 180 degrees kept between upper and lower body.

## Where sources disagree
- Hand width: NASM and ACE say slightly wider than shoulder width; some coaching pages say shoulder width. Chosen: slightly wider than shoulder width.
- Elbow flare: one University of Calgary page in the same programme lists 90 degrees; the main pages and NASM say about 45. Chosen: about 45 degrees.
- Top lockout: NASM says do not lock the elbows; most cues allow full extension. Chosen: elbows straight or nearly straight (160 to 180).

## Start position
Hands on the edge of a sturdy bench or box (about knee to hip height), slightly wider than shoulder width, wrists under or just in front of the shoulders. Arms straight. Feet back together or hip width, on the balls of the feet. One straight line from head to heels: knees and hips straight, glutes tight, neutral spine, chin slightly tucked, eyes on the bench edge. Trunk inclined about 40 to 70 degrees from vertical depending on bench height (head higher than feet). Upper arms roughly perpendicular to the body.

## End position
Chest lowered to the bench edge (sternum just above it). Elbows bent to about 70 to 100 degrees, pointing back at about 45 degrees from the trunk, forearms near vertical. Body still a straight plank from head to heels, trunk now steeper (about 55 to 80 degrees from vertical). Shoulder blades drawn back, neck in line.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 10 (slightly above so the near arm does not hide the far arm and the elbow tuck can be judged). The plank line, the elbow bend and the depth to the bench all read from the side.

## Common faults
- Hips sagging or piking up.
- Head dropping or chin poking forward.
- Elbows flared out to 90 degrees.
- Partial depth (chest well short of the bench).
- Shoulders shrugged towards the ears.
- Hands placed far forward of the shoulders.

## Primary muscles
Pectorals, triceps, anterior deltoid.

## Confidence
Medium. Elbow flare and depth are well sourced; trunk angle depends on bench height and is derived geometrically for a bench of about 40 to 60 cm.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 10, "why": "Plank line, elbow bend and chest depth to the bench read from the side; slight elevation keeps the far arm visible."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 33, "elevation": 12, "why": "The chest leads and both hands show on the box; from the side the arm hides it."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "triceps", "anterior deltoid"],
  "start": {"knee": [170, 180], "hip": [165, 180], "trunk": [40, 70], "spine": "neutral", "elbow": [160, 180], "shoulder": [55, 100], "advisory": ["shoulder", "trunk"]},
  "end": {"knee": [170, 180], "hip": [165, 180], "trunk": [55, 80], "spine": "neutral", "elbow": [60, 105], "shoulder": [25, 60], "advisory": ["elbow", "shoulder", "trunk"]},
  "confidence": "medium",
  "coach_to_check": ["trunk ranges (depend on bench height)", "start shoulder 60 to 95", "end shoulder 25 to 60"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 14, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 14, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Bottom elbow about 60 to 105, top shoulder 55 to 100 and bottom shoulder 25 to 60 are nonbinding art ranges.
- Trunk follows from the support height.
- Palms firmly on a stable platform, shoulders about over the hands at the top, the chest (not the chin) to the edge.
- Clearance about 2 to 10 cm if the wrists stack; never move the hands somewhere awkward to force a number.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against NASM Incline Push-Up (Exercise Library), ACE Perfecting the Push-up for All Levels
Issues: none
Notes: Hands on a stable raised box, straight rigid body line at a clear incline, chest lowers to the box edge, neutral head. Not locked out at the top is not visible but is not wrong.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `incline-push-up`. Bodies: male and female.
Evidence: written guidance (NASM, read on 17 December 2026) and one measured study of the load (Ebben 2011, according to PubMed, abstract only). Neither gives joint angles beyond NASM’s elbows at about 45° from the body.

### Positions

- **Start:** hands flat on a box, a little wider than the shoulders, feet back on the floor so the body slopes up to the hands. Arms straight but not locked. One line from head to heels, on the toes.
- **Descent:** the body lowers as one piece. Elbows bend back at about 45° from the body.
- **Bottom:** chest nearly on the box (5 cm off it in the clip), hands beside the chest.
- **Press:** push the box away until the arms are straight but not locked.

### Bar or hand path

The hands and toes do not move. The shoulders travel down and forward over the box, about 11 cm along the body, then back.

### Tempo

1.6 s down, 0.2 s at the bottom, 1.1 s up, 0.4 s at the top. Loop 3.3 s. Every move eases in and out. Lowering is never faster than lifting. None of the sources gives a tempo; this is the push-up clip’s.

### Breathing cue points

- In on the way down (frame 0 to 1.6 s).
- Out on the press (from 1.8 s).

None of the sources gives a breathing cue for this exercise. This is the general rule in the NSCA text, as in the push-up spec: breathe out through the hardest part and in on the way back.

### Common faults the clip avoids

NASM’s list, in its order:

- Hips sagging.
- Jerky movement or momentum.
- Elbows flaring wide.
- Stopping short because the hands are raised.
- Leaning too far forward.

### On these characters

- **Box height.** NASM names a bench or a wall and gives no height. The clip uses a 30.5 cm box, the lower of the two Ebben measured (30.48 and 60.96 cm). On it the body slopes 31° (him) and 34° (her) at the top. On the 61 cm box she would slope more than 45°, past the limit this spec set before the clip was built.
- **Where the hands go.** NASM does not say where the hands sit along the body. The first draft put them under the shoulders at the top, as the floor push-up’s rule asks, and then tried the arms square to the body. Both left the hands level with the neck at the bottom. The clip now sets them so the wrists are 4.5 cm towards the feet from the shoulder joints at the bottom, the same as the floor push-up, which puts them about 7 cm ahead of the shoulders at the top. **The rule changed with it:** “hands under the shoulders at the top” became “hands beside the chest at the bottom”. That is a rule changed after a clip had failed, and it is yours to accept or reverse.
- **Depth.** The first draft of the depth rule measured the chest alone. It now takes the nearer of the chest and the head, because on the decline push-up the head arrives first and the three variations share one rule set. Here the chest is still what stops the clip.
- **Lockout.** NASM says not to lock the elbows at the top. The clip stops 5° short of straight.
- **The box** is plain, in the kit colours, with its near edge 4 cm behind the heels of the hands.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| One line from shoulders to ankles, from the side (° at the hip, 180 is straight) | 180 to 180 | 179 to 180 | 170 to 180, every frame |
| Arms straight at the top: elbow | 4.9 to 5.0 | 5.0 to 5.0 | 0 to 12 at top |
| Elbows bend to a right angle or more at the bottom | 123 to 124 | 121 to 121 | 90 to 130 at bottom |
| Chest or head just off the surface under the hands at the bottom (cm, the nearer of the two) | 5.0 | 5.0 | 2 to 8 at bottom |
| Head and chest clear of that surface (cm) | 5.0 to 38 | 5.0 to 36 | 2 to 999, every frame |
| Elbows tucked at the bottom (° between upper arm and trunk) | 49 to 51 | 48 to 48 | 30 to 60 at bottom |
| Hands beside the chest at the bottom (cm towards the feet from the shoulder joints) | 4.2 to 4.8 | 4.1 to 4.9 | 0 to 12 at bottom |
| Hands a little wider than the shoulders (hand width / shoulder width) | 1.4 to 1.4 | 1.4 to 1.4 | 1.1 to 1.6, every frame |
| Hands stay put: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on their surface (cm, lowest point of the hands) | -0.2 to -0.2 | -0.2 to 0.1 | -0.6 to 0.5, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Toes on their surface (cm, lowest point of the feet) | 0.0 to 0.0 | -0.1 to -0.1 | -0.6 to 0.5, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the body (° between head and trunk) | 11 to 11 | 9.5 to 9.5 | 0 to 20, every frame |
| Body slopes up to the hands (° from level; Ebben 2011 used boxes of 30.5 and 61 cm) | 17 to 31 | 20 to 33 | 10 to 45, every frame |
| Only hands and toes touch: trunk and legs clear of the floor (cm) | 15 to 15 | 14 to 14 | 2 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.1 s up | 1.6 s down, 1.1 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 114°/s (upperarm_twist_01_l, frame 74) | 112°/s (upperarm_twist_02_r, frame 74) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- NASM Exercise Library: incline push-up. [nasm.org](https://www.nasm.org/resource-center/exercise-library/incline-push-up). Read 17 December 2026.
- Ebben WP, Wurm B, VanderZanden TL, Spadavecchia ML, Durocher JJ, Bickham CT, Petushek EJ. Kinetic analysis of several variations of push-ups. *J Strength Cond Res* 2011;25(10):2891-2894. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21873902/), [doi:10.1519/JSC.0b013e31820c8587](https://doi.org/10.1519/JSC.0b013e31820c8587). Abstract read.
- ACE Exercise Library: push-up, for what the variation shares with it. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/). Read 17 December 2026.
- ExRx refused the request, so its page was not read.
