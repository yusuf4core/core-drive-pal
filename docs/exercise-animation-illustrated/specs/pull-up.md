# Pull-up (overhand)

Status: **needs coach review**. Clip id: `pull-up`. Bodies: male and female.
Evidence: measured elbow motion (Youdas 2010) and muscle activity (Dickie 2017).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/pull-up.md`.

## Positions

- **Start:** a full hang, overhand grip a little wider than the shoulders, legs still.
- **Pull:** shoulder blades draw down first, then the elbows drive down to the sides.
- **Top:** chin over the bar, chest towards it.
- **Lower:** under control to a full hang. No drop.

## Bar or hand path

The body rises almost straight up under the bar. The hands do not move on it.

## Tempo

1.2 s up, 0.3 s at the top, 1.8 s down, 0.5 s hanging. Loop 3.8 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- Out on the way up (frame 0 to 1.2 s).
- In on the way down (1.5 to 3.3 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Kipping or swinging the legs.
- Half reps that stop short of a full hang.
- Craning the chin over the bar instead of pulling higher.
- Shrugged shoulders at the top.

## On these characters

None beyond the general notes in the report.

## Still pose guides

- **Camera:** front three-quarter (azimuth 30 degrees from the front, elevation 8), orthographic.
- **Start:** the dead hang, frame 0 of the clip. **End:** the top, chin over the bar, frame 40.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/pull-up-<body>-<start|end>.png`.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 17 pass, female: 17 of 17 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Full hang at the bottom: elbow | 2.2 to 2.3 | 2.3 to 9.3 | 0 to 15 at hang |
| Chin clears the bar at the top (cm above the top of the bar) | 3.0 | 3.0 | 0.5 to 12 at top |
| Elbow range of motion (3D, Youdas 2010: 93 ± 15 to a lower top) | 154 to 154 | 150 to 157 | 90 to 160 |
| No kipping: hip angle change | 5.7 | 6.1 | at most 10 |
| No swinging: trunk angle change | 8.3 | 7.9 | at most 15 |
| Head and body stay clear of the bar (cm) | 2.7 to 31 | 4.0 to 28 | 0.5 to 999, every frame |
| Feet off the floor (cm) | 6.6 to 66 | 9.5 to 65 | 5 to 999, every frame |
| Grip a little wider than the shoulders (grip width / shoulder width) | 1.3 to 1.3 | 1.3 to 1.3 | 1.1 to 1.6, every frame |
| Hands stay put on the bar: knuckle drift (cm) | 0.2 | 0.0 | at most 1.5 |
| Hands closed on the bar (cm gap, palm and fingers) | -0.7 to -0.7 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 6.6 | 9.5 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 261°/s (index_03_r, frame 2) | 205°/s (lowerarm_l, frame 28) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Youdas JW, Amundson CL, Cicero KS, Hahn JJ, Harezlak DT, Hollman JH. Surface electromyographic activation patterns and elbow joint motion during a pull-up, chin-up, or perfect-pullup rotational exercise. *J Strength Cond Res* 2010;24(12):3404-3414. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21068680/)
- Dickie JA, Faulkner JA, Barnes MJ, Lark SD. Electromyographic analysis of muscle activation during pull-up variations. *J Electromyogr Kinesiol* 2017;32:30-36. [PubMed](https://pubmed.ncbi.nlm.nih.gov/28011412/)
