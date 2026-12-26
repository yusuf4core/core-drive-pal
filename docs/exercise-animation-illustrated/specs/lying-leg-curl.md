# Lying leg curl (machine)

## Sources
- [Lying leg curl, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/lying-leg-curl): lie face down, pad just above the ankles, hips stay on the pad, core braced, hold the handles; curl the heels toward the glutes; return under control stopping just short of full extension; faults are heavy jerky reps, partial range, rushing, hips shifting or rotating; primary hamstrings, secondary calves.
- [Lying hamstrings curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/153/lying-hamstrings-curl/): knee joint lined up with the machine axis, pad on the lower third of the calves (not the heel), brace, do not arch the back; curl until the knees are bent past 90 degrees, the lower legs are vertical, or the pads nearly touch the buttocks; pause, lower slowly.
- [Maeo et al. 2021, Greater hamstrings hypertrophy after training at long versus short muscle lengths, Med Sci Sports Exerc (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7969179/): prone leg curl machine with the hip at about 30 degrees of flexion (angled pad), knee range 0 to 90 degrees of flexion.

## Where sources disagree
- End range: ACE past 90 degrees flexion or pads nearly touching the buttocks; Maeo et al. 90 degrees. Chosen: at least 90 degrees flexion (inside angle 90 or less), up to near full flexion.
- Start: NASM stops just short of full extension; Maeo starts from 0 (straight). Chosen: nearly straight, inside 160 to 180.
- Hip: most machines have an angled pad giving some hip flexion (about 30 degrees in Maeo); flat benches give none. Chosen: hip 145 to 180.

## Start position
Lying face down on the machine, hips and chest on the pad, knees just off the end of the bench with the knee joint level with the machine's pivot. Roller on the lower calves just above the ankles. Knees nearly straight (160 to 180). Hands holding the handles, head resting down or chin on the pad in line with the spine, neutral spine, hips pressed into the pad.

## End position
Knees bent to at least 90 (inside 35 to 90), heels drawn toward the buttocks, roller pressing on the lower calves, shins at or past vertical. Hips still pressed into the pad (no hip lift), low back not arched, head still down, feet flexed (toes toward shins).

## Camera
Side view, azimuth 90, elevation 15. The knee angle, the shin reaching vertical and the hips staying on the pad are all side-plane features. A little elevation stops the machine frame hiding the far leg.

## Common faults
- Hips lifting off the pad or low back arching to swing the weight.
- Partial curl that stops well short of 90 degrees.
- Knees misaligned with the pivot (knees on the pad or far off the end).
- Roller on the heels or Achilles tendon.
- Head lifted and neck cranked back.
- Hips twisting.

## Primary muscles
hamstrings (calves assist).

## Confidence
High for knee range and positions. Medium for the trunk value, which depends on the machine's pad angle.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 15, "why": "Knee bend, shin angle and hips staying on the pad are all in the side plane."},
  "symmetric": true,
  "middle": false,
  "muscles": ["hamstrings"],
  "start": {"knee": [160, 180], "hip": [145, 180], "trunk": [80, 110], "spine": "neutral"},
  "end": {"knee": [35, 90], "hip": [145, 180], "trunk": [80, 110], "spine": "neutral"},
  "confidence": "high",
  "coach_to_check": ["trunk [80, 110]: prone is +90; an angled pad puts the shoulders a little below the hips, not sourced as a number", "hip [145, 180]: from Maeo's 30 degree hip flexion machine"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 58, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 58, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Trunk 80 to 110 and hip 145 to 180 if the pad supports the pelvis.
- Knee in line with the machine pivot, roller just above the heel or ankle; start from a comfortable extension; curl smoothly towards the glutes without lifting the hips.
- Head neutral, handles gripped; no forced end knee angle.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against NASM Lying leg curl; ACE Lying hamstrings curl
Issues: none
Notes: Face down, hips on the bench, pad above the ankles, legs straight at start and curled past vertical at end. Hamstring tint is right.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `lying-leg-curl`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym returned 404.

### Positions

- **Bottom (start):** face down on the machine’s pad, the knees just off its end and in line with the machine’s pivot (StrengthLog), the roller on the backs of the lower shins, just above the Achilles (BarBend), set so the legs are straight against it (BarBend), hands on the handles (BarBend).
- **Top:** the heels curled up until the shins are past a right angle to the thighs (BarBend: at least 90 degrees; StrengthLog: as far as possible). The clip goes to 105 degrees.
- **Return:** lower slowly to straight legs (both).
- Throughout: the hips pressed into the pad (BarBend).

### Bar or hand path

The roller swings about the knees with the shins.

### Tempo

1.2 s up, 0.4 s at the top, 1.8 s down, 0.3 s at the bottom. Loop 3.7 s. Both sources ask for slow lowering; neither gives numbers.

### Breathing cue points

Neither source gives one.

### Common faults the clip avoids

- Hips lifting off the pad (BarBend): the hips stay within 1.5 cm of it and do not move.
- Rushing (BarBend): the lowering takes longer than the lift.
- Knees out of line with the pivot (StrengthLog): within 3 cm all the way.

### On these characters

- **New kit: a lying leg curl machine.** A flat pad from the shoulders to just short of the knees on two posts, a lever on each side pivoting in line with the knees, the roller between the levers, and a handle under each front corner of the pad, in the flat style. Neither source says whether the pad is flat or angled at the hips: it is drawn flat.
- **Resting on the pad:** the lean that levels the chest with the belly and thighs, then the height that rests the lowest of them 4 mm in.
- **Roller fitted** to the backs of the shins on each body: about 2 mm off the skin all the way.
- **Head down past the pad’s end**, the neck bent 10 degrees, looking at the floor. Neither source gives the head.
- **Feet** keep their standing angle to the shins.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 15 of 15 pass, female: 15 of 15 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Legs straight at the bottom (knee) | 1.8 | 1.9 | 0 to 12 at bottom |
| Curled past a right angle at the top (knee) | 105 | 105 to 105 | 90 to 130 at top |
| Knees in line with the machine's pivot (cm) | 0.0 to 0.6 | 0.0 to 0.6 | 0 to 3, every frame |
| Hips pressed into the pad (cm) | -0.1 to -0.0 | 0.5 to 0.5 | -1.5 to 1.0, every frame |
| Chest on the pad (cm) | -0.4 to -0.4 | -0.4 to -0.4 | -1.5 to 1.0, every frame |
| Hips stay put (cm) | 0.0 | 0.0 | at most 1.0 |
| Roller on the backs of the shins (cm gap) | -0.3 to 0.7 | -0.2 to 0.6 | -0.6 to 1.0, every frame |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 37 | 39 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 241°/s (calf_r, frame 21) | 228°/s (calf_l, frame 21) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.5 (trunk in curl_pad, frame 103) | 0.5 (trunk in curl_pad, frame 23) | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Lying leg curl. [strengthlog.com/lying-leg-curl](https://www.strengthlog.com/lying-leg-curl/). Read 18 December 2026.
- BarBend. Lying leg curl. [barbend.com/lying-leg-curl](https://barbend.com/lying-leg-curl/). Updated 21 November 2024, read 18 December 2026.
