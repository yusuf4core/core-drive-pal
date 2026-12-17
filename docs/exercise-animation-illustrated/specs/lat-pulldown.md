# Lat pulldown (cable, overhand, to the front)

Status: **needs coach review**. Clip id: `lat-pulldown`. Bodies: male and female.
Evidence: written guidance (ACE, read on 17 December 2026) and measured grip effects (Andersen 2014, Lusk 2010). No source gives joint angles.

## Positions

- **Start:** seated with the thigh pads snug, feet flat. Overhand grip wider than the shoulders, arms long overhead. A slight lean back.
- **Pull:** the shoulder blades draw down first, then the elbows drive straight down towards the sides. The lean does not grow.
- **Bottom:** bar close to the top of the chest, under the chin. Stop when the elbows would have to travel back, not down.
- **Return:** slowly back to long arms, letting the shoulder blades rise at the end.

## Bar or hand path

Close to vertical, in front of the face, to the upper chest.

## Tempo

1.1 s down, 0.3 s at the bottom, 1.8 s back up, 0.4 s at the top. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting.

## Breathing cue points

- Out on the pull (ACE).
- In on the way back up.

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Leaning far back and rowing the bar down.
- Pulling behind the neck.
- Shrugged shoulders at the bottom.
- Letting the weight snatch the arms up.

## On these characters

These characters’ upper arms are short for their forearms, as drawn on the reference sheets (0.26 m and 0.26 m for him, 0.235 m and 0.25 m for her). With the forearms upright and the elbows short of fully bent, that limits how low the bar can come. The solver widens the grip until the bar passes under the chin: 1.8 times the shoulder joints for him (0.82 m, bar 10 cm under the chin) and 1.9 times for her (0.67 m, bar 2.4 cm under the chin, 3 cm off the chest). Hers stops at the collarbones, which is higher than ACE describes. Andersen 2014 found similar muscle activity for grips from 1 to 2 times shoulder width, so the wide grip is within what was studied. A coach should decide whether her clip is acceptable. The rule on bar height was first drafted as a distance from the shoulder joints, before the research. It was rewritten from ACE’s wording as a distance under the chin.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Arms long at the top: elbow | 12 to 12 | 12 to 12 | 5 to 30 at top |
| Bar finishes under the chin, at the upper to mid chest (cm from the chin down to the bar) | 10 | 2.4 | 2 to 20 at bottom |
| Bar close to the chest at the bottom (cm gap) | 2.0 | 3.2 | 0 to 4 at bottom |
| Bar passes in front of the face (cm) | 2.0 to 18 | 2.0 to 18 | 0.5 to 999, every frame |
| A slight lean back, no more | -13 to -4.0 | -13 to -3.7 | -25 to 0, every frame |
| No swinging: trunk angle change | 8.8 | 9.1 | at most 15 |
| Elbows drawn down at the bottom: elbow | 133 to 135 | 138 to 138 | 80 to 140 at bottom |
| Forearms upright at the bottom (° from vertical) | 21 to 22 | 11 to 11 | 0 to 25 at bottom |
| Grip wider than the shoulders (grip width / shoulder width) | 1.8 to 1.8 | 1.9 to 1.9 | 1.3 to 1.9, every frame |
| Seated: hips on the seat (cm) | -0.7 to -0.5 | -0.6 to -0.6 | -1.5 to 1.0, every frame |
| Knees at a right angle | 88 to 88 | 88 to 88 | 80 to 100, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.1 s up | 1.8 s down, 1.1 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 262°/s (upperarm_twist_01_l, frame 14) | 260°/s (upperarm_twist_01_l, frame 15) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.7 (trunk in thigh_pad-1, frame 0) | 0.6 (leg in seat_pad, frame 31) | at most 1.0 |
<!-- checks:end -->

## Sources

- ACE Exercise Library: seated lat pulldown. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/158/seated-lat-pulldown/)
- Andersen V, Fimland MS, Wiik E, Skoglund A, Saeterbakken AH. Effects of grip width on muscle strength and activation in the lat pull-down. *J Strength Cond Res* 2014;28(4):1135-1142. [PubMed](https://pubmed.ncbi.nlm.nih.gov/24662157/), doi:[10.1097/JSC.0000000000000232](https://doi.org/10.1097/JSC.0000000000000232)
- Lusk SJ, Hale BD, Russell DM. Grip width and forearm orientation effects on muscle activity during the lat pull-down. *J Strength Cond Res* 2010;24(7):1895-1900. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20543740/), doi:[10.1519/JSC.0b013e3181ddb0ab](https://doi.org/10.1519/JSC.0b013e3181ddb0ab)
