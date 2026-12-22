# Overhead press (barbell, standing)

## Sources
- [Standing Shoulder Press, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/71/standing-shoulder-press): rack at shoulder height, hands about shoulder width, bar resting across the front of the shoulders with elbows pointing forward, step back with a straight tall back, press straight overhead, lower to the shoulders.
- [What is the overhead press, Human Kinetics excerpt from Foundational Strength (J. Flagg)](https://us.humankinetics.com/blogs/excerpt/what-is-the-overhead-press): the bar starts just over the collarbones directly over the midfoot and must travel in a perfectly vertical line; the lifter moves the head around the bar rather than the bar around the face; forward drift near the forehead is the usual failure.
- [Exercise Technique module 3.0 to 3.3 (TSAC), NSCA](https://www.nsca.com/contentassets/24f7e187e9aa4a588439c9612231c7fd/tsac-module-3.0--3.3.pdf): shoulder press: grip slightly wider than shoulder width, neutral spine; errors: hands, elbows and shoulders not in one vertical plane, low back arching, head out of neutral. Primary muscles: anterior and medial deltoids, trapezius, serratus anterior, triceps.
- [Resistance training for the older adult: progressions to achieve an overhead press, NSCA Personal Training Quarterly 8.4](https://www.nsca.com/contentassets/308466ea629044a3833935c8a3d5d78d/ptq-8.4.2-resistance-training-for-the-older-adult-progressions-to-achieve-an-overhead-press.pdf): the finished overhead position is the arm vertical with the biceps beside the ear.
- [Overhead Press: Muscles Worked and Proper Form, StrengthLog](https://www.strengthlog.com/overhead-press/): feet about hip width, grip slightly wider than shoulders, bar unracked onto the front delts, press to straight arms, a slight backward lean is normal, no leg drive; primary front delts, secondary triceps and lateral delts.

## Where sources disagree
- Grip: about shoulder width (ACE) versus slightly wider (NSCA, StrengthLog). Chosen: just outside shoulder width, forearms vertical.
- Trunk: ACE and NSCA want a straight tall back and warn against arching; StrengthLog accepts a slight backward lean. Chosen: start within a few degrees of vertical, allowing a small lean back to clear the face (to -7), lockout back to vertical.

## Start position
- Standing tall, feet hip width, knees and hips straight (170 to 180), glutes and abdominals braced, neutral spine.
- Bar resting on the front delts / just above the collarbones, over the midfoot. Forearms vertical, elbows slightly in front of the bar, wrists stacked over elbows.
- Head neutral, chin slightly drawn back so the bar can pass the face.

## End position
- Arms locked out vertically overhead, biceps beside the ears, bar over the back of the head / middle of the foot, shoulders shrugged up slightly to support the bar.
- Head pushed "through the window" back to neutral, trunk vertical, knees and hips straight.
- Bar path is a straight vertical line from start to finish.

## Middle position (if needed)
Not needed.

## Camera
Third-pass review, 22 December 2026: now front three-quarter, azimuth 35, elevation 4. The bar on the front of the shoulders, both hands, the wrists over the elbows and the front deltoids show past the smaller plates. The text below is the earlier choice.

Side view, azimuth 90, elevation 5: shows the vertical bar path over the midfoot, trunk lean, forearm angle and full lockout with the arm by the ear.

## Common faults
- Leaning back or over-arching the lower back; bending the knees to drive (push press).
- Bar drifting forward of the face or finishing in front of the head.
- Elbows flared behind the bar at the start; bent wrists; unlocked elbows at the top.
- Head jutting forward or tipped back at lockout.

## Primary muscles
anterior deltoid, lateral deltoid, triceps

## Confidence
Medium to high. Lockout and bar path are well sourced; start elbow and shoulder angles are geometric estimates (coach to check).

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 35, "elevation": 4, "whole": ["plate"], "why": "The bar on the front of the shoulders, both hands, the wrists over the elbows and the front deltoids show past the smaller plates."},
  "symmetric": true,
  "middle": false,
  "muscles": ["anterior deltoid", "lateral deltoid", "triceps"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-7, 3], "elbow": [20, 80], "shoulder": [20, 60], "spine": "neutral", "load_fwd_cm": [-3, 8], "advisory": ["elbow"]},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [168, 180], "shoulder": [160, 180], "spine": "neutral", "load_fwd_cm": [-5, 5]},
  "confidence": "medium",
  "coach_to_check": ["start elbow 35 to 75", "start shoulder 20 to 60", "start trunk lean back to -7"],
  "frame_warnings": ["Hands just outside the shoulders"],
  "coach_review_dec22": {"date": "22 December 2026", "file": "4Core_Exercise_Correction_Review_22_December_2026.pdf", "page": 27, "verdict": "VERIFY / FIX", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Third-pass review, 22 December 2026 (page 27 and page 29, VERIFY / FIX)

From `4Core_Exercise_Correction_Review_22_December_2026.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings.

- Grip slightly outside the actual shoulders, wrists over elbows from the front; no 1.5 times cap.
- Bar rests near the collarbone and front delts; no leg drive or excess arch; full equipment in frame.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-21, against Human Kinetics "What is the overhead press" and StrengthLog "Overhead Press: Muscles Worked and Proper Form"
Issues:
- Both, end: the top of the plates is cut off by the frame; zoom out or lower the camera so the whole bar and plates show
- Both, start: in a pure side view the plates cover the head, hands and elbows, so the rack position (bar on the front delts, elbows forward) cannot be seen; turn the camera to a three-quarter front view or show the bar without full-size plates (ACE "Standing Shoulder Press"; StrengthLog)
- Both, start and end: the front delts barely show any purple; most of the tint is behind the head (StrengthLog: front delts primary)
Notes: Form is right where it can be seen: tall stance with feet about hip width, bar at collarbone height over the midfoot at the start, arms vertical beside the ears and the head through at lockout, bar path vertical over the midfoot, no excess back lean or leg drive.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `overhead-press`. Bodies: male and female.
Evidence: written guidance (NSCA). Saeterbakken 2013 compares standing and seated, barbell and dumbbell presses, and gives no joint angles.
Builds on the 2D spec `docs/exercise-animation-pilot/specs/overhead-press.md`.

### Positions

- **Start:** standing, bar resting on the front of the shoulders just under the chin, hands just outside the shoulders, forearms upright, elbows a little in front of the bar.
- **Press:** the head moves back a little to let the bar pass the face, then comes through as the bar clears the forehead.
- **Top:** arms straight, bar over the shoulder joints and the midfoot, trunk upright.
- **Lower:** the same path back to the shoulders. Knees stay straight throughout: no leg drive.

### Bar or hand path

Close to vertical over the midfoot. It starts 11 cm in front of the shoulder joints and finishes over them.

### Tempo

1.2 s up, 0.4 s at the top, 1.6 s down, 0.4 s at the shoulders. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- In at the shoulders before the press.
- Out as the bar passes the forehead (about 0.6 s).
- In on the way down.

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Leaning back to turn it into an incline press.
- Pressing the bar forward around the face.
- Bending the knees to start the bar.
- Stopping short of straight arms.

### On these characters

The trunk leans back up to 9° while the bar passes the face. The rule allows 10°. On a real lifter with longer upper arms the lean would be smaller. Ask the coach whether 9° reads as too much.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar stays over the midfoot (cm, + is forward) | -1.4 to 3.4 | -1.0 to 5.9 | -6 to 7, every frame |
| Bar starts in front of the shoulder joints (cm) | 11 | 11 | 3 to 12 at rack |
| Bar rests on the front of the shoulders (cm gap) | 1.6 | 1.6 | 0 to 3 at rack |
| Lockout over the shoulder joints (cm) | -1.6 | -1.7 | -5 to 5 at top |
| Elbows at lockout | 4.5 to 4.5 | 4.5 to 4.5 | 0 to 10 at top |
| Forearms upright in the rack position (° from vertical) | 4.8 to 7.3 | 6.1 to 7.0 | 0 to 20 at rack |
| Bar clears the head (cm) | 2.1 to 32 | 1.2 to 27 | 0.5 to 999, every frame |
| Trunk: a small lean back at most | -9.0 to -0.4 | -8.7 to 0.0 | -10 to 3, every frame |
| No leg drive: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 5, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Hands just outside the shoulders (grip width / shoulder width) | 1.2 to 1.2 | 1.2 to 1.2 | 1.05 to 1.5, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.2 s up | 1.6 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 264°/s (upperarm_twist_01_l, frame 22) | 264°/s (lowerarm_r, frame 4) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, standing shoulder press. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
- Saeterbakken AH, Fimland MS. Effects of body position and loading modality on muscle activity and strength in shoulder presses. *J Strength Cond Res* 2013;27(7):1824-1831. [PubMed](https://pubmed.ncbi.nlm.nih.gov/23096062/), doi:[10.1519/JSC.0b013e318276b873](https://doi.org/10.1519/JSC.0b013e318276b873)
