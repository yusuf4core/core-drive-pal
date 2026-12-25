# Lateral raise (dumbbell)

## Sources
- [Lateral Raise, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/): split or hip-width stance, neutral grip, dumbbells by the thighs with elbows straight or slightly bent, shoulder blades down and back, head in line with spine; raise until arms are level with the shoulders and roughly parallel to the floor, elbows and upper arms leading, torso upright, no low-back arch.
- [Comparison of lateral raise variations, Coratella et al. 2020, IJERPH (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7503819): humerus abducted to 90 degrees in every lateral raise variation, elbow almost fully extended (a 90 degree elbow variant cut medial deltoid activity because of the shorter lever and raised upper trapezius); neutral rotation gave the highest medial deltoid activity in the lifting phase; internal rotation (thumbs down) shifted work to posterior deltoid and upper trapezius.
- [Work the shoulders with a lateral raise, Human Kinetics excerpt from Strength Band Training (Page and Ellenbecker)](https://us.humankinetics.com/blogs/excerpt/work-the-shoulders-with-a-lateral-raise): arms lifted out to the sides to shoulder level, elbows extended, wrists straight, abdominals braced, shoulder blades down, no shrug; middle deltoid is the primary muscle.
- [Dumbbell lateral raise transcript, University of Nebraska Medical Center](https://www.unmc.edu/cfhl/_documents/dumbbell_lateral_raise_transcript.txt): feet under hips, palms facing body, elbows soft, shoulders pulled down and back for the whole set, slow lowering.

## Where sources disagree
- Elbow: Human Kinetics and Coratella use an (almost) straight elbow; ACE and UNMC use a slight, fixed bend. Chosen: slight fixed bend, elbow 155 to 180. A 90 degree bend is a different variant with less deltoid work.
- Top height: all sources stop at shoulder height (arm about 90 degrees). Some popular guides stop just below; none go above. Chosen: 80 to 100.
- Rotation: ACE adds a slight thumb-up turn at 60 to 70 degrees; Coratella found neutral best for medial deltoid. Chosen: neutral grip (palms down at the top), never thumbs down.
- Stance: ACE allows split stance; others hip-width. Chosen: hip-width, parallel feet.

## Start position
- Standing tall: knee and hip at least 170, trunk within 5 of vertical, neutral spine, head in line with the spine, eyes forward.
- Feet hip-width, parallel. Dumbbells hang beside the outer thighs, palms facing the body (neutral grip), elbows slightly bent, shoulder blades set down and back.
- Shoulder 0 to 20 (arms by the sides, dumbbells just clear of the thighs). Load sits beside the thighs, roughly over the midfoot from the side.

## End position
- Arms raised out to the sides in the frontal plane (up to about 30 degrees forward, the scapular plane, is acceptable) until the upper arms are parallel to the floor: shoulder 80 to 100.
- Elbows keep the same slight bend (155 to 180), elbows level with or slightly above the hands, wrists straight, palms facing down.
- Trunk still upright (within 5 of vertical), knees and hips straight, shoulders not shrugged towards the ears.

## Middle position (if needed)
Not needed.

## Camera
Front, azimuth 0, elevation 5. Abduction happens in the frontal plane, so the arm-to-trunk angle, symmetry, shrugging and elbow-above-hand all read clearly from the front. A side view hides the arms behind each other.

## Common faults
- Arms above shoulder height (upper trapezius takes over, impingement risk).
- Shrugged shoulders, ears close to the shoulders.
- Leaning back or swinging the torso (trunk behind vertical), knees bending to heave the weights.
- Hands higher than elbows, or thumbs pointing down (internal rotation).
- Elbows bent to 90 or more (shortens the lever, different exercise).
- Wrists bent, or dumbbells travelling behind the body line.

## Primary muscles
lateral deltoid

## Confidence
High for the end height and posture; medium for the exact elbow bend range.

```pose-rules
{
  "camera": {"view": "front", "azimuth": 0, "elevation": 5, "why": "Abduction is in the frontal plane: arm angle, symmetry, shrug and elbow-above-hand read clearly from the front."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 14, "elevation": 14, "why": "Straight on, the dumbbells were seen end-on and hid the hands. Turned a little and from slightly above, the shoulders and both arms read. At the top the hands sit behind the weights."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lateral deltoid"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "shoulder": [0, 20], "elbow": [150, 180]},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "shoulder": [80, 100], "elbow": [150, 180]},
  "confidence": "high",
  "coach_to_check": ["elbow bend range 155 to 180 (sources say slight or straight, no number)"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 34, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 34, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Elbow 150 to 180, a slight maintained bend; top about 80 to 100.
- Lift slightly forward of the frontal plane, wrists neutral, elbows lead, no pronounced shrug, lower under control.
- Neutral or slightly thumbs-up grip; no pouring-the-jug cue.

View asked for, after launch (Yusuf, 21 December 2026): a view that shows the forward scapular-plane angle and wrist orientation (the front view hides them).

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against Lateral Raise (ACE Exercise Library), Dumbbell lateral raise transcript (UNMC)
Issues: none
Notes: Front view, upright torso, neutral hands, slight elbow bend, arms level with the shoulders at the end. Side delts tinted.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `lateral-raise`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity (Coratella 2020, abstract).

### Positions

- **Start:** standing tall, feet a little wider than the hips. A dumbbell in each hand beside the thighs, palms facing the body, elbows straight or a little bent. Shoulder blades down and back, head in line with the spine.
- **Raise:** the arms rise up and out to the sides, elbows leading a little. Past about 60 to 70° the arms turn slightly, so the front end of each dumbbell comes up a little.
- **Top:** arms level with the shoulders, about parallel to the floor.
- **Lower:** gently back to the start, elbows still a little bent, the arms turning back as they pass 60 to 70°.

### Bar or hand path

Each dumbbell follows an arc about the shoulder, straight out to the side.

### Tempo

1.2 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.8 s. Every move eases in and out. Lowering is never faster than lifting. ACE says “slowly” up and “gently” down and gives no numbers: these are mine.

### Breathing cue points

- Out on the raise (frame 0 to 1.2 s).
- In on the way down (1.5 to 3.5 s).

From ACE: breathe out while raising, in while lowering.

### Common faults the clip avoids

- Arching the lower back or swinging the trunk.
- Wrists bending.
- Raising above shoulder level.

ACE does not name shrugging as a fault. It says to hold the shoulder blades down and back, which the clip does.

### On these characters

- **Start position.** The dumbbells start 0.9 cm (her) and 1.0 cm (him) from the thighs, with the arms 9° (her) and 6° (him) out from straight down.
- **Plane.** The arms rise exactly out to the sides, wrists level with the shoulder joints front to back. Many coaches teach raising a little forward of that (the line of the shoulder blade): ACE does not say, and the rule allows up to 12 cm forward. For the coach.
- **Shoulders.** The collarbones are held on their rest line (the shoulder joints move 0.6 to 0.8 cm). In every other clip the shoulder rhythm lifts them with the arm, which here would be a shrug. A real shoulder blade turns as the arm rises: whether holding it this still reads as stiff is for the coach and the artist.
- **Turn at the top.** 20°, starting at 55° of raise and complete at 85°. ACE says “slightly” and gives no number: 20° is mine.
- **Elbows.** Bent 8° throughout, pointing back and a little up. ACE’s “elbows lead” is shown only by that.
- **Feet.** Level, a little wider than the hips. ACE also allows a split stance.
- **Built from the front raise.** The arm, hand and dumbbell are the front raise’s, turned a quarter turn about the upright line through each shoulder joint.
- **Muscles.** The app’s library marks the front and rear of the shoulder for this exercise, with the upper back as secondary: it has no region for the side of the shoulder, which is the muscle the exercise is for. For you: add a region, or accept front and rear.
- Coratella 2020 compared lateral raise variations with the frontal raise in ten bodybuilders. From its abstract I used one point: the frontal raise worked the front of the shoulder and the chest more than the lateral raises did. It supports no position or number here.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| No swinging: trunk | -0.0 to 0.3 | 0.3 to 0.5 | -3 to 3, every frame |
| Arms level with the shoulders at the top (° the arm is raised out from hanging, 90 is level) | 90 to 90 | 90 to 90 | 80 to 100 at top |
| Dumbbells start beside the thighs (cm gap) | 0.9 | 0.9 | 0.3 to 3 at bottom |
| Elbows straight or a little bent | 8.0 to 8.0 | 7.6 to 7.6 | 0 to 20, every frame |
| Arms rise out to the sides: wrists in front of the shoulder joints (cm) | -0.0 to 0.0 | 0.0 to 0.0 | -3 to 12, every frame |
| Palms face the body at the bottom: handles level (° of tilt) | 0.0 | 0.0 | 0 to 6 at bottom |
| Handles point front to back (° off, seen from above) | 0.0 to 4.2 | 0.0 to 4.2 | 0 to 15, every frame |
| Front ends of the dumbbells a little up at the top (° of tilt) | 20 | 20 | 8 to 30 at top |
| Wrists neutral, from the front (° of bend between hand and forearm) | 0.2 to 0.2 | 0.3 to 0.3 | 0 to 10, every frame |
| Shoulders stay down and back: shoulder joints move little (cm) | 0.8 | 0.6 | at most 3.0 |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 0.9 to 26 | 0.9 to 51 | 0.3 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the spine (° between head and trunk) | 0.3 to 0.6 | 1.5 to 1.8 | 0 to 20, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 160°/s (pinky_01_l, frame 23) | 156°/s (pinky_01_r, frame 23) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: lateral raise. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/). Read 17 December 2026.
- Coratella G, Tornatore G, Longo S, et al. An electromyographic analysis of lateral raise variations and frontal raise in competitive bodybuilders. *Int J Environ Res Public Health* 2020;17(17):6015. [PubMed](https://pubmed.ncbi.nlm.nih.gov/32824894/), [doi:10.3390/ijerph17176015](https://doi.org/10.3390/ijerph17176015). Abstract read.
