# Barbell reverse curl

## Sources
- [Barbell reverse curl, Weight Training Guide](https://weighttraining.guide/exercises/barbell-reverse-curl/): stand with a shoulder-width overhand grip, elbows at the sides, curl until the forearms are nearly vertical, lower under control, keep the body still, no swinging. Target: brachioradialis; synergists: biceps and brachialis; wrist extensors stabilise.
- [Reverse Barbell Curl, StrengthLog](https://www.strengthlog.com/reverse-barbell-curl/): overhand grip about shoulder width, upper arms at the sides or slightly forward, do not let them travel back, keep tension at the bottom. Primary: biceps; secondary: forearm flexors.
- [Effect of the shoulder position on the biceps brachii EMG in different dumbbell curls, Oliveira et al., J Sports Sci Med 2009 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/): standing curl with the arms alongside the body; elbow range about 132 degrees, starting from near full extension (about 20 degrees of flexion). Activity rises towards the top of the concentric phase. Used for the standing posture and elbow range (this study used a supinated grip).
- [Biceps curl, Wikipedia](https://en.wikipedia.org/wiki/Biceps_curl): reverse curl uses a pronated, shoulder-width grip, elbows tucked and stationary, bar driven to the shoulders; works the forearm muscles more than the biceps. Extra source only.

Note: ExRx and ACE pages could not be loaded (ExRx 403; no ACE reverse curl page found).

## Where sources disagree
- Primary muscle: brachioradialis (Weight Training Guide, Wikipedia) versus biceps (StrengthLog). The overhand grip puts the biceps at a mechanical disadvantage and the brachioradialis and brachialis do much of the work. Chosen: forearms first, biceps second.
- Upper arm: strictly at the sides (Weight Training Guide) versus at the sides or slightly forward (StrengthLog). Chosen: at the sides, a little forward drift at the top is acceptable, never backwards.

## Start position
Standing tall, feet hip width, knees and hips straight, trunk vertical. Barbell held with an overhand (pronated) grip, hands about shoulder width, arms hanging straight, bar resting against the front of the thighs. Wrists straight. Shoulders down and back, head neutral, eyes forward.

## End position
Elbows bent until the forearms are nearly vertical, bar in front of the upper chest or shoulders, knuckles up, wrists straight (not cocked back or curled). Upper arms still by the sides (or a few degrees forward). Trunk vertical: no leaning back, no hip drive.

## Middle position (if needed)
Not needed.

## Camera
Three-quarter side view, azimuth 60, elevation 5. The elbow angle, upper arm staying at the side and any trunk lean read from the side; turning to 60 also shows the overhand grip (backs of the hands and knuckles), which is the one thing that tells this apart from a normal curl.

## Common faults
- Swinging the bar with the hips or leaning back.
- Elbows drifting backwards, or the shoulders lifting the bar forwards.
- Wrists bending back under the load.
- Partial range (not straightening at the bottom).
- Using an underhand grip (that is a normal curl).

## Primary muscles
Forearms, biceps.

## Confidence
Medium to high. Posture and grip are well agreed; the end elbow range and bar position are partly derived (coach to check).

```pose-rules
{
  "camera": {"view": "three-quarter side", "azimuth": 60, "elevation": 5, "why": "Side information (elbow angle, upper arm at the side, trunk upright) plus enough front to show the overhand grip."},
  "symmetric": true,
  "middle": false,
  "muscles": ["forearms", "biceps"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [160, 180], "shoulder": [0, 15], "load_fwd_cm": [0, 15], "advisory": ["load_fwd_cm"]},
  "end": {"knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [30, 75], "shoulder": [0, 25], "load_fwd_cm": [10, 30], "advisory": ["load_fwd_cm"]},
  "confidence": "medium",
  "coach_to_check": ["end elbow [30, 65]: 'forearms nearly vertical', derived from Oliveira et al. supinated curl range", "load_fwd_cm start [0, 15] and end [10, 30]: bar in front of the thighs then the shoulders, not measured"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 71, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 71, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- End elbow about 30 to 75; no universal load distance.
- Pronated grip, thumbs wrapped, wrists neutral, elbows near the sides; the bar from in front of the thighs towards the shoulders without torso swing.
- Smaller plates or a camera that shows the overhand grip.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against Weight Training Guide: Barbell reverse curl; StrengthLog: Reverse Barbell Curl
Issues: none
Notes: Overhand grip, elbows pinned at the sides, bar to shoulder height, torso still. Forearm tint is light, but acceptable.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `reverse-curl`. Bodies: male and female.
Evidence: written guidance (ACE’s exercise page and an ACE article by Pete McCall, 2015) and measured muscle activity across grips (Coratella 2023, according to PubMed, abstract).
Builds on `specs/barbell-curl.md`: the same stance, tempo and arm path, with the palms down.

### Positions

- **Start:** standing tall, bar at arm’s length in front of the thighs, palms down, hands about shoulder width apart so hands, elbows and shoulders line up. Elbows soft.
- **Curl:** the elbows bend and the bar rises towards the shoulders, led by the backs of the hands. The elbows stay down and close to the sides.
- **Top:** elbows fully bent, bar in front of the shoulders, wrists straight.
- **Lower:** slowly back to nearly straight arms.

### Bar or hand path

An arc about the elbows, from the front of the thighs to the front of the shoulders.

### Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting. ACE’s page says only to lower slowly. McCall gives 1 to 2 s up and 3 to 4 s down as a harder option, which is slower than the clip.

### Breathing cue points

- Out on the curl (frame 0 to 1.0 s).
- In on the way down (1.3 to 3.3 s).

Neither ACE source gives a breathing cue. This is the general rule in the NSCA text, as in the barbell curl spec.

### Common faults the clip avoids

- Swinging the trunk to start the bar.
- Elbows drifting forward or flaring out.
- Wrists bending back under the bar.
- Dropping the bar on the way down.

### On these characters

- **Upper arms forward.** Palms down, the bar sits on the body’s side of the hands, so the arms must swing further forward for it to clear the thighs: 13° forward of vertical on him and 10° to 14° on her, where the palms-up curl has 7° to 9°. The rule (at most 15°) is the barbell curl’s and was not changed. The first build had the elbows 8° bent at the bottom, as the barbell curl does, and failed it at 16° (him) and 19° (her); the clip now starts with the elbows 12° bent, which is inside “arms nearly straight” (at most 15°).
- **Her elbows are uneven at the bottom:** 8° and 14°. Her arms differ by a millimetre or two and one straight bar runs through both hands. On the first build her left arm ran out of reach and the elbow jumped 11 mm in one frame, which the no-joint-jumps rule caught.
- **Palms.** At the bottom the gripping side of the hands is 24° to 25° from facing straight back, at the edge of the 25° rule, because the hands hang tilted with the forward arms.
- **Top.** ACE says “towards the shoulders” and gives no end point. The clip bends the elbows to about 132°, the same as the barbell curl.
- **Straight bar.** McCall allows a straight or an EZ bar. The clip uses the straight bar with the small plates of the barbell curl.
- **Coratella 2023** measured ten bodybuilders curling with palms up, palms down and a neutral grip. On the way up the biceps worked 19% less with the palms down than with the palms up, and the front of the shoulder a little more. It supports what the exercise changes, not the positions.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| No swinging: trunk | -0.0 to -0.0 | 0.2 to 0.2 | -3 to 3, every frame |
| Upper arms by the sides (° forward of vertical) | 13 to 13 | 10 to 14 | -5 to 15, every frame |
| Elbows move little (cm) | 0.2 | 0.9 | at most 5.0 |
| Arms nearly straight at the bottom: elbow | 12 to 12 | 7.7 to 14 | 0 to 15 at bottom |
| Elbows fully bent at the top | 132 to 133 | 132 to 133 | peak 120 to 150 |
| Wrists neutral, from the side (° of bend between hand and forearm) | 0.0 to 3.2 | 0.0 to 3.4 | 0 to 10, every frame |
| Elbows close to the body (cm outside the shoulder joint) | 0.6 to 0.9 | 0.4 to 0.5 | -3 to 9, every frame |
| Grip about shoulder width (grip width / shoulder width) | 1.1 to 1.1 | 1.1 to 1.1 | 0.9 to 1.3, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Bar clears the body (cm) | 1.1 to 23 | 2.4 to 23 | 0.3 to 999, every frame |
| Only the arms move: shoulder joints stay put (cm) | 0.0 | 0.0 | at most 2.0 |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Palms down: the gripping side of the hands faces the body at the bottom (° from facing straight back) | 25 | 24 | 0 to 25 at bottom |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 232°/s (lowerarm_r, frame 16) | 232°/s (lowerarm_l, frame 16) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: reverse bicep curl. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/310/reverse-bicep-curl/). Read 17 December 2026.
- McCall P. How to improve grip strength. ACE, 8 December 2015. [acefitness.org](https://acefitness.org/education-and-resources/professional/expert-articles/5765/how-to-improve-grip-strength). Read 17 December 2026.
- Coratella G, Tornatore G, Longo S, et al. Biceps brachii and brachioradialis excitation in biceps curl exercise: different handgrips, different synergy. *Sports (Basel)* 2023;11(3):64. [PubMed](https://pubmed.ncbi.nlm.nih.gov/36976950/), [doi:10.3390/sports11030064](https://doi.org/10.3390/sports11030064). Abstract read.
