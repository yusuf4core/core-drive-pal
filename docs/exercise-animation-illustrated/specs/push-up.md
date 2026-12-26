# Push-up (bodyweight)

## Sources
- [Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/push-up): hands slightly wider than shoulder width, under or just outside the shoulders, feet together or hip width, straight line head to heels with a neutral spine, elbows about 45 degrees from the body, lower until the chest nearly touches the floor or the elbows reach about 90 degrees; faults: sagging hips, flared elbows, partial range, jerky reps. Primary: pectoralis major and triceps; secondary anterior deltoid, serratus anterior.
- [Perfecting the Push-up for All Levels, ACE (P. McCall)](https://www.acefitness.org/resources/pros/expert-articles/7265/perfecting-the-push-up-for-all-levels/): high plank, legs hip width, hands a little wider than shoulder width with fingers forward, elbows rotated to point back towards the feet, trunk and hips stable so the body moves as one lever, glutes and thighs squeezed. Prime movers: pectorals, deltoids, triceps.
- [Selective Activation of Shoulder, Trunk, and Arm Muscles: push-up variants, Marcolin et al., J Athl Train 2015 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4732391): standard push-up with hands under the shoulders at acromion width, rigid posture with trunk and legs aligned, looking ahead; narrow hands raise triceps and pectoral activity.
- [Kinematic Analysis of Four Plyometric Push-Up Variations, Moore et al., Int J Exerc Sci 2012 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4738879): self-selected hand separation was about 0.52 to 0.55 m; start from fully extended elbows with a straight torso.

## Where sources disagree
- Hand width: under the shoulders at shoulder width (Marcolin) versus slightly wider (NASM, ACE). Chosen: slightly wider than shoulder width, hands under or just outside the shoulders.
- Lockout: NASM says do not fully lock the elbows; ACE and Moore start from fully extended elbows. Chosen: straight but not forced, 160 to 180.
- Depth: chest nearly touching the floor (NASM, common standard) versus elbows at 90 (NASM alternative). Chosen: chest a fist or less from the floor, elbows about 70 to 100.

## Start position
- High plank on hands and toes. Body straight from head to heels: knees and hips 165 to 180.
- Trunk about +65 to +82 from vertical (head higher than feet).
- Arms vertical under the shoulders, elbows straight. Head neutral, eyes to the floor just ahead of the hands.

## End position
- Body still one straight line, chest just above the floor (trunk about +78 to +90).
- Elbows bent about 70 to 100, tucked about 45 degrees from the body, forearms near vertical.
- Upper arm close to the trunk line in side view.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 10: shows the straight body line, sagging or piking hips, elbow depth and the forearm staying vertical. A little elevation stops the far arm hiding behind the near one.

## Common faults
- Hips sagging (lumbar extension) or piking up.
- Head dropping or craning up.
- Elbows flared to 90 degrees from the body; hands far forward of the shoulders.
- Half-depth reps; shoulders shrugged to the ears.

## Primary muscles
pectorals, triceps, anterior deltoid

## Confidence
High for posture and depth; trunk and shoulder numbers are derived from body geometry (coach to check).

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 10, "why": "Body line, hip sag and elbow depth are sagittal; slight elevation separates the two arms."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 33, "azimuth_male": 37, "elevation": 2, "why": "From the side the working chest was hidden behind the arm. Turned towards the head and nearly level, the chest leads and the straight body line still reads."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "triceps", "anterior deltoid"],
  "start": {"knee": [165, 180], "hip": [165, 180], "trunk": [65, 82], "elbow": [160, 180], "shoulder": [55, 85], "spine": "neutral", "advisory": ["shoulder", "trunk"]},
  "end": {"knee": [165, 180], "hip": [165, 180], "trunk": [78, 90], "elbow": [60, 105], "shoulder": [5, 40], "spine": "neutral", "advisory": ["shoulder", "trunk"]},
  "confidence": "high",
  "coach_to_check": ["trunk ranges", "shoulder ranges"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 13, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 13, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Bottom elbow about 60 to 105; chest clearance up to about 10 cm is an art tolerance, not an anatomical endpoint.
- Hands near the shoulder line at the top, forearms fairly vertical, elbows about 30 to 60 degrees out seen from above, head in line.
- Lower as far as is controlled without sagging.
- Trunk 65 to 82 at the top and 78 to 90 at the bottom, and the shoulder ranges, hold only for this body and hand setup.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against NASM Push-Up (Exercise Library), ACE Perfecting the Push-up for All Levels
Issues: none
Notes: Straight head to heels line in both stills, hands under the shoulders, chest close to the floor at the end, chest and triceps tinted. Elbow flare cannot be judged from the side view.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `push-up`. Bodies: male and female.
Evidence: written guidance (ACE, read on 17 December 2026). Cogley 2005 and Suprak 2011 measured muscle activity and load at set hand positions, and give no joint angles.

### Positions

- **Start:** hands flat on the floor about shoulder width apart, shoulders over the hands, arms straight. Body in one line from head to heels, on the toes, legs straight.
- **Descent:** the body lowers as one piece. Elbows bend back at about 50° from the body.
- **Bottom:** chest just off the floor (5 cm in the clip). No sag at the hips, no pike.
- **Press:** push the floor away until the arms are straight. Hips stay level with the shoulders.

### Bar or hand path

The hands and toes do not move. The shoulders travel down and slightly forward of the hands, then back.

### Tempo

1.6 s down, 0.2 s at the bottom, 1.1 s up, 0.4 s at the top. Loop 3.3 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- In on the way down (frame 0 to 1.6 s).
- Out on the press (from 1.8 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Hips sagging.
- Hips piking up.
- Head dropping or craning.
- Half reps.
- Elbows flared straight out at 90°.

### On these characters

ACE has the feet together and allows the elbows to flare. The clip has the feet hip width apart and the elbows at 50°, which ACE gives as the variation that is easier on the shoulders. ACE lowers until the chest or chin touches the mat. The clip stops 5 cm short so that nothing passes through the floor. Hand width is 1.4 times the distance between the shoulder joints, which is about the width of the shoulders.

### Still pose guides

- **Camera:** side (azimuth 90 degrees from the front, elevation 5), orthographic.
- **Start:** arms straight, frame 0 of the clip. **End:** the bottom, frame 51.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/push-up-<body>-<start|end>.png`.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| One line from shoulders to ankles, from the side (° at the hip, 180 is straight) | 180 to 180 | 179 to 180 | 170 to 180, every frame |
| Arms straight at the top: elbow | 5.0 to 5.0 | 5.0 to 5.0 | 0 to 12 at top |
| Elbows bend to a right angle or more at the bottom | 122 to 123 | 127 to 127 | 90 to 130 at bottom |
| Chest just off the floor at the bottom (cm) | 5.0 | 5.0 | 2 to 8 at bottom |
| Elbows tucked at the bottom (° between upper arm and trunk) | 49 to 50 | 48 to 48 | 30 to 60 at bottom |
| Hands under the shoulders at the top (cm) | 0.6 to 1.4 | 0.6 to 1.4 | -6 to 6 at top |
| Hands a little wider than the shoulders (hand width / shoulder width) | 1.4 to 1.4 | 1.4 to 1.4 | 1.1 to 1.6, every frame |
| Hands stay put: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on the floor (cm, lowest point of the hands) | -0.2 to -0.2 | -0.2 to 0.1 | -0.6 to 0.5, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the body (° between head and trunk) | 11 to 11 | 9.5 to 9.5 | 0 to 20, every frame |
| Only hands and toes touch the floor: head, trunk and legs clear (cm) | 5.0 to 15 | 5.0 to 14 | 2 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.1 s up | 1.6 s down, 1.1 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 104°/s (upperarm_l, frame 75) | 111°/s (upperarm_twist_02_r, frame 74) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: push-up. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/)
- Cogley RM, Archambault TA, Fibeger JF, Koverman MM, Youdas JW, Hollman JH. Comparison of muscle activation using various hand positions during the push-up exercise. *J Strength Cond Res* 2005;19(3):628-633. [PubMed](https://pubmed.ncbi.nlm.nih.gov/16095413/), doi:[10.1519/15094.1](https://doi.org/10.1519/15094.1)
- Suprak DN, Dawes J, Stephenson MD. The effect of position on the percentage of body mass supported during traditional and modified push-up variants. *J Strength Cond Res* 2011;25(2):497-503. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20179649/), doi:[10.1519/JSC.0b013e3181bde2cf](https://doi.org/10.1519/JSC.0b013e3181bde2cf)
