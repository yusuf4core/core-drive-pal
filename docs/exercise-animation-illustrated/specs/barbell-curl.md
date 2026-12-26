# Barbell bicep curl

## Sources
- [Barbell Bicep Curl, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/barbell-bicep-curl): feet hip width, underhand grip slightly wider than shoulder width, bar at hip height with arms extended, elbows fixed at the sides, shoulders back and down, torso stable, curl towards the shoulders, lower under control; faults: swinging, elbows drifting forward or out, partial range. Primary: biceps brachii; secondary brachialis, brachioradialis.
- [Barbell Curl, StrengthLog](https://www.strengthlog.com/barbell-curl/): feet hip width, supinated grip about shoulder width, wrists straight, upper arms at the sides or moving slightly forward but never back, torso and hips still, top with the bar at shoulder level. Primary biceps, secondary forearm flexors.
- [Effect of the shoulder position on the biceps brachii EMG in different dumbbell curls, Oliveira et al., J Sports Sci Med 2009 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/): in the standard standing curl subjects started at about 20 degrees of elbow flexion and moved through about 132 degrees, so the top is roughly 150 degrees of flexion (about 30 degrees inside angle).

## Where sources disagree
- Grip width: shoulder width (StrengthLog) versus slightly wider (NASM). Chosen: shoulder width to slightly wider.
- Bottom: NASM stops just short of full extension; StrengthLog lowers to the start with arms down. Chosen: arms nearly straight, 155 to 180.
- Upper arm at the top: fixed at the sides (NASM) versus slightly forward allowed (StrengthLog). Chosen: 0 to 30 degrees forward.

## Start position
- Standing tall: knees and hips 170 to 180, trunk within 5 of vertical, neutral spine, head neutral.
- Bar hanging at the front of the thighs, arms nearly straight (elbow 155 to 180), upper arms by the sides (shoulder 0 to 15), wrists straight.

## End position
- Bar curled to about shoulder level, elbow about 25 to 60.
- Elbows still by the sides, at most slightly forward (shoulder 0 to 30). Trunk still vertical, no lean back.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 0: elbow flexion, the elbow staying beside the trunk and any backward lean or hip swing are all sagittal.

## Common faults
- Leaning back or swinging the hips to lift the bar.
- Elbows travelling forward (front delt raise) or back.
- Wrists curled or bent back; shoulders shrugged or rolled forward.
- Half reps at the bottom.

## Primary muscles
biceps

## Confidence
High.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 0, "why": "Elbow flexion, elbow position beside the trunk and any lean back are sagittal."},
  "figure_camera": {"view": "three-quarter side", "azimuth": 60, "elevation": 5, "whole": ["plate", "sleeve"], "why": "The reverse curl's view: both hands show on the bar. Blocked: rule query on the colour balance check. The app lists the forearms as secondary, and in any view that shows the hands they cover more of the picture than the biceps; the views that passed hid the hands behind a plate (independent review, 26 December 2026)."},
  "symmetric": true,
  "middle": false,
  "muscles": ["biceps"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [155, 180], "shoulder": [0, 15], "spine": "neutral"},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [25, 60], "shoulder": [0, 30], "spine": "neutral"},
  "confidence": "high",
  "coach_to_check": []
}
```

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against NASM Exercise Library: Barbell Bicep Curl; StrengthLog: Barbell Curl
Issues: none
Notes: Elbows stay at the sides, torso still, bar from thighs to shoulders, biceps tinted. At the end the plate crowds the head and chest, which is cosmetic only.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `barbell-curl`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity across curl variants (Marcolin 2018).
Builds on `specs/dumbbell-curl.md`.

### Positions

- **Start:** standing tall, bar at arm’s length in front of the thighs, palms up, hands about shoulder width apart so wrists, elbows and shoulders line up.
- **Curl:** the elbows bend and the bar rises towards the shoulders. The elbows stay by the sides. The chest does not move.
- **Top:** elbows fully bent, bar in front of the shoulders, wrists straight.
- **Lower:** slowly back to nearly straight arms.

### Bar or hand path

An arc about the elbows, from the front of the thighs to the front of the shoulders. The elbows drift forward by no more than 5 cm.

### Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting. ACE says only to lower slowly.

### Breathing cue points

- Out on the curl (frame 0 to 1.0 s).
- In on the way down (1.3 to 3.3 s).

ACE gives no breathing cue for this exercise. This is the general rule in the NSCA text (breathe out through the hardest part of the lift and in on the way back), taken from the 2D specs and not re-read for this one.

### Common faults the clip avoids

- Swinging the trunk to start the bar.
- Elbows drifting forward or flaring out.
- Wrists curling in.
- Dropping the bar on the way down.

### On these characters

- The upper arms sit 7° (her) to 9° (him) forward of vertical at the bottom, so the bar hangs just in front of the thighs and shorts.
- The plates are small (30 cm across), so they clear the floor and do not hide the legs. The bar is the same 20 kg or 15 kg bar as the other clips.
- Marcolin 2018 found little difference between the straight bar and the EZ bar for the biceps, so this clip could stand in for the EZ-bar curl until that bar is modelled.
- A rule I drafted before building (“bar stays within 28 cm of the midfoot”) was removed: a forearm held level puts the bar about 35 cm in front of the midfoot on any body, so it measured arm length, not form. No source asks for it. “Only the arms move” replaced it.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| No swinging: trunk | -0.0 to -0.0 | 0.2 to 0.2 | -3 to 3, every frame |
| Upper arms by the sides (° forward of vertical) | 8.2 to 9.2 | 6.3 to 11 | -5 to 15, every frame |
| Elbows move little (cm) | 0.3 | 1.2 | at most 5.0 |
| Arms nearly straight at the bottom: elbow | 9.4 to 9.6 | 2.3 to 9.9 | 0 to 15 at bottom |
| Elbows fully bent at the top | 132 to 132 | 131 to 133 | peak 120 to 150 |
| Wrists neutral, from the side (° of bend between hand and forearm) | 0.2 to 3.3 | 0.1 to 5.6 | 0 to 10, every frame |
| Elbows close to the body (cm outside the shoulder joint) | 0.6 to 0.9 | 0.4 to 0.5 | -3 to 9, every frame |
| Grip about shoulder width (grip width / shoulder width) | 1.1 to 1.1 | 1.1 to 1.1 | 0.9 to 1.3, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Bar clears the body (cm) | 1.1 to 21 | 2.7 to 22 | 0.3 to 999, every frame |
| Only the arms move: shoulder joints stay put (cm) | 0.0 | 0.0 | at most 2.0 |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 237°/s (lowerarm_r, frame 16) | 241°/s (lowerarm_l, frame 16) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0.6 (hand in leg, frame 0) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: bicep curl (barbell). [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/). Read 17 December 2026.
- Marcolin G, Panizzolo FA, Petrone N, et al. Differences in electromyographic activity of biceps brachii and brachioradialis while performing three variants of curl. *PeerJ* 2018;6:e5165. [PubMed](https://pubmed.ncbi.nlm.nih.gov/30013836/), [doi:10.7717/peerj.5165](https://doi.org/10.7717/peerj.5165)
