# Single-leg glute bridge (bodyweight)

## Sources
- [Gluteal and hamstring activation in modified single-leg bridge positions (study of knee angle in the single-leg bridge), PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144): traditional single-leg bridge with the bridging knee at 90 degrees of flexion, foot flat, non-bridging knee fully extended with the hip in neutral, arms folded, hips raised to neutral extension (0 degrees); EMG about 51% MVIC gluteus maximus, 58% gluteus medius, 75% biceps femoris.
- [Glute Bridge Single Leg Progression, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/145/glute-bridge-single-leg-progression): lie on the back, working foot flat near the midline, brace to keep the low back from arching, drive through the heel with the glute, do not lift the hips too high; ACE's version holds the free knee to the chest.
- [How to do a single-leg bridge, Hinge Health (clinical exercise guide)](https://www.hingehealth.com/gb/en/resources/articles/leg-bridge/): knees bent, feet on the floor, lift one knee to tabletop, press through the planted foot, keep the hips square, draw the abdominals in to stop the back arching; gluteus maximus primary with hamstrings.
- PMC5080170 (bridge knee angle and gluteus maximus activity) appeared in search but was not opened, so it is not cited.

## Where sources disagree
- Free leg: straight and extended in line with the thigh (the PMC study), knee hugged to the chest (ACE), or tabletop with knee bent (Hinge Health). Chosen: the most common gym version, free leg straight with its thigh level with the working thigh, so the hip is in neutral at the top.
- Arms: folded on the chest (study) or on the floor at the sides (ACE). Chosen: arms on the floor by the sides, palms down or up.
- Height: The PMC study uses neutral hip extension; ACE warns against lifting too high. Both agree: stop at a straight line from shoulder to knee, no arching.

## Start position
Lying on the back, head and shoulders on the floor, neutral spine with abdominals braced, head resting neutral. Working foot flat on the floor about hip width from the midline, heel about 25 to 35 cm from the buttock so the knee is bent about 65 to 100 degrees, knee pointing up in line with the foot. Free leg straight, lifted so its thigh is level with the working thigh. Hips on or just above the floor (hip angle about 115 to 145). Arms by the sides.

## End position
Hips driven up through the working heel until shoulders, hip and working knee form a straight line (hip angle about 165 to 180, not past it). Working knee about 80 to 110 degrees, shin near vertical. Pelvis level, both hip bones the same height. Free leg still straight and in line with the working thigh. Upper back and shoulders stay on the floor; ribs down, no low-back arch; head relaxed on the floor.

## Middle position (if needed)
Not needed.

## Camera
Side view from the working-leg side, azimuth 90, elevation 15. The hip extension and the shoulder to knee line are sagittal; the working leg must be nearest the camera, and a little elevation separates the free leg from the working leg.

## Common faults
- Lower back arched with the ribs flaring (hips pushed past the straight line).
- Pelvis dropping or rotating towards the free-leg side.
- Working knee collapsing inwards.
- Pushing through the toes with the heel lifting.
- Foot too far from the buttock (hamstring-dominant, knee nearly straight).
- Head or neck lifting off the floor.

## Primary muscles
Glutes, hamstrings.

## Confidence
Medium. Knee 90 degrees and neutral hip extension are directly sourced; the trunk angles are derived from the straight shoulder to knee line and normal limb lengths.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 15, "why": "Hip extension and the shoulder to knee line are sagittal; working leg nearest the camera, slight elevation separates the free leg."},
  "figure_camera": {"view": "side, right", "azimuth": -85, "elevation": 6, "why": "Side on, on the working leg’s side: the straight line from shoulders to knee, the flat foot and the held leg all read, and the glute leads (26 December 2026 notes and review)."},
  "symmetric": false,
  "middle": false,
  "muscles": ["glutes", "hamstrings"],
  "start": {"knee": [45, 100], "hip": [115, 145], "trunk": [-95, -85], "spine": "neutral", "advisory": ["hip", "knee"]},
  "end": {"knee": [65, 100], "hip": [165, 180], "trunk": [-135, -110], "spine": "neutral", "advisory": ["trunk", "knee"]},
  "confidence": "medium",
  "coach_to_check": ["start hip 115 to 145", "end trunk -135 to -110 (head lower than hips)", "start knee 65 to 100"],
  "sides": {"leg": "r"},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 19, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"},
  "frame_warnings": ["Working shin upright at the top"],
  "coach_review_dec22": {"date": "22 December 2026", "file": "4Core_Exercise_Correction_Review_22_December_2026.pdf", "page": 9, "verdict": "ACCEPT / SPEC", "note": "internal production review, not a clinical or professional sign-off"}
}
```

Note: knee and hip values are for the working (planted) leg. The free leg stays straight (knee 170 to 180) with its thigh level with the working thigh.

## Integration notes

- The right leg works; the left is held straight.

## Coach review, 21 December 2026 (page 19, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Feet closer so the stance shin is near upright at the top (within about 15 degrees).
- Stance knee about 65 to 100 at the start and the top; hips level; hip extension without arching.
- Start hip 115 to 145 and top trunk -135 to -110 are provisional.
- Free knee near straight, its thigh in line with the stance thigh at the top; stance rules do not apply to the free leg.

## Third-pass review, 22 December 2026 (page 9 and page 29, ACCEPT / SPEC)

From `4Core_Exercise_Correction_Review_22_December_2026.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings.

