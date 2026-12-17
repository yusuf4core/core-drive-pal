# Hammer curl (dumbbells, standing)

Status: **needs coach review**. Clip id: `hammer-curl`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity across grips (Coratella 2023, abstract).
Builds on `specs/dumbbell-curl.md`: the same stance, tempo and arm path, with the palms facing each other.

## Positions

- **Start:** standing tall, a dumbbell in each hand at arm’s length beside the thighs, palms facing the body, elbows straight. Shoulder blades down and back, head in line with the spine.
- **Curl:** the elbows bend and the dumbbells rise towards the front of the shoulders. The palms keep facing each other, the wrists stay straight, the elbows do not travel forward and the shoulders do not shrug.
- **Top:** dumbbells near the front of the shoulders.
- **Lower:** slowly back to straight elbows, the same grip all the way.

## Bar or hand path

Each dumbbell follows an arc about the elbow, its handle pointing fore and aft. The elbows drift forward by no more than 5 cm.

## Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting. ACE says “slowly” both ways and gives no numbers: these are the dumbbell curl clip’s.

## Breathing cue points

- Out on the curl (frame 0 to 1.0 s).
- In on the way down (1.3 to 3.3 s).

From ACE: breathe out as the elbows bend, in as they straighten.

## Common faults the clip avoids

- Arching the lower back or swinging the trunk.
- Elbows travelling forward.
- Wrists bending.
- Shrugging.

## On these characters

- **Feet.** ACE describes a split stance. The clip stands with the feet level, as in the dumbbell curl. For the coach to decide.
- **Both arms together.** ACE allows one arm at a time or both.
- **Hands wide of the shoulders.** With the handles fore and aft, a dumbbell’s head has to pass the outside of the thigh. On these bodies that puts the wrists 7 cm (him) and 10 cm (her) outside the shoulder joints, so the arms hang a little away from the body. The elbows are 4 cm (him) and 5 cm (her) outside the shoulder joints; the rule allows 9.
- **Elbows.** The arms start 9° (him) and 2° (her) short of straight, not fully straight as ACE says, so the hands stay closed on the handles without the elbow locking. The dumbbell curl does the same.
- **Arm proportions.** The forearms are long for the upper arms, so at the top the dumbbells are in front of the shoulders, not touching them.
- Coratella 2023 measured ten bodybuilders: the biceps worked less with the neutral grip than with the palms up (the abstract gives 12% less on the way up). It supports what the exercise is for, not the positions.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| No swinging: trunk | -0.0 to -0.0 | 0.2 to 0.2 | -3 to 3, every frame |
| Upper arms by the sides (° forward of vertical) | -1.1 to 9.0 | -1.1 to 9.0 | -5 to 15, every frame |
| Elbows move little (cm) | 4.1 | 2.7 | at most 5.0 |
| Arms nearly straight at the bottom: elbow | 8.7 to 8.7 | 2.3 | 0 to 15 at bottom |
| Elbows fully bent at the top | 135 to 135 | 131 to 132 | peak 120 to 150 |
| Wrists neutral, from the side (° of bend between hand and forearm) | 0.1 to 3.5 | 0.0 to 6.7 | 0 to 10, every frame |
| Elbows close to the body (cm outside the shoulder joint) | 3.6 to 3.8 | 5.0 to 5.2 | -3 to 9, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 1.6 to 21 | 1.9 to 20 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| Palms face each other (° from facing straight inwards) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 20, every frame |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 276°/s (thumb_02_r, frame 17) | 277°/s (thumb_03_l, frame 17) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- ACE Exercise Library: hammer curl. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl/). Read 17 December 2026.
- Coratella G, Tornatore G, Longo S, et al. Biceps brachii and brachioradialis excitation in biceps curl exercise: different handgrips, different synergy. *Sports (Basel)* 2023;11(3):64. [PubMed](https://pubmed.ncbi.nlm.nih.gov/36976950/), [doi:10.3390/sports11030064](https://doi.org/10.3390/sports11030064). Abstract read.
