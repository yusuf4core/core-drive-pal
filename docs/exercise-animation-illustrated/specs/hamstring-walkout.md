# Hamstring walkout (bodyweight)

Note: "hamstring walkout" here is the supine bridge walkout (hips held up in a bridge while the heels step away and back), as used by physiotherapy and coaching sources. It is not the standing inchworm or hand walkout, which some sites also call a "walkout". If the 3D clip shows an inchworm, the clip and the exercise do not match.

## Sources
- [Hamstring walkout, Physitrack (physiotherapy exercise library)](https://au.physitrack.com/home-exercise-video/hamstring-walkout): lie on the back, knees bent, feet flat and hip width; lift into a bridge with shoulders, hips and knees in a straight line; weight in the heels, walk the feet away one at a time until the knees are almost straight, hips as high as possible, upper body relaxed; walk back.
- [Hamstring Walkouts guide, Fitness Volt (P. Dale)](https://fitnessvolt.com/hamstring-walkouts-guide/): arms by the sides without pressing down, toes pulled up and heels pressed down, small steps out until the legs are almost straight, never let the buttocks touch the floor, do not over-arch the lower back. Primary: hamstrings and glutes.
- [Building a Better Gluteal Bridge, Lehecka et al., Int J Sports Phys Ther 2017 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144): bridge with the hip extended to neutral; at 90 degrees knee flexion biceps femoris activity was about 75% MVIC, falling to about 23% at 135 degrees, while glute activity stayed similar.
- [Effects of knee flexion angles on joint and muscle force during bridging, Takeshita et al., J Healthc Eng 2022 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9168199): bridges at 60, 90 and 120 degrees knee flexion (goniometer), pelvis raised to maximal hip extension; biceps femoris force rises sharply as the knee straightens. This is why walking the heels out loads the hamstrings.

## Where sources disagree
- How high the hips stay at the far point: Physitrack says as high as possible; Fitness Volt only says the buttocks must not touch the floor. With nearly straight knees the hips must drop somewhat. Chosen: hips clearly off the floor, body roughly straight from shoulders to knees, hip 150 to 180 at the far point (coach to check).
- Start knee angle: not given by the walkout sources; standard bridge in both studies is 90 degrees. Chosen: 80 to 110.

## Start position
- Supine, shoulders and head on the floor, arms by the sides palms down, feet hip width with heels close to the buttocks, toes up.
- Bridge held: shoulders, hips and knees in a line (hip 165 to 180), knee 80 to 110, neutral spine (no rib flare or lumbar arch).
- Trunk about -105 to -125 (hips above the shoulders).

## End position
- Heels walked out until the knees are almost straight (145 to 175), heels on the floor, toes up.
- Hips still lifted, buttocks off the floor; trunk about -92 to -112; neutral spine.

## Middle position (if needed)
Yes: one heel stepped further out than the other, hips still level and high. Without it the two stills read as a bridge sliding into a hip drop rather than a walk.

## Camera
Side view, azimuth 90, elevation 10: hip height, the straight shoulder-hip-knee line and knee angle are sagittal; slight elevation shows both feet during the stepping frame.

## Common faults
- Hips sagging or buttocks touching the floor, especially at the far point.
- Over-arching the lower back to get the hips up.
- Arms pushing into the floor; head lifting.
- Knees locked fully straight or big strides; feet turned out wide.

## Primary muscles
hamstrings, glutes

## Confidence
Medium. Posture is well sourced; trunk and end-hip ranges are geometric estimates (coach to check).

```pose-rules
{
  "camera": {"view": "oblique side", "azimuth": 110, "elevation": 18, "why": "Hip height, the shoulder-hip-knee line and knee angle are sagittal; turned 20 degrees and raised (third-pass review, 22 December 2026, page 17) so the two heels separate in the middle frame and the gap under the pelvis shows."},
  "figure_camera": {"view": "side, from the feet, right side", "azimuth": -72, "elevation": 8, "why": "From this side the leg that steps out is the far one, so both heels show one ahead of the other (26 December 2026 notes and review)."},
  "symmetric": true,
  "middle": "One heel stepped further out than the other, hips still level and high",
  "muscles": ["hamstrings", "glutes"],
  "start": {"knee": [80, 110], "hip": [165, 180], "trunk": [-125, -105], "spine": "neutral", "advisory": ["trunk"]},
  "end": {"knee": [145, 175], "hip": [150, 180], "trunk": [-112, -92], "spine": "neutral", "advisory": ["trunk"]},
  "confidence": "medium",
  "coach_to_check": ["trunk ranges", "end hip 150 to 180", "start knee 80 to 110"],
  "frames": {"middle": 39},
  "symmetry_advisory": ["middle"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 52, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 52, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Start in a bridge, feet planted, hips lifted; then small alternating heel steps away, hips kept up and controlled.
- Show one asymmetrical step in the middle (arrows are not part of the flat style).
- End knees about 145 to 175, hip about 150 to 180 only while the pelvis stays off the floor; trunk is geometry only.
- Shorten the distance if the hips sag, then walk back.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Hamstring walkout (Physitrack), Hamstring Walkouts guide (Fitness Volt), and the coach's note
Issues: none
Notes: Coach's points now met: in the middle still one foot is clearly farther out while the other stays put, and both pelvises are clear of the mat at the end. The knees finish almost straight with the heels down and toes up. The stills show the walk out only, so the written steps should say to walk back in with small alternating steps.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `hamstring-walkout`. Bodies: male and female.
Evidence: three written guides (Sweat, Catalyst Athletics and Runna, read on 18 December 2026). Coach, BarBend and PureGym returned 404, and Men’s Health could not be fetched.

### Positions

- **In (start and end):** the top of a glute bridge: lying on the back, arms by the sides (Sweat, Runna), feet hip width (Sweat), knees bent, hips pressed up until the body is in a line from the chin to the knees (Sweat).
- **Walking out:** the heels step away one at a time, alternating (Sweat; Catalyst: walk the heels), the hips kept as high as possible (Runna, Catalyst) and as still as possible (Sweat).
- **Out:** as far as just before the hips start to drop (Runna), the legs nearly straight (Catalyst: a hamstring bridge). The clip stops with the knees about 19 degrees bent and the hips about halfway down.
- **Walking in:** the same steps back to the bridge.

### Bar or hand path

The hands stay flat on the mat. Each heel lifts about 3.5 cm as it steps, three steps out and three back. The feet pivot on the heels, toes coming up, as the shins tip towards the floor.

### Tempo

3.6 s walking out, 0.6 s out, 3.0 s walking in, 0.6 s in. Loop 7.8 s. The sources say slowly and with control, with no numbers.

### Breathing cue points

In while stepping out, out while stepping in (Sweat).

### Common faults the clip avoids

- Hips dropping early: they stay at bridge height until the legs cannot reach further, then lower only as far as they must.
- Arching the back: the hips never go above the shoulders-to-knees line.

### On these characters

- **Six steps.** None of the sources gives a number of steps. Three each way keeps each step short.
- **Built from the glute bridge.** The bridge’s lying-down solver, unchanged; the glute bridge and single-leg bridge clips still pass.
- **Knee at the far point.** The build aims for 28 degrees, which measures about 19 on the finished clip: a few millimetres of reach make a large change in the angle when the leg is that straight.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 17 pass, female: 17 of 17 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| In: shoulders, hips and knees in one line (hip angle) | 2.8 to 2.8 | 2.4 to 2.5 | -5 to 8 at in |
| Hips no higher than that line, no arching: hip angle | 0.5 to 26 | 0.0 to 22 | -8 to 999, every frame |
| Hips stay up off the floor (cm) | 11 to 25 | 12 to 23 | 4 to 999, every frame |
| Out: legs nearly straight (knee) | 19 to 19 | 21 to 21 | 8 to 25 at out |
| In: knees well bent (knee) | 116 to 116 | 114 to 114 | 60 to 120 at in |
| Upper back stays on the floor (cm gap) | -0.5 to -0.4 | -0.5 to -0.5 | -0.8 to 1.5, every frame |
| Head stays on the floor (cm gap, hair included) | 0.2 to 0.2 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| One heel at a time: at least one heel on the floor (cm) | 0.1 to 0.1 | 0.1 to 0.1 | -0.6 to 1.0, every frame |
| Feet never pass into the floor (cm) | 0.4 to 1.7 | 0.2 to 1.2 | -0.6 to 999, every frame |
| Hands stay put on the floor: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Lowering is slower than lifting | 3.6 s down, 3.0 s up | 3.6 s down, 3.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.5 | -0.5 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 210°/s (foot_l, frame 69) | 229°/s (foot_l, frame 159) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.4 (head in mat, frame 158) | 0.4 (trunk in mat, frame 73) | at most 1.0 |
<!-- checks:end -->

### Sources

- Sweat. Glute bridge walkout. [sweat.com/exercises/glute-bridge-walkout](https://sweat.com/exercises/glute-bridge-walkout). Read 18 December 2026.
- Catalyst Athletics. Glute-ham bridge walkout. [catalystathletics.com/exercise/731/Glute-Ham-Bridge-Walkout](https://catalystathletics.com/exercise/731/Glute-Ham-Bridge-Walkout). Read 18 December 2026.
- Runna. Glute bridge hamstring walkout tutorial. [support.runna.com/en/articles/8001396](https://support.runna.com/en/articles/8001396-glute-bridge-hamstring-walkout-exercise-tutorial). Read 18 December 2026.
