# Pike push-up

Status: **needs coach review**. Clip id: `pike-push-up`. Bodies: male and female.
Evidence: four written how-to guides (NASM, Coach, PureGym and Hinge Health, read on 18 December 2026).

## Positions

- **Start (top):** an inverted V on the hands and toes (NASM, Coach, PureGym, Hinge Health): hips lifted up and back, legs straight (Coach; PureGym: arms and legs as straight as possible), back straight, not rounded (Coach), spine and head neutral (NASM). Hands slightly wider than shoulder-width (NASM). Arms straight but not locked (NASM).
- **Bottom:** the elbows bend, close to the body at about 45 degrees (NASM, Coach), and the head comes down towards the floor (NASM, Coach, PureGym), between the hands (Hinge Health), until it is just above the floor (Coach; NASM: nearly touches). A pause (PureGym), one second (Coach).
- **Up:** the arms press back to straight (all four).

## Bar or hand path

Hands and toes stay where they are. The trunk keeps its angle; the hips travel forward and down with it as the elbows bend, and the head moves down and slightly forward towards the line of the hands.

## Tempo

3.0 s down, 1.0 s at the bottom, 1.2 s up, 0.4 s at the top. Loop 5.6 s. Coach lowers for a count of five and pauses for a second; NASM and PureGym ask for control and a slow press. **I shortened the five-count to 3 seconds** to keep the clip a reasonable length; a coach may want it longer.

## Breathing cue points

**No source gives a breathing cue.** In on the way down (0 to 3.0 s) and out on the press (4.0 to 5.2 s) are mine, for the coach to set.

## Common faults the clip avoids

- Hips sagging (NASM): the hip angle stays inside 45 to 100 degrees.
- Elbows flaring wide (NASM, Coach): the elbows point back, tucked.
- Momentum or rushing the way down (NASM, Coach): the lowering is the slow half.
- A rounded back (Coach): the trunk is kept straight.
- Locking the elbows at the top (NASM): the arms stop 5 degrees short of straight.

## On these characters

- **How high the hips.** No source gives an angle. The clip sets 60 degrees between the trunk and the legs at the hips, with the arms straight along the line of the trunk to the floor. Coach: the higher the hips, the harder it is. **The angle is mine.**
- **How low.** The head stops 3 cm above the floor; the elbows reach about 95 degrees.
- **Hands.** 1.25 times the shoulder width. Her right arm is a little longer than her left, so her right hand sits a little wider, to give both arms the same bend at the top.
- **Feet.** Together, on the toes, heels up.
- **Mat.** The same mat as the push-ups.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Inverted V: hips high (° between trunk and legs at the hips) | 60 to 78 | 60 to 77 | 45 to 100, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 10, every frame |
| Arms straight but not locked at the top: elbow | 5.0 to 5.0 | 5.0 to 5.0 | 3 to 15 at top |
| Elbows bend to a right angle or so at the bottom | 95 to 95 | 94 to 94 | 75 to 130 at bottom |
| Head just above the floor at the bottom (cm) | 3.0 | 3.0 | 1 to 6 at bottom |
| Head never touches the floor (cm) | 3.0 to 14 | 3.0 to 13 | 1 to 999, every frame |
| Head comes down between the hands (cm from the middle) | 0.3 | 0.1 | 0 to 8 at bottom |
| Head level with the hands at the bottom (cm, + towards the feet) | 6.2 | 6.7 | -12 to 12 at bottom |
| Elbows tucked, not flared (° the upper arm turns out from straight back) | 30 to 34 | 30 to 36 | 0 to 50 at bottom |
| Hands a little wider than the shoulders (hand width / shoulder width) | 1.3 to 1.3 | 1.3 to 1.3 | 1.05 to 1.5, every frame |
| Hands stay put: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on the floor (cm, lowest point of the hands) | 0.0 to 0.0 | -0.0 to 0.2 | -0.6 to 0.5, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Toes on the floor (cm, lowest point of the feet) | 0.0 to 0.0 | -0.1 to -0.1 | -0.6 to 0.5, every frame |
| Trunk clear of the floor (cm) | 26 to 35 | 27 to 33 | 5 to 999, every frame |
| Head in line with the trunk (° between head and trunk) | 0.5 to 0.6 | 1.5 to 1.6 | 0 to 25, every frame |
| Lowering is slower than lifting | 3.0 s down, 1.2 s up | 3.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 107°/s (upperarm_twist_01_l, frame 142) | 106°/s (upperarm_twist_01_l, frame 142) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- NASM. Pike push-up. [nasm.org/resource-center/exercise-library/pike-push-up](https://www.nasm.org/resource-center/exercise-library/pike-push-up). Read 18 December 2026.
- Coach. How to do a pike push-up. [coachweb.com/fitness/shoulder-exercises/pike-push-up](https://www.coachweb.com/fitness/shoulder-exercises/pike-push-up). Read 18 December 2026.
- PureGym. Pike push ups. [puregym.com/exercises/chest/press-up/pike-push-ups](https://puregym.com/exercises/chest/press-up/pike-push-ups). Read 18 December 2026.
- Hinge Health. How to do a pike push-up. [hingehealth.com/gb/en/resources/articles/pike-push-up](https://www.hingehealth.com/gb/en/resources/articles/pike-push-up/). Read 18 December 2026.
