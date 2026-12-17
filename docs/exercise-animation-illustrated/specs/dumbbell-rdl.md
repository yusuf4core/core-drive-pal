# Dumbbell Romanian deadlift

Status: **needs coach review**. Clip id: `dumbbell-rdl`. Library id: `db-rdl`. Bodies: male and female.
Evidence: written guidance for the dumbbell version (NASM), measured angles for the barbell version (Lee 2018, Table 3).
No measured study of the dumbbell version was found: the hip and trunk angles are the barbell ones.

## Positions

- **Start:** standing just short of fully upright, feet hip-width, a dumbbell in each hand at the sides, palms facing
  in, knees soft, shoulders back and down.
- **Descent:** hips travel back, trunk hinges forward with a flat back, the arms hang plumb and the dumbbells go down
  beside the legs.
- **Bottom:** handles at mid-shin or a little above, knees still only soft, head in line with the trunk.
- **Ascent:** hips drive forward to standing. No lean back at the top.

## Bar or hand path

Straight down and up beside the legs, under the shoulder joints, over the midfoot. The dumbbells never touch the legs.

NASM holds the dumbbells at the sides with a neutral grip. Several commercial pages (Sweat, Bodybuilding.com) hold
them in front of the thighs, palms facing back, as a bar would be. The clip follows NASM: at the sides the dumbbells
pass the knees without the hands having to move round them.

## Tempo

2.5 s down, 0.3 s at the bottom, 1.5 s up, 0.5 s standing. Loop 4.8 s, the same as the barbell clip. Every move eases
in and out. Lowering is never faster than lifting. NASM gives no tempo.

## Breathing cue points

- In and brace at the top (frame 0).
- Hold on the way down.
- Out as the hips come through on the way up (from about 3.6 s).

NASM gives no breathing for this exercise. These are the barbell clip’s cue points, from the general rule in the NSCA
text: breathe out through the hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Rounding the lower back.
- Bending the knees too much, which turns the lift into a squat.
- Jerky movement.
- Going lower than the back can stay flat for.

## On these characters

The depth is set by the handles (72% of the way up the shin from the ankle joint), unless the trunk would have to go
past 78° from upright to get there: then the trunk stops at 78° and the handles finish higher. On both bodies the
trunk reaches 78° first, and the handles finish 70% (her) and 80% (him) of the way up the shin: nearer the knee than
NASM’s “mid-shin or slightly above”, and at the top edge of what the check allows. Going lower with arms this
straight would need more knee bend or a rounder back than the spec gives. For the coach to decide.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 26 of 26 pass, female: 26 of 26 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Dumbbells stay over the midfoot (cm, + is forward) | -2.3 to 8.7 | -0.7 to 9.1 | -4 to 10, every frame |
| Knees soft and nearly fixed: knee flexion | 12 to 23 | 12 to 23 | 10 to 35, every frame |
| Knee angle changes little (no squatting the weight) | 11 to 11 | 11 | at most 12 |
| Hip flexion at the bottom (Lee 2018, barbell: 80 ± 16) | 98 to 98 | 98 to 98 | peak 64 to 100 |
| Trunk lean at the bottom | 78 | 78 | peak 55 to 80 |
| Standing just short of upright at the top: trunk | 4.0 | 4.2 | 0 to 8 at top |
| Handles reach mid-shin or a little above (share of the shin: 0 at the ankle joint, 1 at the knee joint) | 0.8 | 0.7 | 0.4 to 0.8 at bottom |
| Arms straight: elbow | 5.7 to 6.2 | 5.6 to 6.3 | 0 to 12, every frame |
| Arms close to vertical (° from vertical) | 0.0 to 26 | 0.0 to 26 | 0 to 30, every frame |
| Dumbbells travel beside the legs, never into them (cm clear of the legs) | 2.0 to 6.2 | 2.1 to 5.7 | 1.0 to 12, every frame |
| Both hands move together: wrist heights (cm apart) | 0.6 to 1.0 | 0.0 to 0.6 | 0 to 1.5, every frame |
| Palms face each other (° from facing straight inwards) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 20, every frame |
| Wrists neutral, seen from the side (° of bend between hand and forearm) | 0.2 to 0.2 | 0.2 to 0.2 | 0 to 15, every frame |
| Dumbbells clear the body (cm) | 2.0 to 6.2 | 2.1 to 5.7 | 0.5 to 999, every frame |
| Hands closed on the handles (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the trunk (° between them) | 1.0 to 27 | 0.1 to 26 | 0 to 30, every frame |
| Knees over the toes (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Lowering is slower than lifting | 2.5 s down, 1.5 s up | 2.5 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 93°/s (clavicle_r, frame 107) | 93°/s (clavicle_l, frame 107) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- NASM exercise library. [Dumbbell Romanian deadlift](https://www.nasm.org/resource-center/exercise-library/dumbbell-romanian-deadlift). Feet hip-width, dumbbells at the sides with a neutral grip, slight knee bend, hinge to mid-shin height or slightly above, stand to just short of full hip extension.
- Lee S, Schultz J, Timgren J, Staelgraeve K, Miller M, Liu Y. An electromyographic and kinetic comparison of conventional and Romanian deadlifts. *J Exerc Sci Fit* 2018;16(3):87-93. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/). Barbell version: hip flexion at the bottom 80 ± 16°.
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Breathing rule. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
