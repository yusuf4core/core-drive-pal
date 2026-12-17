# Lateral raise (dumbbells, standing)

Status: **needs coach review**. Clip id: `lateral-raise`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity (Coratella 2020, abstract).

## Positions

- **Start:** standing tall, feet a little wider than the hips. A dumbbell in each hand beside the thighs, palms facing the body, elbows straight or a little bent. Shoulder blades down and back, head in line with the spine.
- **Raise:** the arms rise up and out to the sides, elbows leading a little. Past about 60 to 70° the arms turn slightly, so the front end of each dumbbell comes up a little.
- **Top:** arms level with the shoulders, about parallel to the floor.
- **Lower:** gently back to the start, elbows still a little bent, the arms turning back as they pass 60 to 70°.

## Bar or hand path

Each dumbbell follows an arc about the shoulder, straight out to the side.

## Tempo

1.2 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.8 s. Every move eases in and out. Lowering is never faster than lifting. ACE says “slowly” up and “gently” down and gives no numbers: these are mine.

## Breathing cue points

- Out on the raise (frame 0 to 1.2 s).
- In on the way down (1.5 to 3.5 s).

From ACE: breathe out while raising, in while lowering.

## Common faults the clip avoids

- Arching the lower back or swinging the trunk.
- Wrists bending.
- Raising above shoulder level.

ACE does not name shrugging as a fault. It says to hold the shoulder blades down and back, which the clip does.

## On these characters

- **Start position.** The dumbbells start 0.9 cm (her) and 1.0 cm (him) from the thighs, with the arms 9° (her) and 6° (him) out from straight down.
- **Plane.** The arms rise exactly out to the sides, wrists level with the shoulder joints front to back. Many coaches teach raising a little forward of that (the line of the shoulder blade): ACE does not say, and the rule allows up to 12 cm forward. For the coach.
- **Shoulders.** The collarbones are held on their rest line (the shoulder joints move 0.6 to 0.8 cm). In every other clip the shoulder rhythm lifts them with the arm, which here would be a shrug. A real shoulder blade turns as the arm rises: whether holding it this still reads as stiff is for the coach and the artist.
- **Turn at the top.** 20°, starting at 55° of raise and complete at 85°. ACE says “slightly” and gives no number: 20° is mine.
- **Elbows.** Bent 8° throughout, pointing back and a little up. ACE’s “elbows lead” is shown only by that.
- **Feet.** Level, a little wider than the hips. ACE also allows a split stance.
- **Built from the front raise.** The arm, hand and dumbbell are the front raise’s, turned a quarter turn about the upright line through each shoulder joint.
- **Muscles.** The app’s library marks the front and rear of the shoulder for this exercise, with the upper back as secondary: it has no region for the side of the shoulder, which is the muscle the exercise is for. For you: add a region, or accept front and rear.
- Coratella 2020 compared lateral raise variations with the frontal raise in ten bodybuilders. From its abstract I used one point: the frontal raise worked the front of the shoulder and the chest more than the lateral raises did. It supports no position or number here.

## Checks and what the clips measure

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

## Sources

- ACE Exercise Library: lateral raise. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/). Read 17 December 2026.
- Coratella G, Tornatore G, Longo S, et al. An electromyographic analysis of lateral raise variations and frontal raise in competitive bodybuilders. *Int J Environ Res Public Health* 2020;17(17):6015. [PubMed](https://pubmed.ncbi.nlm.nih.gov/32824894/), [doi:10.3390/ijerph17176015](https://doi.org/10.3390/ijerph17176015). Abstract read.
