# Dumbbell reverse lunge

Status: **needs coach review**. Clip id: `reverse-lunge`. Bodies: male and female.
Evidence: three written guides (Sweat, Coach and BarBend, read on 18 December 2026). BarBend’s page is the barbell version; it is used only for the step length and the trunk. StrengthLog and PureGym returned 404.

## Positions

- **Standing (start):** tall, feet about hip width, a dumbbell in each hand (Sweat) hanging by the sides.
- **Step:** the right foot takes a big step straight back (Sweat, Coach), in its own lane, hip to shoulder width from the front foot (Coach), landing on its ball.
- **Bottom:** both knees bent to about a right angle (Sweat; Coach: the front knee a little past it), the back knee just off the floor (Sweat) and in line with or behind the front heel (BarBend), the front knee over the ankle (Sweat), the trunk upright (Coach, BarBend; a slight lean allowed).
- **Return:** push through the front foot (Coach, BarBend) and step the back foot forward to standing (Sweat).

## Bar or hand path

The dumbbells hang straight down from the shoulders all the way, moving only with the body.

## Tempo

1.1 s step, 1.3 s down, 0.4 s at the bottom, 1.0 s up, 1.1 s step in, 0.5 s standing. Loop 5.4 s. Coach: lower the back knee slowly. Neither gives numbers.

## Breathing cue points

Breathe in stepping back and lowering, out driving up (Sweat, Coach).

## Common faults the clip avoids

- Too short a step (Coach): the back knee comes down in line with or behind the front heel.
- Weight on the back foot (Coach): the front foot carries the body, the back foot on its ball.
- Front knee caving (Sweat search results): the knee stays over the foot.

## On these characters

- **Built from the curtsy lunge:** the same step, landing and depth search, with the back foot in its own lane instead of crossing, and a near-upright front shin (8 degrees forward) so the knee stays over the ankle.
- **Front knee 102 to 108 degrees bent** at the bottom: a little past a right angle, which is what brings the back knee down to 14 to 15 cm (the knee joint) with the step this length. Coach asks for slightly past 90.
- **Right leg steps back only.** Sweat alternates; one side loops cleanly.
- **Smaller WebPs.** At 5.4 s this is a long loop: the opaque WebPs fit the size limit at 360 px.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Front knee bent to about a right angle at the bottom | 108 | 102 | peak 80 to 115 |
| Back knee bent to about a right angle at the bottom | 90 | 91 | peak 75 to 120 |
| Back knee just off the floor at the bottom (cm) | 7.7 | 9.7 | 1 to 12 at bottom |
| Back knee in line with or behind the front heel at the bottom (cm behind the front ankle) | 31 | 27 | -2 to 999 at bottom |
| Back foot in its own lane (cm between the ankles, side to side) | 20 | 18 | 12 to 40 at bottom |
| Front knee over the ankle at the bottom (cm, + ahead of the ankle) | 5.7 | 5.2 | -5 to 12 at bottom |
| Trunk upright, at most a slight lean | 1.0 to 6.0 | 1.2 to 6.2 | -2 to 15, every frame |
| Front knee over the foot at the bottom (° from the foot line, seen from above) | 9.5 | 8.5 | 0 to 15 at bottom |
| Front foot stays planted: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.3 to 0.3 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 3.1 to 4.4 | 1.5 to 4.0 | 0.5 to 999, every frame |
| Dumbbells clear the floor (cm) | 32 to 75 | 32 to 68 | 1.0 to 999, every frame |
| Standing tall between reps: knee | 3.0 to 3.0 | 3.0 | 0 to 8 at stand |
| Feet together again between reps (cm between the ankles, front to back) | 0.0 | 0.0 | 0 to 2 at stand |
| Lowering is slower than lifting | 1.3 s down, 1.0 s up | 1.3 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 242°/s (calf_r, frame 134) | 244°/s (calf_r, frame 134) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Sweat. Dumbbell reverse lunge. [sweat.com/exercises/dumbbell-reverse-lunge](https://sweat.com/exercises/dumbbell-reverse-lunge). Read 18 December 2026.
- Coach. How to do the reverse lunge. [coachweb.com/leg-exercises/2336/how-to-do-the-reverse-lunge](https://www.coachweb.com/leg-exercises/2336/how-to-do-the-reverse-lunge). Updated 8 February 2024, read 18 December 2026.
- BarBend. Reverse lunge. [barbend.com/reverse-lunge](https://barbend.com/reverse-lunge/). Updated 9 August 2023, read 18 December 2026.
