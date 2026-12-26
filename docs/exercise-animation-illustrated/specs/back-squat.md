# Back squat (barbell)

## Sources
- [Back Squat, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/11/back-squat/): bar behind the neck across the top of the back, grip wider than shoulders, feet slightly wider than shoulder width, chest up and back straight, squat until the hips are below the knees, drive up through the feet.
- [Biomechanics of the Squat, NASM](https://www.nasm.org/resource-center/blog/training/biomechanics-of-the-squat): feet about shoulder width, toes straight or slightly out, tripod foot, depth is the lowest point with a neutral spine; faults are knee valgus, heels lifting, excessive forward lean and butt wink. High bar on the shoulders, low bar on the middle trapezius, grip wider than shoulders.
- [The NASM Guide to Squats and Deadlifts, NASM (PDF)](https://trainer.nasm.org/hubfs/NASM_Free%20Guide_Squats%20and%20Deadlifts.pdf): ankles and hips flex at about the same rate, neutral spine, knees track over the 2nd and 3rd toes, parallel or below (hip lower than knee) for more glute and hamstring work.
- [The back squat: a proposed assessment of functional deficits and technical factors (Myer et al. 2014), PMC4262933](https://pmc.ncbi.nlm.nih.gov/articles/PMC4262933): depth criterion is tops of the thighs at least parallel to the floor; trunk parallel to the tibias with a slightly lordotic lumbar spine; feet flat.
- [Knee joint kinetics in relation to commonly prescribed squat loads and depths (Cotter et al. 2013), PMC4064719](https://pmc.ncbi.nlm.nih.gov/articles/PMC4064719): measured knee flexion at parallel (inguinal crease just below the top of the patella) about 121 to 126 degrees (inside angle about 54 to 59), below parallel about 140 degrees (inside about 40), above parallel about 94 to 105 degrees.
- [Squat Technique, Human Kinetics blog](https://us.humankinetics.com/blogs/strength-conditioning-fitness/squat-technique): bar on top of the trapezius across the rear deltoids, hands slightly wider than shoulders, feet between hip and shoulder width with toes slightly out, heels flat, knees in line with feet, neutral spine, head in line with the spine with gaze straight ahead.
- ExRx (exrx.net) was tried and refused automated access (HTTP 403), so it is not cited.

## Where sources disagree
- Stance: hip to shoulder width (Human Kinetics), shoulder width (NASM), slightly wider than shoulder width (ACE). Chosen: about shoulder width, toes turned out 10 to 30 degrees.
- Depth: ACE says hips below knees, Myer says thighs at least parallel, NASM says as deep as a neutral spine allows. Chosen: thighs parallel or slightly below (the common coaching standard), which matches the Cotter "parallel" definition.
- Bar position: high bar (on the upper trapezius) or low bar (across the rear deltoids). Chosen: high bar, the more common general fitness version. High bar gives a more upright trunk; low bar leans further.
- Trunk angle at the bottom: no source gives a degree figure. Myer's rule (trunk parallel to the shin) is used to derive the trunk range from the shin range.

## Start position
- Standing tall with the bar racked on the upper back: knees and hips fully extended (170 to 180), trunk vertical, neutral spine, chest up, shoulder blades squeezed.
- Bar directly over the midfoot.
- Feet about shoulder width, toes slightly out, weight over the whole foot (heel, big toe, little toe).
- Hands wider than shoulders, wrists straight, elbows pointing down and slightly back.
- Head in line with the spine, gaze straight ahead.

## End position
- Bottom of a parallel squat: tops of the thighs parallel to the floor or hip crease just below the top of the knee.
- Knee inside angle about 45 to 75 (Cotter: about 56 at parallel, about 40 for a deep squat).
- Trunk leaning forward about 25 to 50 degrees, roughly parallel to the shin (Myer). Coach to check.
- Shin forward about 25 to 45 degrees, heels flat, knees tracking over the 2nd and 3rd toes.
- Hip inside angle about 40 to 80. Coach to check (derived from thigh horizontal plus trunk lean, not measured in a source).
- Bar stays over the midfoot; spine neutral (no tuck of the pelvis, no rounding).

## Middle position (if needed)
Not needed. Start and end show the movement clearly.

## Camera
Side view, azimuth 90, elevation 5. The squat is a sagittal plane movement: depth, trunk angle, shin angle, bar over midfoot and spine shape all read best from the side. Knee tracking (valgus) is a frontal plane fault that the side view cannot show, so the figure must simply keep the knees in line with the toes.

## Common faults
- Not reaching parallel (thigh clearly above horizontal).
- Knees caving in (valgus).
- Heels lifting, weight on the toes.
- Excessive forward lean, chest dropping (good-morning squat), bar drifting in front of the midfoot.
- Lower back rounding or pelvis tucking under at the bottom (butt wink); over-arching the lower back.
- Head thrown back or dropped forward.
- Bar on the neck instead of on the muscle of the upper back.

## Primary muscles
quadriceps, glutes

## Confidence
High for start position, depth definition, stance and faults. Medium for the bottom trunk and hip numbers, which are derived from the Myer trunk-parallel-to-shin rule rather than measured directly.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Sagittal plane lift: depth, trunk lean, shin angle, spine shape and bar over midfoot all read from the side."},
  "figure_camera": {"view": "three-quarter", "azimuth": 38, "azimuth_male": 40, "elevation": 8, "whole": ["plate", "sleeve"], "why": "From the side the near plate hid the trunk and hands, and nearly face on the abs were the most coloured part. With the core in a softer colour the quads and glutes lead, and both hands and sleeves still show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["quadriceps", "glutes"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "load_fwd_cm": [-5, 5]},
  "end": {"knee": [45, 75], "hip": [40, 80], "trunk": [25, 50], "ankle": [25, 45], "spine": "neutral", "load_fwd_cm": [-8, 8], "advisory": ["ankle", "hip", "load_fwd_cm", "trunk"]},
  "confidence": "high",
  "coach_to_check": ["end trunk 25 to 50 (derived from trunk parallel to shin, high bar)", "end hip 40 to 80 (derived, not measured)", "end ankle 25 to 45", "end load_fwd_cm tolerance of 8"],
  "frame_warnings": ["Knees track over the toes"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 5, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 5, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Judge knee tracking only once the knees are clearly bent (30 degrees or more), from a front or three-quarter view, knees in line with the toes.
- Trunk 25 to 50, hip 40 to 80 and shin 25 to 45 are illustrative windows: do not force the trunk parallel to the shin.
- Bar about over the midfoot, whole foot planted; 8 cm either way is a rig tolerance, not a balance or safety limit.

View asked for, after launch (Yusuf, 21 December 2026): front or three-quarter view for knee tracking.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Back Squat (ACE Exercise Library), Biomechanics of the Squat (NASM) and The back squat: a proposed assessment (Myer et al. 2014, PMC4262933; most of the text)
Issues:
- Both, start: the legs slope forward from the ankles, so the hips sit towards the toes and in front of the bar. Stack the hips over the mid-foot with the legs near vertical (ACE: stand up with the bar, chest lifted and back straight; stacking the hips is coaching judgement)
- Woman, end: the head and gaze tip down. Bring the head to neutral, looking forward (Myer et al.: gaze forward or slightly up, not down)
Notes: The bottom position is sound: thighs about parallel, heels down, trunk close to the shin angle, bar over the mid-foot, quads and glutes tinted. ACE asks for hips below the knees, but Myer et al. accept parallel. The plates hide the hands, so grip cannot be judged. No coach's note for this one.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `back-squat`. Bodies: male and female.
Evidence: measured angles (Schoenfeld 2010, Hales 2009) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/back-squat.md`.

### Positions

- **Start:** standing tall, bar across the upper back, hands outside the shoulders, feet a little wider than the hips, toes turned out.
- **Descent:** hips and knees bend together, knees tracking over the toes, chest up.
- **Bottom:** hip crease level with or just below the top of the knee, heels down.
- **Ascent:** hips and shoulders rise together. Stand tall without leaning back.

### Bar or hand path

The bar stays over the middle of the foot the whole way (within 5 cm).

### Tempo

2.0 s down, 0.3 s at the bottom, 1.2 s up, 0.6 s standing. Loop 4.1 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- In and brace at the top, before the descent starts (frame 0).
- Hold through the bottom.
- Out through the upper half of the ascent (from about 2.9 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Knees caving in.
- Heels lifting.
- Folding forward so the hips rise first.
- Stopping above parallel.

### On these characters

- The knees stepped 3 cm sideways in one frame as the legs left straight and again as they reached it (frames 12, 13 and 97), a fault in how the pilot’s leg solver handles a nearly straight leg. `tools/meshy_solver.py` (12) now moves them smoothly, and the “no joint jumps” rule covers it.
- The knees still go from straight to 5° of bend in one frame at the start of the descent. It is inside the rule and not visible on the contact sheets.

### Still pose guides

- **Camera:** side, turned 25 degrees towards the front (azimuth 65 degrees from the front, elevation 5), orthographic.
- A true side view hides the trunk and arms behind the near plate.
- **Start:** the standing start, frame 0 of the clip. **End:** the bottom of the squat, frame 64.
- One camera frames both poses, so the two images line up exactly. Made by `tools/pose_stills.py`; files in `out/stills-pilot/guides/back-squat-<body>-<start|end>.png`.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Bar stays over the midfoot (cm, + is forward) | -0.0 to 0.0 | -0.0 to 0.0 | -5 to 5, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knee flexion at the bottom | 123 to 123 | 123 to 123 | peak 110 to 130 |
| Hip flexion at the bottom (side view: thigh and trunk) | 123 to 123 | 127 to 127 | peak 115 to 135 |
| Ankle dorsiflexion at the bottom | 31 to 31 | 31 to 31 | peak 20 to 38 |
| Trunk lean never past 50° | 17 to 33 | 20 to 37 | -5 to 50, every frame |
| Hip crease at or below the top of the knee at the bottom (cm, hip joint below knee joint) | 1.4 | 1.2 | 0 to 12 at bottom |
| Standing tall at the top: knee | 1.8 | 1.9 | -5 to 5 at top |
| Knees track over the toes (° between knee line and foot line, seen from above) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 12, every frame |
| Knees do not cave in at the bottom (cm the knee sits outside the ankle) | 5.5 to 5.5 | 5.0 | 0 to 15 at bottom |
| Grip: hands outside the shoulders (grip width / shoulder width) | 1.7 to 1.7 | 1.9 to 1.9 | 1.3 to 2.0, every frame |
| Bar rests on the upper back (cm gap, cloth included) | 0.7 to 1.0 | 0.6 to 1.0 | -0.8 to 2.0, every frame |
| Hands closed on the bar (cm gap, palm and fingers) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 272°/s (thigh_l, frame 97) | 265°/s (thigh_l, frame 97) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Schoenfeld BJ. Squatting kinematics and kinetics and their application to exercise performance. *J Strength Cond Res* 2010;24(12):3497-3506. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20182386/)
- Hales ME, Johnson BF, Johnson JT. Kinematic analysis of the powerlifting style squat and the conventional deadlift during competition. *J Strength Cond Res* 2009;23(9):2574-2580. [PubMed](https://pubmed.ncbi.nlm.nih.gov/19910816/)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, back squat. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
