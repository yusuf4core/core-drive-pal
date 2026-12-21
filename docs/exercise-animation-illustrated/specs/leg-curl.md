# Seated leg curl (machine)

## Sources
- [Seated Leg Curl, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/seated-leg-curl): back pressed against the backrest, pad just above the ankles, curl the heels towards the glutes, return with control just short of full extension, keep hips from shifting; primary hamstrings, secondary calves.
- [Maeo et al., Greater hamstrings muscle hypertrophy but similar damage protection after training at long versus short muscle lengths, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC7969179): seated leg curl machine with a backrest, hip fixed at about 90 degrees of flexion, full range defined as 0 to 90 degrees of knee flexion; seated training grew the hamstrings more than prone (+14% versus +9%), mainly the two-joint heads.
- [Lying Hamstrings Curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/153/lying-hamstrings-curl/): machine curl standard: knee joint aligned with the machine pivot, pad on the lower third of the shin above the heel, brace, curl until the knees pass 90 degrees, no arching or low-back movement. Used for the shared machine-curl rules (pivot, pad, depth).
- [Leg curl, Wikipedia](https://en.wikipedia.org/wiki/Leg_curl): seated curl trains all hamstring heads and at longer muscle length than the lying curl. Supporting source.

## Where sources disagree
- Start knee angle: NASM's text says bend the knees to about 90 degrees to set up, but also to return to just short of full extension; Maeo et al. use 0 degrees of flexion (straight). Chosen: start with legs nearly straight (inside angle about 155 to 180), which is the start of each rep in all sources.
- End knee angle: Maeo et al. stop at 90 degrees of flexion; ACE (lying curl) goes past 90 towards the buttocks. Chosen: at least 90 degrees of flexion, inside angle about 50 to 95, as the machine allows.
- Backrest: Maeo et al. sat at about 90 degrees of hip flexion; commercial machines usually recline a little. Chosen: trunk upright to about 20 degrees reclined.

## Start position
Seated with the back and hips pressed into the backrest, trunk upright or slightly reclined (0 to 20 degrees back), hips flexed about 80 to 110 degrees. Thigh pad locked down on the lower thighs just above the knees. Knee joint lined up with the machine pivot. Lower-leg pad behind the lower shins just above the heels. Legs out in front, knees nearly straight. Hands on the handles. Head neutral against or in line with the backrest, eyes forward.

## End position
Heels curled down and back under the seat: knees bent to about 50 to 95 degrees inside angle (at least 90 degrees of flexion). Hips and thighs unchanged, still pinned by the thigh pad, back still on the backrest. Ankles relaxed or lightly flexed, feet together.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 10. Knee flexion around the pivot is a pure sagittal movement; the side shows the knee on the pivot axis, the pads and the fixed hip angle.

## Common faults
- Hips sliding forward or lifting off the seat, back peeling off the backrest.
- Knee not lined up with the pivot (thigh too far forward or back).
- Partial range: knees short of 90 degrees at the end, or stopping well short of straight at the start.
- Pad on the heels or the calves instead of just above the heels.
- Leaning forward or rocking the trunk to start the curl.

## Primary muscles
Hamstrings.

## Confidence
Medium. The knee range and hip angle are directly sourced (Maeo et al.); trunk recline depends on the machine and is coach to check.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 10, "why": "Knee flexion around the machine pivot is sagittal; the side shows knee on the axis, pad positions and the fixed hip."},
  "symmetric": true,
  "middle": false,
  "muscles": ["hamstrings"],
  "start": {"knee": [155, 180], "hip": [80, 110], "trunk": [-20, 0], "spine": "neutral", "advisory": ["hip", "trunk"]},
  "end": {"knee": [50, 100], "hip": [80, 110], "trunk": [-20, 0], "spine": "neutral", "advisory": ["hip", "trunk"]},
  "confidence": "medium",
  "coach_to_check": ["trunk recline -20 to 0 (machine dependent)", "end knee lower bound 50", "start knee lower bound 155"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 61, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 61, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Start about 155 to 180, end about 50 to 100 as comfortable; trunk -20 to 0 and hip about 80 to 110 are machine geometry.
- Thigh restraint above the knee, knee in line with the pivot, roller behind the lower calf, back against the seat, no hip lift.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against NASM Seated Leg Curl; Wikipedia Leg curl
Issues: none
Notes: Seated, back on pad, thigh pad down, roller above the ankles, legs straight at start and knees bent past 90 degrees at end. Hamstring tint is right.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `leg-curl`. Bodies: male and female.
Evidence: three written guides (StrengthLog, NASM and REP Fitness, read on 18 December 2026). BarBend and PureGym
returned 404.

### Positions

- **Start:** seated, back pressed against the back pad (all), the knees in line with the machine’s pivot (StrengthLog, REP), the lower pad on the backs of the legs just above the ankles (NASM, REP), the thigh pad pressed down on the thighs (REP), hands on the handles (NASM, REP). The legs almost straight: NASM says stop just short of full extension. The clip starts at 15 degrees.
- **Curled:** the heels down and back until the knees are at about a right angle (REP; StrengthLog: as far as possible). The clip goes to 95 degrees.
- **Return:** with control (all).
- Throughout: the hips stay put (NASM, REP).

### Bar or hand path

The lower pad swings about the knees with the shins. The hands stay on the handles.

### Tempo

1.2 s curl, 0.4 s held, 1.8 s back, 0.3 s at the start. Loop 3.7 s. No source gives counts; NASM lists rushing either phase as a fault.

### Breathing cue points

No source gives one.

### Common faults the clip avoids

- Hips shifting (NASM): the hips do not move.
- Back rounding off the pad (REP): the back stays against it.
- Uncontrolled return (NASM): the return takes longer than the curl.

### On these characters

- **Same machine as the seated leg extension,** with a thigh pad on a bar across the tops of the thighs just behind the knees, and the lower pad behind the legs. The seat stops 16 cm short of the knees so the curled calves clear it.
- **Pads fitted** on each body: lower pad within 0.4 cm of the legs, thigh pad pressed on.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 16 of 16 pass, female: 16 of 16 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Legs almost straight at the start, not fully (knee) | 15 to 15 | 15 to 15 | 5 to 25 at straight |
| Curled to about a right angle (knee) | 95 to 95 | 95 to 95 | 85 to 110 at curled |
| Knees in line with the machine's pivot (cm) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 3, every frame |
| Back against the pad (cm gap) | -0.4 to -0.4 | -0.4 to -0.4 | -1.0 to 1.0, every frame |
| Thigh pad pressed on the thighs (cm gap) | -0.6 to -0.4 | -0.4 to -0.3 | -1.0 to 1.0, every frame |
| Hips stay put (cm) | 0.0 | 0.0 | at most 0.5 |
| Pad on the backs of the legs above the ankles (cm gap) | 0.0 to 0.4 | 0.1 to 0.3 | -0.6 to 1.0, every frame |
| Feet clear of the floor (cm) | 11 to 46 | 11 to 42 | 1.0 to 999, every frame |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 11 | 11 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 125°/s (calf_l, frame 27) | 125°/s (ball_l, frame 28) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.8 (thigh_pad in leg, frame 0) | 0.7 (thigh_pad in leg, frame 18) | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Seated leg curl. [strengthlog.com/seated-leg-curl](https://www.strengthlog.com/seated-leg-curl/). Read 18 December 2026.
- NASM. Seated leg curl. [nasm.org/resource-center/exercise-library/seated-leg-curl](https://www.nasm.org/resource-center/exercise-library/seated-leg-curl). Read 18 December 2026.
- REP Fitness. Seated leg curls. [repfitness.com/blogs/training/seated-leg-curls](https://repfitness.com/blogs/training/seated-leg-curls). Updated 3 September 2026, read 18 December 2026.
