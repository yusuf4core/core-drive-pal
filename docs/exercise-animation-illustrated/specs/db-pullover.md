# Dumbbell pullover

Status: **needs coach review**. Clip id: `db-pullover`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym and WebMD returned 404.

## Positions

- **Top (start):** lying face up on a flat bench (BarBend), feet planted (BarBend), one dumbbell held at one end in both hands (BarBend), pressed up over the chest (BarBend) on almost straight arms (StrengthLog) with a slight bend in the elbows (both).
- **Stretch:** the dumbbell lowered behind the head (StrengthLog) until a stretch is felt in the chest and lats, as far as is comfortable (BarBend). The clip takes this to the upper arms close to in line with the trunk, 85 degrees back from straight up.
- **Return:** pulled back over the chest with the lats (BarBend).
- Throughout: the slight elbow bend does not change (both), the hips stay on the bench and the lower back is not over-arched (BarBend).

## Bar or hand path

An arc about the shoulders, from over the chest to behind the head.

## Tempo

2.0 s down, 0.4 s at the stretch, 1.4 s up, 0.4 s at the top. Loop 4.2 s. BarBend asks for slow, controlled reps; neither source gives numbers.

## Breathing cue points

Neither source gives one.

## Common faults the clip avoids

- Hips coming off the bench (BarBend): the hips stay within 1.5 cm of the pad.
- Forcing the range (BarBend): the stretch stops with the upper arms in line with the trunk.
- Bending the elbows to move the weight: the bend stays within 8 degrees.

## On these characters

- **Grip.** The goblet squat’s hold: palms on the sides of the dumbbell’s top end, fingers up it, thumbs opened so they stay out of its rim. Neither source describes the grip beyond “at one end with both hands”.
- **The dumbbell stays close to upright.** Held along the forearms, its lower end ran into the face at 55 to 60 degrees. It hangs within 3 degrees of upright until the arms are 75 degrees back, then turns 20 degrees with them; the wrists bend back to about 65 degrees at the stretch. Mapped on both bodies so it passes the face, crown and hair with at least 1.3 cm to spare.
- **Elbows 12 degrees bent** (“slight”), the same on both arms: the dumbbell sits 1.4 to 1.6 cm to one side so the two arms, which are not quite alike, bend the same.
- **Shorter pad.** The flat bench ends 6 cm past where the back of the head rests, leaving room behind the head for the dumbbell.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Elbows slightly bent | 12 to 12 | 12 to 12 | 8 to 30, every frame |
| Elbow bend stays the same | 0.0 to 0.0 | 0.0 to 0.0 | at most 8 |
| Dumbbell over the chest at the top (° upper arm from straight up, + towards the head) | -12 to -12 | -12 to -11 | -20 to 8 at top |
| Lowered behind the head to the stretch (° upper arm from straight up) | 89 to 89 | 91 to 92 | 70 to 100 at stretch |
| Upper back on the bench (cm) | -0.9 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Hips stay on the bench (cm) | -0.6 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Head on the bench (cm, hair included) | 0.4 to 0.4 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees bent, feet under them | 90 to 90 | 90 to 90 | 75 to 105, every frame |
| Hands on the top end of the dumbbell (cm gap) | -0.1 to -0.1 | -0.6 to -0.6 | -0.8 to 1.0, every frame |
| Dumbbell clears the head and trunk (cm) | 11 to 99 | 11 to 99 | 1.0 to 999, every frame |
| Dumbbell clears the bench (cm) | 35 to 99 | 38 to 99 | 1.0 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.4 s up | 2.0 s down, 1.4 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 281°/s (upperarm_twist_01_r, frame 103) | 279°/s (upperarm_twist_01_r, frame 104) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.9 (trunk in bench_pad, frame 0) | 0.6 (trunk in bench_pad, frame 62) | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. Dumbbell pullover. [strengthlog.com/dumbbell-pullover](https://www.strengthlog.com/dumbbell-pullover/). Read 18 December 2026.
- BarBend. Dumbbell pullover. [barbend.com/dumbbell-pullover](https://barbend.com/dumbbell-pullover/). Updated 26 November 2024, read 18 December 2026.
