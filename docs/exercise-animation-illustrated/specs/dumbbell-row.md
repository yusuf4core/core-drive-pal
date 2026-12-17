# Dumbbell bent-over row

Status: **needs coach review**. Clip id: `dumbbell-row`. Bodies: male and female.
Evidence: the barbell row’s sources (`specs/barbell-row.md`: ACE’s bent-over row, which is a barbell page; Fenwick 2009; NSCA). **No source read for this spec describes the two-dumbbell version.** NASM has no page at the addresses tried and ACE’s page is the barbell one. What differs from the barbell row (the grip, where the hands hang and where they finish) is mine and is for the coach to settle.

## Positions

- **Start:** hinged forward with the trunk a little above parallel, knees soft, back flat, as the barbell row. A dumbbell in each hand, palms facing each other, arms hanging straight under the shoulders.
- **Pull:** the dumbbells come up beside the trunk, elbows close to the sides and travelling back past it.
- **Top:** hands beside the lower ribs, elbows bent past a right angle (about 120°).
- **Lower:** back to long arms. The trunk does not move.

## Bar or hand path

Each hand travels a straight line from under the shoulder to beside the trunk, 45% of the way from hip to shoulder. The hands rise 36 to 38 cm. Both move together.

## Tempo

0.9 s up, 0.3 s held, 1.4 s down, 0.4 s at the bottom. Loop 3.0 s, as the barbell row. Every move eases in and out.

## Breathing cue points

- Out on the pull (0 to 0.9 s).
- In on the way down (1.2 to 2.6 s).

As the barbell row’s spec. ACE’s page gives no breathing cue.

## Common faults the clip avoids

- Trunk rising with the pull (Fenwick 2009 supports the still trunk).
- Rounded back.
- Elbows flaring wide (mine, for the neutral grip).

## On these characters

- **Grip.** Neutral: palms facing each other, handles fore and aft. A palms-back grip with the elbows wider is also taught. Which one the app shows is for the coach.
- **How wide.** The hands hang 6.5 cm (him) and 7.5 cm (her) outside the shoulder joints. That is as near the body as leaves the dumbbell heads 1.5 cm clear of the thighs and the trunk all the way up.
- **Where the hands finish.** Beside the trunk, about 2 cm below the line from hip to shoulder. The elbows end 6 cm outside the shoulder joints.
- **Seen from the app’s camera,** her near dumbbell is in front of her shorts at the top, dark on dark. It is clear of the body by 1.8 cm, but it is hard to read at app size.
- **The first build failed two rules.** The palms faced outwards (a quarter turn the wrong way), and the arms were 13° to 15° bent at the bottom. Both were solver faults and both were fixed. The rules did not change.
- **An arm snapped straight, and no frame rule caught it.** In the first full render both arms went from 9° bent to straight in one frame at the end of the lowering (the elbow joint moved 18.5 mm in that frame, against 11 mm in the frame before). The joint-jump rule allows up to twice the neighbouring frame, so it passed. The flicker check on the rendered frames flagged it. The cause was the solver asking the arm to reach past its length; the arms now stop 6° short of straight and the render was done again. Whether the joint-jump rule should be tighter at the end of a move is for you: I did not change it.
- **Trunk angle, knee bend and stance** are the barbell row’s.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Trunk a little above parallel | 63 to 63 | 63 to 63 | 60 to 80, every frame |
| Trunk does not move | 0.0 | 0.1 | at most 3 |
| Knees soft | 33 to 34 | 32 to 33 | 15 to 35, every frame |
| Arms straight at the bottom: elbow | 6.0 to 6.0 | 6.0 to 6.0 | 0 to 12 at bottom |
| Hands hang under the shoulders at the bottom (cm, + is towards the feet) | 0.4 to 0.4 | 0.3 to 0.3 | -4 to 4 at bottom |
| Elbows bend past a right angle at the top | 118 to 121 | 120 to 121 | peak 95 to 150 |
| Hands come up beside the trunk at the top (cm below the line from hip to shoulder) | 1.7 to 1.8 | 2.1 to 2.2 | -4 to 12 at top |
| Elbows close to the sides at the top (cm outside the shoulder joints) | 6.4 to 6.5 | 5.6 | -6 to 10 at top |
| Both hands move together: wrist heights (cm apart) | 0.0 to 0.5 | 0.0 to 0.1 | 0 to 1.5, every frame |
| Palms face each other (° from facing straight inwards) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 20, every frame |
| Wrists straight, seen from the side | 0.0 to 2.0 | 0.0 to 2.1 | 0 to 20, every frame |
| Dumbbells clear the body (cm) | 1.5 to 35 | 1.8 to 13 | 0.5 to 999, every frame |
| Hands closed on the handles (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the trunk (° between them) | 25 to 25 | 23 to 24 | 0 to 30, every frame |
| Knees over the toes (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Lowering is slower than lifting | 1.4 s down, 0.9 s up | 1.4 s down, 0.9 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.3 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 203°/s (upperarm_twist_01_l, frame 14) | 206°/s (upperarm_twist_01_r, frame 14) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
<!-- checks:end -->

## Sources

- ACE Exercise Library: bent-over row (barbell). [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/). Read 17 December 2026.
- Fenwick CMJ, Brown SHM, McGill SM. Comparison of different rowing exercises: trunk muscle activation and lumbar spine motion, load, and stiffness. *J Strength Cond Res* 2009;23(2):350-358. [PubMed](https://pubmed.ncbi.nlm.nih.gov/19197209/). As cited in the barbell row’s spec, not re-read for this one.
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, bent-over row. As cited in the barbell row’s spec, not re-read. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
