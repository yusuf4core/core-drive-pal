# Seated dumbbell press

Status: **needs coach review**. Clip id: `seated-dumbbell-press`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity (Saeterbakken 2013, abstract).

## Positions

- **Start:** sitting on a bench with an upright back, back against it, feet flat on the floor. A dumbbell in each hand at shoulder level, palms forward, thumbs wrapped round, hands shoulder width apart or a little wider. Wrists straight. Shoulder blades drawn back and down.
- **Press:** both dumbbells go up together until the elbows are straight, without arching the lower back. The elbows point a little to the front.
- **Lower:** slowly, under control, back to shoulder level, the trunk still and the wrists straight.

## Bar or hand path

Each dumbbell rises in a straight line from beside the shoulder to over the shoulder joint, moving inwards as it goes.

## Tempo

1.2 s up, 0.4 s at the top, 1.8 s down, 0.4 s at the bottom. Loop 3.8 s. Every move eases in and out. Lowering is never faster than lifting. ACE says slowly and with control, with no numbers: these are close to the standing press clip’s.

## Breathing cue points

- Out on the press (frame 0 to 1.2 s).
- In on the way down (1.6 to 3.4 s).

From ACE: breathe out while pressing, in while lowering.

## Common faults the clip avoids

- Arching the lower back.
- Wrists bending back or forward.
- Losing contact with the bench.
- Letting the dumbbells drop on the way down.

## On these characters

- **“Shoulder level”.** The handles start 14 to 15 cm above the shoulder joints, which puts the wrists about 5 cm above them and the lower edges of the dumbbells just over the shoulders. A hand is 10 cm from wrist to handle, and with the handles any lower the elbows fold past 150°. My rule allows the handles 0 to 15 cm above the shoulder joints: the man is at its upper edge. The first build landed there by accident (it measured the shoulders with the arms up); I then wrote the height in on purpose, and the rule was not changed.
- **Elbows.** Bent 150° (him) and 155° (her) at the bottom, which is close to fully folded. Their short upper arms do this. Forearms are 10° to 11° from upright there.
- **Shoulder blades.** ACE holds them back and down throughout. Here the shoulder joints rise about 11 cm (him) and 8 cm (her) as the arms go overhead, which is the rig’s shoulder rhythm and is what makes the arms-up shape work. For the coach and the artist: whether that reads as a shrug.
- **Hand width.** 1.5 times the shoulder joints’ width at the bottom, 1.15 at the top. Mine: ACE says shoulder width or slightly wider.
- **Bench back.** It stops at the shoulders. ACE has the head against it too. A taller back would meet her ponytail.
- **Trunk.** Upright. A real seat back leans a few degrees.
- **Spotter.** ACE describes one. None is drawn.
- Saeterbakken 2013 compared seated and standing, barbell and dumbbell presses. It gives no positions.

## Checks and what the clips measure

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

## Sources

- ACE Exercise Library: seated overhead press. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/45/seated-shoulder-press/). Read 17 December 2026.
- Saeterbakken AH, Fimland MS. Effects of body position and loading modality on muscle activity and strength in shoulder presses. *J Strength Cond Res* 2013;27(7):1824-1831. [PubMed](https://pubmed.ncbi.nlm.nih.gov/23096062/), [doi:10.1519/JSC.0b013e318276b873](https://doi.org/10.1519/JSC.0b013e318276b873). Abstract read.
