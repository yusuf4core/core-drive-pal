# Bodyweight single-leg Romanian deadlift

Status: **needs coach review**. Clip id: `bw-single-leg-rdl`. Bodies: male and female.
Evidence: three written how-to guides (Peloton, Coach and StrengthLog, read on 18 December 2026). Peloton’s step-by-step is the bodyweight version; Coach and StrengthLog describe it holding a bar, Coach recommending the bodyweight version first. Livestrong redirected to another site and Anytime Fitness returned 404; ACE, NASM and PureGym had no entry.

## Positions

- **Start:** standing tall, weight on one leg with a soft knee (Peloton, Coach), hips and shoulders square to the floor (Peloton).
- **Bottom:** the hips hinge back with a flat back (Coach, StrengthLog) as the free leg goes back (Peloton, Coach), until the trunk and back leg make one line about parallel to the floor (Peloton). The back foot flexed (Peloton). The hands reach down and forward (Peloton). Eyes on the floor ahead, neck neutral (Peloton, Coach).
- **Up:** the hips drive forward (Coach) and the back foot comes down beside the standing one (Peloton).

## Bar or hand path

No weight. The hands hang from the shoulders and come down with them. The hips move back over the heel as the trunk goes forward, keeping the body balanced over the standing foot.

## Tempo

2.0 s down, 0.5 s at the bottom, 1.5 s up, 0.5 s standing. Loop 4.5 s. No source gives seconds; Peloton gives a pause at the bottom for the weighted versions. **The seconds are mine.**

## Breathing cue points

Out on the way up (Coach). In on the way down (0 to 2.0 s) is mine.

## Common faults the clip avoids

- Hips opening to the side (Peloton) or rotating (Coach, StrengthLog): hips and shoulders stay within 5 degrees of level.
- Rounding the back (Coach): the trunk stays straight.
- Craning the neck (Coach): the head stays in line, eyes down.
- Bending the standing knee too far, or locking it (Peloton): it bends 8 degrees at the top and 20 at the bottom.

## On these characters

- **Which leg.** Standing on the left, the right leg going back. The camera is on the standing-leg side.
- **How low.** “About parallel” (Peloton): the trunk goes to 78 degrees from upright. **The figure is mine.**
- **Arms.** Hanging straight down from the shoulders. Peloton’s “reach forward” could also be read as arms reaching out in line with the trunk; a coach may prefer that.
- **Balance.** The hips are set so the body’s mean point (a rough stand-in for the centre of mass) stays over the middle of the standing foot; they move back 14 cm by the bottom.
- **The back foot** rests lightly beside the standing foot at the top, lifts as the hinge starts and is flexed, toes down, once the leg is up.

## Checks and what the clips measure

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

## Sources

- Peloton (The Output). Single-leg deadlift. [onepeloton.com/en-GB/blog/single-leg-deadlift](https://www.onepeloton.com/en-GB/blog/single-leg-deadlift). Read 18 December 2026.
- Coach. How to do the single-leg Romanian deadlift. [coachweb.com/leg-exercises/8130/how-to-do-the-single-leg-romanian-deadlift](https://coachweb.com/leg-exercises/8130/how-to-do-the-single-leg-romanian-deadlift). Read 18 December 2026.
- StrengthLog. Single-leg Romanian deadlift. [strengthlog.com/single-leg-romanian-deadlift](https://www.strengthlog.com/single-leg-romanian-deadlift/). Read 18 December 2026.
