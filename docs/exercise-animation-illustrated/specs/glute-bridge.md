# Glute bridge

Status: **needs coach review**. Clip id: `glute-bridge`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity (Khaiyat and Norris 2018, abstract). Neither gives joint angles.

## Positions

- **Start:** lying on the back on a mat, knees bent, feet flat on the floor and hip width apart, toes pointing away. The abdominals are braced lightly so the lower back lies flat, and they stay braced throughout.
- **Lift:** the hips press up off the floor by squeezing the glutes, the heels pressing down. Not as high as they will go: that arches the lower back.
- **Top:** one line from shoulders through hips to knees. Held briefly.
- **Lower:** slowly, back to the floor.

## Bar or hand path

No bar. The feet, the hands, the upper back and the back of the head stay where they are on the mat. The hips rise and fall in an arc about the shoulders.

## Tempo

1.2 s up, 0.6 s at the top, 1.8 s down, 0.4 s on the floor. Loop 4.0 s. Every move eases in and out. Lowering is never faster than lifting. ACE says only to lower slowly: the numbers are mine.

## Breathing cue points

- Out on the lift (frame 0 to 1.2 s).
- In on the way down (1.8 to 3.6 s).

From ACE: breathe out while pressing the hips up, in while lowering.

## Common faults the clip avoids

- Pushing the hips as high as possible, which arches the lower back. The clip stops at the line from shoulders to knees.
- Losing the brace, so the ribs flare and the back arches.
- Feet sliding or heels lifting.

## On these characters

- **Knee angle.** No source gives one. My first draft copied the hip thrust’s rule, “knees near a right angle at the top”. Both clips failed it (113° and 112°), and it cannot hold here: with the shoulders on the floor the line to the knees slopes about 30°, so upright shins put the knees about 30° past a right angle. I removed the rule. This is a rule changed after a clip had failed it, so it is yours to accept or reject. The knees are bent 135° (him) and 133° (her) lying flat and 115° and 114° at the top.
- **Where the feet go.** ACE says only knees bent, feet flat. I placed the feet so the shins are about upright at the top (6° to 8° from vertical, the knees a little behind the ankles). That puts the ankles 28 to 29 cm from the hip joints lying flat, with the thighs close to upright. A coach may want the feet further away.
- **How high.** The trunk rises 33° (him) and 30° (her) from flat, the hips 27 and 24 cm.
- **Head and neck.** The back of the head stays on the mat and the head keeps the same angle to the floor, so the neck bends as the trunk rises under it, as it does on a real floor. There is no “head in line with the spine” rule for this clip. Lying flat, his head tips back 23° to reach the mat, because his upper back is thick. Her ponytail is pressed flat under her head.
- **Arms.** By the sides, palms down, elbows bent 30° and turned out so the arms lie on the mat and not in it. ACE does not say where the arms go.
- **Feet.** Ankles 0.5 to 0.6 of the shoulder joints’ width apart, toes turned out 4°.
- **Lower back.** The clip cannot show a braced or a flat lower back: the spine is posed straight from flat to top.
- Khaiyat and Norris 2018 compared five rehabilitation exercises in twelve women. According to PubMed, the glute bridge gave the highest gluteus maximus activity of the five (44.5 ± 19.0) and the highest biceps femoris activity. It gives no positions.

## Checks and what the clips measure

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

## Sources

- ACE Exercise Library: glute bridge. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/49/glute-bridge/). Read 17 December 2026.
- Khaiyat OA, Norris J. Electromyographic activity of selected trunk, core, and thigh muscles in commonly used exercises for ACL rehabilitation. *J Phys Ther Sci* 2018;30(4):642-648. [PubMed](https://pubmed.ncbi.nlm.nih.gov/29706723/), [doi:10.1589/jpts.30.642](https://doi.org/10.1589/jpts.30.642). Abstract read.
