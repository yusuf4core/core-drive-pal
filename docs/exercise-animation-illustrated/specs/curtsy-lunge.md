# Dumbbell curtsy lunge

## Sources
- [Curtsy Lunge: Challenge your balance, American Medical Association](https://www.ama-assn.org/public-health/prevention-wellness/curtsy-lunge-challenge-your-balance): stand tall, feet hip width, step one leg back and across the body, bend both knees, back knee towards the floor, most weight on the front leg, front knee in line with the front foot, chest lifted, controlled range. Add dumbbells to progress. Fault: front knee collapsing in. Muscles: quadriceps, glutes, abductors, hamstrings, calves, core.
- [Break It Down: The Curtsy Lunge, Experience Life (Life Time)](https://experiencelife.lifetime.life/article/break-it-down-the-curtsy-lunge/): step back and diagonally behind the standing leg, short step for beginners, chest up, shoulders square over the hips, lower straight down, hips square and facing forward, front knee about 90 degrees, front knee over the middle toe, back knee may graze the floor. Dumbbell variation: one in each hand, arms hanging. Faults: stepping too far, pushing the hips back or twisting them, knee caving in or out.
- [Kinetic comparison of single-leg squat, forward lunge and reverse lunge, J Athl Train 2015 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4641539/): for the reverse lunge (the base pattern the curtsy modifies), front-leg peak hip flexion about 99 degrees and peak knee flexion about 115 degrees when lunging as deep as possible.

Note: no ACE, NASM or peer-reviewed page on the curtsy lunge itself could be found; ExRx could not be loaded. Joint numbers come from the reverse lunge study plus the 90 degree front knee cue.

## Where sources disagree
- Depth: "comfortable range, depth is not the goal" (AMA) versus "front knee about 90 degrees, back knee may graze the floor" (Experience Life). Chosen: front knee about 90 degrees at the bottom.
- Step length: short step (beginners) versus longer for more depth. Chosen: moderate step, rear foot landing behind and outside the front heel, about one foot length diagonally.
- Hips: Experience Life insists they stay square; the crossing step naturally turns them a little. Chosen: hips and shoulders square to the front.

## Start position
Standing tall, feet hip width, knees and hips straight, trunk vertical. A dumbbell in each hand, arms hanging by the sides, palms in, dumbbells beside the thighs over the midfoot. Head neutral, eyes forward.

## End position
One foot has stepped back and across behind the front (working) leg, landing on the ball of the foot outside the front heel. Both knees bent: front knee about 90 degrees, tracking over the middle toes, shin near vertical or slightly forward. Rear knee just above the floor, pointing down and towards the front heel. Trunk upright or a slight forward lean, chest up, hips and shoulders square to the front. Most weight on the front foot, whole front foot flat. Dumbbells hang straight down by the sides. Numbers below are for the front (working) leg.

## Middle position (if needed)
Not needed.

## Camera
Three-quarter front view, azimuth 30, elevation 10. The defining feature (the rear leg crossing behind) and front-knee tracking only show from the front; turning 30 degrees lets the front knee bend and trunk lean read as well. A pure side view hides the crossover.

## Common faults
- Front knee caving inwards or pushed out past the foot.
- Hips twisting towards the rear leg, or pushed back with the trunk folding forward.
- Stepping too far across or behind.
- Front heel lifting.
- Rounding the back or shrugging under the dumbbells.

## Primary muscles
Quadriceps, glutes, hip abductors.

## Confidence
Medium. Cues agree across sources; joint numbers come from the reverse lunge study and the 90 degree front knee cue rather than a curtsy-specific measurement.

```pose-rules
{
  "camera": {
    "view": "front three-quarter, raised",
    "azimuth": -35,
    "elevation": 25,
    "why": "From the working leg's side and raised, the rear leg reads as crossing behind the front one. From azimuth 30 the independent review read it as a plain lunge out to the side (FAIL)."
  },
  "symmetric": false,
  "middle": false,
  "muscles": [
    "quadriceps",
    "glutes",
    "hip abductors"
  ],
  "start": {
    "standing": true,
    "knee": [
      170,
      180
    ],
    "hip": [
      170,
      180
    ],
    "trunk": [
      -5,
      5
    ],
    "spine": "neutral",
    "load_fwd_cm": [
      -5,
      5
    ]
  },
  "end": {
    "knee": [
      70,
      105
    ],
    "hip": [
      70,
      115
    ],
    "trunk": [
      0,
      25
    ],
    "ankle": [
      5,
      30
    ],
    "spine": "neutral"
  },
  "confidence": "medium",
  "coach_to_check": [
    "end knee, hip, ankle and trunk are for the front leg and borrowed from reverse lunge data",
    "end trunk [0, 25] and ankle [5, 30]: not measured for the curtsy lunge"
  ],
  "sides": {
    "leg": "l"
  }
}
```

## Integration notes

- Camera moved after the independent review (FAIL: rear leg not seen crossing behind).
- The left leg is the front leg: leg ranges are for the left.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: FAIL
Reviewed: 2026-12-18, against Curtsy Lunge (AMA); Break It Down: The Curtsy Lunge (Experience Life)
Issues:
- Both bodies, end: rear leg goes straight back and out to the viewer's left, so it reads as a reverse lunge; it must step back and diagonally behind and across the standing leg (AMA, Experience Life)
- Both bodies, end: rear foot lands wide of the body line, not behind the front heel; the legs should cross (Experience Life)
- Both bodies, start: dumbbell is held goblet style at the chest; the dumbbell curtsy lunge is described with one in each hand at the sides (Experience Life). Acceptable only if the app calls it a goblet curtsy lunge
- Both bodies, end: front thigh looks deeper than 90 degrees at the knee; aim for about 90 degrees with the back knee near the floor (Experience Life)
Notes: Upright trunk, front knee over foot and quad and glute tint are right. The crossed rear leg is the defining feature and is missing.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `curtsy-lunge`. Bodies: male and female.
Evidence: three written guides (StrengthLog, BarBend and Sweat, read on 18 December 2026). Coach returned 404.

### Positions

- **Start:** standing tall, feet about hip width, one dumbbell held upright against the chest in both hands (BarBend’s goblet hold).
- **Step:** the right foot steps back and across, landing behind the left leg, single file or slightly past it (BarBend; StrengthLog: diagonally behind; Sweat: behind and outside the line of the front leg). It lands on the ball, heel up.
- **Bottom:** both knees bent, the back knee just off the floor (StrengthLog: nearly touches; Sweat: just off the floor), the trunk upright (StrengthLog), the front knee in line with the toes (StrengthLog, Sweat), the front foot flat.
- **Return:** push up through the front foot (StrengthLog) and step the back foot forward to the start (Sweat, BarBend).

### Bar or hand path

The dumbbell stays on the chest, moving only with the trunk.

### Tempo

1.1 s step back, 1.3 s down, 0.4 s at the bottom (BarBend’s warm-up version pauses there), 1.0 s up, 1.1 s step in, 0.5 s standing. Loop 5.4 s. The sources give no numbers.

### Breathing cue points

In stepping back and lowering, out standing up (Sweat).

### Common faults the clip avoids

- Overstepping (BarBend): the back foot lands only about 4 cm past the line of the front foot.
- Too much twist (BarBend’s over-curtsy): the hips stay facing forward.
- Leaning forward: the trunk stays within 15 degrees of upright.

### On these characters

- **Front knee deeper than 90.** BarBend and Sweat say about 90 degrees at the front knee. On these bodies a 90 degree front knee leaves the back knee about 28 cm off the floor, so the clip bends the front knee further (about 118 to 124 degrees), until the back knee is just off the floor as StrengthLog and Sweat describe. The forward lunge measures 117 degrees from Comfort 2015 for the same reason. Coach to confirm which matters more.
- **One side.** The right leg steps back each rep. BarBend allows either one side at a time or alternating.
- **Camera.** Nearly from the front, so the crossing reads: from the side the curtsy looks like a reverse lunge.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 18 of 18 pass, female: 18 of 18 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Front knee well bent at the bottom | 124 | 118 | peak 100 to 130 |
| Back knee just off the floor at the bottom (cm) | 8.4 | 9.9 | 1 to 12 at bottom |
| Back foot behind the front foot at the bottom (cm, ball to front ankle) | 70 | 62 | 40 to 999 at bottom |
| Back foot crosses behind: single file or slightly past (cm past the front ankle) | 3.9 | 3.5 | -3 to 15 at bottom |
| Trunk upright | 1.0 to 6.0 | 1.2 to 6.2 | -2 to 15, every frame |
| Front knee over the foot at the bottom (° from the foot line, seen from above) | 3.3 | 2.9 | 0 to 15 at bottom |
| Front foot stays planted: ankle, ball and heel drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Hands closed on the dumbbell (cm gap) | -0.1 to -0.1 | -0.0 to -0.0 | -0.8 to 1.0, every frame |
| Dumbbell clears the body (cm) | 1.4 to 1.4 | 1.4 to 1.4 | 0.5 to 999, every frame |
| Standing tall between reps: knee | 3.0 to 3.0 | 3.0 | 0 to 8 at stand |
| Feet together again between reps (cm between the ankles, front to back) | 0.0 | 0.0 | 0 to 2 at stand |
| Lowering is slower than lifting | 1.3 s down, 1.0 s up | 1.3 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 237°/s (calf_r, frame 134) | 241°/s (calf_r, frame 134) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0.7 (forearm in trunk, frame 11) | 0.9 (forearm in trunk, frame 0) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Curtsy lunge. [strengthlog.com/curtsy-lunge](https://www.strengthlog.com/curtsy-lunge/). Read 18 December 2026.
- BarBend. Curtsy lunge. [barbend.com/curtsy-lunge](https://barbend.com/curtsy-lunge/). Read 18 December 2026.
- Sweat. Curtsy lunge. [sweat.com/exercises/curtsy-lunge](https://sweat.com/exercises/curtsy-lunge). Read 18 December 2026.
