# Dumbbell Romanian deadlift

## Sources
- [ACE Technique Series: Romanian Deadlift, American Council on Exercise](https://www.acefitness.org/education-and-resources/professional/prosource/january-2016/5767/ace-technique-series-romanian-deadlift): hip-width feet, slight constant knee bend, load slides down the thighs, depth to knee or mid-shin, chin tucked and eyes to the floor, faults (rounding, squatting, load drifting, looking in a mirror), dumbbells allowed.
- [Dumbbell Romanian Deadlift, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/dumbbell-romanian-deadlift): hip-width stance, neutral grip with dumbbells at the sides or front of thighs, slight knee bend throughout, lower to about mid-shin, stop just short of full hip extension at the top, primary hamstrings and glutes.
- [Lee et al. 2018, An electromyographic and kinetic comparison of conventional and Romanian deadlifts, J Exerc Sci Fit (PMC6323186)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186): RDL cued at about 15 degrees knee flexion but lifters actually used 34 +/- 13 degrees; hip flexion 80 +/- 16 degrees, ankle near 90 (shin close to vertical); stance 100% of pelvic width; bar kept in contact with the legs.

## Where sources disagree
- Top position: NASM stops just short of full hip extension to keep tension; ACE returns to standing with a slight knee bend. Both keep the knees soft. Chosen: stand tall at the hips (hip 170 to 180) with knees soft but nearly straight (160 to 180). The house rule of knee at least 170 is loosened to 160 because every source keeps a slight bend.
- Depth: ACE says knee height to mid-shin, NASM mid-shin, Lee et al. went towards the floor. Chosen: dumbbells at knee to mid-shin with a neutral spine.
- Grip: NASM uses neutral (palms facing in, dumbbells at the sides); ACE barbell-derived version is pronated in front of the thighs. Chosen: dumbbells in front of the thighs, palms facing the body, which keeps the load over the midfoot.
- Knee bend through the lift (corrected 19 December 2026): the clip check wanted 10 to 35 degrees of knee flexion in every frame, but no source gives a 10 degree floor. ACE and NASM say only "slight knee bend"; Lee et al. 2018 (PMC6323186) cue about 15 degrees and measured up to 34 at depth; this spec's start is about 0 to 15. The check is now 0 to 35, and the standing rule (at most 10 at the top) is unchanged.

## Start position
- Standing tall, feet hip-width, toes forward. Knees soft (about 0 to 15 degrees of flexion), hips fully extended, trunk vertical.
- Dumbbells hang at arm's length touching the front of the thighs, over the midfoot. Shoulders set back and down, chest lifted.
- Spine neutral. Head neutral, eyes forward or slightly down.

## End position
- Hips pushed back, trunk tipped forward about 50 to 80 degrees from vertical with a flat back.
- Knee bend barely changes from the start (inside angle about 145 to 170). Shins stay near vertical: the knees do not travel forward.
- Dumbbells slide down the thighs to knee height or mid-shin, staying close to the legs and roughly over the midfoot.
- Arms hang straight down. Spine neutral, chin tucked, eyes to the floor a little ahead of the feet.

## Middle position (if needed)
Not needed.

## Camera
Side view (azimuth 90, elevation 5). The hip hinge, flat back, near-vertical shins and the dumbbells' path over the midfoot are all sagittal-plane features. A slight offset (azimuth 80) may help if the two dumbbells overlap.

## Common faults
- Rounded lower or upper back, or the head craned up to a mirror.
- Knees bending and travelling forward so it becomes a squat.
- Dumbbells drifting forward away from the legs.
- Locked, hyperextended knees.
- Leaning back past vertical at the top.

## Primary muscles
hamstrings, glutes

## Confidence
Medium. Start and end shapes are well sourced. Exact trunk and hip ranges are derived from the joint geometry and the Lee et al. means (coach to check).

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "The hinge, flat back, vertical shins and the dumbbell path over the midfoot are all in the sagittal plane."},
  "symmetric": true,
  "middle": false,
  "muscles": ["hamstrings", "glutes"],
  "start": {"standing": true, "knee": [160, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "load_fwd_cm": [-5, 10], "advisory": ["load_fwd_cm"]},
  "end": {"knee": [145, 172], "hip": [60, 115], "trunk": [50, 85], "ankle": [-5, 15], "spine": "neutral", "load_fwd_cm": [-5, 10], "advisory": ["load_fwd_cm"]},
  "confidence": "medium",
  "coach_to_check": ["end trunk 50 to 85", "end hip 60 to 110", "start knee lower bound 160 (soft knees)", "load_fwd_cm ranges"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 36, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 36, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Trunk about 50 to 85, hip 60 to 115, top knee 160 to 180; knee change modest.
- Load close to the thighs and shins, depth by hamstring tension, neutral neck and spine.
- The dumbbells alone need not be over the foot: balance is the combined mass.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light). Re-reviewed on 19 December 2026 after the pose changed.

Verdict: MINOR
Reviewed: 19 December 2026, against NASM Dumbbell Romanian Deadlift, ACE Technique Series Romanian Deadlift
Issues:
- Both, end: the dumbbells hang a little in front of the shins. Keep them close, sliding down the legs (ACE Technique Series: bar stays against the body).
- Woman, end: the head hangs below the line of the spine. Keep the neck in line, eyes toward the floor ahead (ACE Technique Series).
Notes: Soft knees, hips pushed back, flat back, dumbbells to about mid-shin, glutes and hamstrings tinted: right exercise and depth.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `dumbbell-rdl`. Library id: `db-rdl`. Bodies: male and female.
Evidence: written guidance for the dumbbell version (NASM), measured angles for the barbell version (Lee 2018, Table 3).
No measured study of the dumbbell version was found: the hip and trunk angles are the barbell ones.

### Positions

- **Start:** standing just short of fully upright, feet hip-width, a dumbbell in each hand at the sides, palms facing
  in, knees soft, shoulders back and down.
- **Descent:** hips travel back, trunk hinges forward with a flat back, the arms hang plumb and the dumbbells go down
  beside the legs.
- **Bottom:** handles at mid-shin or a little above, knees still only soft, head in line with the trunk.
- **Ascent:** hips drive forward to standing. No lean back at the top.

### Bar or hand path

Straight down and up beside the legs, under the shoulder joints, over the midfoot. The dumbbells never touch the legs.

NASM holds the dumbbells at the sides with a neutral grip. Several commercial pages (Sweat, Bodybuilding.com) hold
them in front of the thighs, palms facing back, as a bar would be. The clip follows NASM: at the sides the dumbbells
pass the knees without the hands having to move round them.

### Tempo

2.5 s down, 0.3 s at the bottom, 1.5 s up, 0.5 s standing. Loop 4.8 s, the same as the barbell clip. Every move eases
in and out. Lowering is never faster than lifting. NASM gives no tempo.

### Breathing cue points

- In and brace at the top (frame 0).
- Hold on the way down.
- Out as the hips come through on the way up (from about 3.6 s).

NASM gives no breathing for this exercise. These are the barbell clip’s cue points, from the general rule in the NSCA
text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Rounding the lower back.
- Bending the knees too much, which turns the lift into a squat.
- Jerky movement.
- Going lower than the back can stay flat for.

### On these characters

The depth is set by the handles (72% of the way up the shin from the ankle joint), unless the trunk would have to go
past 78° from upright to get there: then the trunk stops at 78° and the handles finish higher. On both bodies the
trunk reaches 78° first, and the handles finish 70% (her) and 80% (him) of the way up the shin: nearer the knee than
NASM’s “mid-shin or slightly above”, and at the top edge of what the check allows. Going lower with arms this
straight would need more knee bend or a rounder back than the spec gives. For the coach to decide.

### Checks and what the clips measure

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

### Sources

- NASM exercise library. [Dumbbell Romanian deadlift](https://www.nasm.org/resource-center/exercise-library/dumbbell-romanian-deadlift). Feet hip-width, dumbbells at the sides with a neutral grip, slight knee bend, hinge to mid-shin height or slightly above, stand to just short of full hip extension.
- Lee S, Schultz J, Timgren J, Staelgraeve K, Miller M, Liu Y. An electromyographic and kinetic comparison of conventional and Romanian deadlifts. *J Exerc Sci Fit* 2018;16(3):87-93. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/). Barbell version: hip flexion at the bottom 80 ± 16°.
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Breathing rule. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