- Start knee 45 to 100 inside is advisory (not 65 to 100); top knee 65 to 100 and a near-vertical shin are advisory.
- Feet fixed through the rep, full sole contact; pelvis level; ribs controlled, no excessive arch.
- No hard cap on the arm angle; hip and pelvis position measured on their own.
- Apply to the stance leg only; the free leg unsupported throughout.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Gluteal and hamstring activation in modified single-leg bridge positions (PMC5534144), Glute Bridge Single Leg Progression (ACE), and the coach's note
Issues: none
Notes: The working foot is flat and stays in place, its shin is near vertical at the top, and the free leg is unsupported and close to the line of the working thigh. The hips reach full extension without a visible arch. A level pelvis cannot be judged from the side.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `single-leg-bridge`. Bodies: male and female.
Evidence: written guidance (ACE, read on 17 December 2026) and one measured study (Lehecka 2017, according to PubMed, abstract only). **The two hold the free leg differently, and the clip follows the study’s standard position, not ACE’s.** See “The free leg” below. This is for the coach to settle.

### Positions

- **Start:** lying on the back, the working knee bent and its foot flat on the floor, slid in towards the middle of the body. The other leg is held straight, its thigh alongside the working thigh. Arms on the floor by the sides.
- **Top:** hips pressed up through the working heel until shoulders, hips and knee are in one line, and no higher. Hips level.
- **Lower:** slowly back to the floor.

### Bar or hand path

No bar. The hips rise 23 to 25 cm. The free leg rides up with them, staying alongside the working thigh. The hands, the working foot, the upper back and the head stay where they are.

### Tempo

1.2 s up, 0.6 s held, 1.8 s down, 0.4 s on the floor. Loop 4.0 s, as the glute bridge. Every move eases in and out. ACE says to lower slowly and gives no numbers.

### Breathing cue points

- Out as the hips lift (0 to 1.2 s). ACE.
- In on the way down (1.8 to 3.6 s). ACE.

### Common faults the clip avoids

- Pushing the hips too high, which arches the lower back (ACE, the only fault it names).
- Hips tipping to one side (mine: a rule holds the hip joints level).

### On these characters

- **The free leg.** ACE lifts the left leg and holds the back of that thigh with both hands, pulling the knee towards the chest. According to PubMed, Lehecka 2017 describes the position earlier studies used as the working knee at 90° with the other knee straight. The clip uses the straight free leg with the arms on the floor, because the rig cannot yet hold a thigh in two hands without the hands sinking into it. If the coach wants ACE’s version, that needs hand-on-body contact work first.
- **Which leg.** The right leg works and the left is free, as ACE has it. Only one side is animated.
- **Working foot towards the middle.** ACE says to slide it in. The clip puts the ankle 4 cm from the midline.
- **Knee angle.** The working knee is bent 133° to 135° on the floor and 114° to 115° at the top, with the shin upright at the top, as the glute bridge. According to PubMed, Lehecka 2017 found that bending the working knee to 135° instead of 90° cut hamstring activity (23% against 75% of maximum) while gluteal activity stayed about as high. The clip’s position is nearer the 135° one. No source gives a knee angle as an instruction.
- **Hips level.** The rig’s pelvis does not rotate, so the rule passes by construction. A real body has to work to keep level, and the clip cannot show that effort.
- **Palms.** ACE turns the palms up. The clip keeps them flat on the floor, as the glute bridge clip does.
- **Head.** His head tips back to rest on the mat, as in the glute bridge.

### Checks and what the clips measure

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

### Sources

- ACE Exercise Library: glute bridge, single-leg progression. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/145/glute-bridge-single-leg-progression/). Read 17 December 2026.
- Lehecka BJ, Edwards M, Haverkamp R, Martin L, Porter K, Thach K, Sack RJ, Hakansson NA. Building a better gluteal bridge: electromyographic analysis of hip muscle activity during modified single-leg bridges. *Int J Sports Phys Ther* 2017;12(4):543-549. [PubMed](https://pubmed.ncbi.nlm.nih.gov/28900560/), [PMC5534144](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144/). Abstract read. PubMed lists no DOI for it.
