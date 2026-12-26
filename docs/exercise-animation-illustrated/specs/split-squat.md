# Bulgarian split squat (dumbbell)

Clip id `split-squat`. The app names the Bulgarian split squat: rear foot elevated on a bench. Check that the clip raises the rear foot; a floor split squat would not match.

## Sources
- [Bulgarian split squat, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/bulgarian-split-squat): rear foot on a bench, toes down, dumbbells at the sides, upright posture, lower by bending the front knee and hip until the front thigh is about parallel, chest up, weight over the front leg; faults are excess forward lean, front knee caving, shallow depth; primary quadriceps and glutes.
- [Bulgarian split squat, ACE Exercise Library](https://acefitness.org/education-and-resources/lifestyle/exercise-library/366/bulgarian-split-squat): rear foot on a bench or box about knee height, back straight, lower the rear knee toward the floor, drive through the front foot; ACE's version holds one dumbbell at the chest.
- [Mackey and Riemann 2021, Biomechanical differences between the Bulgarian split-squat and back squat, Int J Exerc Sci (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8136570): rear box at the height of the base of the kneecap, lead foot placed so the kneecap is over the toes at parallel, target about 90 degrees knee flexion, measured mean 96 degrees knee flexion at the bottom.
- [Arakawa et al. 2025, Rear leg-derived moment contributes to resistance against hip extension in Bulgarian split squats, Int J Exerc Sci (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC12408075): 40 cm box, stance 100 to 130 percent of leg length; with natural lean at the bottom the front hip joint angle is about 89 to 96 degrees (180 = anatomical) and the front shank leans forward about 29 to 33 degrees; the trunk forward lean value is about 77 (reduced lean about 87), which reads as measured from the horizontal, so about 13 degrees from vertical.

## Where sources disagree
- Load: NASM dumbbells at the sides, ACE a single dumbbell at the chest. Chosen: a dumbbell in each hand at the sides (the app lists "dumbbell" and this is the more common form).
- Trunk: NASM "upright"; research shows a natural forward lean of about 10 to 15 degrees and that more lean shifts work to the hip. Chosen: slight forward lean, 0 to 30 from vertical.
- Bench height: knee height (ACE, Mackey) versus 40 cm (Arakawa). Chosen: about knee height.

## Start position
Standing on the front leg, rear foot laces-down on a knee-height bench about one long stride behind. Front knee and hip nearly straight (at least 165), trunk vertical or a few degrees forward, neutral spine, head level. Dumbbells hanging at the sides, arms straight, roughly over the front foot. Front foot flat, toes forward.

## End position
Front thigh about parallel to the floor, front knee about 90 (inside 70 to 100) and over the midfoot to toes, front shin leaning forward 15 to 40, heel down. Rear knee bent and just above the floor, under or slightly behind the hip. Trunk leaning slightly forward (0 to 30), neutral spine, chest up, head level. Dumbbells still hanging straight at the sides.

## Camera
Side view, azimuth 90, elevation 5, from the front-leg side. Shows the bench, the front knee and shin angle, the depth of the rear knee and the trunk lean.

## Common faults
- Front heel lifting or the front knee shooting far past the toes.
- Front knee caving inward.
- Stance too short (knee crammed forward) or too long (rear hip strained).
- Big forward lean or rounded back; or leaning back.
- Shallow rep: rear knee far from the floor.
- Pushing hard through the rear foot instead of the front leg.

## Primary muscles
quadriceps, glutes (front leg).

## Confidence
High for depth and front knee angle (two studies). Medium for the trunk range (one study, reference axis inferred).

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Shows bench, front knee and shin angle, rear knee depth and trunk lean in one plane."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 65, "elevation": 8, "whole": ["bench"], "why": "The front leg leads, and the back foot shows on the bench."},
  "symmetric": false,
  "middle": false,
  "muscles": ["quadriceps", "glutes"],
  "start": {"standing": true, "knee": [165, 180], "hip": [165, 180], "trunk": [-5, 10], "spine": "neutral"},
  "end": {"knee": [60, 105], "hip": [70, 115], "trunk": [0, 30], "ankle": [15, 40], "spine": "neutral"},
  "confidence": "high",
  "coach_to_check": ["trunk [0, 30]: Arakawa's lean axis is not stated; read as from horizontal", "start knee and hip from 165, not 170: the front leg stands nearly straight with the rear foot on the bench", "rear knee about 80 to 110 at the bottom, just above the floor: not measured"],
  "sides": {"leg": "l"},
  "frame_warnings": ["Back knee just off the floor"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 20, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

Knee, hip and ankle in the rules are the front leg.

## Integration notes

- The left leg is the front leg: leg ranges are for the left.

## Coach review, 21 December 2026 (page 20, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Rear knee clearance up to about 18 cm or more, by rear support and depth: it need not reach the floor.
- Front knee 60 to 105, hip 70 to 115, lean 0 to 30; the rear knee angle is variable, not a target, and need not reach 90.
- Set the front foot and the bench independently for balance; knee tracks the toes, heel flat, hips square, rear instep supported.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Bulgarian split squat (NASM Exercise Library) and Mackey and Riemann 2021 (PMC8136570)
Issues: none
Notes: Coach's points met as far as can be seen: wide stable bench, front foot flat and fixed, rear instep on the bench, rear knee clear of the floor. Front thigh is about parallel with the trunk near upright. The rear foot rests close to the bench edge, so keep checking that contact in the rig. Front knee direction cannot be seen side-on.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `split-squat`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). Coach and PureGym returned 404.

### Positions

- **Top (start and end):** a dumbbell in each hand by the sides (StrengthLog), palms in. The back foot on a bench behind, top of the foot down (StrengthLog; BarBend allows either the toes or the flat foot). The front foot about one long step ahead (StrengthLog; BarBend: a few feet), the feet about hip width (StrengthLog). Standing tall, the front leg nearly straight.
- **Bottom:** both knees bent until the back knee is just off the floor (StrengthLog: stop right before it touches), the body upright with a slight forward lean (StrengthLog: avoid leaning too far; BarBend allows more), the front knee in line with the toes (StrengthLog), the front foot flat.
- **Return:** push back up through the front leg, not the back one (StrengthLog).

### Bar or hand path

The dumbbells hang at arm’s length by the sides and move only with the body.

### Tempo

1.6 s down, 0.3 s at the bottom, 1.2 s up, 0.5 s at the top. Loop 3.6 s. StrengthLog says with control; neither source gives numbers.

### Breathing cue points

In on the way down, out on the way up (StrengthLog).

### Common faults the clip avoids

- Knee caving in (StrengthLog): the front knee stays within 12 degrees of the line of the foot.
- Leaning too far forward (StrengthLog): the trunk stays within 20 degrees of upright.
- Pushing up with the back leg (StrengthLog): the back foot stays where it is on the bench.

### On these characters

- **Bench a little under knee height.** StrengthLog says about knee height. The bench top sits under the back foot, 43 to 48 cm up; at full knee height these bodies’ back knees could not get within 12 cm of the floor before the front knee passed 135 degrees.
- **Step length.** 0.29 of body height between the ankles (49 to 52 cm): a longer step kept the back knee off the floor, a shorter one looked like sitting on the bench.
- **Hips move back and down.** At the top the hips sit over the back knee and the front shin slants forward to the foot; at the bottom the front knee is bent about 119 to 125 degrees.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Back knee just off the floor at the bottom (cm) | 10 | 11 | 1 to 12 at bottom |
| Front knee well bent at the bottom | 125 | 119 | peak 100 to 135 |
| Front leg nearly straight at the top: knee | 10 | 10.0 | 0 to 15 at top |
| Body upright, a slight forward lean at most | 3.0 to 14 | 3.2 to 14 | -2 to 20, every frame |
| Front knee in line with the toes at the bottom (° from the foot line, seen from above) | 3.2 | 2.8 | 0 to 12 at bottom |
| Front foot flat and planted: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Back foot stays on the bench: ankle and ball drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Top of the back foot rests on the bench (cm gap) | -0.0 to 0.3 | 0.0 to 0.3 | -0.6 to 1.0, every frame |
| Back foot one long step behind the front (cm, ankle to ankle) | 52 | 49 | 45 to 80 at top |
| Feet about hip width (ankle width / shoulder joint width) | 0.4 to 0.4 | 0.5 to 0.5 | 0.4 to 0.9, every frame |
| Hands closed on the dumbbells (cm gap) | 0.7 to 0.7 | 0.3 to 0.3 | 0 to 1.0, every frame |
| Dumbbells clear the body (cm) | 3.8 to 5.5 | 1.5 to 3.7 | 0.5 to 999, every frame |
| Dumbbells clear the floor (cm) | 28 to 73 | 28 to 66 | 1.0 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.2 s up | 1.6 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 111°/s (calf_r, frame 74) | 101°/s (calf_r, frame 74) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Bulgarian split squat. [strengthlog.com/bulgarian-split-squat](https://www.strengthlog.com/bulgarian-split-squat/). Read 18 December 2026.
- BarBend. Bulgarian split squat. [barbend.com/bulgarian-split-squat](https://barbend.com/bulgarian-split-squat/). Read 18 December 2026.
