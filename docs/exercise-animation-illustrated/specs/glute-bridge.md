# Bodyweight glute bridge

## Sources
- [Floor Bridge, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/floor-bridge): knees bent, feet flat, hip-width and under the knees, arms by the sides palms down; lift until knees, hips and shoulders form a straight line; neutral spine, no over-arching, hips level, squeeze glutes at the top.
- [Why the glute bridge belongs in almost every client program, NASM blog](https://www.nasm.org/resource-center/blog/training/why-the-glute-bridge-belongs-in-almost-every-client-program): feet hip-width, toes forward, heels about 15 to 20 cm from the glutes, arms by the sides; lift to a straight line from knees to shoulders; feet too far away makes it hamstring-dominant; low back pain comes from over-extending.
- [Knee angle and bridge EMG, one-leg bridge study (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5080170): hips lifted until trunk and thigh form a straight line (0 degrees hip flexion), neutral lumbar spine; knee flexion of 90 degrees is the reference; smaller knee angles (60 to 90 flexion) raise hamstring activity.
- Supplementary: an earlier NASM library snippet seen in search gives knees bent to 90 degrees at the start; the single-leg bridge study [PMC5534144](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144) calls 90 degrees the traditional position (search summary only, not used for numbers).

## Where sources disagree
- Knee angle: NASM blog gives a heel distance (15 to 20 cm from the glutes), others give 90 degrees. Both give roughly 80 to 100 inside angle at the top. Chosen: about 90 at the start, about 90 to 110 at the top (the knee opens a little as the hips rise with the feet fixed).
- Arms: palms down (NASM library) or palms up (NASM blog). Chosen: arms long by the sides, palms down.

## Start position
- Lying on the back, trunk flat (about -90), head on the floor, neutral neck, eyes to the ceiling.
- Knees bent, inside angle about 75 to 100; feet flat, hip-width, toes forward, heels under or just in front of the knees.
- Hip inside angle about 120 to 150 (thigh up at about 30 to 60 degrees from the floor).
- Arms on the floor by the sides, shoulder 0 to 30.

## End position
- Hips driven up until shoulders, hips and knees form one straight line: hip 165 to 180, no arch past straight.
- Upper back and shoulders stay on the floor; the trunk line slopes down to the shoulders. With knee about 90 and normal segment lengths the trunk sits about 15 to 30 degrees from the floor (in the house convention about -105 to -125, head lower than hips).
- Knee about 85 to 110; shins near vertical; feet flat, heels down.
- Pelvis neutral to slightly tucked, ribs down, head on the floor.

## Middle position (if needed)
Not needed.

## Camera
Side, azimuth 90, elevation 10. The movement is all in the sagittal plane: hip height, the shoulder to knee line and the knee angle are only readable from the side. Slight elevation keeps the near arm from hiding the trunk.

## Common faults
- Hips too low (hip under 160 at the top).
- Over-arching: hips pushed past the shoulder to knee line, ribs flared, lumbar hyperextension.
- Feet too far from the hips (knee over 120, hamstring dominant) or heels lifting.
- Knees caving in or splaying wide.
- Head or shoulders lifting off the floor, pushing through the neck.

## Primary muscles
glutes, hamstrings

## Confidence
High for the top alignment and foot placement; medium for the trunk angle number, which is derived from geometry.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 10, "why": "Sagittal movement: hip height, the shoulder to knee line and knee angle only read from the side."},
  "figure_camera": {"view": "from the feet, low", "azimuth": 38, "elevation": 2, "why": "From low by the feet the glutes lead; from the side the hamstrings covered more."},
  "symmetric": true,
  "middle": false,
  "muscles": ["glutes", "hamstrings"],
  "start": {"knee": [45, 100], "hip": [120, 150], "trunk": [-95, -85], "shoulder": [0, 30], "spine": "neutral", "advisory": ["hip", "knee", "shoulder"]},
  "end": {"knee": [65, 100], "hip": [165, 180], "trunk": [-125, -105], "shoulder": [0, 40], "spine": "neutral", "advisory": ["trunk", "knee", "shoulder"]},
  "confidence": "high",
  "coach_to_check": ["end trunk -105 to -125 is derived from segment geometry (shoulders on the floor, straight shoulder-hip-knee line), not a sourced number", "start hip 120 to 150 is geometry from knee about 90 with feet flat"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 10, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"},
  "frame_warnings": ["Shins upright at the top"],
  "coach_review_dec22": {"date": "22 December 2026", "file": "4Core_Exercise_Correction_Review_22_December_2026.pdf", "page": 5, "verdict": "ACCEPT / SPEC", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 10, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Near-vertical shins at the top, within about 15 degrees; knee about 65 to 100 depending on thigh slope, not a compulsory 90.
- Feet closer; the same fixed feet in both states; shoulders and head on the floor, ribs neutral, pelvis level.
- Start hip 120 to 150 and end trunk -105 to -125 are descriptive only.
- No lower-back overextension. A long-lever version is legitimate but must be labelled.

## Third-pass review, 22 December 2026 (page 5 and page 29, ACCEPT / SPEC)

From `4Core_Exercise_Correction_Review_22_December_2026.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings.

- Start knee 45 to 100 inside is advisory (not 65 to 100); top knee 65 to 100 and a near-vertical shin are advisory.
- Feet fixed through the rep, full sole contact; pelvis level; ribs controlled, no excessive arch.
- No hard cap on the arm angle; hip and pelvis position measured on their own.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Floor Bridge (NASM Exercise Library), Why the glute bridge belongs in almost every client program (NASM blog), and the coach's note
Issues: none
Notes: Feet are flat and close to the hips, shins are near vertical at the top, and knees, hips and shoulders make a straight line with no visible over-arch. The accepted pose is kept. A level pelvis cannot be judged from the side.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `glute-bridge`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity (Khaiyat and Norris 2018, abstract). Neither gives joint angles.

### Positions

- **Start:** lying on the back on a mat, knees bent, feet flat on the floor and hip width apart, toes pointing away. The abdominals are braced lightly so the lower back lies flat, and they stay braced throughout.
- **Lift:** the hips press up off the floor by squeezing the glutes, the heels pressing down. Not as high as they will go: that arches the lower back.
- **Top:** one line from shoulders through hips to knees. Held briefly.
- **Lower:** slowly, back to the floor.

### Bar or hand path

No bar. The feet, the hands, the upper back and the back of the head stay where they are on the mat. The hips rise and fall in an arc about the shoulders.

### Tempo

1.2 s up, 0.6 s at the top, 1.8 s down, 0.4 s on the floor. Loop 4.0 s. Every move eases in and out. Lowering is never faster than lifting. ACE says only to lower slowly: the numbers are mine.

### Breathing cue points

- Out on the lift (frame 0 to 1.2 s).
- In on the way down (1.8 to 3.6 s).

From ACE: breathe out while pressing the hips up, in while lowering.

### Common faults the clip avoids

- Pushing the hips as high as possible, which arches the lower back. The clip stops at the line from shoulders to knees.
- Losing the brace, so the ribs flare and the back arches.
- Feet sliding or heels lifting.

### On these characters

- **Knee angle.** No source gives one. My first draft copied the hip thrust’s rule, “knees near a right angle at the top”. Both clips failed it (113° and 112°), and it cannot hold here: with the shoulders on the floor the line to the knees slopes about 30°, so upright shins put the knees about 30° past a right angle. I removed the rule. This is a rule changed after a clip had failed it, so it is yours to accept or reject. The knees are bent 135° (him) and 133° (her) lying flat and 115° and 114° at the top.
- **Where the feet go.** ACE says only knees bent, feet flat. I placed the feet so the shins are about upright at the top (6° to 8° from vertical, the knees a little behind the ankles). That puts the ankles 28 to 29 cm from the hip joints lying flat, with the thighs close to upright. A coach may want the feet further away.
- **How high.** The trunk rises 33° (him) and 30° (her) from flat, the hips 27 and 24 cm.
- **Head and neck.** The back of the head stays on the mat and the head keeps the same angle to the floor, so the neck bends as the trunk rises under it, as it does on a real floor. There is no “head in line with the spine” rule for this clip. Lying flat, his head tips back 23° to reach the mat, because his upper back is thick. Her ponytail is pressed flat under her head.
- **Arms.** By the sides, palms down, elbows bent 30° and turned out so the arms lie on the mat and not in it. ACE does not say where the arms go.
- **Feet.** Ankles 0.5 to 0.6 of the shoulder joints’ width apart, toes turned out 4°.
- **Lower back.** The clip cannot show a braced or a flat lower back: the spine is posed straight from flat to top.
- Khaiyat and Norris 2018 compared five rehabilitation exercises in twelve women. According to PubMed, the glute bridge gave the highest gluteus maximus activity of the five (44.5 ± 19.0) and the highest biceps femoris activity. It gives no positions.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Shoulders, hips and knees in one line at the top: hip angle | 1.8 | 1.7 | -5 to 8 at top |
| Hips no higher than that line, no arching: hip angle | 1.8 to 91 | 1.7 to 83 | -8 to 999, every frame |
| Hips lifted at the top (cm off the floor) | 25 | 23 | 10 to 999 at top |
| Hips back on the floor at the bottom (cm gap) | 0.5 | 0.6 | -0.8 to 1.5 at bottom |
| Upper back stays on the floor (cm gap) | -0.5 to -0.4 | -0.5 to -0.5 | -0.8 to 1.5, every frame |
| Head stays on the floor (cm gap, hair included) | 0.2 to 0.2 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Shins upright at the top (° from vertical) | 7.2 | 6.2 | 0 to 10 at top |
| Feet hip width apart (ankle width / shoulder joint width) | 0.5 to 0.5 | 0.6 to 0.6 | 0.4 to 0.8, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees stay over the feet (cm outside the ankle) | -2.6 to -0.4 | -2.0 to -0.3 | -4 to 6, every frame |
| Hands stay put on the floor: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on the floor (cm, lowest point of the hands) | -0.2 to -0.2 | -0.1 to -0.1 | -0.6 to 0.5, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.5 | -0.5 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 101°/s (thigh_l, frame 19) | 87°/s (thigh_twist_01_l, frame 18) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.4 (trunk in mat, frame 5) | 0.4 (trunk in mat, frame 23) | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: glute bridge. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/49/glute-bridge/). Read 17 December 2026.
- Khaiyat OA, Norris J. Electromyographic activity of selected trunk, core, and thigh muscles in commonly used exercises for ACL rehabilitation. *J Phys Ther Sci* 2018;30(4):642-648. [PubMed](https://pubmed.ncbi.nlm.nih.gov/29706723/), [doi:10.1589/jpts.30.642](https://doi.org/10.1589/jpts.30.642). Abstract read.
