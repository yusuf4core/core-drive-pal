# Single-leg dumbbell RDL

Status: **needs coach review**. Clip id: `single-leg-rdl`. Bodies: male and female.
Evidence: two written guides for the dumbbell version (Legion and Sweat, read on 18 December 2026), and the sources for the bodyweight clip (`specs/bw-single-leg-rdl.md`: Peloton, Coach and StrengthLog), whose positions it keeps. PureGym and one Coach link returned 404, and the ACE page given was a different exercise.

## Positions

- **Start:** standing on the left leg, a dumbbell in the right hand, opposite the standing leg (Legion, Sweat). Legion also allows the same side, and one in each hand.
- **Bottom:** the hips hinge back with a soft standing knee (Legion: a slight bend throughout; Sweat: a soft bend, push the hips back, not a knee bend). The back leg goes straight back behind (Legion, Sweat), in line with the trunk; the trunk about parallel to the floor, as far as a deep hamstring stretch allows without the back rounding (Legion). Back flat, hips square to the floor (Legion, Sweat).
- **Up:** back to standing, the right foot down beside the left.

## Bar or hand path

The dumbbell is lowered straight towards the floor (Legion) and hangs below the right shoulder. Early in the hinge the arm reaches a little forward (up to 16 cm for her, none for him) so the free thigh can swing back past the dumbbell.

## Tempo

2.0 s down, 0.5 s at the bottom, 1.5 s up, 0.5 s standing. Loop 4.5 s, as the bodyweight clip. Neither dumbbell source gives numbers.

## Breathing cue points

Neither source gives one.

## Common faults the clip avoids

- Opening the hip on the lifted side (Legion, Sweat): hips stay square within 5 degrees.
- A rounded back (Legion): the trunk and back leg stay in one line.
- Putting the back foot down (Legion: that makes it a B-stance RDL): it stays off the floor through the hinge.

## On these characters

- **The dumbbell** is held with a neutral grip, palm in, the handle front to back. Held across the body, its inner end runs into the thighs. The hand hangs about 27 to 30 cm out from the middle, a little wide of the thigh, so the weight clears it by 2 cm.
- **Sweat** says to slide the weight close to the standing leg. Here it hangs below the right shoulder instead, as Legion says: the free leg would otherwise have to pass through it.
- **Camera** on the dumbbell side, so the weight is in view throughout.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Trunk about parallel to the floor at the bottom (° from upright) | 78 | 78 | 65 to 90 at bottom |
| Trunk and back leg in one line at the bottom (° off straight) | 0.0 | 0.0 | 0 to 15 at bottom |
| Back leg about parallel to the floor at the bottom (° below level) | 12 | 12 | -10 to 20 at bottom |
| Back foot off the floor during the hinge (cm) | 52 | 38 | 10 to 999 at bottom |
| Standing knee soft, not locked and not squatting: knee | 8.0 to 20 | 8.0 to 20 | 5 to 30, every frame |
| Hips square to the floor, not opening (° the hip line tilts) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 5, every frame |
| Shoulders square to the floor (° the shoulder line tilts) | 0.1 to 1.2 | 0.0 to 1.0 | 0 to 5, every frame |
| Balanced over the standing foot (cm, body's mean point from the middle of the foot) | -0.2 to 0.5 | -1.1 to 1.1 | -5 to 5, every frame |
| Standing foot planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Head in line with the trunk, eyes down (° between them) | 0.3 to 23 | 0.2 to 22 | 0 to 25, every frame |
| Hand closed on the dumbbell (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbell clear of the legs and body (cm) | 2.1 to 40 | 1.4 to 35 | 1.0 to 999, every frame |
| Dumbbell clear of the floor (cm) | 37 to 77 | 22 to 73 | 3.0 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.5 s up | 2.0 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.4 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 322°/s (thigh_twist_01_r, frame 103) | 321°/s (thigh_twist_01_r, frame 102) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0.1 (hand in leg, frame 18) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Legion Athletics. Single-leg RDL. [legionathletics.com/single-leg-rdl](https://legionathletics.com/single-leg-rdl/). Read 18 December 2026.
- Sweat. Single-leg Romanian deadlift. [sweat.com/exercises/single-leg-romanian-deadlift](https://sweat.com/exercises/single-leg-romanian-deadlift.md). Read 18 December 2026.
- StrengthLog. Single-leg Romanian deadlift. [strengthlog.com/single-leg-romanian-deadlift](https://www.strengthlog.com/single-leg-romanian-deadlift/). Read 18 December 2026.
