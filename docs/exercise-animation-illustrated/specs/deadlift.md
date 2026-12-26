# Conventional deadlift

## Sources
- [The ACE Do It Better Series: The Deadlift, ACE Certified, December 2024](https://www.acefitness.org/continuing-education/certified/december-2024/8762/the-ace-do-it-better-series-the-deadlift/): feet hip to shoulder width, bar skims the shins over the middle of the foot, hinge and sit back with the spine extended and chest lifted, lats engaged, neck neutral; drive the legs and lift the chest keeping the bar close, finish tall with shoulders back; faults: lifting with the back, rounding, bar drifting away. Prime movers glutes and quadriceps, hamstrings and adductors synergists.
- [Escamilla et al. 2001, Biomechanical analysis of the deadlift during the 1999 Special Olympics World Games, ISBS proceedings](https://ojs.ub.uni-konstanz.de/cpa/article/view/3819/3538): conventional stance about 37 cm (93% shoulder width), hands outside the legs; trunk at liftoff 11 plus or minus 7 degrees above horizontal, which the authors say is 10 to 15 degrees more bent than reported for national powerlifters (so skilled lifters about 21 to 26 degrees above horizontal); knee angle at bar knee-pass about 159 degrees; shank 83 degrees from horizontal at knee pass; lift completion is knees and hips fully extended, shoulders back.
- [Schellenberg et al. 2013, Kinetic and kinematic differences between deadlifts and goodmornings, BMC Sports Sci Med Rehabil, PMC3878967](https://pmc.ncbi.nlm.nih.gov/articles/PMC3878967): peak knee flexion about 103 to 108 degrees and hip flexion about 102 degrees (0 = standing) at the bottom of the deadlift, with only small lumbar flexion.
- [Hanen et al. 2025, Biomechanical analysis of conventional and sumo deadlift, Front Bioeng Biotechnol, PMC12148905](https://pmc.ncbi.nlm.nih.gov/articles/PMC12148905): conventional stance at natural width, hands outside the knees, hips lower than shoulders at the start, overhand grip; ankle dorsiflexion range about 13 degrees and knee extension about 33 degrees in the first phase.

## Where sources disagree
- Grip: ACE uses a mixed (over-under) grip; Hanen and most coaching use double overhand for lighter loads. Chosen: double overhand, hands just outside the knees.
- Trunk angle at the start: Escamilla's less skilled lifters were about 79 degrees from vertical; skilled lifters about 64 to 69. Schellenberg's knee flexion (about 105) suggests a lower bar or deeper start. Chosen: trunk 50 to 75 degrees from vertical, hips above the knees and below the shoulders.
- Lockout lean back: ACE says shoulders back and tall; none endorse hyperextension. Chosen: house rule trunk within 5 of vertical.

## Start position
Feet about hip width, toes forward or slightly out, bar over the middle of the foot, about 2 to 3 cm from the shins. Shins touch or nearly touch the bar and tilt slightly forward. Hips above the knees, shoulders slightly in front of the bar, arms straight and vertical outside the knees, double overhand grip. Back flat (neutral spine), chest up, lats tight. Neck neutral, eyes on the floor a couple of metres ahead.

## End position
Standing tall, knees and hips fully straight, bar resting against the thighs, arms straight. Trunk vertical, shoulders back but no lean back, neutral spine, head neutral. Bar over the mid-foot.

## Middle position (if needed)
Not needed: start and end are unambiguous.

## Camera
Side view, near eye level: azimuth 90, elevation 5. Bar over mid-foot, shin and trunk angles, flat back and lockout are all sagittal.

## Common faults
- Rounded lower back (spine flexed) at the start.
- Hips too low (squat-style) or too high (straight legs, stiff-leg).
- Bar in front of the mid-foot, away from the shins.
- Shoulders far behind or far in front of the bar.
- Lean back or hyperextension at lockout; soft knees at lockout.
- Head cranked up or chin tucked to the chest.
- Bent arms.

## Primary muscles
glutes, hamstrings, quadriceps, upper back, forearms

## Confidence
Medium. Trunk at liftoff, lockout and bar position are sourced. Start knee, hip and ankle ranges are inferred from peak flexion data and the trunk angle and are marked coach to check.

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 50, "elevation": 10, "why": "From the pure side the near plates covered about a quarter of the figure (the visibility check allows 15). Turned 40 degrees, as for the trap bar."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 130, "elevation": 8, "whole": ["plate", "sleeve"], "why": "From the front the working hips and hamstrings were behind the thighs. From behind, as for the Romanian deadlift, they lead, and both hands and the flat back show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["glutes", "hamstrings", "quadriceps", "upper back", "forearms"],
  "start": {"knee": [90, 140], "hip": [40, 90], "trunk": [45, 80], "ankle": [5, 30], "elbow": [170, 180], "spine": "neutral", "load_fwd_cm": [-3, 6]},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [170, 180], "spine": "neutral", "load_fwd_cm": [-5, 5]},
  "confidence": "medium",
  "coach_to_check": ["start knee range 95 to 135", "start hip range 45 to 85", "start ankle (shin) range", "start load_fwd_cm (bar over mid-foot, shins near the bar)"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 24, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- Camera turned to a front three-quarter (visibility check: plates covered 24% of the figure).

## Coach review, 21 December 2026 (page 24, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Start knee about 90 to 140, hip 40 to 90, trunk 45 to 80 and shin 5 to 30 as broad pose windows; no exact angles across bodies.
- Bar over the midfoot at the start, shins near the bar, hips between knee and shoulder height; neutral braced spine, straight arms.
- Bar at the thighs at lockout; bring the man's bar closer without passing through; no leaning back.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Do It Better Series: The Deadlift; Schellenberg et al. 2013 (PMC3878967)
Issues:
- Both, start: hips look high and the trunk close to horizontal, so it reads closer to a stiff-leg start; lower the hips and raise the chest so the knees are clearly bent (about 100 degrees) (ACE Deadlift; Schellenberg 2013)
- Both, start: the plates hide the feet and shins, so bar over mid-foot cannot be seen; show or offset the plate so the foot is visible (ACE Deadlift)
- Both, start: head points at the floor; keep the neck in line with the spine, eyes slightly ahead (Schellenberg 2013: head horizontal view)
Notes: End lockout is good: tall, shoulders back, bar at the thighs, glutes and back tinted.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `deadlift`. Bodies: male and female.
Evidence: written guidance (ACE) and measured stance and grip in competition lifters (Escamilla 2000, abstract only).

### Positions

- **Start:** bar on the floor over the middle of the feet, shins almost touching it. Feet about hip to shoulder width apart, toes turned out a little. Hips back, chest lifted, back flat, arms straight, hands just outside the legs.
- **Lift:** the feet press into the floor. Hips and shoulders rise together until the bar passes the knees, then the hips come through.
- **Top:** standing tall, legs straight, shoulders back. No lean back.
- **Lower:** hips go back first with a flat back, then the knees bend once the bar has passed them. The plates come to rest on the floor.

### Bar or hand path

Close to the legs all the way, and close to vertical. Over the midfoot on the floor. At the top it rests against the thighs.

### Tempo

1.5 s up, 0.5 s standing, 2.0 s down, 0.5 s on the floor. Loop 4.5 s. Every move eases in and out. Lowering is never faster than lifting. ACE gives no tempo: this one is mine.

### Breathing cue points

- In and brace on the floor, before the bar moves.
- Out as the hips come through (from about 1.0 s).
- In at the top, before lowering.

ACE gives no breathing cue for this exercise. These follow the general rule in the NSCA text (brace, and breathe out through the hardest part), taken from the 2D specs and not re-read for this one.

### Common faults the clip avoids

- Rounding the back.
- Hips shooting up first, so the lift turns into a stiff-legged pull.
- Bar drifting away from the legs.
- Leaning back at the top.
- Bending the arms.

### On these characters

- **Short arms change the start.** These arms are short for the bodies (as the sheets draw them), so reaching a bar 22.5 cm off the floor takes a flatter back and a deeper knee bend than on a real lifter: trunk 65° (her) to 70° (him) from upright, knees bent 82°, hips only 5 to 6 cm above the knees. A coach may read this as hips too low or back too flat. It is the best these proportions allow with the shoulders no more than 7 cm in front of the bar.
- **Shins nearly upright on the floor** (3°). On these bodies the ankle joint sits far forward in the foot, so a bar over the midfoot is already at the shin.
- **Grip.** ACE describes a mixed grip (one palm up, one down). The clip uses both palms down, the usual teaching grip. Escamilla’s lifters held the bar 55 ± 10 cm apart: here 57 cm (her) and 61 cm (him), as wide as the legs and shorts need.
- **Stance.** 32 cm between the ankles on the 1.80 m body (scaled for hers), feet turned out 14°: Escamilla’s averages for conventional lifters. ACE says about shoulder width.
- **Shoulder blades** slide 8° forward round the ribs while the trunk leans, as loaded arms hang long. That is my choice, to give the arms reach.
- **Lockout.** The bar rests 7 cm in front of the midfoot at the top, because the thighs and shorts are thick. The legs lean back 2° to keep that inside the 8 cm the Romanian deadlift’s rule allows.
- “Hips and shoulders rise together” and “shoulders over or just in front of the bar” are common coaching rules that I wrote from memory of the NSCA text. Neither ACE nor Escamilla’s abstract states them. Their limits (15°, 0 to 8 cm) are mine.
- The knees-over-toes rule counts only frames where the knees are bent 20° or more. With straight legs the measure has no meaning: the knee sits between hip and ankle, not on the line of the foot.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 26 of 26 pass, female: 26 of 26 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar stays over the midfoot (cm, + is forward) | -0.0 to 7.1 | 0.3 to 5.2 | -4 to 8, every frame |
| Bar over the midfoot on the floor (cm) | -0.0 | 0.3 | -2 to 2 at floor |
| Plates on the floor at the bottom (cm) | 0.2 | 0.0 | -0.2 to 0.5 at floor |
| Shins almost touching the bar on the floor (cm gap) | 1.1 | 0.8 | 0.2 to 4 at floor |
| Bar stays close to the legs (cm gap, cloth included) | 0.8 to 3.4 | 0.8 to 2.5 | 0.0 to 9, every frame |
| Shoulders over or just in front of the bar on the floor (cm in front) | 7.2 | 7.3 | 0 to 8 at floor |
| Hips above the knees on the floor (cm) | 5.0 | 5.8 | 5 to 45 at floor |
| Hips below the shoulders on the floor (cm) | 20 to 21 | 21 to 21 | 10 to 60 at floor |
| Hips and shoulders rise together until the bar passes the knees (° the trunk angle changes) | 8.0 | 7.1 | at most 15 |
| Arms straight: elbow | 4.5 to 4.6 | 4.6 to 4.7 | 0 to 6, every frame |
| Standing tall at the top: knee | 1.8 | 1.9 | -5 to 5 at top |
| Standing tall at the top, no lean back: trunk | 2.5 | 3.6 | -3 to 5 at top |
| Head in line with the spine (° between head and trunk) | 0.5 to 21 | 0.1 to 19 | 0 to 25, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees over the toes while they are bent 20° or more (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Hands outside the legs (cm between hand and the side of the leg) | 0.9 to 6.1 | 0.8 to 6.0 | 0.5 to 15, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Bar clears the body elsewhere (cm) | 0.8 to 3.4 | 0.8 to 2.5 | -0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.5 s up | 2.0 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 150°/s (clavicle_r, frame 32) | 151°/s (clavicle_l, frame 33) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: deadlift. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/6/deadlift/). Read 17 December 2026.
- Escamilla RF, Francisco AC, Fleisig GS, et al. A three-dimensional biomechanical analysis of sumo and conventional style deadlifts. *Med Sci Sports Exerc* 2000;32(7):1265-1275. [PubMed](https://pubmed.ncbi.nlm.nih.gov/10912892/), [doi:10.1097/00005768-200007000-00013](https://doi.org/10.1097/00005768-200007000-00013). Abstract read: stance, foot angle and grip width. Its joint angles are in the full text, which was not read.
