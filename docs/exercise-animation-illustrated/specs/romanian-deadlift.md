# Romanian deadlift (barbell)

Status: **needs coach review**. Clip id: `romanian-deadlift`. Bodies: male and female.
Evidence: measured angles (Lee 2018, Table 3) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/romanian-deadlift.md`.

## Positions

- **Start:** standing tall, bar at arm’s length against the thighs, overhand grip just outside the legs, knees soft.
- **Descent:** hips travel back, trunk hinges forward with a flat back, the bar slides down the thighs.
- **Bottom:** bar between the knee and mid-shin, knees still only soft, shoulders over or just ahead of the bar.
- **Ascent:** hips drive forward to standing. No lean back at the top.

## Bar or hand path

Down and up the front of the legs, within 4 cm of them, over the midfoot.

## Tempo

2.5 s down, 0.3 s at the bottom, 1.5 s up, 0.5 s standing. Loop 4.8 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- In and brace at the top (frame 0).
- Hold on the way down.
- Out as the hips come through on the way up (from about 3.6 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Rounding the back.
- Squatting the weight (knees bending more as the bar goes down).
- Bar drifting away from the legs.
- Leaning back at the top.

## On these characters

None beyond the general notes in the report.

## Still pose guides

- **Camera:** side, turned 25 degrees towards the front (azimuth 65 degrees from the front, elevation 5), orthographic.
- A true side view hides the body behind the near plate.
- **Start:** standing tall, frame 0 of the clip. **End:** the bottom of the hinge, frame 79.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/romanian-deadlift-<body>-<start|end>.png`.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar stays over the midfoot (cm) | 2.2 to 6.2 | 3.0 to 4.9 | -4 to 8, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft and nearly fixed: knee flexion | 15 to 22 | 15 to 22 | 10 to 35, every frame |
| Knee angle changes little (no squatting the weight) | 7.0 to 7.0 | 7.0 to 7.0 | at most 12 |
| Hip flexion at the bottom (Lee 2018: 80 ± 16) | 96 to 96 | 94 to 94 | peak 64 to 100 |
| Trunk lean at the bottom | 74 | 74 | peak 55 to 80 |
| Bar reaches between mid-shin and just above the knee (cm above the knee joint) | -6.6 | -5.2 | -22 to 6 at bottom |
| Arms straight: elbow | 2.3 to 2.3 | 2.3 to 2.3 | 0 to 5, every frame |
| Arms close to vertical (° from vertical) | 0.4 to 23 | 0.2 to 26 | 0 to 30, every frame |
| Bar slides down the legs (cm gap to the legs, cloth included) | -0.0 to 0.9 | 0.2 to 0.8 | -0.5 to 4, every frame |
| Grip just outside the legs (cm between hand and the side of the thigh) | 2.1 to 6.1 | 1.8 to 5.3 | 0.5 to 12, every frame |
| Knees over the toes (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.5 to -0.2 | -0.8 to 1.0, every frame |
| Bar clears the body elsewhere (cm) | -0.0 to 0.9 | 0.2 to 0.8 | -0.5 to 99, every frame |
| Lowering is slower than lifting | 2.5 s down, 1.5 s up | 2.5 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 76°/s (spine_02, frame 105) | 76°/s (clavicle_l, frame 104) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Lee S, Schultz J, Timgren J, Staelgraeve K, Miller M, Liu Y. An electromyographic and kinetic comparison of conventional and Romanian deadlifts. *J Exerc Sci Fit* 2018;16(3):87-93. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, Romanian deadlift. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
