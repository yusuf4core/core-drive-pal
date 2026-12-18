# Seated leg curl

Status: **needs coach review**. Clip id: `leg-curl`. Bodies: male and female.
Evidence: three written guides (StrengthLog, NASM and REP Fitness, read on 18 December 2026). BarBend and PureGym
returned 404.

## Positions

- **Start:** seated, back pressed against the back pad (all), the knees in line with the machine’s pivot (StrengthLog, REP), the lower pad on the backs of the legs just above the ankles (NASM, REP), the thigh pad pressed down on the thighs (REP), hands on the handles (NASM, REP). The legs almost straight: NASM says stop just short of full extension. The clip starts at 15 degrees.
- **Curled:** the heels down and back until the knees are at about a right angle (REP; StrengthLog: as far as possible). The clip goes to 95 degrees.
- **Return:** with control (all).
- Throughout: the hips stay put (NASM, REP).

## Bar or hand path

The lower pad swings about the knees with the shins. The hands stay on the handles.

## Tempo

1.2 s curl, 0.4 s held, 1.8 s back, 0.3 s at the start. Loop 3.7 s. No source gives counts; NASM lists rushing either phase as a fault.

## Breathing cue points

No source gives one.

## Common faults the clip avoids

- Hips shifting (NASM): the hips do not move.
- Back rounding off the pad (REP): the back stays against it.
- Uncontrolled return (NASM): the return takes longer than the curl.

## On these characters

- **Same machine as the seated leg extension,** with a thigh pad on a bar across the tops of the thighs just behind the knees, and the lower pad behind the legs. The seat stops 16 cm short of the knees so the curled calves clear it.
- **Pads fitted** on each body: lower pad within 0.4 cm of the legs, thigh pad pressed on.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 16 of 16 pass, female: 16 of 16 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Legs almost straight at the start, not fully (knee) | 15 to 15 | 15 to 15 | 5 to 25 at straight |
| Curled to about a right angle (knee) | 95 to 95 | 95 to 95 | 85 to 110 at curled |
| Knees in line with the machine's pivot (cm) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 3, every frame |
| Back against the pad (cm gap) | -0.4 to -0.4 | -0.4 to -0.4 | -1.0 to 1.0, every frame |
| Thigh pad pressed on the thighs (cm gap) | -0.6 to -0.4 | -0.4 to -0.3 | -1.0 to 1.0, every frame |
| Hips stay put (cm) | 0.0 | 0.0 | at most 0.5 |
| Pad on the backs of the legs above the ankles (cm gap) | 0.0 to 0.4 | 0.1 to 0.3 | -0.6 to 1.0, every frame |
| Feet clear of the floor (cm) | 11 to 46 | 11 to 42 | 1.0 to 999, every frame |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 11 | 11 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 125°/s (calf_l, frame 27) | 125°/s (ball_l, frame 28) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.8 (thigh_pad in leg, frame 0) | 0.7 (thigh_pad in leg, frame 18) | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Seated leg curl. [strengthlog.com/seated-leg-curl](https://www.strengthlog.com/seated-leg-curl/). Read 18 December 2026.
- NASM. Seated leg curl. [nasm.org/resource-center/exercise-library/seated-leg-curl](https://www.nasm.org/resource-center/exercise-library/seated-leg-curl). Read 18 December 2026.
- REP Fitness. Seated leg curls. [repfitness.com/blogs/training/seated-leg-curls](https://repfitness.com/blogs/training/seated-leg-curls). Updated 3 September 2026, read 18 December 2026.
