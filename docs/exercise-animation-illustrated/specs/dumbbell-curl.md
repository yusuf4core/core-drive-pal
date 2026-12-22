# Alternating dumbbell curl

Clip id `dumbbell-curl`. The app names the alternating version: one arm curls while the other hangs, then they swap. The stills show one arm at the bottom and one arm at the top, so the pose is not symmetric.

## Sources
- [Bicep curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/): palms up, wrists, elbows and shoulders in a line, elbows held beside the torso, chest still so only the arms move.
- [Seated biceps curl (dumbbell), ACE Exercise Library](https://www.acefitness.org/exerciselibrary/44/seated-dumbbell-bicep-curl): arms hang by the sides palms forward, shoulder blades down and back, no arching, no shrugging, elbows must not move forward in the standard version; a variation lets the elbows drift forward at the top.
- [Barbell bicep curl, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/barbell-bicep-curl): feet hip width, core braced, shoulders back and down, elbows pinned at the sides, curl to the shoulders, faults are swinging, elbows drifting and partial range; primary muscle biceps brachii.
- [Oliveira et al. 2009, Effect of the shoulder position on the biceps brachii EMG in different dumbbell curls, J Sports Sci Med (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/): standing dumbbell curl with the arms alongside the body; start about 20 degrees of elbow flexion, mean range about 132 degrees, so the top is about 150 degrees of flexion (inside angle about 30).

ExRx (exrx.net) refused automated access (HTTP 403), so it is not cited.

## Where sources disagree
- Elbow travel at the top: ACE's standard version and NASM keep the elbows pinned; ACE's variation lets them come forward a little. Standard chosen: elbows stay at the sides, a small forward drift (upper arm up to about 20 to 30 degrees from the trunk) is tolerated at the very top.
- Bottom: NASM stops just short of full extension; ACE and the study start from the arm hanging (about 160 to 180 inside angle). Range covers both.
- Stance: NASM hip width; others do not specify. Hip width chosen.

## Start position
Standing tall, feet hip width, knees and hips straight (at least 170), trunk vertical, neutral spine, head level, eyes forward. A dumbbell in each hand, arms hanging by the sides, palms facing forward (supinated), wrists straight. Shoulder blades set down and back. In the alternating version the starting frame has both arms down.

## End position
Working arm: elbow fully flexed, dumbbell at shoulder height in front of the shoulder, palm facing the shoulder, wrist straight, upper arm still by the side (shoulder 0 to 30). Non-working arm still hanging straight by the side, palm forward. Trunk still vertical: no lean back, no hip drive. Shoulders not shrugged.

## Camera
Third-pass review, 22 December 2026: now front three-quarter, azimuth 45, elevation 5. Shows both arms: the working elbow fully bent by the side, the resting arm hanging straight. The text below is the earlier choice.

Front three-quarter view, azimuth 45, elevation 5. A pure side view hides the hanging arm behind the body; a pure front view hides the elbow angle. At 45 degrees both arms read, the elbow flexion of the working arm is clear and the elbow staying by the side is visible.

## Common faults
- Leaning back or swinging the hips to lift the weight.
- Elbow drifting well forward or out to the side (shoulder flexion past about 30).
- Shrugging or rounding the shoulders forward.
- Wrist bent back or curled.
- Half reps: the working arm not reaching full flexion, or the bottom arm left bent.
- Both arms moving together in the alternating frame.

## Primary muscles
biceps (brachialis and brachioradialis assist; forearms secondary).

## Confidence
High for posture, grip and the elbow range. Medium for the exact top elbow angle (from one EMG study, inferred from its range of motion).

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 45, "elevation": 5, "why": "Shows both arms: the working elbow fully bent by the side, the resting arm hanging straight."},
  "frames": {"middle": 133},
  "symmetry_advisory": ["middle"],
  "symmetric": false,
  "middle": "The other arm's turn: left arm curled, right arm hanging (the mirrored frame)",
  "muscles": ["biceps"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [160, 180], "shoulder": [0, 15]},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [25, 70], "shoulder": [0, 30], "elbow_other": [150, 180], "shoulder_other": [0, 30], "advisory": ["elbow", "shoulder"]},
  "confidence": "high",
  "coach_to_check": ["end elbow [25, 60]: derived from a 132 degree mean range starting at about 20 degrees flexion", "end shoulder up to 30: allowed small forward elbow drift"],
  "sides": {"arm": "r"},
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 35, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

