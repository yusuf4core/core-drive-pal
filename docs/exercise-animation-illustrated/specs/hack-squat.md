# Machine hack squat

## Sources
- [Hack squat, Healthline (medically reviewed by Daniel Bubnis, MS, NASM-CPT)](https://www.healthline.com/health/fitness-exercise/hack-squat): shoulders and back against the pads, feet shoulder width and not too high on the plate, lower until the knees reach 90 degrees, push through the back of the feet to stand; quads main target, with glutes and hamstrings.
- [Hack squat exercise, Topend Sports](https://www.topendsports.com/fitness/technique/squats-hack.htm): back and shoulders pressed to the pad throughout, feet shoulder width with toes slightly out, lower until the thighs are about parallel to the platform, knees in line with the toes, do not lock the knees at the top; faults are back rounding or arching, knees out of line, locking out.
- [Hack squat, Breaking Muscle (Lee Boyce, strength coach)](https://breakingmuscle.com/hack-squat/): feet about hip width in the middle of the platform, heels flat through the whole range, chest proud, hips in contact with the pad, lower until the thigh is about 90 degrees to the hip if pain-free, knees track with the feet, stop just short of full lockout; faults are shallow reps, heels lifting, slouching.

NASM, ACE and ExRx pages for the machine hack squat were not available (NASM 404, ExRx 403), and the one hack squat study found (Clark et al. 2019, trunk muscle activation in back and hack squats) could not be opened. This file rests on coaching sources only.

## Where sources disagree
- Foot width: hip width (Breaking Muscle) versus shoulder width (Healthline, Topend). Chosen: about shoulder width, toes slightly out, feet mid-platform.
- Depth: knees 90 (Healthline), thighs parallel to the platform (Topend). These are close on most machines. Chosen: knee about 90 or a little deeper (inside 60 to 100).
- Top: Healthline returns to standing; Topend and Breaking Muscle stop short of lockout. Chosen: knees nearly straight but soft (165 to 180).

## Start position
Standing on the platform with the back, hips and shoulders against the sled pads, shoulders under the shoulder pads, hands on the handles. Feet about shoulder width in the middle of the platform, toes slightly out. Knees and hips nearly straight (165 to 180), soft knees. Trunk reclined along the sled's back pad, neutral spine, head back on or in line with the pad.

## End position
Knees bent to about 90 or slightly deeper, thighs about parallel to the foot platform, knees pushed out in line with the toes, heels flat. Back, hips and shoulders still on the pads (no tail tucking off the pad), neutral spine, head in line.

## Camera
Side view, azimuth 90, elevation 5. Depth, the knee angle, the heels staying down and the back staying on the pad are all visible only from the side. A pure side view also shows the sled angle.

## Common faults
- Heels lifting off the platform.
- Shallow reps (knee well over 100).
- Hips or low back peeling off the pad, tail tucking at the bottom.
- Knees caving inward.
- Knees snapped into hard lockout at the top.
- Feet placed far too high or too low on the platform.

## Primary muscles
quadriceps, glutes.

## Confidence
Low to medium. Depth and stance are consistent across sources; the trunk angle depends on the machine's sled angle, which no source gives.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "whole": ["hack_base", "hack_post", "hack_rail"], "why": "Shows depth, knee angle, heels down, back on the pad and the sled angle."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 65, "elevation": 10, "why": "Both thighs, both hands on the handles and the back on the pad show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["quadriceps", "glutes"],
  "start": {"knee": [165, 180], "hip": [150, 180], "trunk": [-50, -25], "spine": "neutral", "advisory": ["trunk", "hip", "knee"]},
  "end": {"knee": [60, 110], "hip": [55, 100], "trunk": [-50, -25], "spine": "neutral", "advisory": ["hip", "trunk", "knee"]},
  "confidence": "low",
  "coach_to_check": ["trunk [-50, -25]: the back lies on the sled, whose angle (often about 45 degrees from the floor) is not sourced", "end hip [55, 100]: not sourced, derived from knee about 90 with the trunk on the pad", "start knee and hip from 165: sources prefer not locking out, unlike the house rule of 170"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 33, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"},
  "frame_warnings": ["Knees near a right angle at the bottom"],
  "frame_dropped": ["Knees no more than a little past the toes"],
  "coach_review_dec22": {"date": "22 December 2026", "file": "4Core_Exercise_Correction_Review_22_December_2026.pdf", "page": 14, "verdict": "VERIFY / FIX", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 33, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Knee tracking judged only in the bent phase, as in a squat, from the front.
- Top hip about 160 to 180, near-straight knees 165 to 180 without forced lockout.
- Sled and foot platform set so the pelvis and back are supported and the heels planted.
- Sled trunk -50 to -25 and bottom hip 55 to 100 depend on the machine.
- A stable footplate and real sled rails and stops; depth limited by pelvic contact.

View asked for, after launch (Yusuf, 21 December 2026): front view for knee tracking.

## Third-pass review, 22 December 2026 (page 14 and page 29, VERIFY / FIX)

From `4Core_Exercise_Correction_Review_22_December_2026.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings.

- Top hip 150 to 180 and bottom knee 60 to 110 are warnings; no forced lockout or deep squat.
- Knees track the feet while bent; full foot contact on the plate; back and head on the pad.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Hack squat (Healthline), Hack squat (Breaking Muscle), and the coach's note of 22 December
Issues: none
Notes: Coach's points met: no stray vertical line, feet flat on the plate, hips and back supported, thighs about parallel to the platform at the bottom. Knee tracking from the front cannot be checked in this side view.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **blocked: rule query**. Clip id: `hack-squat`. Bodies: male and female. No final clip is rendered.
Evidence: three written how-to guides (REP Fitness, ATHLEAN-X and Healthline, read on 18 December 2026) and BarBend’s, which is mostly the barbell version. Only REP Fitness gives the sled’s angle (45 degrees). No source gives the foot plate’s angle.

### Why it is blocked

Both bodies pass 17 of 18 checks. The one that fails is mine, written for this clip: “Knees track over the feet, not caving in”, every frame, knee joints at most 2 cm inside the ankle joints. With the feet shoulder width apart, as all three sources say, and the legs nearly straight at the top, each knee lies on the line from hip joint to ankle joint, 2.0 to 2.2 cm inside the ankle. That is the shape of the legs, not the knees caving in. At the bottom the knees are 1.1 to 1.2 cm outside the ankles. I think the rule should apply at the bottom only, where caving in shows. I have not changed it: it is yours to decide.

A second problem, for the next attempt: the clip is solved as a squat square to a foot plate that is square to the rails. With the feet far enough forward for the knees to reach about a right angle (Healthline), the body reads more like a leg press than a hack squat. A real machine’s foot plate is tilted less than the rails. The next attempt should give the plate its own angle and pitch the feet to it.

### Positions

- **Start (top):** back and hips against the back pad, shoulders under the shoulder pads, hands on the handles. Feet shoulder width on the foot plate, toes turned out a little (ATHLEAN-X). Knees just short of locked (ATHLEAN-X).
- **Bottom:** the sled runs down the rails until the thighs are parallel to the plate (REP Fitness, ATHLEAN-X: at least parallel), the knees at about a right angle (Healthline). Heels stay down (all three).
- **Return:** driving through the heels back to the top (REP Fitness, ATHLEAN-X, Healthline).

### Tempo

2.5 s lowering, 0.4 s held at the bottom, 1.2 s driving up, 0.3 s at the top. REP Fitness gives a two to three second descent with no bounce; Healthline a pause at the bottom; ATHLEAN-X a slow descent.

### Breathing cue points

- In before and during the lowering (0 to 2.5 s). Healthline says to inhale before lowering; ATHLEAN-X says to brace.
- **No source gives a cue for the drive.** Out on the drive (2.9 to 4.1 s) is mine, for the coach to set.

### Common faults the clip avoids

- Heels lifting (REP Fitness, ATHLEAN-X, BarBend).
- The lower back peeling off the pad (ATHLEAN-X).
- Knees caving in (ATHLEAN-X).
- Cutting the depth short (ATHLEAN-X, Healthline).
- Feet too high on the plate (Healthline).

### On these characters

- **The machine.** A sled on two rails at 45 degrees, a back pad and two shoulder pads with handles, a foot plate square to the rails, on a floor frame. Still: `out/character-review/final/kit/hack-squat-machine-light.png`.
- **The back on the pad.** Her glutes stand further back than her upper back, so the trunk tilts 3.1 degrees back on the sled to bring both onto the pad. His needs none.
- **The head.** ATHLEAN-X says to keep the head on the pad. The back pad stops below the shoulders (above that her hair went into it), so the head is not supported.

### Checks and what the clips measure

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

### Sources

- REP Fitness. Quad goals: mastering the hack squat. [repfitness.com/blogs/training/hack-squat](https://repfitness.com/blogs/training/hack-squat). Read 18 December 2026.
- ATHLEAN-X (Jeff Cavaliere). Hack squats. [learn.athleanx.com/articles/legs-for-men/hack-squats](https://learn.athleanx.com/articles/legs-for-men/hack-squats). Read 18 December 2026.
- Healthline. Hack squat. [healthline.com/health/fitness-exercise/hack-squat](https://www.healthline.com/health/fitness-exercise/hack-squat). Read 18 December 2026.
- BarBend. Hack squat. [barbend.com/hack-squat](https://barbend.com/hack-squat/). Read 18 December 2026.
