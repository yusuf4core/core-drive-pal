# Barbell shrug (barbell)

## Sources
- [Shrug, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/72/shrug/): barbell; knees slightly bent, hips straight, back tall; overhand grip about shoulder width; raise the shoulders straight up towards the ears as high as possible, lower slowly; do not roll the shoulders; strengthens the trapezius and upper back.
- [Barbell Shrug, StrengthLog](https://www.strengthlog.com/barbell-shrug/): barbell held with straight arms in front of the body; lift the shoulders straight up as high as possible and lower; primary upper trapezius, secondary forearm flexors.
- [Modifying a shrug exercise can facilitate the upward rotator muscles of the scapula (Pizzari et al. 2014, Clin Biomech 29(2):201-5), abstract via Europe PMC](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1016/j.clinbiomech.2013.11.011&resultType=core&format=json): the standard shrug is done with the arms at the sides (0 degrees of shoulder abduction); upper trapezius is the main muscle measured.
- [Correct Cues for Scapular Motion, ACE Certified News 2012](https://www.acefitness.org/certifiednewsarticle/2384/correct-cues-for-scapular-motion/): elevation is the shoulder blade moving up the rib cage (a shrug); a dropped head increases upper trapezius involvement and elevation, so keep the head neutral.

## Where sources disagree
- Knees: ACE says slightly bent; the house rule for standing lifts is at least 170. Chosen: 165 to 180 (soft but nearly straight).
- Grip width: ACE says about shoulder width; many coaches go slightly wider so the hands clear the thighs. Chosen: shoulder width or just outside, overhand.
- Rolling: all sources agree on straight up and down, no rolling.

## Start position
- Standing tall, feet hip width, knees soft (165 to 180), hips extended (170 to 180), trunk vertical, neutral spine.
- Bar held at arm's length against the front of the thighs, arms straight (elbow 170 to 180) and hanging by the sides (shoulder 0 to 15).
- Shoulders relaxed down, bar roughly over the midfoot.
- Head in line with the spine, gaze forward.

## End position
- Shoulders lifted straight up towards the ears as high as possible.
- Arms still straight, bar risen only by the shoulder lift (a few centimetres), still close to the thighs.
- Knees, hips, trunk and head unchanged.

## Middle position (if needed)
Not needed.

## Camera
Front three-quarter, azimuth 30, elevation 5. The lift is a small vertical shoulder movement; a front angle shows the shoulders rising towards the ears and the neck shortening, which a side view barely shows. Turning 30 degrees keeps the straight arms, upright trunk and bar position in front of the thighs visible.

## Common faults
- Rolling the shoulders forward or backward.
- Bending the elbows (turning it into an upright row).
- Leaning back or using the legs and hips to bounce the bar.
- Head jutting forward or dropping.
- Rounding the upper back with the shoulders pulled forward.
- Tiny range (shoulders barely move).

## Primary muscles
trapezius

## Confidence
Medium. Position and cues are consistent across sources. The load_fwd_cm range is derived (bar against the front of the thighs) and the end has no sourced shoulder elevation figure.

```pose-rules
{
  "camera": {"view": "back three-quarter, upper body", "azimuth": 150, "elevation": 5, "focus": "upper", "arrow": "up", "why": "A small movement: from the whole figure the shoulders rise too little to see. Framed from the hips up, with a direction arrow on the end still. From behind, as the trapezius (the only muscle) is on the back: from the front only the shirt's shoulder seam covers it."},
  "figure_camera": {"view": "back three-quarter, upper body", "azimuth": 150, "elevation": 5, "focus": "upper", "arrow": "up", "whole": ["plate", "sleeve"], "why": "As before, from behind and close, because the movement is small. The plates were cut by the edge of the picture: with a short fixed barbell the whole bar shows."},
  "symmetric": true,
  "middle": false,
  "muscles": ["trapezius"],
  "start": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [170, 180], "shoulder": [0, 25], "load_fwd_cm": [-3, 10], "advisory": ["load_fwd_cm", "shoulder"]},
  "end": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [170, 180], "shoulder": [0, 25], "load_fwd_cm": [-3, 10], "advisory": ["load_fwd_cm", "shoulder"]},
  "confidence": "medium",
  "coach_to_check": ["knee lower limit 165 (ACE soft knees versus house rule 170)", "load_fwd_cm -3 to 10 (bar against the front of the thighs)"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 30, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Integration notes

- Closer camera and a direction arrow (Yusuf, December 2026: small movements).

## Coach review, 21 December 2026 (page 30, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Upper arm 0 to 25 and the load range are advisory; soft knees 165 or more, arms straight, bar close without passing through.
- Show the shoulder girdle rising, not the elbows bending or the shoulders rolling; head still.
- Crop only if the full-body setup is shown elsewhere.
- Measure the vertical rise of the acromion against the torso, not a change in arm angle.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Exercise Library: Shrug; StrengthLog: Barbell Shrug
Issues:
- Both bodies, both stills: no working muscle is tinted. Upper trapezius should be highlighted (StrengthLog).
- Both bodies, end: the shoulder lift is very small. It should read clearly as shoulders raised straight up towards the ears (ACE, StrengthLog).
Notes: Set-up is right: bar in front of the thighs, straight arms, knees soft, tall trunk, feet about hip width. No rolling.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `barbell-shrug`. Bodies: male and female.
Evidence: written guidance (ACE’s barbell shrug and standing dumbbell shrug pages) and measured muscle activity in the standard shrug (Pizzari 2014, according to PubMed, abstract). No source gives a height in centimetres.

### Positions

- **Start:** standing tall, knees slightly bent, hips straight. Bar at arm’s length in front of the thighs, palms down, hands about shoulder width apart. Arms straight.
- **Shrug:** the shoulders rise straight up towards the ears, as high as they go. The arms stay straight and the bar rides up with them.
- **Top:** a short hold.
- **Lower:** slowly back to the start.

### Bar or hand path

Straight up and down in front of the thighs, by as much as the shoulders rise. Nothing else moves.

### Tempo

0.9 s up, 0.5 s at the top, 1.6 s down, 0.4 s at the bottom. Loop 3.4 s. Every move eases in and out. Lowering is never faster than lifting. ACE says only to lower slowly.

### Breathing cue points

- Out on the shrug (frame 0 to 0.9 s).
- In on the way down (1.4 to 3.0 s).

ACE’s standing shrug page: breathe out on the way up and in on the way down. Its barbell page gives no cue.

### Common faults the clip avoids

- Rolling the shoulders. ACE: do not roll them.
- Bending the elbows to lift the bar.
- Arching the lower back or swinging the trunk.
- Bending the wrists.
- Pushing the head forward.

### On these characters

- **How high.** ACE says as high as possible. The clip lifts the collarbones 22°, which raises the shoulder joints 7.7 cm on him and 5.5 cm on her. That figure is mine: no source gives one, and a coach should say whether it reads as a full shrug.
- **The collar.** At the top his crew neck pulls into a V and the cloth over the shoulders bunches towards the neck. It reads as a shrug at app size. An artist should look at it close up.
- **Straight up.** The collarbones turn about the body’s front-to-back line only, so the shoulder joints do not move forward or back.
- **Arms.** The upper arms sit about 16° forward of vertical so the bar clears the thighs, as in the reverse curl. Her left elbow is nearly locked and her right is a few degrees bent: one straight bar runs through hands on arms that differ by a millimetre or two.
- **Palms.** The gripping side of the hands is 23° to 24° from facing straight back, near the edge of the 25° rule, because the hands hang tilted with the forward arms. His fingers sit 0.8 cm into the bar, which is the limit of the closed-hand rule.
- **Feet.** ACE’s barbell page gives no stance and its dumbbell page uses a split stance. The clip stands with the feet level, as in the curls.
- **Pizzari 2014** compared the standard shrug, arms by the sides, with a shrug at 30° of abduction, and found more upper and lower trapezius activity in the second. The clip is the standard shrug, which is what the library lists.
- **Plates** are small (30 cm across), as in the barbell curl.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Shoulders rise (cm, shoulder joints) | 7.7 | 5.5 | 4 to 12 |
| Straight up, no rolling: shoulder joints forward and back (cm) | 0.1 | 0.2 | at most 1.5 |
| Arms stay straight: elbow | 6.0 to 7.5 | 2.3 to 11 | 0 to 15, every frame |
| Elbows do not bend to lift the bar (° of change) | 0.1 | 0.0 | at most 3 |
| The bar rises with the shoulders (cm, bar rise minus shoulder rise) | 0.0 | 0.1 | at most 1.5 |
| No swinging: trunk | -0.0 to 0.1 | 0.3 to 0.5 | -3 to 3, every frame |
| Head stays where it is (cm) | 0.0 | 0.0 | at most 1.0 |
| Wrists neutral, from the side (° of bend between hand and forearm) | 0.2 to 0.3 | 0.0 to 0.2 | 0 to 10, every frame |
| Palms down: the gripping side of the hands faces the body (° from facing straight back) | 24 to 24 | 23 to 23 | 0 to 25, every frame |
| Grip about shoulder width (grip width / shoulder width) | 1.1 to 1.1 | 1.1 to 1.1 | 0.9 to 1.3, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Bar clears the body (cm) | 0.9 to 2.0 | 0.9 to 1.9 | 0.3 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Lowering is slower than lifting | 1.6 s down, 0.9 s up | 1.6 s down, 0.9 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 47°/s (clavicle_l, frame 13) | 48°/s (clavicle_r, frame 14) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0.7 (forearm in trunk, frame 27) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: shrug (barbell). [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/72/shrug/). Read 17 December 2026.
- ACE Exercise Library: standing shrug (dumbbells). [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/75/standing-shrug/). Read 17 December 2026.
- Pizzari T, Wickham J, Balster S, Ganderton C, Watson L. Modifying a shrug exercise can facilitate the upward rotator muscles of the scapula. *Clin Biomech (Bristol)* 2014;29(2):201-205. [PubMed](https://pubmed.ncbi.nlm.nih.gov/24342452/), [doi:10.1016/j.clinbiomech.2013.11.011](https://doi.org/10.1016/j.clinbiomech.2013.11.011). Abstract read.
