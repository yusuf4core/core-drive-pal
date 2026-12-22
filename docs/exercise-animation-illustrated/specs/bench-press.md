# Barbell bench press

## Sources
- [Chest Press, ACE Exercise Library](https://acefitness.org/resources/everyone/exercise-library/5/chest-press): barbell on a flat bench, grip slightly wider than shoulder width, feet pressed into the floor and hips on the bench, lower until the elbows are just below the bench, press straight up.
- [Barbell Bench Press, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/barbell-bench-press): back on the pad, feet planted slightly wider than shoulders, grip a little wider than shoulders, shoulder blades pulled back, neutral spine, avoid elbows too wide or too tucked; primary muscles pectoralis major and triceps, anterior deltoid secondary.
- [Bench press elbow pain: how trainers should assess and adjust, NASM](https://www.nasm.org/resource-center/blog/recovery/bench-press-elbow-pain-how-trainers-should-assess-and-adjust): forearms roughly vertical at the bottom, wrists straight, elbows tucked about 45 to 70 degrees from the torso, bar touches the lower chest and travels back towards the shoulders; elbows flared to 90 degrees listed as an error.
- [Lockie et al. 2017, Close-grip vs traditional bench press, Sports (Basel), PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC5968970): traditional grip 165 to 200% of biacromial width (mean 175%), elbows about 90 degrees when the bar reaches the chest, bar touches just above the xiphoid process, head, shoulders and buttocks stay on the bench, feet flat, lockout with full elbow extension; grips of 200% or more and 90 degree shoulder abduction described as at risk.

## Where sources disagree
- Lockout: Lockie (competition standard) and ACE press to full extension; NASM says do not lock the elbows. Chosen: elbows straight or nearly straight (165 to 180).
- Touch point: NASM and Lockie use the lower chest, just above the xiphoid; ACE only says "toward your chest". Chosen: lower chest, around the nipple line to just above the sternum tip.
- Elbow flare: NASM gives 45 to 70 degrees from the torso; ACE says let the elbows bend out to the sides. Chosen: 45 to 70 degrees, never 90.
- Back arch: no core source gives a number. A small natural arch with buttocks on the bench is shown; no powerlifting arch.

## Start position
Lying face up on a flat bench, head, upper back and buttocks on the pad, feet flat on the floor slightly wider than the hips. Shoulder blades pulled back and down. Overhand grip, hands about 1.5 to 2 times shoulder width (forearms vertical at the bottom), thumbs round the bar, wrists straight. Bar held at arm's length directly above the shoulders. Arms vertical, elbows straight. Neutral head, eyes up at the ceiling.

## End position
Bar touching the lower chest (just above the sternum tip). Forearms vertical from the side and front, elbows about 90 degrees, upper arms 45 to 70 degrees out from the torso (an arrow shape from above, not a T). Shoulder blades still pinned, buttocks and head on the bench, feet planted. Bar path is a slight curve: down and slightly towards the feet, back up and slightly towards the face.

## Middle position (if needed)
Not needed.

## Camera
Third-pass review, 22 December 2026: now raised three-quarter, azimuth 48, elevation 28. With the smaller, thinner plates the bar on the lower chest and both wrist and elbow stacks show. The text below is the earlier choice.

Three-quarter side view from the feet end, slightly above: azimuth 60, elevation 25. A pure side view shows elbow angle and bar touch point but hides elbow flare; raising the camera and turning it towards the feet shows the 45 to 70 degree elbow tuck and the bar over the lower chest in the same frame.

## Common faults
- Elbows flared to 90 degrees (T shape).
- Bar touching the neck or upper chest, or stopping well above the chest.
- Buttocks lifted off the bench, feet off the floor, excessive arch.
- Wrists bent back, bar high in the fingers.
- Very wide grip (forearms angled outwards at the bottom) or hands inside shoulder width.
- Head lifted off the bench.
- Uneven bar.

## Primary muscles
pectorals, triceps, anterior deltoid

## Confidence
Medium. Elbow and flare numbers are sourced (Lockie 90 degrees at the chest, NASM 45 to 70 degree tuck). The shoulder angle ranges below are derived from those with geometry and the trunk value comes from the angle convention, so they are marked "coach to check".

```pose-rules
{
  "camera": {"view": "raised three-quarter", "azimuth": 48, "elevation": 28, "whole": ["plate"], "why": "With the smaller, thinner plates the bar on the lower chest and both wrist and elbow stacks show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "triceps", "anterior deltoid"],
  "start": {"elbow": [165, 180], "shoulder": [75, 100], "trunk": [-95, -80], "spine": "neutral", "advisory": ["shoulder", "trunk"]},
  "end": {"elbow": [70, 105], "shoulder": [40, 75], "trunk": [-95, -80], "spine": "neutral", "advisory": ["trunk"]},
  "confidence": "medium",
  "coach_to_check": ["shoulder angle ranges (derived from a 45 to 70 degree elbow tuck and vertical arms at lockout)", "trunk range allowing a small natural arch", "knee and hip angles with feet on the floor are not ruled; any comfortable position with feet flat and buttocks on the bench"],
  "frame_warnings": ["Touch point from the shoulder joints"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 4, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 4, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Grip from the real shoulder breadth (acromion to acromion), about 1.5 to 2 times it, not the rig's joint spacing.
- Hands and bar move together so the wrists stack over the elbows at the bottom, from the front and the side.
- Elbows about 70 to 105 inside at the bottom, upper arms about 45 to 70 degrees from the torso seen from above.
- Bar to the lower sternum or chest; head and buttocks on the pad, natural arch; no fixed touch distance.
- Trunk -95 to -80 and lockout shoulder 75 to 100 are geometry, not clinical limits.

View asked for, after launch (Yusuf, 21 December 2026): front and side views to check the wrist stack.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 21 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 21 December 2026, against NASM Barbell Bench Press, Lockie et al. 2017 (PMC5968970); coach note applied
Issues:
- Both, end: the near plate covers the chest, shoulder and head, so the bar touch point (lower chest, just above the xiphoid) cannot be confirmed. The woman's bar looks nearer the upper chest or neck than the lower chest. Move the bar path or camera so the touch point shows (Lockie 2017)
- Both, end: forearms look near vertical, but the elbow angle and 45 to 70 degree tuck cannot be read from this side-on view (NASM bench press elbow article)
Notes: Stance, flat feet, head and hips on the pad, straight-arm start over the shoulders and the pec and triceps tint all meet the sources. Grip width is not readable from this view.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `bench-press`. Bodies: male and female.
Evidence: measured bar path (Madsen and McLaughlin 1984) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/bench-press.md`.

### Positions

- **Start:** lying on the bench with head, upper back and hips on the pad and both feet flat on the floor. Bar at arm’s length over the shoulder joints, grip a little wider than the shoulders.
- **Descent:** the bar comes down and slightly towards the feet, elbows about 55° from the body.
- **Bottom:** the bar touches the lower chest lightly, forearms close to upright under it.
- **Press:** up and back to over the shoulders. Head, back and hips stay on the bench, feet stay down.

### Bar or hand path

From over the shoulder joints to the lower chest, 11 cm towards the feet, and back. Never over the face.

### Tempo

2.0 s down, 0.3 s at the chest, 1.3 s up, 0.5 s at the top. Loop 4.1 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- In on the way down (frame 0 to 2.0 s).
- Out through the middle of the press (from about 2.8 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Bouncing the bar off the chest.
- Elbows flared straight out to the sides.
- Hips lifting off the bench.
- Bar drifting over the face or neck.

### On these characters

The woman’s ponytail would hold her head 5 cm off the pad. It is pressed flat against the pad with a shape key for this clip (3,315 points move), so the back of her head rests on the bench. A spotter and a rack are not drawn.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar touches the lower chest (cm gap) | 1.6 | 1.4 | 0 to 3 at bottom |
| Touch point from the shoulder joints, towards the feet (cm) | 11 | 11 | 6 to 18 at bottom |
| Lockout over the shoulder joints (cm, + towards the head) | -0.0 | -0.0 | -4 to 4 at top |
| Elbows at lockout | 4.9 to 4.9 | 5.0 to 5.0 | 0 to 12 at top |
| Bar never over the face (cm towards the head from the shoulder joints) | -11 to 0.1 | -11 to 0.0 | -99 to 3, every frame |
| Forearms upright at the touch (° from vertical) | 13 to 16 | 13 to 14 | 0 to 20 at bottom |
| Elbows tucked at the touch (° between upper arm and trunk) | 57 to 57 | 55 to 56 | 45 to 75 at bottom |
| Upper back on the bench (cm) | -0.7 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Hips on the bench (cm) | -0.6 to -0.6 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Head on the bench (cm, hair included) | 0.4 to 0.4 | 0.2 to 0.2 | -1.0 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees bent, feet under them | 90 to 90 | 90 to 90 | 75 to 105, every frame |
| Grip a little wider than the shoulders (grip width / shoulder width) | 1.6 to 1.6 | 1.6 to 1.6 | 1.2 to 1.6, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Bar clears the body elsewhere (cm) | 1.6 to 35 | 1.4 to 38 | -0.5 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.3 s up | 2.0 s down, 1.3 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 121°/s (upperarm_l, frame 90) | 131°/s (upperarm_l, frame 89) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.7 (trunk in bench_pad, frame 5) | 0.6 (trunk in bench_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

### Sources

- Madsen N, McLaughlin T. Kinematic factors influencing performance and injury risk in the bench press exercise. *Med Sci Sports Exerc* 1984;16(4):376-381. [PubMed](https://pubmed.ncbi.nlm.nih.gov/6493018/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, flat barbell bench press. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
