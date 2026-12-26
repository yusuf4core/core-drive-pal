# Rear-foot-elevated split squat (bodyweight)

Clip note: the clip id is `chair-split-squat` and the app names the rear-foot-elevated (Bulgarian) split squat. These are the same exercise; the clip uses a chair instead of a bench for the rear foot. A chair seat (about 45 cm) is a little higher than the knee-height bench most sources use, which slightly increases rear hip stretch but does not change the front-leg rules.

## Sources
- [Bulgarian Split Squat, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/bulgarian-split-squat): rear foot on a bench behind, toes down; torso upright, weight centred over the front leg; descend until the front thigh is about parallel to the floor; faults: front knee caving in, leaning too far forward, not going deep enough; primary quadriceps and glutes.
- [Bulgarian Split Squat, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/366/bulgarian-split-squat/): bench or box about knee height, top of the rear foot on it; back straight; lower the rear knee towards the floor, stopping before it touches.
- [Rear leg-derived moment in the Bulgarian split squat (2025), PMC12408075](https://pmc.ncbi.nlm.nih.gov/articles/PMC12408075): bodyweight BSS, rear support 40 cm, stance 100 to 130 percent of leg length, depth front thigh parallel; with natural trunk lean the front hip inside angle at the bottom was about 89 to 96, trunk about 77 degrees from horizontal (about 13 from vertical), front shank about 29 to 33 degrees forward.
- [Targeted muscle activation in Bulgarian split squat variations: trunk position (2025), PMC12382192](https://pmc.ncbi.nlm.nih.gov/articles/PMC12382192/): bench at shin height, step length 75 percent of ASIS distance, rear knee lowered to the floor (rear knee flexion about 100 to 110); upright trunk as the standard, 40 degree forward trunk as a deliberate glute and hamstring variation.

## Where sources disagree
- Trunk: NASM and ACE say upright or back straight; the PMC12408075 natural lean was about 13 degrees from vertical (range of about 3 to 23 across conditions); PMC12382192 tested 40 degrees as a variation. Chosen: 0 to 25 degrees, an upright-to-slight lean.
- Depth: NASM says front thigh parallel; ACE says rear knee close to the floor without touching; PMC12382192 touched the floor. Chosen: front thigh about parallel, rear knee just above the floor.
- Front knee travel: the PMC12408075 shank was about 30 degrees forward with knees allowed past the toes in some coaching; others keep the shin closer to vertical. Chosen: shin 15 to 40 degrees forward, heel down.
- Support height: knee-height bench (ACE), 40 cm (PMC12408075), shin height (PMC12382192). A chair is acceptable.

## Start position
- Tall split stance: front foot flat about one long stride ahead of the chair, top of the rear foot (laces down) on the chair seat.
- Front knee and hip extended (165 to 180), trunk vertical, neutral spine, pelvis square, hands on hips or by the sides.
- Head in line with the spine, gaze forward.

## End position
- Front thigh about parallel to the floor; front knee inside angle about 60 to 100.
- Front hip inside angle about 75 to 110 (sourced bottom value about 89 to 96).
- Trunk 0 to 25 degrees forward, spine neutral.
- Front shin 15 to 40 degrees forward, front heel down, knee over the 2nd and 3rd toes.
- Rear knee bent and pointing to the floor, just above it (rear knee inside about 60 to 100), rear hip extended.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. Depth, front knee and hip angles, shin angle, trunk lean and the rear foot on the chair all read from the side. Front knee caving in is a frontal fault the side view cannot show, so the figure must keep the knee over the toes.

## Common faults
- Excessive forward lean, chest dropping.
- Front heel lifting, weight on the front toes.
- Front knee caving in.
- Not going deep enough (front thigh well above parallel).
- Pushing off the rear leg instead of the front.
- Pelvis twisting or the rear hip rotating out.
- Stance too short (knee jams far past toes) or too long (front shin leans back).

## Primary muscles
quadriceps, glutes

## Confidence
High for the end front hip, trunk and shank (measured in PMC12408075) and for set-up and faults. Medium for the front knee range, which is derived from thigh parallel plus the measured shank lean.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Depth, front knee and hip, shin and trunk angles and the rear foot on the chair read from the side."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 65, "elevation": 8, "whole": ["bench"], "why": "The front leg’s thigh and hip lead, and the back foot shows on the bench."},
  "symmetric": false,
  "middle": false,
  "muscles": ["quadriceps", "glutes"],
  "start": {"knee": [165, 180], "hip": [165, 180], "trunk": [-5, 5], "spine": "neutral"},
  "end": {"knee": [60, 105], "hip": [70, 115], "trunk": [0, 30], "ankle": [15, 40], "spine": "neutral"},
  "confidence": "high",
  "coach_to_check": ["knee, hip and ankle are the front leg", "end front knee 60 to 100 (derived)", "rear knee about 60 to 100 just above the floor", "start front hip 165 to 180 with the rear foot raised"],
  "sides": {"leg": "l"},
  "frame_dropped": ["Back knee just off the floor"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 25, "verdict": "VARIANT / SAFETY", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- The left leg is the front leg: leg ranges are for the left.

## Coach review, 21 December 2026 (page 25, VARIANT / SAFETY)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- A stable bench, not a chair (Yusuf, 21 December 2026); rear foot fully supported.
- Front knee about 60 to 105, hip about 70 to 115, lean 0 to 30; front joints only are checked.
- Rear knee clearance up to about 18 cm or more if stable; no forced floor depth.
- Front heel planted, knee tracks the toes.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 21 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 21 December 2026, against NASM Bulgarian Split Squat, PMC12382192 (BSS trunk position, 2025)
Issues: none
Notes: A stable bench (not a chair), rear foot supported, torso upright, front heel planted and knee over the toes, front thigh near parallel, rear knee clear of the floor. Quads and glutes tinted. Rear foot sits near the bench end, so keep it fully on the pad if redrawn.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `chair-split-squat`. Bodies: male and female.
Evidence: two written guides (Peloton and Sweat, read on 18 December 2026). Nerd Fitness and Healthline returned 404;
Fitwill returned 403; Tom’s Guide’s article body could not be reached.

### Positions

- **Top (start):** standing facing away from a sturdy chair, the top of the back foot on the seat (Sweat), the seat at knee height or lower (both), the front foot far enough out to lower with its heel down (Sweat), arms by the sides.
- **Bottom:** the back knee hovering just off the floor (Peloton), the front thigh about level (Sweat), chest up (both) with a small forward lean (Sweat), the front knee in line with the toes (both), the whole front foot planted (Peloton).
- **Return:** push up through the front foot to a nearly straight front leg.

### Bar or hand path

No weights. The hands hang by the sides and move down and up with the body.

### Tempo

2.2 s down, 0.8 s at the bottom, 1.0 s up, 0.4 s at the top. Loop 4.4 s. Peloton gives three counts down, two at the bottom and one up; the lowering and the pause are shortened a little to keep the loop within size.

### Breathing cue points

Neither source gives one.

### Common faults the clip avoids

- Standing too close to the chair (Sweat): the front heel stays down.
- Front heel or toes lifting (Sweat): the front foot does not move.
- Knee collapsing inward (Sweat): the front knee stays within 12 degrees of the foot line.
- Dropping or bouncing (Sweat): the lowering takes over twice as long as the rise.

### On these characters

- **New kit: a plain chair.** Four legs, a slatted back on the far side, the seat facing the person, in the flat style. The seat is fitted under the back foot on each body (47.5 cm male, 42.8 cm female), at or below knee height.
- **Hands by the sides:** neither source says where the hands go without weights (Peloton: a free hand can steady you). They hang relaxed, at least 0.5 cm clear of the body.
- Built from the same model as the dumbbell Bulgarian split squat, without the dumbbells.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 18 of 18 pass, female: 18 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Back knee just off the floor at the bottom (cm) | 10 | 11 | 1 to 12 at bottom |
| Front knee well bent at the bottom | 125 | 119 | peak 100 to 135 |
| Front leg nearly straight at the top: knee | 10 | 10.0 | 0 to 15 at top |
| Chest up, a small forward lean at most | 3.0 to 14 | 3.2 to 14 | -2 to 20, every frame |
| Front knee in line with the toes at the bottom (° from the foot line, seen from above) | 3.2 | 2.8 | 0 to 12 at bottom |
| Front foot flat and planted: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Back foot stays on the chair: ankle and ball drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Top of the back foot rests on the seat (cm gap) | -0.0 to 0.3 | 0.0 to 0.3 | -0.6 to 1.0, every frame |
| Seat at knee height or lower (seat top / standing knee height) | 0.8 | 0.8 | 0.6 to 1.05 at top |
| Feet about hip width (ankle width / shoulder joint width) | 0.4 to 0.4 | 0.5 to 0.5 | 0.4 to 0.9, every frame |
| Hands hang clear of the body (cm) | 3.3 to 7.4 | 1.7 to 5.5 | 0.5 to 999, every frame |
| Lowering is slower than lifting | 2.2 s down, 1.0 s up | 2.2 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 134°/s (calf_r, frame 104) | 121°/s (calf_r, frame 104) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Peloton. Rear-foot elevated split squat. [onepeloton.com/en-GB/blog/rear-foot-elevated-split-squat](https://www.onepeloton.com/en-GB/blog/rear-foot-elevated-split-squat). Read 18 December 2026.
- Sweat. Bulgarian split squat. [sweat.com/blogs/fitness/bulgarian-split-squat](https://sweat.com/blogs/fitness/bulgarian-split-squat). Published 18 August 2026, read 18 December 2026.
