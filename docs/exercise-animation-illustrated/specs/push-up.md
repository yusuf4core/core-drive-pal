# Push-up

Status: **needs coach review**. Clip id: `push-up`. Bodies: male and female.
Evidence: written guidance (ACE, read on 17 December 2026). Cogley 2005 and Suprak 2011 measured muscle activity and load at set hand positions, and give no joint angles.

## Positions

- **Start:** hands flat on the floor about shoulder width apart, shoulders over the hands, arms straight. Body in one line from head to heels, on the toes, legs straight.
- **Descent:** the body lowers as one piece. Elbows bend back at about 50° from the body.
- **Bottom:** chest just off the floor (5 cm in the clip). No sag at the hips, no pike.
- **Press:** push the floor away until the arms are straight. Hips stay level with the shoulders.

## Bar or hand path

The hands and toes do not move. The shoulders travel down and slightly forward of the hands, then back.

## Tempo

1.6 s down, 0.2 s at the bottom, 1.1 s up, 0.4 s at the top. Loop 3.3 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- In on the way down (frame 0 to 1.6 s).
- Out on the press (from 1.8 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Hips sagging.
- Hips piking up.
- Head dropping or craning.
- Half reps.
- Elbows flared straight out at 90°.

## On these characters

ACE has the feet together and allows the elbows to flare. The clip has the feet hip width apart and the elbows at 50°, which ACE gives as the variation that is easier on the shoulders. ACE lowers until the chest or chin touches the mat. The clip stops 5 cm short so that nothing passes through the floor. Hand width is 1.4 times the distance between the shoulder joints, which is about the width of the shoulders.

## Still pose guides

- **Camera:** side (azimuth 90 degrees from the front, elevation 5), orthographic.
- **Start:** arms straight, frame 0 of the clip. **End:** the bottom, frame 51.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/push-up-<body>-<start|end>.png`.

## Checks and what the clips measure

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

## Sources

- ACE Exercise Library: push-up. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/)
- Cogley RM, Archambault TA, Fibeger JF, Koverman MM, Youdas JW, Hollman JH. Comparison of muscle activation using various hand positions during the push-up exercise. *J Strength Cond Res* 2005;19(3):628-633. [PubMed](https://pubmed.ncbi.nlm.nih.gov/16095413/), doi:[10.1519/15094.1](https://doi.org/10.1519/15094.1)
- Suprak DN, Dawes J, Stephenson MD. The effect of position on the percentage of body mass supported during traditional and modified push-up variants. *J Strength Cond Res* 2011;25(2):497-503. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20179649/), doi:[10.1519/JSC.0b013e3181bde2cf](https://doi.org/10.1519/JSC.0b013e3181bde2cf)
