# Romanian deadlift (barbell)

## Sources
- [ACE Exercise Library: Romanian Deadlift, ACE](https://www.acefitness.org/resources/everyone/exercise-library/317/romanian-deadlift/): bar on the front of the thighs, slight knee bend, back straight, push hips back, lower until tension in the back of the legs, bar very close to the body.
- [ACE Technique Series: Romanian Deadlift, ACE ProSource](https://www.acefitness.org/continuing-education/prosource/january-2016/5767/ace-technique-series-romanian-deadlift/): feet hip width, pronated grip about shoulder width, slight constant knee bend, bar slides down the thighs, depth to knee height or mid-shin if flexibility allows, chin tucked, gaze to the floor, faults (rounding, squatting the knees forward, bar drifting away).
- [Romanian Deadlift (Barbell), NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/romanian-deadlift-barbell): feet about hip width, grip slightly wider than shoulders, knees slightly bent and fixed, neutral spine, lower to about mid-shin, stop before the spine changes; primary muscles hamstrings and glutes.
- [Lee et al., An electromyographic and kinetic comparison of conventional and Romanian deadlifts, J Exerc Sci Fit 2018, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186): RDL defined with about 15 degrees of knee flexion, bar in close contact with the legs, stance 100% pelvic width, double overhand grip; measured knee flexion about 34 degrees and hip flexion about 80 degrees when subjects were asked to touch the floor; RDL had lower rectus femoris activity than the conventional deadlift, biceps femoris similar.
- NSCA Kinetic Select RDL page and the NSCA Coach RDL article were found but refused automated access (HTTP 403 and unreadable PDF), so they are not cited for any number.

## Where sources disagree
- Grip: ACE says about shoulder width, NASM slightly wider than shoulder width. Chosen: just outside the thighs, about shoulder width, double overhand.
- Depth: ACE says knee height, or mid-shin with flexibility; NASM mid-shin; Lee et al. asked for the floor and got more knee bend (about 34 degrees flexion versus the 15 degree target). Chosen: bar just below the knee to mid-shin, depth limited by a neutral spine.
- Top position: NASM says stop just short of full lockout; ACE and the house rule stand tall. Chosen: tall stance with knees soft but nearly straight (knee 165 to 180).
- Knee bend through the lift (corrected 19 December 2026): the clip check wanted 10 to 35 degrees of knee flexion in every frame, but no source gives a 10 degree floor. ACE and NASM say only "slight knee bend"; Lee et al. 2018 (PMC6323186) cue about 15 degrees and measured up to 34 at depth; this spec's start is about 0 to 15. The check is now 0 to 35, and the standing rule (at most 10 at the top) is unchanged.

## Start position
Standing tall, feet hip width, toes forward. Bar held at arm's length against the front of the thighs, double overhand grip about shoulder width, arms straight and vertical. Knees soft (about 0 to 15 degrees of flexion), hips fully extended, trunk vertical, neutral spine, shoulder blades set down and back, chin slightly tucked, eyes forward and slightly down. Bar over the midfoot.

## End position
Hips pushed back with the knee angle almost unchanged (inside angle about 145 to 170), shins near vertical. Trunk inclined about 55 to 85 degrees from vertical with a flat, neutral spine from pelvis to head; chin tucked, gaze to the floor a little ahead of the feet. Arms straight and vertical, bar touching or within a few centimetres of the legs, between just below the knee and mid-shin, still over the midfoot. Weight across the whole foot, slightly towards the heels.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. The lift is a sagittal hinge: hip travel backwards, trunk angle, fixed knee bend and the bar path over the midfoot are only readable from the side.

## Common faults
- Rounded lower or upper back at the bottom.
- Knees bending further and travelling forward (turns into a squat or conventional deadlift).
- Bar drifting forward away from the legs.
- Head cranked up to look forward or at a mirror.
- Hyperextending the lower back or leaning back at the top.
- Shoulders shrugged or rounded forward.

## Primary muscles
Hamstrings, glutes. (Erector spinae, adductors and trapezius work but are secondary.)

## Confidence
Medium. Knee bend and depth are well sourced; the trunk and hip angles at the bottom are derived from the depth cues and the Lee et al. hip flexion figure, not measured directly in a trunk-angle study.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Sagittal hip hinge: hip travel, trunk angle, fixed knee bend and bar path over the midfoot read only from the side."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 137, "elevation": 8, "whole": ["plate", "sleeve"], "why": "From the side the near plate hid the legs, and at 124 the near hand sat against the plate. Further behind, the hand is clear and the hamstrings, glutes and lower back show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["hamstrings", "glutes"],
  "start": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "load_fwd_cm": [-5, 5]},
  "end": {"knee": [145, 170], "hip": [70, 115], "trunk": [55, 85], "ankle": [0, 12], "spine": "neutral", "load_fwd_cm": [-5, 8]},
  "confidence": "medium",
  "coach_to_check": ["end trunk 55 to 85", "end hip 70 to 115", "end ankle 0 to 12", "start knee lower bound 165 (soft knees)"],
  "frame_warnings": ["Knee angle changes little"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 6, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 6, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Soft knees set early and held fairly steady; up to 20 degrees of knee change is a warning threshold.
- End trunk 55 to 85, hip 70 to 115, shin 0 to 12 (or slightly back) and top knee 165 to 180.
- Bar almost brushing the thighs and shins, arms straight, pelvis moving back; stop at hamstring tension, before the lower back rounds.
- Move the man's start bar slightly back only if nothing passes through the mesh.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Technique Series: Romanian Deadlift, Romanian Deadlift (Barbell) (NASM Exercise Library)
Issues:
- Woman, end: head and neck drop below the line of the spine. Keep the neck neutral (ACE Technique Series)
Notes: Bar stays against the thighs and legs, slight knee bend, hips back, bar about knee to mid-shin. Man is fine.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `romanian-deadlift`. Bodies: male and female.
Evidence: measured angles (Lee 2018, Table 3) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/romanian-deadlift.md`.

### Positions

- **Start:** standing tall, bar at arm’s length against the thighs, overhand grip just outside the legs, knees soft.
- **Descent:** hips travel back, trunk hinges forward with a flat back, the bar slides down the thighs.
- **Bottom:** bar between the knee and mid-shin, knees still only soft, shoulders over or just ahead of the bar.
- **Ascent:** hips drive forward to standing. No lean back at the top.

### Bar or hand path

Down and up the front of the legs, within 4 cm of them, over the midfoot.

### Tempo

2.5 s down, 0.3 s at the bottom, 1.5 s up, 0.5 s standing. Loop 4.8 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- In and brace at the top (frame 0).
- Hold on the way down.
- Out as the hips come through on the way up (from about 3.6 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Rounding the back.
- Squatting the weight (knees bending more as the bar goes down).
- Bar drifting away from the legs.
- Leaning back at the top.

### On these characters

None beyond the general notes in the report.

### Still pose guides

- **Camera:** side, turned 25 degrees towards the front (azimuth 65 degrees from the front, elevation 5), orthographic.
- A true side view hides the body behind the near plate.
- **Start:** standing tall, frame 0 of the clip. **End:** the bottom of the hinge, frame 79.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/romanian-deadlift-<body>-<start|end>.png`.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar stays over the midfoot (cm) | 2.2 to 6.2 | 3.0 to 4.9 | -4 to 8, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft and nearly fixed: knee flexion | 15 to 22 | 15 to 22 | 10 to 35, every frame |
| Knee angle changes little (no squatting the weight) | 7.0 to 7.0 | 7.0 to 7.0 | at most 12 |
| Hip flexion at the bottom (Lee 2018: 80 ± 16) | 96 to 96 | 94 to 94 | peak 64 to 100 |
| Trunk lean at the bottom | 74 | 74 | peak 55 to 80 |
| Bar reaches between mid-shin and just above the knee (cm above the knee joint) | -6.6 | -5.2 | -22 to 6 at bottom |
| Arms straight: elbow | 2.3 to 2.3 | 2.3 to 2.3 | 0 to 5, every frame |
| Arms close to vertical (° from vertical) | 0.4 to 23 | 0.2 to 26 | 0 to 30, every frame |
| Bar slides down the legs (cm gap to the legs, cloth included) | -0.0 to 0.9 | 0.2 to 0.8 | -0.5 to 4, every frame |
| Grip just outside the legs (cm between hand and the side of the thigh) | 2.1 to 6.1 | 1.8 to 5.3 | 0.5 to 12, every frame |
| Knees over the toes (° from the foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 15, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.5 to -0.2 | -0.8 to 1.0, every frame |
| Bar clears the body elsewhere (cm) | -0.0 to 0.9 | 0.2 to 0.8 | -0.5 to 99, every frame |
| Lowering is slower than lifting | 2.5 s down, 1.5 s up | 2.5 s down, 1.5 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 76°/s (spine_02, frame 105) | 76°/s (clavicle_l, frame 104) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Lee S, Schultz J, Timgren J, Staelgraeve K, Miller M, Liu Y. An electromyographic and kinetic comparison of conventional and Romanian deadlifts. *J Exerc Sci Fit* 2018;16(3):87-93. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, Romanian deadlift. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
