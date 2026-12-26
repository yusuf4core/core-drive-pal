# Single-leg dumbbell calf raise

## Sources
- [Get Stronger Calves With These 5 Exercises, ACE](https://www.acefitness.org/resources/pros/expert-articles/5771/get-stronger-calves-with-these-5-exercises/): single-leg stepped heel raise, ball of the foot secure on the step, heel lowered below the step edge, knee straight throughout, rise as high as possible.
- [Standing Calf Raises (Wall), ACE Exercise Library](https://acefitness.org/resources/everyone/exercise-library/73/standing-calf-raises-wall): hand support on a wall, knees straight, feet not rotated, single-leg version by bending the other knee to lift that foot.
- [Reliability of a heel-rise test compared with goniometry for ankle plantarflexion, PMC5808010](https://pmc.ncbi.nlm.nih.gov/articles/PMC5808010): single-leg heel rise with the stance knee extended, fingertips on the wall, standing tall; active plantarflexion range about 63 to 67 degrees non-weight-bearing; heel rise height about 9 cm.
- [2023 study, Triceps surae hypertrophy is greater after standing versus seated calf-raise training, Frontiers in Physiology](https://www.frontiersin.org/articles/10.3389/fphys.2023.1272106/full): standing calf raise with the knee straight (0 degrees), ankle from 20 degrees dorsiflexion to 30 degrees plantarflexion; standing loads the gastrocnemius more.

## Where sources disagree
- Support and dumbbell hand: some guides hold the dumbbell on the working side, others on the opposite side; all use a hand on a wall or rack. Chosen: dumbbell in the hand on the working side, other hand lightly on a support.
- Knee: "straight" (ACE) vs "straight but not locked" (gym guides). Chosen: straight, soft lock allowed (165 to 180).

## Start position
- Ball of the working foot on the edge of a step, heel hanging off and lowered below the step: foot about 15 to 20 degrees dorsiflexed.
- Working knee straight, hip extended, trunk upright. Free leg bent at the knee with the foot tucked behind the working ankle.
- Dumbbell hanging at arm's length at the side. Other hand on a wall or rack.
- The shin stays close to vertical: the stretch comes from the foot angle, not from leaning.
- Spine neutral, head neutral, eyes forward.

## End position
- Up on the ball of the foot as high as possible: heel well above the step, foot about 25 to 35 degrees plantarflexed (coach to check).
- Knee still straight, body tall, no lean forward or hip bend. Dumbbell still hanging at the side.

## Middle position (if needed)
Not needed. Optional: the flat-foot neutral position, only if the stretched start would read as a fault.

## Camera
Side view (azimuth 90, elevation 0) from the working-leg side. The foot angle and heel height relative to the step are only readable side-on, and eye level shows the step edge clearly.

## Common faults
- Bending the working knee (turns it into a soleus-dominant or squat-like move).
- Leaning the body forward or bending at the hips to rise.
- Ball of the foot slipping off the step; ankle rolling out onto the little toe.
- Short range: heel never below the step or not rising fully.
- Pulling up with the supporting hand.

## Primary muscles
calves

## Confidence
Medium. Leg, trunk and set-up are well sourced. The checker's ankle (shin angle) stays near vertical in both stills; the foot angles above come from the Frontiers study (20 dorsiflexion to 30 plantarflexion) and are not checked by the current keys.

```pose-rules
{
  "camera": {"view": "side, lower legs", "azimuth": 90, "elevation": 0, "focus": "lower", "arrow": "up", "arrow_at": "ankle", "why": "A small movement (Yusuf, December 2026): framed from mid-thigh down, side on, with a direction arrow on the end still."},
  "figure_camera": {"view": "rear three-quarter, whole body", "azimuth": 140, "elevation": 8, "arrow": "up", "arrow_at": "ankle", "whole": ["step"], "why": "The whole figure: one hand on the upright, the dumbbell in the other, the working calf leading and the free foot off the floor (26 December 2026 notes)."},
  "symmetric": false,
  "middle": false,
  "muscles": ["calves"],
  "start": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "ankle": [-5, 10], "spine": "neutral"},
  "end": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "ankle": [-5, 10], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["foot angle start about 15 to 20 degrees dorsiflexion, end about 25 to 35 plantarflexion (not a checker key)", "shin angle -5 to 10 in both stills"],
  "sides": {"leg": "l", "arm": "l"},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 47, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- The left leg works and the left hand holds the dumbbell; the right hand holds a support and the right foot is off the floor. Closer camera and a direction arrow.
- The left leg works and the left hand holds the dumbbell; the right hand holds a support and the right foot is off the floor.

## Coach review, 21 December 2026 (page 47, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Check the step contact and heel movement with the tibia-to-foot angle (about 15 to 25 of dorsiflexion and 25 to 35 of plantarflexion as targets if tolerated), not the shin.
- Support hand on a solid rail, the dumbbell in the free hand, the free leg off the step; no bouncing or ankle inversion.
- Show the whole figure and the hand grip at least once.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Get Stronger Calves With These 5 Exercises, ACE Standing Calf Raises (Wall)
Issues:
- Both bodies, start still: the heel does not drop visibly below the step. Show the heel lowered under the step edge for the full stretch (ACE Get Stronger Calves)
- Both bodies, end still: heel lift is small compared with the start, so the two stills barely differ. Raise the heel as high as possible (ACE Get Stronger Calves)
Notes: Ball of the foot on the step, straight stance knee, free foot lifted behind, hand on the upright for balance and calf tint are right. The dumbbell hangs at the side.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `single-leg-db-calf-raise`. Bodies: male and female.
Evidence: four written guides (PureGym, REP Fitness, Life Time and ACE, read on 18 December 2026). StrengthLog and Healthline returned 404 and Hevy refused the request (403).

### Positions

- **Start (bottom):** the ball of the working foot on the edge of a step (PureGym, Life Time), the heel dropped below the step for range (PureGym). A dumbbell in the hand on the working side (REP), the other hand holding a wall or a rack for balance (REP, Life Time). The free knee bent, the foot lifted (ACE; PureGym crosses it behind the working ankle).
- **Top:** up on the ball of the foot as high as it goes (PureGym, Life Time), a pause (PureGym; ACE: briefly; REP: a beat).
- **Down:** slowly (Life Time, ACE), 2 to 3 seconds (REP), no bouncing (REP).

### Bar or hand path

The dumbbell hangs at the side and rises and falls with the body. The balancing hand stays on the upright.

### Tempo

1.0 s up, 0.6 s held, 2.5 s down, 0.5 s at the bottom. Loop 4.6 s. REP gives 2 to 3 seconds down.

### Breathing cue points

Out on the way up and in on the way down (ACE, for the wall calf raise).

### Common faults the clip avoids

- Bouncing at the bottom (REP): a half-second stop in the stretch.
- Swaying (Life Time): the body stays upright, hip over the ankle, the other hand on the upright.
- Turning the foot in or out (ACE treats that as a variation): the foot points straight ahead.

### On these characters

- **How far.** Neither source gives an angle. As in the machine calf raise, the ankle goes from 20 degrees below a right angle to 25 above it (Kassiano 2023’s range, used for `calf-raise`).
- **The support.** Drawn as a single upright, the rack’s, held at about chest height. A wall would do the same job.
- **The free leg.** Knee bent 80 degrees, the foot behind and off the step, as ACE describes. PureGym crosses the free foot behind the working ankle instead.
- **Weight.** One dumbbell, on the working side (REP). Another guide found in the search puts it in the other hand for counterbalance; the sources disagree.
- **The dumbbell** hangs a little out from the side, 2 cm clear of the hip and leg all the way.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Heel below the ball of the foot at the bottom (ankle, ° past a right angle: - is the stretch) | -21 | -20 | -25 to -15 at bottom |
| Up on the ball of the foot at the top (ankle, ° past a right angle) | 24 | 25 | 20 to 30 at top |
| Standing knee straight, not locked: knee | 4.0 to 4.0 | 4.0 to 4.0 | 1 to 8, every frame |
| Standing knee does not bend and straighten | 0.0 | 0.0 | at most 3 |
| Free knee bent, the foot behind: knee | 80 to 80 | 80 to 80 | 60 to 100, every frame |
| Free foot off the step (cm) | 16 to 23 | 14 to 21 | 5 to 999, every frame |
| Body upright: trunk | -0.0 to -0.0 | 0.2 to 0.2 | -5 to 5, every frame |
| Hip over the ankle (cm in front) | 0.0 to 0.0 | 0.0 to 0.0 | -4 to 4, every frame |
| Ball of the foot stays put on the step: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Toes on the step, not through it or off it (cm, lowest point of the toes above the step) | 0.1 to 0.5 | 0.0 to 0.3 | -0.6 to 1.0, every frame |
| Heel stays off the floor (cm, lowest point of the foot) | 5.6 to 10 | 5.4 to 10 | 1.0 to 999, every frame |
| Dumbbell clear of the body (cm) | 2.4 to 2.4 | 2.1 to 2.1 | 1.0 to 999, every frame |
| Hand closed on the dumbbell (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Other hand holds the upright (cm gap) | -0.4 to -0.4 | -0.6 to -0.6 | -0.8 to 1.0, every frame |
| Head level (° between head and trunk) | 0.5 to 0.5 | 1.8 to 1.8 | 0 to 15, every frame |
| Lowering is slower than lifting | 2.5 s down, 1.0 s up | 2.5 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 5.6 | 5.4 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 84°/s (foot_l, frame 15) | 85°/s (foot_l, frame 16) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.2 (step in foot, frame 0) | 0.3 (step in foot, frame 0) | at most 1.0 |
<!-- checks:end -->

### Sources

- PureGym. Single leg calf raises. [puregym.com/exercises/legs/calf-exercises/single-leg-calf-raises](https://www.puregym.com/exercises/legs/calf-exercises/single-leg-calf-raises/). Read 18 December 2026.
- REP Fitness. Dumbbell calf raises. [uk.repfitness.com/blogs/training/dumbbell-calf-raises](https://uk.repfitness.com/blogs/training/dumbbell-calf-raises). Read 18 December 2026.
- Life Time (Experience Life). Break it down: the calf raise. [experiencelife.lifetime.life/article/break-it-down-the-calf-raise](https://experiencelife.lifetime.life/article/break-it-down-the-calf-raise/). Read 18 December 2026.
- ACE. Standing calf raises, wall. [acefitness.org/acefit/exercise-library-details/6/73](https://www.acefitness.org/acefit/exercise-library-details/6/73/). Read 18 December 2026.
