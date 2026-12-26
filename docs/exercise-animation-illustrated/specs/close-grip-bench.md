# Close-grip barbell bench press

## Sources
- [Close Grip Bench Press, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/close-grip-bench-press): hands slightly narrower than shoulder-width (about 25 to 38 cm apart), not so narrow that wrists and shoulders are stressed; feet flat; back on the bench, neutral spine; lower to just above or lightly onto the chest; extend without slamming into lockout; faults: bar drifting away from the body, shoulders behind the bar; triceps primary with pectoralis major, anterior deltoid secondary.
- [Grip width and bench press EMG, Saeterbakken et al. 2021, IJERPH](https://www.mdpi.com/1660-4601/18/12/6444): narrow grip defined as about armpit width; bar lowered to lightly touch the chest, no bounce; triceps activation higher with narrow and medium grips than wide; pectoralis major similar across widths.
- [Close-Grip Bench Press, StrengthLog](https://www.strengthlog.com/close-grip-bench-press/): hands directly above the shoulders or slightly narrower; shoulder blades together and down with a slight arch; lower to the lower chest where the ribs end; triceps primary, chest and front delts secondary.
- [How to Bench, Stronger by Science](https://www.strongerbyscience.com/how-to-bench/): closer grip raises triceps and shoulder-flexion demand; touch between the nipple line and the bottom of the sternum; elbows slightly in front of the bar at the bottom is fine but they return under the bar; bar path up and slightly back; slight arch; feet back and out.
- [ACE study identifies best triceps exercises, ACE](https://www.acefitness.org/certifiednewsarticle/3008/ace-study-identifies-best-triceps-exercises): close-grip bench was one of the eight triceps exercises tested, lower triceps EMG than diamond push-ups and dips.

## Where sources disagree
- Grip: NASM says slightly narrower than shoulder-width; StrengthLog says at or slightly inside the shoulders; Saeterbakken uses armpit width. Chosen: hands about shoulder-width (forearms vertical from the front at the bottom), never touching.
- Arch: NASM says back flat on the bench; StrengthLog and Stronger by Science allow a slight arch. Chosen: slight natural arch, glutes and shoulders on the bench.
- Touch point: lower chest or bottom of the sternum (StrengthLog, Stronger by Science) versus "chest" (NASM). Chosen: lower sternum.
- Lockout: NASM avoids hard locking. Chosen: elbows straight but not hyperextended (165 to 180).

## Start position
- Lying on a flat bench, head, upper back and glutes on the bench, slight arch; trunk about -95 to -82.
- Feet flat on the floor, about hip to shoulder width, knees bent about 60 to 110.
- Bar held at arm's length over the shoulders, wrists stacked over the elbows: elbow 165 to 180, shoulder 75 to 100 (arms vertical).
- Shoulder blades pulled together and down; head neutral on the bench, eyes up.

## End position
- Bar touching the lower sternum, forearms close to vertical from the side and the front.
- Elbows tucked close to the torso (roughly 30 to 45 degrees out from the ribs), slightly in front of the bar: elbow 55 to 90, shoulder 20 to 60.
- Same trunk, glutes and head on the bench, feet flat, wrists straight.

## Middle position (if needed)
Not needed.

## Camera
Three-quarter, azimuth 45, elevation 20. The side component shows bar height, touch point and elbow bend; the front and elevated component shows the narrow grip and tucked elbows that define the exercise, which a pure side view loses because the bar hides the hands.

## Common faults
- Hands too narrow or touching (wrists bent, elbows flared to compensate).
- Elbows flared to 90 degrees from the torso.
- Bar touching high on the chest or neck, or drifting towards the face or belly.
- Bouncing off the chest, hips lifting off the bench, big powerlifting arch.
- Wrists bent back, bar behind the forearms.

## Primary muscles
triceps, pectorals, anterior deltoid

## Confidence
Medium: grip, touch point and muscles are well sourced; bottom elbow and shoulder angles are coaching estimates.

```pose-rules
{
  "camera": {"view": "three-quarter", "azimuth": 45, "elevation": 20, "whole": ["plate", "shaft", "sleeve"], "why": "Side component shows bar height and elbow bend; the front, elevated component shows the narrow grip and tucked elbows."},
  "figure_camera": {"view": "three-quarter from the head", "azimuth": 120, "elevation": 8, "whole": ["plate", "sleeve"], "why": "At the bottom the triceps was a thin strip from the front. From the head's side it shows under the upper arm, with the narrow grip, the tucked elbow and the bar on the lower chest."},
  "symmetric": true,
  "middle": false,
  "muscles": ["triceps", "pectorals", "anterior deltoid"],
  "start": {"knee": [60, 110], "trunk": [-95, -82], "elbow": [165, 180], "shoulder": [75, 100], "spine": "neutral", "advisory": ["knee", "trunk"]},
  "end": {"knee": [60, 110], "trunk": [-95, -82], "elbow": [50, 105], "shoulder": [20, 60], "spine": "neutral", "advisory": ["knee", "trunk"]},
  "confidence": "medium",
  "coach_to_check": ["bottom elbow 55 to 90 and shoulder 20 to 60 (no source measures them)", "knee 60 to 110 with feet flat", "trunk range allows a slight arch only"],
  "frame_warnings": ["Touch point from the shoulder joints"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 28, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 28, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Grip about shoulder width (about 0.95 to 1.2 times the acromial breadth, an art guide).
- Wrists stacked over the elbows, bar to the lower chest as comfortable, elbows fairly tucked.
- Elbow 50 to 105 if the wrist stack and shoulder comfort hold; avoid extreme narrowness.
- No forced 27 cm touch point towards the feet; knee 60 to 110 and trunk -95 to -82 are descriptive. Plates must not hide the grip.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Close Grip Bench Press (NASM Exercise Library), Close-Grip Bench Press (StrengthLog)
Issues:
- Man, start and end: the grip is about full shoulder width and could pass for a regular bench press. Bring the hands slightly inside the shoulders. (NASM: slightly narrower than shoulder-width; StrengthLog allows hands directly above the shoulders)
Notes: Otherwise sound: arms straight over the shoulders at the start, bar low on the chest, elbows tucked, forearms upright, feet flat, triceps and chest tinted. No coach's note for this one.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `close-grip-bench`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity across grip widths (Lehman 2005).
Builds on `specs/bench-press.md`: the same bench, set-up, bar and tempo.

### Positions

- **Start:** lying on the bench with head, upper back and hips on the pad and both feet flat on the floor. Bar at arm’s length over the shoulder joints, hands in line with the shoulders.
- **Descent:** the elbows bend and stay close to the ribs, pointing towards the feet.
- **Bottom:** the bar touches the lower chest lightly, forearms close to upright under it.
- **Press:** back up to over the shoulders. Hips stay on the bench, feet press into the floor.

### Bar or hand path

From over the shoulder joints down and towards the feet to the bottom of the chest, and back. Never over the face.

### Tempo

2.0 s down, 0.3 s at the chest, 1.3 s up, 0.5 s at the top. Loop 4.1 s. Every move eases in and out. Lowering is never faster than lifting. ACE gives no tempo: this is the bench press clip’s.

### Breathing cue points

- In on the way down (frame 0 to 2.0 s).
- Out through the middle of the press (from about 2.8 s).

ACE gives no breathing cue for this exercise. This is the general rule in the NSCA text (breathe out through the hardest part of the lift and in on the way back), taken from the 2D specs and not re-read for this one.

### Common faults the clip avoids

- Elbows flaring out to the sides.
- Hips lifting off the bench.
- Bouncing the bar off the chest.
- Bar drifting over the face or neck.

### On these characters

- ACE gives no grip width beyond “in line with the shoulders”. The hands here are exactly as wide as the shoulder joints.
- With the elbows by the ribs the bar touches lower than in the bench press: about 17 cm from the shoulder joints towards the feet, against 11 to 13 cm. ACE says only “towards the chest”.
- Lehman 2005 measured held positions, not moving lifts: a narrower grip raised triceps activity and lowered the lower chest’s. It supports what the exercise is for, not the positions.
- As in the bench press, the woman’s ponytail is pressed flat against the pad so her head rests on the bench.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar touches the lower chest (cm gap) | 1.2 | 1.2 | 0 to 3 at bottom |
| Touch point from the shoulder joints, towards the feet (cm) | 18 | 19 | 8 to 24 at bottom |
| Lockout over the shoulder joints (cm, + towards the head) | -0.0 | 0.0 | -4 to 4 at top |
| Elbows at lockout | 7.8 to 7.8 | 8.0 to 8.0 | 0 to 12 at top |
| Bar never over the face (cm towards the head from the shoulder joints) | -18 to 0.2 | -19 to 0.1 | -99 to 3, every frame |
| Forearms upright at the touch (° from vertical) | 15 to 17 | 5.7 to 6.6 | 0 to 20 at bottom |
| Elbows close to the ribs at the touch (° between upper arm and trunk) | 6.6 to 7.2 | 8.7 to 8.8 | 0 to 35 at bottom |
| Upper back on the bench (cm) | -0.9 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Hips on the bench (cm) | -0.6 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Head on the bench (cm, hair included) | 0.4 to 0.4 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees bent, feet under them | 90 to 90 | 90 to 90 | 75 to 105, every frame |
| Hands in line with the shoulders (grip width / shoulder width) | 1.0 to 1.0 | 1.0 to 1.0 | 0.9 to 1.15, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Bar clears the body elsewhere (cm) | 1.2 to 42 | 1.2 to 42 | -0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 151°/s (upperarm_twist_01_l, frame 91) | 174°/s (upperarm_twist_01_l, frame 91) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.9 (trunk in bench_pad, frame 20) | 0.7 (upperarm in bench_pad, frame 60) | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: close-grip bench press. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/311/close-grip-bench-press/). Read 17 December 2026.
- Lehman GJ. The influence of grip width and forearm pronation/supination on upper-body myoelectric activity during the flat bench press. *J Strength Cond Res* 2005;19(3):587-591. [PubMed](https://pubmed.ncbi.nlm.nih.gov/16095407/), [doi:10.1519/R-15024.1](https://doi.org/10.1519/R-15024.1). Abstract read.
