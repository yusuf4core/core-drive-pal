# Standing cable chest fly

Status: **needs coach review**. Clip id: `cable-chest-fly`. Bodies: male and female.
Evidence: two written guides (PureGym and WebMD, read on 18 December 2026). StrengthLog and BarBend returned 404, NASM gave an empty page, Muscle & Strength refused (403) and Men’s Health could not be fetched.

## Positions

- **Open (start):** pulleys at shoulder height, a handle in each hand (PureGym), a wide staggered stance with one foot forward (PureGym; WebMD: one leg forward), hinged very slightly forward at the hips (PureGym; WebMD: trunk vertical, no arch), elbows softly bent (both), the arms out to the sides with the hands no further back than in line with the chest (PureGym).
- **Together:** the arms sweep forward in an arc until the handles meet in front of the chest (PureGym; WebMD: hands meet in the midline).
- **Return:** open slowly along the same arc (both).

## Bar or hand path

An arc about the shoulders at chest height. The elbow bend does not change.

## Tempo

1.2 s in, 0.4 s together, 1.8 s out, 0.4 s open. Loop 3.8 s. Both sources say open slowly; neither gives numbers.

## Breathing cue points

Breathe out while bringing the arms together (WebMD).

## Common faults the clip avoids

- Opening too far (PureGym): the hands stop in line with the chest.
- Arching the spine, momentum (WebMD): the trunk stays still, hinged no more than 12 degrees.
- Straightening or bending the elbows to move the weight: the elbow angle stays within 8 degrees.

## On these characters

- **New kit: a cable crossover.** Two of the existing cable towers, turned to face each other 2.5 m apart with the pulleys at shoulder height, and a single handle on each cable. The body stands between them, the towers a little behind the shoulders, so the open position pulls back on the arms.
- **Handles meet, not cross.** PureGym says meet; neither source says cross. They stop within 12 cm of each other.
- **Palms facing each other** at the end (PureGym).
- **A quarter-turn camera from the front**, so both arcs read and the hands meet in view.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 18 of 18 pass, female: 18 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Elbows softly bent | 17 to 20 | 17 to 20 | 8 to 35, every frame |
| Elbow bend stays the same | 2.7 to 2.7 | 2.5 to 2.5 | at most 8 |
| Handles meet in front of the chest (cm apart) | 4.9 | 3.9 | 0 to 12 at together |
| Handles in front of the chest, not above the shoulders or below the ribs (cm below the shoulder joints) | 8.4 to 8.4 | 8.0 | -3 to 25 at together |
| Opened only as far as the hands in line with the chest (cm, + behind the shoulder joints) | 1.8 to 1.8 | 2.1 to 2.2 | -10 to 3 at open |
| Trunk upright or hinged very slightly forward | 6.0 to 6.0 | 6.4 to 6.4 | -2 to 12, every frame |
| Trunk does not move | 0.0 | 0.0 | at most 3 |
| Staggered stance (cm, front ankle ahead of the back one) | 48 | 45 | 25 to 80 at open |
| Feet stay put: ankle and ball drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Hands closed on the handles (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Head in line with the spine (° between head and trunk) | 3.2 to 3.2 | 2.0 to 2.0 | 0 to 25, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 178°/s (upperarm_twist_01_l, frame 31) | 169°/s (upperarm_twist_01_r, frame 31) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- PureGym. Cable flyes. [puregym.com/exercises/chest/chest-fly/cable-flyes](https://www.puregym.com/exercises/chest/chest-fly/cable-flyes/). Read 18 December 2026.
- WebMD. How to do standing cable flyes. [webmd.com/fitness-exercise/how-to-do-standing-cable-flyes](https://www.webmd.com/fitness-exercise/how-to-do-standing-cable-flyes). Medically reviewed 2 September 2026, read 18 December 2026.
