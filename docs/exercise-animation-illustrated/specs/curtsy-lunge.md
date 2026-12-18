# Dumbbell curtsy lunge

Status: **needs coach review**. Clip id: `curtsy-lunge`. Bodies: male and female.
Evidence: three written guides (StrengthLog, BarBend and Sweat, read on 18 December 2026). Coach returned 404.

## Positions

- **Start:** standing tall, feet about hip width, one dumbbell held upright against the chest in both hands (BarBend’s goblet hold).
- **Step:** the right foot steps back and across, landing behind the left leg, single file or slightly past it (BarBend; StrengthLog: diagonally behind; Sweat: behind and outside the line of the front leg). It lands on the ball, heel up.
- **Bottom:** both knees bent, the back knee just off the floor (StrengthLog: nearly touches; Sweat: just off the floor), the trunk upright (StrengthLog), the front knee in line with the toes (StrengthLog, Sweat), the front foot flat.
- **Return:** push up through the front foot (StrengthLog) and step the back foot forward to the start (Sweat, BarBend).

## Bar or hand path

The dumbbell stays on the chest, moving only with the trunk.

## Tempo

1.1 s step back, 1.3 s down, 0.4 s at the bottom (BarBend’s warm-up version pauses there), 1.0 s up, 1.1 s step in, 0.5 s standing. Loop 5.4 s. The sources give no numbers.

## Breathing cue points

In stepping back and lowering, out standing up (Sweat).

## Common faults the clip avoids

- Overstepping (BarBend): the back foot lands only about 4 cm past the line of the front foot.
- Too much twist (BarBend’s over-curtsy): the hips stay facing forward.
- Leaning forward: the trunk stays within 15 degrees of upright.

## On these characters

- **Front knee deeper than 90.** BarBend and Sweat say about 90 degrees at the front knee. On these bodies a 90 degree front knee leaves the back knee about 28 cm off the floor, so the clip bends the front knee further (about 118 to 124 degrees), until the back knee is just off the floor as StrengthLog and Sweat describe. The forward lunge measures 117 degrees from Comfort 2015 for the same reason. Coach to confirm which matters more.
- **One side.** The right leg steps back each rep. BarBend allows either one side at a time or alternating.
- **Camera.** Nearly from the front, so the crossing reads: from the side the curtsy looks like a reverse lunge.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 18 of 18 pass, female: 18 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Front knee well bent at the bottom | 124 | 118 | peak 100 to 130 |
| Back knee just off the floor at the bottom (cm) | 8.4 | 9.9 | 1 to 12 at bottom |
| Back foot behind the front foot at the bottom (cm, ball to front ankle) | 70 | 62 | 40 to 999 at bottom |
| Back foot crosses behind: single file or slightly past (cm past the front ankle) | 3.9 | 3.5 | -3 to 15 at bottom |
| Trunk upright | 1.0 to 6.0 | 1.2 to 6.2 | -2 to 15, every frame |
| Front knee over the foot at the bottom (° from the foot line, seen from above) | 3.3 | 2.9 | 0 to 15 at bottom |
| Front foot stays planted: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Hands closed on the dumbbell (cm gap) | -0.1 to -0.1 | -0.0 to -0.0 | -0.8 to 1.0, every frame |
| Dumbbell clears the body (cm) | 1.4 to 1.4 | 1.4 to 1.4 | 0.5 to 999, every frame |
| Standing tall between reps: knee | 3.0 to 3.0 | 3.0 | 0 to 8 at stand |
| Feet together again between reps (cm between the ankles, front to back) | 0.0 | 0.0 | 0 to 2 at stand |
| Lowering is slower than lifting | 1.3 s down, 1.0 s up | 1.3 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 237°/s (calf_r, frame 134) | 241°/s (calf_r, frame 134) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0.7 (forearm in trunk, frame 11) | 0.9 (forearm in trunk, frame 0) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Curtsy lunge. [strengthlog.com/curtsy-lunge](https://www.strengthlog.com/curtsy-lunge/). Read 18 December 2026.
- BarBend. Curtsy lunge. [barbend.com/curtsy-lunge](https://barbend.com/curtsy-lunge/). Read 18 December 2026.
- Sweat. Curtsy lunge. [sweat.com/exercises/curtsy-lunge](https://sweat.com/exercises/curtsy-lunge). Read 18 December 2026.
