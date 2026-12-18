# Single-leg dumbbell calf raise

Status: **needs coach review**. Clip id: `single-leg-db-calf-raise`. Bodies: male and female.
Evidence: four written guides (PureGym, REP Fitness, Life Time and ACE, read on 18 December 2026). StrengthLog and Healthline returned 404 and Hevy refused the request (403).

## Positions

- **Start (bottom):** the ball of the working foot on the edge of a step (PureGym, Life Time), the heel dropped below the step for range (PureGym). A dumbbell in the hand on the working side (REP), the other hand holding a wall or a rack for balance (REP, Life Time). The free knee bent, the foot lifted (ACE; PureGym crosses it behind the working ankle).
- **Top:** up on the ball of the foot as high as it goes (PureGym, Life Time), a pause (PureGym; ACE: briefly; REP: a beat).
- **Down:** slowly (Life Time, ACE), 2 to 3 seconds (REP), no bouncing (REP).

## Bar or hand path

The dumbbell hangs at the side and rises and falls with the body. The balancing hand stays on the upright.

## Tempo

1.0 s up, 0.6 s held, 2.5 s down, 0.5 s at the bottom. Loop 4.6 s. REP gives 2 to 3 seconds down.

## Breathing cue points

Out on the way up and in on the way down (ACE, for the wall calf raise).

## Common faults the clip avoids

- Bouncing at the bottom (REP): a half-second stop in the stretch.
- Swaying (Life Time): the body stays upright, hip over the ankle, the other hand on the upright.
- Turning the foot in or out (ACE treats that as a variation): the foot points straight ahead.

## On these characters

- **How far.** Neither source gives an angle. As in the machine calf raise, the ankle goes from 20 degrees below a right angle to 25 above it (Kassiano 2023’s range, used for `calf-raise`).
- **The support.** Drawn as a single upright, the rack’s, held at about chest height. A wall would do the same job.
- **The free leg.** Knee bent 80 degrees, the foot behind and off the step, as ACE describes. PureGym crosses the free foot behind the working ankle instead.
- **Weight.** One dumbbell, on the working side (REP). Another guide found in the search puts it in the other hand for counterbalance; the sources disagree.
- **The dumbbell** hangs a little out from the side, 2 cm clear of the hip and leg all the way.

## Checks and what the clips measure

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

## Sources

- PureGym. Single leg calf raises. [puregym.com/exercises/legs/calf-exercises/single-leg-calf-raises](https://www.puregym.com/exercises/legs/calf-exercises/single-leg-calf-raises/). Read 18 December 2026.
- REP Fitness. Dumbbell calf raises. [uk.repfitness.com/blogs/training/dumbbell-calf-raises](https://uk.repfitness.com/blogs/training/dumbbell-calf-raises). Read 18 December 2026.
- Life Time (Experience Life). Break it down: the calf raise. [experiencelife.lifetime.life/article/break-it-down-the-calf-raise](https://experiencelife.lifetime.life/article/break-it-down-the-calf-raise/). Read 18 December 2026.
- ACE. Standing calf raises, wall. [acefitness.org/acefit/exercise-library-details/6/73](https://www.acefitness.org/acefit/exercise-library-details/6/73/). Read 18 December 2026.
