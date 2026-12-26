# Dumbbell front raise

## Sources
- [Front Raise, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/54/front-raise): feet hip-width or split stance, pronated grip with dumbbells against the fronts of the thighs, elbows straight or slightly bent, torso upright with no low back arch, raise until the arms are level with the shoulders and parallel to the floor, slight external rotation from 60 to 70 degrees, neutral wrists, head in line with the spine.
- [Dumbbell front shoulder raise, Human Kinetics (Tumminello, Your Workout PERFECTED)](https://us.humankinetics.com/blogs/excerpt/dumbbell-front-shoulder-raise): stand tall, feet hip-width, elbows slightly bent, raise until the elbows are just above forehead height, no swinging.
- [Coratella et al. 2020, deltoid and pectoral EMG in lateral raise variations and the frontal raise, IJERPH (PMC7503819)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7503819): frontal raise to 90 degrees of shoulder flexion with the elbow almost fully extended; anterior deltoid and clavicular pectoralis most active.

## Where sources disagree
- Height: shoulder level, arms parallel to the floor (ACE, Coratella 90 degrees) vs elbows above forehead height (Tumminello). Chosen: shoulder height, shoulder angle 80 to 110.
- Grip: pronated (ACE) vs neutral thumbs up (Coratella). Chosen: pronated.

## Start position
- Standing tall, feet hip-width, knees soft, trunk vertical, core braced.
- Dumbbells against the fronts of the thighs, palms facing the body, elbows straight or slightly bent.
- Shoulders down and back. Spine neutral, head neutral, eyes forward.

## End position
- Both arms raised straight in front to shoulder height, parallel to the floor (shoulder about 80 to 110), elbows still slightly bent.
- Trunk still vertical: no lean back, no low back arch. Shoulders not shrugged. Wrists straight.

## Middle position (if needed)
Not needed.

## Camera
Three-quarter side view (azimuth 70, elevation 5). Side-on shows the arm reaching horizontal and the trunk staying vertical; the small turn keeps the two arms from overlapping.

## Common faults
- Swinging the dumbbells up with a lean back or hip thrust.
- Raising well above shoulder height or stopping well short.
- Shrugging the shoulders; bending the elbows a lot.
- Wrists bent up or down.

## Primary muscles
anterior deltoid, pectorals

## Confidence
High for the shape and start/end angles; end shoulder upper bound 110 allows slight overshoot (coach to check).

```pose-rules
{
  "camera": {"view": "three-quarter side", "azimuth": 70, "elevation": 5, "why": "Shows the arm at horizontal and the vertical trunk while separating the two arms."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 45, "elevation": 15, "why": "From the side the dumbbells hid the hands. Turned to the front both hands show on the handles, and the arms stop level with the shoulders."},
  "symmetric": true,
  "middle": false,
  "muscles": ["anterior deltoid", "pectorals"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [155, 180], "shoulder": [0, 30], "spine": "neutral"},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [155, 180], "shoulder": [80, 110], "spine": "neutral"},
  "confidence": "high",
  "coach_to_check": ["end shoulder upper bound 110"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 31, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 31, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Start 0 to 30, end 80 to 100 (110 is fine if comfortable, not required), elbow 155 to 180 with a fixed soft bend.
- Wrists neutral, ribs stacked, no trunk swing or exaggerated shrug; raise to shoulder height in the sagittal or scapular plane.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against ACE Exercise Library: Front Raise; Human Kinetics: Dumbbell front shoulder raise
Issues: none
Notes: Upright torso, dumbbells at the thighs, soft elbows, arms raised to about shoulder height. Front delt and upper chest tinted, which matches Coratella 2020 on the frontal raise.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `front-raise`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity (Coratella 2020, abstract).

### Positions

- **Start:** standing tall, feet a little wider than the hips. A dumbbell in each hand in front of the thighs, palms facing the thighs, elbows straight or a little bent. Shoulder blades down and back, head in line with the spine.
- **Raise:** the arms rise in front of the body, elbows leading a little. Past about 60 to 70° the arms turn out slightly, so the inner end of each dumbbell comes up a little.
- **Top:** arms level with the shoulders, about parallel to the floor.
- **Lower:** gently back to the start, elbows still a little bent, the arms turning back in as they pass 60 to 70°.

### Bar or hand path

Each dumbbell follows an arc about the shoulder, straight ahead, hands shoulder width apart.

### Tempo

1.2 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.8 s. Every move eases in and out. Lowering is never faster than lifting. ACE says “slowly” up and “gently” down and gives no numbers: these are mine.

### Breathing cue points

- Out on the raise (frame 0 to 1.2 s).
- In on the way down (1.5 to 3.5 s).

From ACE: breathe out while raising, in while lowering.

### Common faults the clip avoids

- Arching the lower back or swinging the trunk.
- Shrugging the shoulders.
- Wrists bending.
- Raising above shoulder level.

### On these characters

- **Start position.** The dumbbells start 0.8 cm (her) and 1.8 cm (him) in front of the thighs, not touching as ACE says, and the arms hang 23° (her) and 25° (him) forward of straight down to get there, because the thighs are thick.
- **Shoulders.** The collarbones are held on their rest line (the shoulder joints move 0.6 to 0.8 cm). In every other clip the shoulder rhythm lifts them with the arm, which here would be a 4 to 6 cm shrug. A real shoulder blade turns as the arm rises: whether holding it this still reads as stiff is for the coach and the artist.
- **Turn at the top.** 20°, starting at 55° of raise and complete at 85°. ACE says “slightly” and gives no number: 20° is mine.
- **Elbows.** Bent 8° throughout, pointing out and a little up. ACE’s “elbows lead” is shown only by that.
- **Feet.** Level, a little wider than the hips. ACE also allows a split stance.
- Coratella 2020 measured ten bodybuilders: the front raise worked the front of the shoulder and the chest more than the lateral raises did. It supports the front of the shoulder as the main muscle, not the positions. The app’s library also marks the rear shoulder as secondary, which this paper does not show.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| No swinging: trunk | -0.0 to 0.3 | 0.3 to 0.5 | -3 to 3, every frame |
| Arms level with the shoulders at the top (° the arm is raised from hanging, 90 is level) | 90 to 90 | 90 to 90 | 80 to 100 at top |
| Dumbbells start in front of the thighs (cm gap) | 1.8 | 0.9 | 0.3 to 3 at bottom |
| Elbows straight or a little bent | 8.0 to 8.0 | 7.6 to 7.6 | 0 to 20, every frame |
| Hands about shoulder width apart (hand width / shoulder width) | 1.0 to 1.0 | 1.0 to 1.0 | 0.85 to 1.25, every frame |
| Handles level at the bottom, palms to the thighs (° of tilt) | 0.0 | 0.0 | 0 to 6 at bottom |
| Hands turned out a little at the top, inner ends of the dumbbells up (° of tilt) | 20 | 20 | 8 to 30 at top |
| Wrists neutral, from the side (° of bend between hand and forearm) | 0.2 to 0.2 | 0.3 to 0.3 | 0 to 10, every frame |
| Shoulders stay down and back: shoulder joints move little (cm) | 0.8 | 0.6 | at most 3.0 |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 1.8 to 28 | 0.9 to 35 | 0.3 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the spine (° between head and trunk) | 0.3 to 0.6 | 1.5 to 1.8 | 0 to 20, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 133°/s (pinky_01_r, frame 21) | 137°/s (hand_r, frame 22) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: front raise. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/54/front-raise/). Read 17 December 2026.
- Coratella G, Tornatore G, Longo S, et al. An electromyographic analysis of lateral raise variations and frontal raise in competitive bodybuilders. *Int J Environ Res Public Health* 2020;17(17):6015. [PubMed](https://pubmed.ncbi.nlm.nih.gov/32824894/), [doi:10.3390/ijerph17176015](https://doi.org/10.3390/ijerph17176015). Abstract read.
