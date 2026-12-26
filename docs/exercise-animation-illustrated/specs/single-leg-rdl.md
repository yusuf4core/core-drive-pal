# Single-leg dumbbell RDL

## Sources
- [Single-arm, single-leg Romanian dead lift, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/127/single-arm-single-leg-romanian-dead-lift): balance on one leg with the dumbbell in the opposite hand, standing knee slightly bent, back straight, lean forward from the hip, the dumbbell lowers straight in front of the standing leg, the free leg straightens behind with the toes pointing down; pause balanced at the top.
- [Mo et al. 2023, Effects of loading positions on trunk and hip muscle activation during flywheel and dumbbell single-leg Romanian deadlift, Frontiers in Physiology](https://www.frontiersin.org/articles/10.3389/fphys.2023.1264604/full): stance knee held at about 15 degrees of flexion throughout, trunk lowered to about parallel with the floor; dumbbell held in the opposite hand (contralateral) or same hand; gluteus maximus and biceps femoris most active, gluteus maximus higher with the contralateral hold.
- [Dumbbell Romanian deadlift, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/dumbbell-romanian-deadlift): hinge by pushing the hips back with a neutral spine and slight knee bend, lower to about mid-shin or just above, spine position before depth; faults are rounding, too much knee bend (becomes a squat), momentum; hamstrings and glutes primary.
- [Lee et al. 2018, An electromyographic and kinetic comparison of conventional and Romanian deadlifts, J Exerc Sci Fit (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/): two-legged RDL performed with about 15 degrees of target knee flexion; at the bottom hip flexion about 80 and knee flexion about 34 degrees (mean), used here to bound the hinge.

## Where sources disagree
- Dumbbell hand: ACE uses the opposite hand; Mo et al. test both. Chosen: opposite hand (contralateral), the common coaching standard and the higher glute demand.
- Depth: Mo et al. trunk parallel to the floor; NASM mid-shin (two-legged). Chosen: trunk 60 to 90 from vertical, stopping when the back would round.
- Knee bend: 15 degrees in Mo et al.; 34 at the bottom of the two-legged study. Chosen: soft knee, about 10 to 35 flexion (inside 145 to 170).

## Start position
Standing tall on one leg (the stance leg), the other foot just off the floor or lightly touching beside it. Stance knee soft but nearly straight (165 to 180), hip straight (170 to 180), trunk vertical, neutral spine, head level. Dumbbell in the hand opposite the stance leg, arm hanging straight, the dumbbell beside the thigh over the stance midfoot. Hips square to the front.

## End position
Hinged on the stance hip: trunk tipped forward to about horizontal (60 to 90 from vertical), back flat, head in line with the spine (eyes to the floor a little ahead). Stance knee softly bent (145 to 170), shin close to vertical. The free leg straight and lifted behind in line with the trunk, toes pointing down, hips level (not opened up). Working arm hangs straight down from the shoulder, dumbbell below the shoulder in front of the stance shin, roughly over the midfoot.

## Camera
Side view, azimuth 90, elevation 5, from the side of the stance leg. The side view shows the hinge (trunk angle, flat back), the soft stance knee and the straight free leg forming a line with the trunk.

## Common faults
- Rounded back or head craned up.
- Squatting: stance knee bent deeply, hips dropping instead of moving back.
- Free leg bent or swinging out to the side, pelvis rotating open.
- Dumbbell drifting forward away from the leg.
- Stance knee locked straight.
- Lowering only a little (trunk less than about 45).

## Primary muscles
hamstrings, glutes (hip abductors stabilise; not highlighted).

## Confidence
Medium to high. The knee and trunk values come from a study; hip angle is inferred, marked below.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Shows the hip hinge, flat back, soft stance knee and the free leg in line with the trunk."},
  "figure_camera": {"view": "side", "azimuth": -98, "elevation": 6, "why": "From the side of the hand that holds the dumbbell (independent review, 26 December 2026: from the other side the empty hand hung in front of the handle)."},
  "symmetric": false,
  "middle": false,
  "muscles": ["hamstrings", "glutes"],
  "start": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "load_fwd_cm": [-5, 10], "advisory": ["load_fwd_cm"]},
  "end": {"knee": [145, 175], "hip": [70, 120], "trunk": [60, 95], "shoulder": [60, 105], "spine": "neutral", "load_fwd_cm": [-5, 15], "hip_other": [160, 180], "advisory": ["load_fwd_cm"]},
  "confidence": "medium",
  "coach_to_check": ["end hip [80, 115] is for the stance leg, inferred from trunk about horizontal with a near-vertical thigh", "free leg hip about 160 to 180 (straight line with the trunk) is a coaching cue, not measured", "end load_fwd_cm [-5, 15]"],
  "sides": {"leg": "l"},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 18, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

Knee and hip in the rules are the stance leg. The free leg should be straight (knee 160 to 180) and roughly in line with the trunk.

## Integration notes

- The clip stands on the left leg: leg ranges are for the left.

## Coach review, 21 December 2026 (page 18, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Standing hip 70 to 120, free hip 160 to 180, stance knee 145 to 175.
- Hanging loaded arms follow gravity, not a fixed shoulder angle (roughly 60 to 105).
- Load close under the shoulders, foot flat, hips square; the load alone need not be over the foot (the combined centre of mass matters).
- Use support or a shallower hinge if balance is compromised; show one or two dumbbells clearly.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against Single-arm single-leg Romanian dead lift (ACE); Dumbbell Romanian deadlift (NASM)
Issues: none
Notes: Soft standing knee, flat back, back leg in line with the torso, dumbbell hangs straight down in front of the standing leg, glutes and hamstrings tinted.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `single-leg-rdl`. Bodies: male and female.
Evidence: two written guides for the dumbbell version (Legion and Sweat, read on 18 December 2026), and the sources for the bodyweight clip (`specs/bw-single-leg-rdl.md`: Peloton, Coach and StrengthLog), whose positions it keeps. PureGym and one Coach link returned 404, and the ACE page given was a different exercise.

### Positions

- **Start:** standing on the left leg, a dumbbell in the right hand, opposite the standing leg (Legion, Sweat). Legion also allows the same side, and one in each hand.
- **Bottom:** the hips hinge back with a soft standing knee (Legion: a slight bend throughout; Sweat: a soft bend, push the hips back, not a knee bend). The back leg goes straight back behind (Legion, Sweat), in line with the trunk; the trunk about parallel to the floor, as far as a deep hamstring stretch allows without the back rounding (Legion). Back flat, hips square to the floor (Legion, Sweat).
- **Up:** back to standing, the right foot down beside the left.

### Bar or hand path

The dumbbell is lowered straight towards the floor (Legion) and hangs below the right shoulder. Early in the hinge the arm reaches a little forward (up to 16 cm for her, none for him) so the free thigh can swing back past the dumbbell.

### Tempo

2.0 s down, 0.5 s at the bottom, 1.5 s up, 0.5 s standing. Loop 4.5 s, as the bodyweight clip. Neither dumbbell source gives numbers.

### Breathing cue points

Neither source gives one.

### Common faults the clip avoids

- Opening the hip on the lifted side (Legion, Sweat): hips stay square within 5 degrees.
- A rounded back (Legion): the trunk and back leg stay in one line.
- Putting the back foot down (Legion: that makes it a B-stance RDL): it stays off the floor through the hinge.

### On these characters

- **The dumbbell** is held with a neutral grip, palm in, the handle front to back. Held across the body, its inner end runs into the thighs. The hand hangs about 27 to 30 cm out from the middle, a little wide of the thigh, so the weight clears it by 2 cm.
- **Sweat** says to slide the weight close to the standing leg. Here it hangs below the right shoulder instead, as Legion says: the free leg would otherwise have to pass through it.
- **Camera** on the dumbbell side, so the weight is in view throughout.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Trunk about parallel to the floor at the bottom (° from upright) | 78 | 78 | 65 to 90 at bottom |
| Trunk and back leg in one line at the bottom (° off straight) | 0.0 | 0.0 | 0 to 15 at bottom |
| Back leg about parallel to the floor at the bottom (° below level) | 12 | 12 | -10 to 20 at bottom |
| Back foot off the floor during the hinge (cm) | 52 | 38 | 10 to 999 at bottom |
| Standing knee soft, not locked and not squatting: knee | 8.0 to 20 | 8.0 to 20 | 5 to 30, every frame |
| Hips square to the floor, not opening (° the hip line tilts) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 5, every frame |
| Shoulders square to the floor (° the shoulder line tilts) | 0.1 to 1.2 | 0.0 to 1.0 | 0 to 5, every frame |
| Balanced over the standing foot (cm, body's mean point from the middle of the foot) | -0.2 to 0.5 | -1.1 to 1.1 | -5 to 5, every frame |
| Standing foot planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Head in line with the trunk, eyes down (° between them) | 0.3 to 23 | 0.2 to 22 | 0 to 25, every frame |
| Hand closed on the dumbbell (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbell clear of the legs and body (cm) | 2.1 to 40 | 1.4 to 35 | 1.0 to 999, every frame |
| Dumbbell clear of the floor (cm) | 37 to 77 | 22 to 73 | 3.0 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.5 s up | 2.0 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.4 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 322°/s (thigh_twist_01_r, frame 103) | 321°/s (thigh_twist_01_r, frame 102) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0.1 (hand in leg, frame 18) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Legion Athletics. Single-leg RDL. [legionathletics.com/single-leg-rdl](https://legionathletics.com/single-leg-rdl/). Read 18 December 2026.
- Sweat. Single-leg Romanian deadlift. [sweat.com/exercises/single-leg-romanian-deadlift](https://sweat.com/exercises/single-leg-romanian-deadlift.md). Read 18 December 2026.
- StrengthLog. Single-leg Romanian deadlift. [strengthlog.com/single-leg-romanian-deadlift](https://www.strengthlog.com/single-leg-romanian-deadlift/). Read 18 December 2026.
