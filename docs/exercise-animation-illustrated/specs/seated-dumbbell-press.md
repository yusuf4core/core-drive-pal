# Seated dumbbell press

## Sources
- [Seated Overhead Press, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/45/seated-overhead-press/): dumbbells; head, shoulders and buttocks on the bench, feet flat, core braced, shoulder blades down and back; dumbbells at shoulder level, palms forward, shoulder width or slightly wider, wrists neutral; press overhead until the elbows are fully extended, elbows pointed a little in front for comfort; do not arch the low back.
- [Seated Dumbbell Shoulder Press, StrengthLog](https://www.strengthlog.com/seated-dumbbell-shoulder-press/): bench with a raised backrest, back pressed against it, dumbbells start at the shoulders, press to full arm extension without locking, no excessive low-back arch; primary front deltoids, secondary triceps and lateral deltoids.
- [Dicus et al. 2018, Stability of resistance training implement alters EMG activity during the overhead press, Int J Exerc Sci, PMC6033506](https://pmc.ncbi.nlm.nih.gov/articles/PMC6033506): start position shoulder abducted 90 degrees, forearm vertical, elbow 90 degrees, neutral spine; dumbbell anterior deltoid activity about 63% MVIC.

## Where sources disagree
- Lockout: ACE says fully extended; StrengthLog says do not lock. Chosen: elbows 160 to 180.
- Elbow position at the start: Dicus uses 90 degrees of pure abduction (elbows out to the side); ACE points the elbows slightly forward for comfort. Chosen: elbows out and slightly forward (about 30 degrees in front of the frontal plane), upper arms about level with the shoulders.
- Backrest angle: not given by any source. Common coaching uses an upright or near-upright backrest (about 75 to 90 degrees). Chosen: near upright, trunk 0 to 15 degrees leaning back.

## Start position
Seated on a bench with an upright backrest, head, upper back and buttocks against the pad, feet flat on the floor about hip width, knees about 90 degrees. Dumbbells at shoulder height just outside the shoulders, palms forward, forearms vertical, elbows about 90 degrees and slightly in front of the body, wrists straight. Shoulder blades down and back, core braced, small natural lumbar curve, head neutral, eyes forward.

## End position
Dumbbells pressed overhead until the arms are straight or nearly straight, finishing over the shoulders (slightly inward, not touching hard). Wrists stacked over the elbows. Body still against the bench, no extra low-back arch, head neutral.

## Middle position (if needed)
Not needed.

## Camera
Front three-quarter view at eye level: azimuth 30, elevation 5. Shows the forearm-vertical start, elbow angle and arms overhead, while still showing the trunk against the backrest and any back arch.

## Common faults
- Low back arched away from the backrest, chest thrust up.
- Elbows dropping far below shoulder height at the start, or flaring directly back behind the body.
- Wrists bent back, forearms not vertical.
- Dumbbells pressed forward of the head instead of over the shoulders.
- Head pushed forward, shrugging.
- Feet off the floor.

## Primary muscles
anterior deltoid, lateral deltoid, triceps

## Confidence
Medium. Start elbow (90) and lockout are sourced; shoulder start follows from Dicus. Trunk lean, hip and knee are coaching estimates.

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 30, "elevation": 5, "why": "Shows vertical forearms and elbow angle at the start, straight arms overhead at the end, and the trunk against the backrest."},
  "symmetric": true,
  "middle": false,
  "muscles": ["anterior deltoid", "lateral deltoid", "triceps"],
  "start": {"elbow": [70, 105], "shoulder": [65, 100], "trunk": [-15, 2], "hip": [80, 115], "knee": [75, 110], "spine": "neutral", "advisory": ["hip", "knee", "trunk"]},
  "end": {"elbow": [160, 180], "shoulder": [155, 180], "trunk": [-15, 2], "hip": [80, 115], "knee": [75, 110], "spine": "neutral", "advisory": ["hip", "knee", "trunk"]},
  "confidence": "medium",
  "coach_to_check": ["trunk lean back range (depends on backrest angle)", "hip and knee seated ranges", "end shoulder lower limit 155"],
  "frame_dropped": ["Hands shoulder width or a little wider"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 21, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 21, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- No absolute grip width at the bottom; handles up to about 30 cm above the shoulders are fine.
- Forearms near vertical, wrists over the elbows, elbows slightly in the scapular plane.
- End shoulder 155 to 180 and start upper arm 65 to 100; seat hip and knee and a recline of -15 to +2 depend on the machine.
- Press without arching or forced shrugging; the dumbbells finish above the shoulders, not touching.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against ACE Seated Overhead Press, StrengthLog Seated Dumbbell Shoulder Press
Issues: none
Notes: Back against the backrest, feet flat, dumbbells at shoulder height then pressed to full extension, deltoids tinted. Triceps are not tinted, which is a small omission. Front view cannot show the slightly forward elbows.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `seated-dumbbell-press`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity (Saeterbakken 2013, abstract).

### Positions

- **Start:** sitting on a bench with an upright back, back against it, feet flat on the floor. A dumbbell in each hand at shoulder level, palms forward, thumbs wrapped round, hands shoulder width apart or a little wider. Wrists straight. Shoulder blades drawn back and down.
- **Press:** both dumbbells go up together until the elbows are straight, without arching the lower back. The elbows point a little to the front.
- **Lower:** slowly, under control, back to shoulder level, the trunk still and the wrists straight.

### Bar or hand path

Each dumbbell rises in a straight line from beside the shoulder to over the shoulder joint, moving inwards as it goes.

### Tempo

1.2 s up, 0.4 s at the top, 1.8 s down, 0.4 s at the bottom. Loop 3.8 s. Every move eases in and out. Lowering is never faster than lifting. ACE says slowly and with control, with no numbers: these are close to the standing press clip’s.

### Breathing cue points

- Out on the press (frame 0 to 1.2 s).
- In on the way down (1.6 to 3.4 s).

From ACE: breathe out while pressing, in while lowering.

### Common faults the clip avoids

- Arching the lower back.
- Wrists bending back or forward.
- Losing contact with the bench.
- Letting the dumbbells drop on the way down.

### On these characters

- **“Shoulder level”.** The handles start 14 to 15 cm above the shoulder joints, which puts the wrists about 5 cm above them and the lower edges of the dumbbells just over the shoulders. A hand is 10 cm from wrist to handle, and with the handles any lower the elbows fold past 150°. My rule allows the handles 0 to 15 cm above the shoulder joints: the man is at its upper edge. The first build landed there by accident (it measured the shoulders with the arms up); I then wrote the height in on purpose, and the rule was not changed.
- **Elbows.** Bent 150° (him) and 155° (her) at the bottom, which is close to fully folded. Their short upper arms do this. Forearms are 10° to 11° from upright there.
- **Shoulder blades.** ACE holds them back and down throughout. Here the shoulder joints rise about 11 cm (him) and 8 cm (her) as the arms go overhead, which is the rig’s shoulder rhythm and is what makes the arms-up shape work. For the coach and the artist: whether that reads as a shrug.
- **Hand width.** 1.5 times the shoulder joints’ width at the bottom, 1.15 at the top. Mine: ACE says shoulder width or slightly wider.
- **Bench back.** It stops at the shoulders. ACE has the head against it too. A taller back would meet her ponytail.
- **Trunk.** Upright. A real seat back leans a few degrees.
- **Spotter.** ACE describes one. None is drawn.
- Saeterbakken 2013 compared seated and standing, barbell and dumbbell presses. It gives no positions.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Dumbbells start at shoulder level (cm the handles sit above the shoulder joints) | 15 | 14 | 0 to 15 at bottom |
| Lockout over the shoulder joints (cm) | -0.0 | -0.0 | -5 to 5 at top |
| Elbows straight at lockout | 5.0 to 5.0 | 5.0 to 5.0 | 0 to 10 at top |
| Forearms upright at the bottom (° from vertical) | 10 to 11 | 11 to 11 | 0 to 25 at bottom |
| Hands shoulder width or a little wider (grip width / shoulder width) | 1.1 to 1.5 | 1.1 to 1.5 | 1.0 to 1.6, every frame |
| Palms face forward (° from facing straight ahead) | 4.1 to 22 | 4.9 to 21 | 0 to 25, every frame |
| Trunk upright, no arch: trunk | -0.0 to 0.1 | 0.3 to 0.5 | -5 to 5, every frame |
| Back against the bench back (cm gap) | -0.4 to -0.4 | -0.4 to -0.4 | -0.6 to 1.5, every frame |
| Seated on the bench (cm gap) | -0.6 to -0.6 | -0.6 to -0.6 | -0.6 to 1.5, every frame |
| Dumbbells clear the head and shoulders (cm) | 7.4 to 52 | 5.4 to 50 | 0.5 to 999, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the spine (° between head and trunk) | 0.6 to 0.6 | 1.5 to 1.8 | 0 to 20, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 185°/s (upperarm_twist_01_r, frame 15) | 187°/s (upperarm_twist_01_l, frame 15) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (leg in seat_pad, frame 0) | 0.6 (leg in seat_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: seated overhead press. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/45/seated-shoulder-press/). Read 17 December 2026.
- Saeterbakken AH, Fimland MS. Effects of body position and loading modality on muscle activity and strength in shoulder presses. *J Strength Cond Res* 2013;27(7):1824-1831. [PubMed](https://pubmed.ncbi.nlm.nih.gov/23096062/), [doi:10.1519/JSC.0b013e318276b873](https://doi.org/10.1519/JSC.0b013e318276b873). Abstract read.
