# Lying leg curl

Status: **needs coach review**. Clip id: `lying-leg-curl`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym returned 404.

## Positions

- **Bottom (start):** face down on the machine’s pad, the knees just off its end and in line with the machine’s pivot (StrengthLog), the roller on the backs of the lower shins, just above the Achilles (BarBend), set so the legs are straight against it (BarBend), hands on the handles (BarBend).
- **Top:** the heels curled up until the shins are past a right angle to the thighs (BarBend: at least 90 degrees; StrengthLog: as far as possible). The clip goes to 105 degrees.
- **Return:** lower slowly to straight legs (both).
- Throughout: the hips pressed into the pad (BarBend).

## Bar or hand path

The roller swings about the knees with the shins.

## Tempo

1.2 s up, 0.4 s at the top, 1.8 s down, 0.3 s at the bottom. Loop 3.7 s. Both sources ask for slow lowering; neither gives numbers.

## Breathing cue points

Neither source gives one.

## Common faults the clip avoids

- Hips lifting off the pad (BarBend): the hips stay within 1.5 cm of it and do not move.
- Rushing (BarBend): the lowering takes longer than the lift.
- Knees out of line with the pivot (StrengthLog): within 3 cm all the way.

## On these characters

- **New kit: a lying leg curl machine.** A flat pad from the shoulders to just short of the knees on two posts, a lever on each side pivoting in line with the knees, the roller between the levers, and a handle under each front corner of the pad, in the flat style. Neither source says whether the pad is flat or angled at the hips: it is drawn flat.
- **Resting on the pad:** the lean that levels the chest with the belly and thighs, then the height that rests the lowest of them 4 mm in.
- **Roller fitted** to the backs of the shins on each body: about 2 mm off the skin all the way.
- **Head down past the pad’s end**, the neck bent 10 degrees, looking at the floor. Neither source gives the head.
- **Feet** keep their standing angle to the shins.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 15 of 15 pass, female: 15 of 15 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Legs straight at the bottom (knee) | 1.8 | 1.9 | 0 to 12 at bottom |
| Curled past a right angle at the top (knee) | 105 | 105 to 105 | 90 to 130 at top |
| Knees in line with the machine's pivot (cm) | 0.0 to 0.6 | 0.0 to 0.6 | 0 to 3, every frame |
| Hips pressed into the pad (cm) | -0.1 to -0.0 | 0.5 to 0.5 | -1.5 to 1.0, every frame |
| Chest on the pad (cm) | -0.4 to -0.4 | -0.4 to -0.4 | -1.5 to 1.0, every frame |
| Hips stay put (cm) | 0.0 | 0.0 | at most 1.0 |
| Roller on the backs of the shins (cm gap) | -0.3 to 0.7 | -0.2 to 0.6 | -0.6 to 1.0, every frame |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 37 | 39 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 241°/s (calf_r, frame 21) | 228°/s (calf_l, frame 21) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.5 (trunk in curl_pad, frame 103) | 0.5 (trunk in curl_pad, frame 23) | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Lying leg curl. [strengthlog.com/lying-leg-curl](https://www.strengthlog.com/lying-leg-curl/). Read 18 December 2026.
- BarBend. Lying leg curl. [barbend.com/lying-leg-curl](https://barbend.com/lying-leg-curl/). Updated 21 November 2024, read 18 December 2026.
