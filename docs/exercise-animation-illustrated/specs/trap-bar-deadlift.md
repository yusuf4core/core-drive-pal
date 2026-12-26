# Trap bar deadlift (barbell)

## Sources
- [A biomechanical analysis of straight and hexagonal barbell deadlifts using submaximal loads (Swinton et al. 2011, J Strength Cond Res 25(7):2000-9), abstract via Europe PMC](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:21659894%20AND%20SRC:MED&resultType=core&format=json): the hexagonal bar gave lower peak moments at the lumbar spine, hip and ankle and a higher peak moment at the knee than a straight bar, and more force, velocity and power. This means a more upright trunk and more knee bend at the start.
- [Exercise Progressions for Resuming Strength Training Following Posterior-Chain Muscle Injury, NSCA Coach 11.4 (PDF)](https://www.nsca.com/globalassets/education/articles/coaches/11.4/nsca-coach-_-issue-11.4.3-exercise-progressions-for-resuming-strength-training-following-posterior-chain-muscle-injury.pdf): straight-bar deadlift start from the floor has a hip angle of about 50 degrees (about 80 with the bar below the knee, 110 above the knee), shoulders in front of the bar, finish standing.
- [An electromyographic and kinetic comparison of conventional and Romanian deadlifts (Lee et al. 2018), PMC6323186](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/): conventional deadlift knee flexion about 85 degrees (inside about 95) and hip flexion about 91 degrees; medium stance about pelvis width.
- [The NASM Guide to Squats and Deadlifts, NASM (PDF)](https://trainer.nasm.org/hubfs/NASM_Free%20Guide_Squats%20and%20Deadlifts.pdf): hips slightly higher than the knees, shoulders over or slightly in front of the bar, neutral head, bar path straight and vertical close to the body, knees over the 2nd and 3rd toes, neutral spine; the lifter stands inside the bar in the beginner variation.
- [Deadlift, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/6/deadlift/): feet about shoulder width, back flat, chest lifted, push the hips forward to stand tall with shoulders back and legs straight.
- [Trap bar vs. conventional deadlift, StrengthLog](https://www.strengthlog.com/trap-bar-deadlift/): neutral handles; the bar sits in line with the feet, allowing a more upright torso; more quadriceps work than the conventional deadlift; do not lean back at the top; arms straight.

## Where sources disagree
- Trunk and hip at the start: no opened source gives measured trap bar angles. The straight-bar start (NSCA hip about 50) is more bent over; Swinton's joint moments show the trap bar start is more upright with more knee bend. Chosen ranges below are derived and marked coach to check.
- Handles: high handles (shorter range, easier) or low handles (same height as a straight bar). Chosen: low handles, the standard test version.
- Stance: hip width (most coaching) or about shoulder width (ACE for the straight bar). Chosen: hip width, hands at the sides of the feet.

## Start position
- Standing inside the bar, feet hip width, toes forward or slightly out, handles in line with the middle of the feet (load_fwd_cm about 0).
- Neutral grip on the handles, arms straight, shoulders over or slightly in front of the handles.
- Hips slightly above the knees and below the shoulders: knee inside about 75 to 115, hip about 55 to 95, trunk 30 to 55 degrees from vertical, shin 10 to 25 forward. Coach to check.
- Neutral spine, chest up, head in line with the spine, gaze to the floor a little ahead.

## End position
- Standing tall at lockout: knee and hip 170 to 180, trunk vertical (within 5), shoulders back, no leaning back.
- Arms straight, handles beside the thighs over the midfoot.
- Head in line with the spine.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. Start hip height, trunk angle, flat back and the vertical handle path over the midfoot all read from the side. The bar frame should be drawn so it does not hide the hip and knee.

## Common faults
- Rounded back at the start or during the pull.
- Hips shooting up first (turning it into a stiff-leg pull).
- Squatting too low with the hips under the knees.
- Handles drifting forward of the midfoot, weight on the toes.
- Leaning back or over-arching at lockout.
- Bending the elbows or shrugging during the lift.
- Knees caving in.

## Primary muscles
quadriceps, glutes, hamstrings

## Confidence
Medium for lockout, stance, grip and faults (well sourced). Low for the start joint angles, which are derived from straight-bar data and Swinton's joint moments rather than measured for the trap bar.

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 50, "elevation": 14, "whole": ["trap_plate"], "why": "From the pure side the near plate hid both legs at the start: the independent review saw no legs (FAIL). Turned 40 degrees so the legs show past the plate; hip and trunk angles still read."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 128, "elevation": 12, "whole": ["trap_plate"], "why": "From the front the near plate hid the thigh and the near hand. From behind, as the deadlift, the hips and hamstrings lead."},
  "symmetric": true,
  "middle": false,
  "muscles": ["quadriceps", "glutes", "hamstrings"],
  "start": {"knee": [75, 115], "hip": [55, 95], "trunk": [30, 55], "ankle": [10, 25], "spine": "neutral", "elbow": [170, 180], "load_fwd_cm": [-5, 5]},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [170, 180], "load_fwd_cm": [-5, 5]},
  "confidence": "medium",
  "coach_to_check": ["start knee 75 to 115", "start hip 55 to 95", "start trunk 30 to 55", "start ankle 10 to 25", "all start angles derived, not measured for the trap bar"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 26, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- Camera turned to a front three-quarter after the independent review (FAIL: legs hidden behind the plate).

## Coach review, 21 December 2026 (page 26, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- High-handle variant for a broad beginner app; show the hexagonal frame and the handle direction clearly.
- The spec's ranges (knee 75 to 115, hip 55 to 95, trunk 30 to 55, shin 10 to 25) are for the high handles. With low handles the review accepts hip 35 to 95, knee 70 to 130, trunk 30 to 65, shin 5 to 35.
- Centre of the frame around the feet, arms straight, hips and shoulders rise together; upright lockout.
- Never change angles by putting the hands through the plates.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Trap bar vs. conventional deadlift (StrengthLog), Deadlift (ACE Exercise Library), and the coach's note of 22 December
Issues: none
Notes: Coach's points met: head in line with the trunk, plates grounded at the start, high handles held, clear framing, tall finish with no lean back. The near hand is hidden by the plate, so only the far grip can be checked.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `trap-bar-deadlift`. Bodies: male and female.
Evidence: two written guides (StrengthLog’s low-handles page and BarBend, read on 18 December 2026). StrengthLog’s
main trap bar page covers benefits only; PureGym returned 404.

### Positions

- **Set-up:** standing inside the bar, feet hip width, toes forward (BarBend), the handles in line with the middle of the feet (both). Hinge down and grip the low handles, palms facing in (StrengthLog), shoulder blades down and back (BarBend), back straight (StrengthLog).
- **On the floor:** hips about level with the knees, shoulders over or just in front of the handles, trunk more upright than the conventional deadlift (StrengthLog’s benefits page, BarBend).
- **The lift:** push the floor away (BarBend), hips and shoulders rising together (BarBend), the bar straight up (BarBend), arms straight (StrengthLog).
- **Top:** standing straight (both), shoulders down, no lean back (BarBend).
- **Lowering:** back to the floor with control (both).

### Bar or hand path

Straight up and down over the middle of the feet, between the legs’ sides.

### Tempo

1.5 s up, 0.5 s standing, 2.0 s down, 0.5 s on the floor. Loop 4.5 s, as the conventional deadlift. Both sources: controlled lowering, no counts. StrengthLog: a fresh breath before each rep, so the bar settles on the floor.

### Breathing cue points

Breathe in before bending down, hold it through the lift (StrengthLog: a deep belly breath, BarBend).

### Common faults the clip avoids

- Hips rising faster than the shoulders (BarBend): the trunk angle changes by less than 15 degrees until the handles pass the knees.
- Bent arms (StrengthLog): elbows within 8 degrees of straight all the way.
- Leaning back at the top (both): trunk within 3 degrees behind upright.

### On these characters

- **Kit:** a new trap bar: a hexagon of 32 mm tube round the lifter at the plates’ centre height, low handles 20 cm long inside it, sleeves and 45 cm plates to the sides. Still: `out/character-review/final/kit/trap-bar-light.png` and `-dark.png`.
- **Low handles**, as StrengthLog’s page. Neither source gives a hip height or trunk angle. On these bodies, with straight arms to handles 22.5 cm up, shoulders directly over the handles would put the hips 7 cm below the knees; the clip sets the hips 1 cm above the knees, which leaves the shoulders 5 cm in front of the handles and the trunk at 54 to 59 degrees (the conventional deadlift: 63 to 66).
- **The arms differ by a few millimetres in length:** the bar rolls by that much (under 1 cm across the handles) so both arms are straight, as the deadlift’s bar tilts.
- Stance: ankles 0.55 times the shoulder width either side, toes out 5 degrees.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Plates on the floor at the bottom (cm) | 0.0 | 0.0 | -0.2 to 0.5 at floor |
| Shoulders over or just in front of the handles on the floor (cm in front) | 5.4 | 4.6 | 0 to 7 at floor |
| Hips no lower than the knees on the floor (cm above) | 1.0 | 1.0 | -1 to 40 at floor |
| Hips below the shoulders on the floor (cm) | 25 to 25 | 27 to 27 | 10 to 70 at floor |
| More upright than the conventional deadlift on the floor: trunk | 59 | 54 | 25 to 59 at floor |
| Hips and shoulders rise together until the handles pass the knees (° the trunk angle changes) | 12 | 7.8 | at most 15 |
| Arms straight: elbow | 2.3 to 4.5 | 2.3 to 4.1 | 0 to 8, every frame |
| Standing straight at the top: knee | 2.7 to 2.7 | 5.4 to 5.4 | -5 to 8 at top |
| Standing straight at the top, no lean back: trunk | 2.9 | 3.6 | -3 to 5 at top |
| Feet about hip width (ankle width / shoulder joint width) | 0.6 to 0.6 | 0.6 to 0.6 | 0.4 to 0.9, every frame |
| Head in line with the spine (° between head and trunk) | 0.7 to 24 | 0.2 to 20 | 0 to 25, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.1 to 0.2 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.5 s up | 2.0 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 103°/s (thigh_twist_01_l, frame 23) | 102°/s (thigh_twist_01_l, frame 22) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Trap bar deadlift with low handles. [strengthlog.com/trap-bar-deadlift-with-low-handles](https://www.strengthlog.com/trap-bar-deadlift-with-low-handles/). Read 18 December 2026.
- StrengthLog. Trap bar deadlift benefits. [strengthlog.com/trap-bar-deadlift](https://www.strengthlog.com/trap-bar-deadlift/). Read 18 December 2026.
- BarBend. Trap bar deadlift. [barbend.com/trap-bar-deadlift](https://barbend.com/trap-bar-deadlift/). Read 18 December 2026.
