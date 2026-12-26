# Bodyweight single-leg RDL (bodyweight)

## Sources
- [Single-leg Romanian Deadlift, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/329/single-leg-romanian-deadlift/): no equipment; stand tall, knees slightly bent; push the hips back and lift one foot, keeping that leg straight behind the body; lean forward as far as is comfortable; arms out for balance; return by squeezing the glute of the standing leg.
- [Single Leg Romanian Dead Lift (cable), ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/350/single-leg-romanian-dead-lift/): slight bend in the standing knee, hinge at the hip with a straight back, core tight.
- [Exercise Progressions for Resuming Strength Training Following Posterior-Chain Muscle Injury, NSCA Coach 11.4 (PDF)](https://www.nsca.com/globalassets/education/articles/coaches/11.4/nsca-coach-_-issue-11.4.3-exercise-progressions-for-resuming-strength-training-following-posterior-chain-muscle-injury.pdf): RDL lowers the torso to about 30 degrees with the floor (clean grip) or about 10 degrees with the floor (snatch grip), that is 60 to 80 degrees from vertical; can be done with bodyweight.
- [Trunk and hip muscle activation in flywheel and dumbbell single-leg Romanian deadlifts, Frontiers in Physiology 2023](https://www.frontiersin.org/articles/10.3389/fphys.2023.1264604/full): single-leg RDL with the standing knee held at about 15 degrees of flexion and the trunk lowered to about parallel with the ground; very high gluteus maximus and biceps femoris activity.
- [An electromyographic and kinetic comparison of conventional and Romanian deadlifts (Lee et al. 2018), PMC6323186](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/): the RDL keeps about 15 degrees of knee flexion; measured knee flexion about 34 degrees and hip flexion about 80 degrees (inside about 146 and 100).
- [Comparison of Muscle Activity in Three Single-Joint Hip Extension Exercises, PMC8057707](https://pmc.ncbi.nlm.nih.gov/articles/PMC8057707/): RDL bottom defined as upper body about parallel to the floor, hip angle about 90 degrees, knees slightly bent, back straight.

## Where sources disagree
- Depth: ACE says lean as far as comfortable; the 2023 study and PMC8057707 go to a horizontal trunk; NSCA uses 60 to 80 degrees from vertical. Chosen: 60 to 95 from vertical, with near horizontal as the target picture.
- Standing knee: all say slightly bent; the studies give about 15 degrees of flexion (inside about 165). Lee measured more bend at the bottom of a two-leg RDL (inside about 146). Chosen: 145 to 175.
- Hips square: not covered by the opened sources (a common coaching cue). Kept as a coaching rule: pelvis level, free-leg toes pointing down. Coach to check.

## Start position
- Standing tall on one leg (or both feet before the free foot lifts): knee and hip 170 to 180 on the standing leg, soft knee allowed down to about 165, trunk vertical, neutral spine.
- Arms by the sides or out for balance.
- Head in line with the spine, gaze forward.

## End position
- Hinge at the standing hip: trunk 60 to 95 from vertical (target near horizontal), back flat.
- Standing knee slightly bent (inside 145 to 175), shin close to vertical (0 to 15).
- Standing hip inside angle about 75 to 125. Coach to check.
- Free leg straight, in line with the trunk (free hip about 160 to 180), toes pointing down, pelvis level.
- Head in line with the spine, eyes to the floor a little ahead.
- Arms hang under the shoulders or reach out for balance.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. The hinge is a sagittal movement: trunk angle, flat back, soft standing knee and the straight line from head to free heel read from the side. Hip rotation (pelvis opening) is not visible from the side, so the figure must keep the pelvis square.

## Common faults
- Rounding the back to reach lower.
- Squatting (standing knee bending a lot) instead of hinging.
- Locked standing knee.
- Hips rotating open, free foot turning out.
- Free leg bent or dropping below the trunk line.
- Looking up and cranking the neck.

## Primary muscles
hamstrings, glutes

## Confidence
Medium. Trunk depth and standing knee are well sourced. The standing hip range and free-leg line are derived, not measured for this exact bodyweight version.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Sagittal hinge: trunk angle, flat back, soft standing knee and head-to-heel line read from the side."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 110, "elevation": 8, "why": "The standing leg’s hamstrings and glutes lead and the flat back reads."},
  "symmetric": false,
  "middle": false,
  "muscles": ["hamstrings", "glutes"],
  "start": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral"},
  "end": {"knee": [145, 175], "hip": [70, 125], "trunk": [60, 95], "ankle": [-10, 15], "spine": "neutral", "hip_other": [160, 180], "advisory": ["hip_other"]},
  "confidence": "medium",
  "coach_to_check": ["knee and hip are the standing leg", "free hip about 160 to 180 (free leg in line with trunk)", "end standing hip 75 to 125", "end ankle 0 to 15", "hips square (not in opened sources)"],
  "sides": {"leg": "l"},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 16, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- The clip stands on the left leg: leg ranges are for the left.

## Coach review, 21 December 2026 (page 16, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Stance hip about 70 to 125, stance shin -10 to +15 (shin from vertical, not the ankle angle), stance knee about 145 to 175.
- Free hip about 160 to 180 is a line cue, not a forced leg height.
- Start with the weight clearly on one foot, the other lightly hovering; pelvis square; reach the free heel back while hinging; no lower-back rounding.

View asked for, after launch (Yusuf, 21 December 2026): front view for a level pelvis and knee tracking.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Single-leg Romanian Deadlift, Frontiers in Physiology 2023 trunk and hip activation in single-leg RDLs
Issues:
- Woman, end still: the stance leg slopes back from the foot to the hip, so the weight sits behind the foot. Stack the hip over the foot with a near vertical shin and a soft knee (ACE Single-leg RDL)
- Woman, end still: head drops with the chin toward the chest. Keep the neck in line with the spine (ACE Single-leg RDL)
- Man, end still: trunk finishes a little above parallel while the free leg sits slightly low. Fine, but level the trunk and free leg in one line (Frontiers 2023, trunk about parallel)
Notes: Soft stance knee, flat back, arms hanging down and glutes and hamstrings tinted are right.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `bw-single-leg-rdl`. Bodies: male and female.
Evidence: three written how-to guides (Peloton, Coach and StrengthLog, read on 18 December 2026). Peloton’s step-by-step is the bodyweight version; Coach and StrengthLog describe it holding a bar, Coach recommending the bodyweight version first. Livestrong redirected to another site and Anytime Fitness returned 404; ACE, NASM and PureGym had no entry.

### Positions

- **Start:** standing tall, weight on one leg with a soft knee (Peloton, Coach), hips and shoulders square to the floor (Peloton).
- **Bottom:** the hips hinge back with a flat back (Coach, StrengthLog) as the free leg goes back (Peloton, Coach), until the trunk and back leg make one line about parallel to the floor (Peloton). The back foot flexed (Peloton). The hands reach down and forward (Peloton). Eyes on the floor ahead, neck neutral (Peloton, Coach).
- **Up:** the hips drive forward (Coach) and the back foot comes down beside the standing one (Peloton).

### Bar or hand path

No weight. The hands hang from the shoulders and come down with them. The hips move back over the heel as the trunk goes forward, keeping the body balanced over the standing foot.

### Tempo

2.0 s down, 0.5 s at the bottom, 1.5 s up, 0.5 s standing. Loop 4.5 s. No source gives seconds; Peloton gives a pause at the bottom for the weighted versions. **The seconds are mine.**

### Breathing cue points

Out on the way up (Coach). In on the way down (0 to 2.0 s) is mine.

### Common faults the clip avoids

- Hips opening to the side (Peloton) or rotating (Coach, StrengthLog): hips and shoulders stay within 5 degrees of level.
- Rounding the back (Coach): the trunk stays straight.
- Craning the neck (Coach): the head stays in line, eyes down.
- Bending the standing knee too far, or locking it (Peloton): it bends 8 degrees at the top and 20 at the bottom.

### On these characters

- **Which leg.** Standing on the left, the right leg going back. The camera is on the standing-leg side.
- **How low.** “About parallel” (Peloton): the trunk goes to 78 degrees from upright. **The figure is mine.**
- **Arms.** Hanging straight down from the shoulders. Peloton’s “reach forward” could also be read as arms reaching out in line with the trunk; a coach may prefer that.
- **Balance.** The hips are set so the body’s mean point (a rough stand-in for the centre of mass) stays over the middle of the standing foot; they move back 14 cm by the bottom.
- **The back foot** rests lightly beside the standing foot at the top, lifts as the hinge starts and is flexed, toes down, once the leg is up.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 17 pass, female: 17 of 17 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Trunk about parallel to the floor at the bottom (° from upright) | 78 | 78 | 65 to 90 at bottom |
| Trunk and back leg in one line at the bottom (° off straight) | 0.0 | 0.0 | 0 to 15 at bottom |
| Back leg about parallel to the floor at the bottom (° below level) | 12 | 12 | -10 to 20 at bottom |
| Back foot off the floor during the hinge (cm) | 52 | 38 | 10 to 999 at bottom |
| Standing knee soft, not locked and not squatting: knee | 8.0 to 20 | 8.0 to 20 | 5 to 30, every frame |
| Hips square to the floor, not opening (° the hip line tilts) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 5, every frame |
| Shoulders square to the floor (° the shoulder line tilts) | 0.2 to 1.2 | 0.0 to 1.0 | 0 to 5, every frame |
| Balanced over the standing foot (cm, body's mean point from the middle of the foot) | -0.3 to 0.5 | -0.8 to 1.2 | -5 to 5, every frame |
| Standing foot planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Head in line with the trunk, eyes down (° between them) | 0.3 to 23 | 0.2 to 22 | 0 to 25, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.5 s up | 2.0 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.4 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 322°/s (thigh_twist_01_r, frame 103) | 322°/s (thigh_twist_01_r, frame 102) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0.4 (hand in leg, frame 18) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Peloton (The Output). Single-leg deadlift. [onepeloton.com/en-GB/blog/single-leg-deadlift](https://www.onepeloton.com/en-GB/blog/single-leg-deadlift). Read 18 December 2026.
- Coach. How to do the single-leg Romanian deadlift. [coachweb.com/leg-exercises/8130/how-to-do-the-single-leg-romanian-deadlift](https://coachweb.com/leg-exercises/8130/how-to-do-the-single-leg-romanian-deadlift). Read 18 December 2026.
- StrengthLog. Single-leg Romanian deadlift. [strengthlog.com/single-leg-romanian-deadlift](https://www.strengthlog.com/single-leg-romanian-deadlift/). Read 18 December 2026.
