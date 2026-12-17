# Single-leg glute bridge

Status: **needs coach review**. Clip id: `single-leg-bridge`. Bodies: male and female.
Evidence: written guidance (ACE, read on 17 December 2026) and one measured study (Lehecka 2017, according to PubMed, abstract only). **The two hold the free leg differently, and the clip follows the study’s standard position, not ACE’s.** See “The free leg” below. This is for the coach to settle.

## Positions

- **Start:** lying on the back, the working knee bent and its foot flat on the floor, slid in towards the middle of the body. The other leg is held straight, its thigh alongside the working thigh. Arms on the floor by the sides.
- **Top:** hips pressed up through the working heel until shoulders, hips and knee are in one line, and no higher. Hips level.
- **Lower:** slowly back to the floor.

## Bar or hand path

No bar. The hips rise 23 to 25 cm. The free leg rides up with them, staying alongside the working thigh. The hands, the working foot, the upper back and the head stay where they are.

## Tempo

1.2 s up, 0.6 s held, 1.8 s down, 0.4 s on the floor. Loop 4.0 s, as the glute bridge. Every move eases in and out. ACE says to lower slowly and gives no numbers.

## Breathing cue points

- Out as the hips lift (0 to 1.2 s). ACE.
- In on the way down (1.8 to 3.6 s). ACE.

## Common faults the clip avoids

- Pushing the hips too high, which arches the lower back (ACE, the only fault it names).
- Hips tipping to one side (mine: a rule holds the hip joints level).

## On these characters

- **The free leg.** ACE lifts the left leg and holds the back of that thigh with both hands, pulling the knee towards the chest. According to PubMed, Lehecka 2017 describes the position earlier studies used as the working knee at 90° with the other knee straight. The clip uses the straight free leg with the arms on the floor, because the rig cannot yet hold a thigh in two hands without the hands sinking into it. If the coach wants ACE’s version, that needs hand-on-body contact work first.
- **Which leg.** The right leg works and the left is free, as ACE has it. Only one side is animated.
- **Working foot towards the middle.** ACE says to slide it in. The clip puts the ankle 4 cm from the midline.
- **Knee angle.** The working knee is bent 133° to 135° on the floor and 114° to 115° at the top, with the shin upright at the top, as the glute bridge. According to PubMed, Lehecka 2017 found that bending the working knee to 135° instead of 90° cut hamstring activity (23% against 75% of maximum) while gluteal activity stayed about as high. The clip’s position is nearer the 135° one. No source gives a knee angle as an instruction.
- **Hips level.** The rig’s pelvis does not rotate, so the rule passes by construction. A real body has to work to keep level, and the clip cannot show that effort.
- **Palms.** ACE turns the palms up. The clip keeps them flat on the floor, as the glute bridge clip does.
- **Head.** His head tips back to rest on the mat, as in the glute bridge.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Shoulders, hips and knees in one line at the top: hip angle | 1.8 | 1.7 | -5 to 8 at top |
| Hips no higher than that line, no arching: hip angle | 1.8 to 91 | 1.7 to 82 | -8 to 999, every frame |
| Hips lifted at the top (cm off the floor) | 25 | 23 | 10 to 999 at top |
| Hips back on the floor at the bottom (cm gap) | 0.7 | 0.8 | -0.8 to 1.5 at bottom |
| Hips stay level: left and right hip joints (cm apart in height) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 1.0, every frame |
| Upper back stays on the floor (cm gap) | -0.5 to -0.4 | -0.5 to -0.5 | -0.8 to 1.5, every frame |
| Head stays on the floor (cm gap, hair included) | 0.2 to 0.2 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Working shin upright at the top (° from vertical) | 7.1 | 6.1 | 0 to 10 at top |
| Working foot towards the middle (ankle from the midline / shoulder joint width) | 0.2 to 0.2 | 0.2 to 0.2 | 0.0 to 0.4, every frame |
| Working foot planted: ankle and ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Free leg straight: knee | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 10, every frame |
| Free thigh alongside the working thigh (° apart, seen from the side) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 8, every frame |
| Free foot off the floor (cm, ankle joint) | 79 to 92 | 70 to 82 | 10 to 999, every frame |
| Hands stay put on the floor: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on the floor (cm, lowest point of the hands) | -0.2 to -0.2 | -0.1 to -0.1 | -0.6 to 0.5, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.5 | -0.5 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 101°/s (thigh_twist_02_r, frame 19) | 88°/s (thigh_twist_01_r, frame 17) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.4 (trunk in mat, frame 8) | 0.4 (trunk in mat, frame 23) | at most 1.0 |
<!-- checks:end -->

## Sources

- ACE Exercise Library: glute bridge, single-leg progression. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/145/glute-bridge-single-leg-progression/). Read 17 December 2026.
- Lehecka BJ, Edwards M, Haverkamp R, Martin L, Porter K, Thach K, Sack RJ, Hakansson NA. Building a better gluteal bridge: electromyographic analysis of hip muscle activity during modified single-leg bridges. *Int J Sports Phys Ther* 2017;12(4):543-549. [PubMed](https://pubmed.ncbi.nlm.nih.gov/28900560/), [PMC5534144](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144/). Abstract read. PubMed lists no DOI for it.
