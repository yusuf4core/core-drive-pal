# Bench tricep dip (bodyweight)

## Sources
- [Tone Up Your Triceps with These Three Exercises, ACE](https://www.acefitness.org/resources/everyone/blog/4930/tone-up-your-triceps-with-these-three-exercises/): sit on a sturdy bench, hands either side of the hips with fingers over the edge, feet together on the floor with knees bent, move the buttocks off the bench, bend the elbows until the upper arms are parallel to the floor, shoulder blades slightly back and down, ribs in line with hips, neutral spine; progression is legs straight.
- [Bench Dips, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/bench-dips): hands on the bench edge behind the body, legs forward with heels down (knees bent is the easier option, feet on a second bench the harder), torso upright, elbows to about 90 degrees and pointing straight back, no shrug, no excess forward lean; primary triceps.
- [McKenzie et al., Bench, Bar, and Ring Dips: Do Kinematics and Muscle Activity Differ?, IJERPH 2022, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9603242/): bench dip with feet on the ground, self-selected depth; peak shoulder extension 88 +/- 9 degrees (about 101% of each person's maximum range), anterior thoracic lean 13 +/- 6 degrees; triceps the most active muscle, pectoralis major and anterior deltoid low; bottom shoulder extension flagged as a vulnerable position.
- [Follow-up Q and A: Dangerous Dips, ACE](https://www.acefitness.org/certifiednewsarticle/1657/follow-up-q-and-a-dangerous-dips/): dips can take the shoulder beyond normal extension and stress the front of the joint; rounding the shoulders forward adds risk.

## Where sources disagree
- Legs: ACE's base version has knees bent with feet flat; NASM's base version has legs straight, heels down. Chosen: knees bent about 90 degrees, feet flat and together (the entry version; straight legs is the progression).
- Depth: ACE says upper arms parallel to the floor, NASM elbows at about 90 degrees; the study's self-selected depth reached each lifter's full shoulder extension range. Chosen: elbows about 80 to 100 degrees, upper arms close to parallel with the floor, no deeper.
- Hand direction: fingers over the front edge (ACE) is the common standard; some coaches turn the hands out. Chosen: fingers forward over the edge.

## Start position
Hands on the front edge of a bench beside the hips, shoulder width, fingers pointing forward over the edge. Buttocks slid just off the bench, close to it. Arms straight (elbows 160 to 180), upper arms hanging just behind the trunk. Trunk upright (0 to 15 degrees forward), neutral spine, chest up, shoulder blades back and down, head neutral, eyes forward. Knees bent about 80 to 110 degrees, feet flat and together on the floor.

## End position
Hips lowered straight down close to the bench edge. Elbows bent to about 80 to 100 degrees, pointing straight back, not flared. Upper arms close to parallel with the floor, shoulder extended about 55 to 90 degrees behind the trunk. Trunk still near upright (about 0 to 20 degrees forward), chest up, shoulders not rolling forward or shrugging, neck neutral. Feet unmoved.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. Elbow bend, upper arm angle behind the body (the shoulder extension that limits safe depth) and the hips staying close to the bench all read from the side.

## Common faults
- Going too deep (upper arm well below parallel, shoulder forced to the end of its range).
- Shoulders rolling forward or shrugging up to the ears.
- Elbows flaring out to the sides.
- Hips drifting forward away from the bench.
- Pushing with the legs, or a large forward lean.
- Rounded upper back.

## Primary muscles
Triceps. (Anterior deltoid and pectorals are secondary; activity was low in the study.)

## Confidence
Medium. Elbow depth, trunk lean and shoulder extension are sourced; the hip and knee ranges follow the bent-knee version and are coach to check.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Elbow bend, the upper arm angle behind the body and hips staying near the bench read from the side."},
  "symmetric": true,
  "middle": false,
  "muscles": ["triceps"],
  "start": {"elbow": [160, 180], "shoulder": [0, 35], "trunk": [0, 15], "spine": "neutral", "knee": [80, 120], "hip": [75, 120], "advisory": ["hip", "shoulder"]},
  "end": {"elbow": [90, 130], "shoulder": [30, 60], "trunk": [0, 20], "spine": "neutral", "knee": [80, 120], "hip": [60, 105], "advisory": ["hip", "elbow", "shoulder"]},
  "confidence": "medium",
  "coach_to_check": ["start hip 95 to 130", "end hip 75 to 105", "knee ranges (bent-knee version)", "start shoulder 0 to 30"],
  "frame_dropped": ["Upper arms about parallel at the bottom"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 27, "verdict": "VARIANT / SAFETY", "note": "internal production review, not a clinical or professional sign-off"},
  "frame_warnings": ["Elbows about 90 degrees at the bottom"],
  "coach_review_dec22": {"date": "22 December 2026", "file": "4Core_Exercise_Correction_Review_22_December_2026.pdf", "page": 13, "verdict": "ACCEPT / SPEC", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 27, VARIANT / SAFETY)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Bent-knee regression (Yusuf, 21 December 2026): feet flat, knees about 80 to 120, hips close to the bench.
- Elbows bend back to about 90, or less depth as comfortable.
- Limit shoulder extension: stop before the upper arms travel far behind the body (about 45 to 60 degrees at most to start with, not a safety threshold).
- Palms flat on a stable bench. A close-grip incline push-up is a more accessible triceps option. Never teach a painful end range.

## Third-pass review, 22 December 2026 (page 13 and page 29, ACCEPT / SPEC)

From `4Core_Exercise_Correction_Review_22_December_2026.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings.

- Keep only as a comfortable, shallow variation: stable bench, palms supported, hips near the edge.
- Do not deepen to force a 90 degree elbow; no forced shoulder extension.
- Offer the close-grip incline push-up as the alternative.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 21 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 21 December 2026, against NASM Bench Dips, McKenzie et al. IJERPH 2022 (PMC9603242)
Issues:
- Both bodies, end: the elbows bend well back and the upper arm travels behind the torso. Keep the bottom shallower (about 90 degrees at the elbow, upper arm not far behind the body) to match the coach's shoulder-extension limit (McKenzie 2022, coach note)
- Both bodies, end: the hips drop only a little and the elbow angle is hard to read as 90 degrees. Show a clear 90 degree elbow with the elbow pointing back (NASM)
Notes: Bent-knee regression, feet flat, hips close to the bench, palms on a stable bench, torso upright and triceps tinted: all as asked. Set-up is right, only the bottom depth needs care.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `bench-dip`. Bodies: male and female.
Evidence: three written guides (StrengthLog, NASM and ATHLEAN-X, read on 18 December 2026). PureGym and BarBend
returned 404. The clip passes its checks; its WebPs were not finished when the overnight run was stopped.

### Positions

- **Set-up:** back to a sturdy bench, hands on its edge about shoulder width (StrengthLog; ATHLEAN-X: a little wider than the hips), fingers forward, legs out in front with the heels on the floor (StrengthLog, NASM).
- **Bottom:** elbows about 90 degrees (NASM, ATHLEAN-X), upper arms about parallel to the floor (ATHLEAN-X), elbows pointing straight back (NASM, ATHLEAN-X), shoulder blades down and back (ATHLEAN-X), torso upright (NASM).
- **Top:** arms straight without locking the elbows (NASM).

### Bar or hand path

The hands stay on the bench; the hips travel straight down and up, close in front of its edge.

### Tempo

1.8 s down, 0.3 s at the bottom, 1.2 s up, 0.4 s at the top. All three: controlled, no counts.

### Breathing cue points

None of the three gives one.

### Common faults the clip avoids

- Shrugging (NASM, ATHLEAN-X): the shoulders’ height below the neck changes by at most 2 cm.
- Elbows flaring (NASM, ATHLEAN-X): at most 6 cm outside the shoulder joints.
- Going too deep (ATHLEAN-X): the elbows never rise above the shoulders.
- Leaning forward (NASM): trunk 2 to 3 degrees forward.

### On these characters

- **Kit:** a flat bench, side-on behind the body, top 45 cm (scaled to height).
- Back and buttocks 3 cm in front of the bench edge at the bottom; knees 5 degrees bent at the top; heels on the floor, toes up 30 degrees.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Elbows about 90 degrees at the bottom | 90 to 90 | 90 to 90 | 80 to 100 at bottom |
| Upper arms about parallel at the bottom, elbows not above the shoulders (° below level) | 0.3 | -4.7 | -5 to 25 at bottom |
| Arms straight at the top, elbows not locked | 8.0 to 8.0 | 8.0 to 8.0 | 3 to 15 at top |
| Elbows point back, not flared (cm outside the shoulder joints) | 0.6 to 3.8 | 0.3 to 3.8 | -10 to 6, every frame |
| No shrugging: shoulders keep their height below the neck (cm it changes) | 0.0 | 0.0 | at most 2.0 |
| Torso upright, little forward lean: trunk | 2.6 to 3.6 | 2.8 to 3.8 | -3 to 15, every frame |
| Back close to the bench (cm in front of its edge) | 2.8 to 3.8 | 2.7 to 4.0 | 1 to 8, every frame |
| Hands flat on the bench (cm, palms off the pad) | -0.2 to -0.2 | -0.2 to -0.1 | -0.5 to 1.0, every frame |
| Heels on the floor (cm) | 0.2 to 0.3 | 0.2 to 0.3 | -0.5 to 1.0, every frame |
| Hips clear of the floor (cm) | 13 to 14 | 13 to 13 | 3 to 999, every frame |
| Legs out in front, knees nearly straight | 17 to 44 | 20 to 45 | 5 to 45, every frame |
| Head in line with the spine (° between head and trunk) | 0.8 to 1.1 | 0.4 to 0.7 | 0 to 25, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.2 | 0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 144°/s (upperarm_twist_01_l, frame 80) | 153°/s (upperarm_twist_01_l, frame 80) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Bench dip. [strengthlog.com/bench-dip](https://www.strengthlog.com/bench-dip/). Read 18 December 2026.
- NASM. Bench dips. [nasm.org/resource-center/exercise-library/bench-dips](https://www.nasm.org/resource-center/exercise-library/bench-dips). Read 18 December 2026.
- ATHLEAN-X. How to do bench dips. [learn.athleanx.com/articles/how-to-do-bench-dips](https://learn.athleanx.com/articles/how-to-do-bench-dips). Read 18 December 2026.
