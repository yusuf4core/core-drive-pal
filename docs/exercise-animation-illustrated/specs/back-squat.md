# Back squat (barbell, high bar)

Status: **needs coach review**. Clip id: `back-squat`. Bodies: male and female.
Evidence: measured angles (Schoenfeld 2010, Hales 2009) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/back-squat.md`.

## Positions

- **Start:** standing tall, bar across the upper back, hands outside the shoulders, feet a little wider than the hips, toes turned out.
- **Descent:** hips and knees bend together, knees tracking over the toes, chest up.
- **Bottom:** hip crease level with or just below the top of the knee, heels down.
- **Ascent:** hips and shoulders rise together. Stand tall without leaning back.

## Bar or hand path

The bar stays over the middle of the foot the whole way (within 5 cm).

## Tempo

2.0 s down, 0.3 s at the bottom, 1.2 s up, 0.6 s standing. Loop 4.1 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- In and brace at the top, before the descent starts (frame 0).
- Hold through the bottom.
- Out through the upper half of the ascent (from about 2.9 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Knees caving in.
- Heels lifting.
- Folding forward so the hips rise first.
- Stopping above parallel.

## On these characters

- The knees stepped 3 cm sideways in one frame as the legs left straight and again as they reached it (frames 12, 13 and 97), a fault in how the pilot’s leg solver handles a nearly straight leg. `tools/meshy_solver.py` (12) now moves them smoothly, and the “no joint jumps” rule covers it.
- The knees still go from straight to 5° of bend in one frame at the start of the descent. It is inside the rule and not visible on the contact sheets.

## Still pose guides

- **Camera:** side, turned 25 degrees towards the front (azimuth 65 degrees from the front, elevation 5), orthographic.
- A true side view hides the trunk and arms behind the near plate.
- **Start:** the standing start, frame 0 of the clip. **End:** the bottom of the squat, frame 64.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/back-squat-<body>-<start|end>.png`.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar stays over the midfoot (cm, + is forward) | -0.0 to 0.0 | -0.0 to 0.0 | -5 to 5, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knee flexion at the bottom | 123 to 123 | 123 to 123 | peak 110 to 130 |
| Hip flexion at the bottom (side view: thigh and trunk) | 123 to 123 | 127 to 127 | peak 115 to 135 |
| Ankle dorsiflexion at the bottom | 31 to 31 | 31 to 31 | peak 20 to 38 |
| Trunk lean never past 50° | 17 to 33 | 20 to 37 | -5 to 50, every frame |
| Hip crease at or below the top of the knee at the bottom (cm, hip joint below knee joint) | 1.4 | 1.2 | 0 to 12 at bottom |
| Standing tall at the top: knee | 1.8 | 1.9 | -5 to 5 at top |
| Knees track over the toes (° between knee line and foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 12, every frame |
| Knees do not cave in at the bottom (cm the knee sits outside the ankle) | 5.5 to 5.5 | 5.0 | 0 to 15 at bottom |
| Grip: hands outside the shoulders (grip width / shoulder width) | 1.7 to 1.7 | 1.9 to 1.9 | 1.3 to 2.0, every frame |
| Bar rests on the upper back (cm gap, cloth included) | 0.7 to 1.0 | 0.6 to 1.0 | -0.8 to 2.0, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 272°/s (thigh_l, frame 97) | 265°/s (thigh_l, frame 97) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Schoenfeld BJ. Squatting kinematics and kinetics and their application to exercise performance. *J Strength Cond Res* 2010;24(12):3497-3506. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20182386/)
- Hales ME, Johnson BF, Johnson JT. Kinematic analysis of the powerlifting style squat and the conventional deadlift during competition. *J Strength Cond Res* 2009;23(9):2574-2580. [PubMed](https://pubmed.ncbi.nlm.nih.gov/19910816/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, back squat. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
