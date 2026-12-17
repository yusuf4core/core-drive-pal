# Reverse curl (standing, straight bar, palms down)

Status: **needs coach review**. Clip id: `reverse-curl`. Bodies: male and female.
Evidence: written guidance (ACE’s exercise page and an ACE article by Pete McCall, 2015) and measured muscle activity across grips (Coratella 2023, according to PubMed, abstract).
Builds on `specs/barbell-curl.md`: the same stance, tempo and arm path, with the palms down.

## Positions

- **Start:** standing tall, bar at arm’s length in front of the thighs, palms down, hands about shoulder width apart so hands, elbows and shoulders line up. Elbows soft.
- **Curl:** the elbows bend and the bar rises towards the shoulders, led by the backs of the hands. The elbows stay down and close to the sides.
- **Top:** elbows fully bent, bar in front of the shoulders, wrists straight.
- **Lower:** slowly back to nearly straight arms.

## Bar or hand path

An arc about the elbows, from the front of the thighs to the front of the shoulders.

## Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting. ACE’s page says only to lower slowly. McCall gives 1 to 2 s up and 3 to 4 s down as a harder option, which is slower than the clip.

## Breathing cue points

- Out on the curl (frame 0 to 1.0 s).
- In on the way down (1.3 to 3.3 s).

Neither ACE source gives a breathing cue. This is the general rule in the NSCA text, as in the barbell curl spec.

## Common faults the clip avoids

- Swinging the trunk to start the bar.
- Elbows drifting forward or flaring out.
- Wrists bending back under the bar.
- Dropping the bar on the way down.

## On these characters

- **Upper arms forward.** Palms down, the bar sits on the body’s side of the hands, so the arms must swing further forward for it to clear the thighs: 13° forward of vertical on him and 10° to 14° on her, where the palms-up curl has 7° to 9°. The rule (at most 15°) is the barbell curl’s and was not changed. The first build had the elbows 8° bent at the bottom, as the barbell curl does, and failed it at 16° (him) and 19° (her); the clip now starts with the elbows 12° bent, which is inside “arms nearly straight” (at most 15°).
- **Her elbows are uneven at the bottom:** 8° and 14°. Her arms differ by a millimetre or two and one straight bar runs through both hands. On the first build her left arm ran out of reach and the elbow jumped 11 mm in one frame, which the no-joint-jumps rule caught.
- **Palms.** At the bottom the gripping side of the hands is 24° to 25° from facing straight back, at the edge of the 25° rule, because the hands hang tilted with the forward arms.
- **Top.** ACE says “towards the shoulders” and gives no end point. The clip bends the elbows to about 132°, the same as the barbell curl.
- **Straight bar.** McCall allows a straight or an EZ bar. The clip uses the straight bar with the small plates of the barbell curl.
- **Coratella 2023** measured ten bodybuilders curling with palms up, palms down and a neutral grip. On the way up the biceps worked 19% less with the palms down than with the palms up, and the front of the shoulder a little more. It supports what the exercise changes, not the positions.

## Checks and what the clips measure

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

## Sources

- ACE Exercise Library: reverse bicep curl. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/310/reverse-bicep-curl/). Read 17 December 2026.
- McCall P. How to improve grip strength. ACE, 8 December 2015. [acefitness.org](https://acefitness.org/education-and-resources/professional/expert-articles/5765/how-to-improve-grip-strength). Read 17 December 2026.
- Coratella G, Tornatore G, Longo S, et al. Biceps brachii and brachioradialis excitation in biceps curl exercise: different handgrips, different synergy. *Sports (Basel)* 2023;11(3):64. [PubMed](https://pubmed.ncbi.nlm.nih.gov/36976950/), [doi:10.3390/sports11030064](https://doi.org/10.3390/sports11030064). Abstract read.