The end rule's elbow and shoulder apply to the working arm. The non-working arm keeps the start values (elbow 160 to 180, shoulder 0 to 15).

## Coach review, 21 December 2026 (page 35, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Alternating: one arm curls while the other hangs, with the opposite phase shown too.
- Active elbow about 25 to 70 and shoulder 0 to 30 are descriptive; no forced flexion.
- Supinate during the lift if starting neutral; wrists straight, trunk steady, upper arms near the sides.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 21 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 21 December 2026, against NASM Barbell Bicep Curl; Oliveira et al. 2009, J Sports Sci Med (PMC3737788)
Issues:
- Both, end: only one arm is shown curled; the opposite phase (other arm up) is not shown, as the coach note asks (coach note)
- Both, end: the purple patch on the hanging arm sits on the back edge of the upper arm and can read as triceps; keep it on the front of the arm (NASM: primary muscle biceps)
Notes: Alternating curl reads clearly. Upper arms stay near the sides (working elbow about 20 degrees forward), wrists straight, trunk still, top of the curl near the shoulder. Start shows both arms hanging with a small bend, matching the PMC start of about 20 degrees.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `dumbbell-curl`. Bodies: male and female.
Evidence: measured muscle activity across curl variants (Marcolin 2018) and written guidance (NSCA).
Builds on the 2D spec `docs/exercise-animation-pilot/specs/dumbbell-curl.md`.

### Positions

- **Start:** standing tall, a dumbbell in each hand at arm’s length, palms forward, elbows by the sides.
- **Curl:** the forearms rise. The upper arms stay by the sides and the trunk does not move.
- **Top:** elbows fully bent, dumbbells in front of the shoulders, wrists straight.
- **Lower:** slowly back to nearly straight arms.

### Bar or hand path

Each dumbbell follows an arc about the elbow. The elbows drift forward by no more than 5 cm.

### Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting.

### Breathing cue points

- Out on the curl (frame 0 to 1.0 s).
- In on the way down (1.3 to 3.3 s).

The general rule in the NSCA text: breathe out through the hardest part of the lift and in on the way back.

### Common faults the clip avoids

- Swinging the trunk.
- Elbows drifting forward or flaring out.
- Wrists curling in.
- Dropping the weight on the way down.

### On these characters

Both arms curl together. The fingers close on the handles once and hold that grip for the whole clip.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 19 of 19 pass, female: 19 of 19 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| No swinging: trunk | -0.0 to -0.0 | 0.2 to 0.2 | -3 to 3, every frame |
| Upper arms by the sides (° forward of vertical) | -1.1 to 9.0 | -1.1 to 9.0 | -5 to 15, every frame |
| Elbows move little (cm) | 4.1 | 2.6 | at most 5.0 |
| Arms nearly straight at the bottom: elbow | 8.4 to 8.4 | 2.3 | 0 to 15 at bottom |
| Elbows fully bent at the top | 132 to 132 | 128 to 128 | peak 120 to 150 |
| Wrists neutral, from the side (° of bend between hand and forearm) | 0.1 to 3.6 | 0.1 to 6.7 | 0 to 10, every frame |
| Elbows close to the body (cm outside the shoulder joint) | 5.3 to 5.5 | 6.4 to 6.5 | -3 to 9, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 9.5 to 14 | 12 to 13 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 276°/s (pinky_03_l, frame 17) | 277°/s (pinky_03_r, frame 17) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Marcolin G, Panizzolo FA, Petrone N, et al. Differences in electromyographic activity of biceps brachii and brachioradialis while performing three variants of curl. *PeerJ* 2018;6:e5165. [PeerJ](https://peerj.com/articles/5165), doi:10.7717/peerj.5165
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Exercise technique chapter, biceps curl. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
