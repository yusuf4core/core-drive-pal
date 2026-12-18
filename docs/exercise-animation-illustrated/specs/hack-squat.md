# Machine hack squat

Status: **blocked: rule query**. Clip id: `hack-squat`. Bodies: male and female. No final clip is rendered.
Evidence: three written how-to guides (REP Fitness, ATHLEAN-X and Healthline, read on 18 December 2026) and BarBend’s, which is mostly the barbell version. Only REP Fitness gives the sled’s angle (45 degrees). No source gives the foot plate’s angle.

## Why it is blocked

Both bodies pass 17 of 18 checks. The one that fails is mine, written for this clip: “Knees track over the feet, not caving in”, every frame, knee joints at most 2 cm inside the ankle joints. With the feet shoulder width apart, as all three sources say, and the legs nearly straight at the top, each knee lies on the line from hip joint to ankle joint, 2.0 to 2.2 cm inside the ankle. That is the shape of the legs, not the knees caving in. At the bottom the knees are 1.1 to 1.2 cm outside the ankles. I think the rule should apply at the bottom only, where caving in shows. I have not changed it: it is yours to decide.

A second problem, for the next attempt: the clip is solved as a squat square to a foot plate that is square to the rails. With the feet far enough forward for the knees to reach about a right angle (Healthline), the body reads more like a leg press than a hack squat. A real machine’s foot plate is tilted less than the rails. The next attempt should give the plate its own angle and pitch the feet to it.

## Positions

- **Start (top):** back and hips against the back pad, shoulders under the shoulder pads, hands on the handles. Feet shoulder width on the foot plate, toes turned out a little (ATHLEAN-X). Knees just short of locked (ATHLEAN-X).
- **Bottom:** the sled runs down the rails until the thighs are parallel to the plate (REP Fitness, ATHLEAN-X: at least parallel), the knees at about a right angle (Healthline). Heels stay down (all three).
- **Return:** driving through the heels back to the top (REP Fitness, ATHLEAN-X, Healthline).

## Tempo

2.5 s lowering, 0.4 s held at the bottom, 1.2 s driving up, 0.3 s at the top. REP Fitness gives a two to three second descent with no bounce; Healthline a pause at the bottom; ATHLEAN-X a slow descent.

## Breathing cue points

- In before and during the lowering (0 to 2.5 s). Healthline says to inhale before lowering; ATHLEAN-X says to brace.
- **No source gives a cue for the drive.** Out on the drive (2.9 to 4.1 s) is mine, for the coach to set.

## Common faults the clip avoids

- Heels lifting (REP Fitness, ATHLEAN-X, BarBend).
- The lower back peeling off the pad (ATHLEAN-X).
- Knees caving in (ATHLEAN-X).
- Cutting the depth short (ATHLEAN-X, Healthline).
- Feet too high on the plate (Healthline).

## On these characters

- **The machine.** A sled on two rails at 45 degrees, a back pad and two shoulder pads with handles, a foot plate square to the rails, on a floor frame. Still: `out/character-review/final/kit/hack-squat-machine-light.png`.
- **The back on the pad.** Her glutes stand further back than her upper back, so the trunk tilts 3.1 degrees back on the sled to bring both onto the pad. His needs none.
- **The head.** ATHLEAN-X says to keep the head on the pad. The back pad stops below the shoulders (above that her hair went into it), so the head is not supported.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 18 pass, female: 17 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Sled runs on its rails: hips stay on the rail line (cm off it) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 1.0, every frame |
| Back stays on the pad (cm gap, mid and upper back) | 0.4 to 0.4 | 1.3 to 1.3 | -0.8 to 2.5, every frame |
| Thighs parallel to the plate at the bottom (° past level, + is above) | 0.0 | 0.0 | -3 to 8 at bottom |
| Knees near a right angle at the bottom: knee | 100 to 100 | 100 to 100 | 80 to 115 at bottom |
| Knees not locked at the top: knee | 10 to 10 | 10 | 5 to 20 at top |
| Knees no more than a little past the toes at the bottom (cm) | -14 | -12 | -99 to 5 at bottom |
| Knees track over the feet, not caving in (cm outside the ankles) | -2.2 to 1.2 **FAIL** | -2.0 to 1.1 **FAIL** | -2 to 99, every frame |
| Heels stay on the plate (cm gap) | 0.2 to 0.3 | 0.1 to 0.2 | -0.8 to 1.0, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.4 to -0.4 | -0.8 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Lowering is slower than lifting | 2.5 s down, 1.2 s up | 2.5 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 20 | 20 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 84°/s (thigh_twist_01_l, frame 110) | 87°/s (thigh_l, frame 118) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.7 (hack_shoulder_pad_l in head, frame 25) | 0.7 (head in hack_shoulder_pad_r, frame 0) | at most 1.0 |
<!-- checks:end -->

## Sources

- REP Fitness. Quad goals: mastering the hack squat. [repfitness.com/blogs/training/hack-squat](https://repfitness.com/blogs/training/hack-squat). Read 18 December 2026.
- ATHLEAN-X (Jeff Cavaliere). Hack squats. [learn.athleanx.com/articles/legs-for-men/hack-squats](https://learn.athleanx.com/articles/legs-for-men/hack-squats). Read 18 December 2026.
- Healthline. Hack squat. [healthline.com/health/fitness-exercise/hack-squat](https://www.healthline.com/health/fitness-exercise/hack-squat). Read 18 December 2026.
- BarBend. Hack squat. [barbend.com/hack-squat](https://barbend.com/hack-squat/). Read 18 December 2026.
