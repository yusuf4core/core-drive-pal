# Barbell shrug

Status: **needs coach review**. Clip id: `barbell-shrug`. Bodies: male and female.
Evidence: written guidance (ACE’s barbell shrug and standing dumbbell shrug pages) and measured muscle activity in the standard shrug (Pizzari 2014, according to PubMed, abstract). No source gives a height in centimetres.

## Positions

- **Start:** standing tall, knees slightly bent, hips straight. Bar at arm’s length in front of the thighs, palms down, hands about shoulder width apart. Arms straight.
- **Shrug:** the shoulders rise straight up towards the ears, as high as they go. The arms stay straight and the bar rides up with them.
- **Top:** a short hold.
- **Lower:** slowly back to the start.

## Bar or hand path

Straight up and down in front of the thighs, by as much as the shoulders rise. Nothing else moves.

## Tempo

0.9 s up, 0.5 s at the top, 1.6 s down, 0.4 s at the bottom. Loop 3.4 s. Every move eases in and out. Lowering is never faster than lifting. ACE says only to lower slowly.

## Breathing cue points

- Out on the shrug (frame 0 to 0.9 s).
- In on the way down (1.4 to 3.0 s).

ACE’s standing shrug page: breathe out on the way up and in on the way down. Its barbell page gives no cue.

## Common faults the clip avoids

- Rolling the shoulders. ACE: do not roll them.
- Bending the elbows to lift the bar.
- Arching the lower back or swinging the trunk.
- Bending the wrists.
- Pushing the head forward.

## On these characters

- **How high.** ACE says as high as possible. The clip lifts the collarbones 22°, which raises the shoulder joints 7.7 cm on him and 5.5 cm on her. That figure is mine: no source gives one, and a coach should say whether it reads as a full shrug.
- **The collar.** At the top his crew neck pulls into a V and the cloth over the shoulders bunches towards the neck. It reads as a shrug at app size. An artist should look at it close up.
- **Straight up.** The collarbones turn about the body’s front-to-back line only, so the shoulder joints do not move forward or back.
- **Arms.** The upper arms sit about 16° forward of vertical so the bar clears the thighs, as in the reverse curl. Her left elbow is nearly locked and her right is a few degrees bent: one straight bar runs through hands on arms that differ by a millimetre or two.
- **Palms.** The gripping side of the hands is 23° to 24° from facing straight back, near the edge of the 25° rule, because the hands hang tilted with the forward arms. His fingers sit 0.8 cm into the bar, which is the limit of the closed-hand rule.
- **Feet.** ACE’s barbell page gives no stance and its dumbbell page uses a split stance. The clip stands with the feet level, as in the curls.
- **Pizzari 2014** compared the standard shrug, arms by the sides, with a shrug at 30° of abduction, and found more upper and lower trapezius activity in the second. The clip is the standard shrug, which is what the library lists.
- **Plates** are small (30 cm across), as in the barbell curl.

## Checks and what the clips measure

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

## Sources

- ACE Exercise Library: shrug (barbell). [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/72/shrug/). Read 17 December 2026.
- ACE Exercise Library: standing shrug (dumbbells). [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/75/standing-shrug/). Read 17 December 2026.
- Pizzari T, Wickham J, Balster S, Ganderton C, Watson L. Modifying a shrug exercise can facilitate the upward rotator muscles of the scapula. *Clin Biomech (Bristol)* 2014;29(2):201-205. [PubMed](https://pubmed.ncbi.nlm.nih.gov/24342452/), [doi:10.1016/j.clinbiomech.2013.11.011](https://doi.org/10.1016/j.clinbiomech.2013.11.011). Abstract read.
