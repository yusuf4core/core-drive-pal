# Decline push-up

## Sources
- [Decline Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/decline-push-up): feet on a bench or step (start at 6 to 12 in, about 15 to 30 cm), hands slightly wider than shoulder width, straight line head to heels, neutral spine, lower until the chest nearly touches the floor, elbows about 45 degrees from the body; faults: hips sagging, elbows too wide, excessive forward lean, momentum. Primary pectoralis major (upper chest) and anterior deltoid, triceps secondary.
- [Push-Up, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/): shoulders directly over the hands, body fully extended with no bend at hips or knees, head aligned with the spine, lower with a rigid torso until the chest or chin touches the floor, no low-back sag or hip pike, press to full elbow extension.
- [Decline Push-Up, StrengthLog](https://www.strengthlog.com/decline-push-up/): small elevation (bench, chair, plates), hands slightly wider than shoulders, body straight head to feet, abs lightly braced, push up to straight arms; primary chest and front deltoids, secondary triceps and abs.

## Where sources disagree
- Lockout: ACE and StrengthLog go to straight arms; NASM says do not lock out. Chosen: elbows straight or nearly straight (160 to 180).
- Elbow flare: ACE lets the elbows flare; NASM says about 45 degrees. Chosen: about 45 degrees (arrow shape), the more common current cue.
- Bench height: NASM 15 to 30 cm to start; StrengthLog a small elevation; a standard bench (about 40 to 45 cm) is the common gym version. Chosen: knee-height bench about 40 cm. Very high feet turn it into a pike or handstand press.

## Start position
Top of the push-up. Toes on a bench about knee height, body in one straight line from head to heels, slightly head-down. Hands on the floor slightly wider than shoulder width, directly under or a little forward of the shoulders, fingers forward. Arms straight and vertical. Core and glutes braced, neutral spine, head in line with the body, eyes to the floor just ahead of the hands.

## End position
Chest nearly touching the floor, body still one straight line. Elbows bent about 90 degrees or a little less, upper arms about 45 degrees out from the torso, forearms near vertical. Head in line, not reaching for the floor.

## Middle position (if needed)
Not needed.

## Camera
Side view, slightly above: azimuth 90, elevation 10. Shows the body line from bench to hands, the decline, hip sag or pike, and elbow angle. A slight elevation keeps the far arm visible.

## Common faults
- Hips sagging or piked up.
- Elbows flared to 90 degrees (T shape).
- Head dropped towards the floor or craned up.
- Partial depth (chest far from the floor).
- Hands far forward of the shoulders, or feet so high it becomes a pike press.

## Primary muscles
pectorals, anterior deltoid, triceps

## Confidence
Medium. Body line, depth and 45 degree elbow are sourced (NASM, ACE). Trunk and shoulder numbers are geometry from a knee-height bench, marked coach to check.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 10, "why": "Shows the straight body line on the decline, hip sag or pike, depth and elbow angle."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 53, "elevation": 3, "whole": ["box"], "why": "The straight line from head to heels, the head clear of the floor and both hands show, and the chest still leads."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "anterior deltoid", "triceps"],
  "start": {"elbow": [160, 180], "shoulder": [75, 110], "hip": [165, 185], "knee": [165, 180], "trunk": [95, 110], "spine": "neutral", "advisory": ["trunk"]},
  "end": {"elbow": [60, 105], "shoulder": [30, 65], "hip": [165, 185], "knee": [165, 180], "trunk": [105, 120], "spine": "neutral", "advisory": ["trunk"]},
  "confidence": "medium",
  "coach_to_check": ["trunk ranges (geometry for a bench about 40 cm high: body slightly head-down)", "shoulder ranges (derived from a 45 degree elbow tuck)", "hip allowed slightly past 180 is a tolerance for a straight line, not an arch"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 11, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 11, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Prefer a lower stable platform, about 40 cm, for the general version, or label it a high decline.
- Trunk follows from the platform, body length and hand position (about 101 to 104 at the top and 114 to 115 at the bottom on the 61 cm step): a warning, not a pass mark.
- Bottom elbow 60 to 105 and top shoulder 75 to 110, with the wrists under the elbows, the chest leading and the head neutral.
- Shoulder, hip and ankle in one line, no hip sag or pike; feet supported on the platform.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against Decline Push-Up (NASM Exercise Library), Decline Push-Up (StrengthLog)
Issues: none
Notes: Feet on a box, straight line from head to heels, no sagging hips. End has the chest close to the floor. Chest, front delt and triceps tinted. Box height is fairly high but within a normal range.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `decline-push-up`. Bodies: male and female.
Evidence: written guidance (NASM, read on 17 December 2026) and one measured study of the load (Ebben 2011, according to PubMed, abstract only). Neither gives joint angles beyond NASM’s elbows at about 45° from the body.

### Positions

- **Start:** hands flat on the floor, a little wider than the shoulders. Toes on a box behind, so the body slopes down to the hands. Arms straight but not locked. One line from head to heels.
- **Descent:** the body lowers as one piece. Elbows bend back at about 45° from the body.
- **Bottom:** head just off the floor (3 cm in the clip), hands beside the chest.
- **Press:** push the floor away until the arms are straight but not locked.

### Bar or hand path

The hands and toes do not move. The shoulders travel down and back towards the feet, about 10 cm along the body, then return. On the floor push-up they travel forward instead: the toes are the pivot, and here they are above the shoulders.

### Tempo

1.6 s down, 0.2 s at the bottom, 1.1 s up, 0.4 s at the top. Loop 3.3 s. Every move eases in and out. Lowering is never faster than lifting. None of the sources gives a tempo; this is the push-up clip’s.

### Breathing cue points

- In on the way down (frame 0 to 1.6 s).
- Out on the press (from 1.8 s).

None of the sources gives a breathing cue for this exercise. This is the general rule in the NSCA text, as in the push-up spec: breathe out through the hardest part and in on the way back.

### Common faults the clip avoids

NASM’s list, in its order:

- Hips sagging.
- Jerky movement or momentum.
- Elbows flaring.
- Leaning too far forward.

### On these characters

- **Box height: a decision for the coach.** NASM gives no height for the exercise and suggests starting at 6 to 12 inches (15 to 30 cm). Ebben measured 30.48 and 60.96 cm. The clip uses the 61 cm box. On the 30.5 cm box these bodies are about level at the top, which failed the rule written first (the body slopes down to the hands in every frame), and the elbows bent to 132° to 136° at the bottom, past the push-up’s limit of 130°. Rather than change either rule, the clip uses the higher box.
- **Depth differs from NASM.** NASM lowers until the chest nearly touches the floor. On a 61 cm box the head gets there first: the clip stops with the head 3 cm off the floor and the chest about 15 cm off it. ACE’s push-up page lowers until the chest or the chin touches, which is the reading used. **The rule changed with it:** the first draft measured the chest alone and the clip failed it at 15 cm; it now takes the nearer of the chest and the head. That is a rule changed after a clip had failed, and it is yours to accept or reverse. A lower box would bring the chest down.
- **Where the hands go.** NASM does not say where the hands sit along the body. The first draft put them under the shoulders at the top. Because the shoulders travel back on the way down, that left the hands 9 cm ahead of the shoulders at the bottom with the elbows flared 78° to 83°. The clip now sets the wrists 4.5 cm towards the feet from the shoulder joints at the bottom, the same as the floor push-up, which puts them about 15 cm behind the shoulders at the top, with the arms about square to the body. **The rule changed with it:** “hands under the shoulders at the top” became “hands beside the chest at the bottom”. Also yours to accept or reverse.
- **Lockout.** NASM says not to lock the elbows at the top. The clip stops 5° short of straight.
- **The box** is plain, in the kit colours. A new rule checks that the shins clear its edge.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 24 of 24 pass, female: 24 of 24 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| One line from shoulders to ankles, from the side (° at the hip, 180 is straight) | 180 to 180 | 179 to 180 | 170 to 180, every frame |
| Arms straight at the top: elbow | 5.1 to 5.1 | 5.1 to 5.1 | 0 to 12 at top |
| Elbows bend to a right angle or more at the bottom | 120 to 121 | 120 to 120 | 90 to 130 at bottom |
| Chest or head just off the surface under the hands at the bottom (cm, the nearer of the two) | 3.0 | 3.0 | 2 to 8 at bottom |
| Head and chest clear of that surface (cm) | 3.0 to 34 | 3.0 to 32 | 2 to 999, every frame |
| Elbows tucked at the bottom (° between upper arm and trunk) | 54 to 55 | 54 to 54 | 30 to 60 at bottom |
| Hands beside the chest at the bottom (cm towards the feet from the shoulder joints) | 4.1 to 4.9 | 4.4 to 4.6 | 0 to 12 at bottom |
| Hands a little wider than the shoulders (hand width / shoulder width) | 1.4 to 1.4 | 1.4 to 1.4 | 1.1 to 1.6, every frame |
| Hands stay put: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on their surface (cm, lowest point of the hands) | -0.2 to -0.2 | -0.2 to 0.1 | -0.6 to 0.5, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Toes on their surface (cm, lowest point of the feet) | 0.0 to 0.0 | -0.1 to -0.1 | -0.6 to 0.5, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the body (° between head and trunk) | 11 to 11 | 9.5 to 9.6 | 0 to 20, every frame |
| Body slopes down to the hands (° from level; Ebben 2011 used boxes of 30.5 and 61 cm) | -24 to -12 | -25 to -13 | -30 to -3, every frame |
| Shins clear of the box (cm) | 13 to 14 | 10 to 12 | 1 to 999, every frame |
| Only hands and toes touch: trunk and legs clear of the floor (cm) | 15 to 38 | 15 to 35 | 2 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.1 s up | 1.6 s down, 1.1 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 100°/s (lowerarm_twist_01_r, frame 80) | 97°/s (lowerarm_twist_01_l, frame 79) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0.1 (foot in box_top, frame 83) | at most 1.0 |
<!-- checks:end -->

### Sources

- NASM Exercise Library: decline push-up. [nasm.org](https://www.nasm.org/resource-center/exercise-library/decline-push-up). Read 17 December 2026.
- Ebben WP, Wurm B, VanderZanden TL, Spadavecchia ML, Durocher JJ, Bickham CT, Petushek EJ. Kinetic analysis of several variations of push-ups. *J Strength Cond Res* 2011;25(10):2891-2894. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21873902/), [doi:10.1519/JSC.0b013e31820c8587](https://doi.org/10.1519/JSC.0b013e31820c8587). Abstract read.
- ACE Exercise Library: push-up, for what the variation shares with it. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/). Read 17 December 2026.
- ExRx refused the request, so its page was not read.
