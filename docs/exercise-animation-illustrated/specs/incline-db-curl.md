# Incline dumbbell curl

## Sources
- [Oliveira et al. 2009, Effect of the shoulder position on the biceps brachii EMG in different dumbbell curls, J Sports Sci Med (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/): incline curl seated with the trunk reclined and the arm hanging freely (shoulder about 50 degrees into extension); elbow starts at about 20 degrees of flexion, mean range about 134 degrees, so the top is about 150 degrees flexion; biceps active through the full range, like the standing curl.
- [Kassiano et al. 2025, Distinct muscle growth and strength adaptations after preacher and incline biceps curls, Int J Sports Med (ECU repository record)](https://ro.ecu.edu.au/ecuworks2022-2026/5817): randomised trial, the incline curl grew the upper (proximal) elbow flexors more than the preacher curl, consistent with the shoulder-extended, long-head-stretched position.
- [Incline dumbbell curl, Healthline (medically reviewed by Gregory Minnis, DPT)](https://www.healthline.com/health/incline-dumbbell-curl): bench at about 45 degrees, up to 60; back flat on the pad, abs tight; palms up; upper arms kept still so only the forearms move; faults are moving the upper arms, leaning into the curl, dropping the weight.
- [Incline dumbbell curl, StrengthLog](https://www.strengthlog.com/incline-dumbbell-curl/) (extra source): arms hang straight down beside and behind the torso; the incline lengthens the biceps at the bottom and makes cheating harder; biceps primary.

NSCA, ACE and NASM pages for this exact exercise were not found; ExRx refused automated access (HTTP 403).

## Where sources disagree
- Bench angle: Healthline 45 (up to 60); other coaching pages range 30 to 65. Chosen: 45 to 60 degrees, so the trunk leans back 30 to 45 from vertical.
- Supination: some versions start neutral and rotate; the common standard is palms forward throughout. Chosen: palms forward (supinated) throughout.

## Start position
Seated on an incline bench set at 45 to 60 degrees, back, shoulders and head on the pad, feet flat on the floor, knees about 90. Arms hanging straight down from the shoulders under gravity, so the upper arms sit behind the line of the torso. Elbows straight but not hyperextended (160 to 180), palms facing forward, wrists straight. Shoulders down and back, not rolled forward. Neutral spine, head on the pad.

## End position
Elbows fully bent (inside 25 to 70), dumbbells near the front of the shoulders, palms facing the shoulders. Upper arms still hanging vertically (or drifting forward only a little): the elbows stay pointing at the floor. Back, shoulders and head still on the pad.

## Camera
Side view, azimuth 90, elevation 5. Only the side shows the key feature: the arms hanging behind the reclined torso and staying vertical while the forearm curls. The elbow angle reads cleanly.

## Common faults
- Upper arms swinging forward so the elbows rise (turns it into a front raise).
- Head and shoulders lifting off the pad, leaning into the curl.
- Shoulders rolled forward or shrugged at the bottom.
- Bench set near upright (just a seated curl) or near flat.
- Half reps: elbows not straightened at the bottom.
- Wrists curled or bent back.

## Primary muscles
biceps.

## Confidence
Medium. Elbow range is from one study; bench angle from coaching sources, which vary.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Shows the arms hanging behind the reclined torso and staying vertical as the elbow bends."},
  "figure_camera": {"view": "raised three-quarter", "azimuth": 60, "elevation": 34, "why": "From the side the dumbbells hid both hands. From above and in front both palms show on the handles, the biceps leads, and the arms still hang behind the reclined trunk."},
  "symmetric": true,
  "middle": false,
  "muscles": ["biceps"],
  "start": {"trunk": [-48, -27], "hip": [110, 140], "knee": [75, 110], "elbow": [160, 180], "shoulder": [25, 55], "spine": "neutral", "advisory": ["hip", "knee"]},
  "end": {"trunk": [-48, -27], "hip": [110, 140], "knee": [75, 110], "elbow": [25, 75], "shoulder": [15, 55], "spine": "neutral", "advisory": ["hip", "knee"]},
  "confidence": "medium",
  "coach_to_check": ["shoulder [25, 55]: geometry of vertical arms with a 30 to 45 degree reclined trunk; arm is behind the trunk line (extension)", "end elbow [25, 70]: from Oliveira's mean range of motion", "hip [110, 140] and knee [75, 110]: seated geometry, not sourced"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 64, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 64, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Shoulder extension about 25 to 55 at the start; the upper arm stays behind the torso, a small change (about 10 to 15) is fine.
- Top elbow about 25 to 75; seated hip 110 to 140 and knee 75 to 110 are geometry.
- Supinated grip, controlled stretch, no shoulder swing or elbow discomfort.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light). Re-reviewed on 19 December 2026 after the pose changed.

Verdict: MINOR
Reviewed: 19 December 2026, against Incline dumbbell curl (Healthline), Incline dumbbell curl (StrengthLog)
Issues:
- Both, end: elbows drift slightly forward of the torso line; keep the upper arms fixed beside the body (Healthline)
- Both, both stills: bench looks steeper than 45 to 60 degrees, so the arm hangs close to the bench rather than clearly behind the torso; drop the bench angle a little (Healthline, StrengthLog)
Notes: Seat, back on pad, palms-up grip and purple biceps are right. Start hang is a good long-biceps position.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `incline-db-curl`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym returned 404.

### Positions

- **Bottom (start):** seated back against an incline bench (BarBend: 45 to 65 degrees, never under about 40), a dumbbell in each hand, the arms hanging straight down (both; BarBend: perpendicular to the floor), so behind the body, palms forward.
- **Top:** curled as high as the elbows allow without them drifting forward (BarBend).
- **Return:** lower with control to hanging arms (both).
- Throughout: the upper arms stay where they are, behind the body (BarBend).

### Bar or hand path

The dumbbells swing up and forward about the elbows, which stay below the shoulders.

### Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s, as the standing dumbbell curl. Neither source gives counts.

### Breathing cue points

Neither source gives one.

### Common faults the clip avoids

- Elbows drifting forward (BarBend): the upper arms never pass 5 degrees forward of straight down.
- Bench too low (BarBend): the clip uses 55 degrees.

### On these characters

- **Same body and adjustable bench as the incline dumbbell press,** set to 55 degrees, the middle of BarBend’s range.
- **Both arms together.** BarBend also allows alternating; both together reads more clearly in a loop.
- **The arms hang a little wide** (the dumbbells 13 to 14 cm outside the shoulder joints) so the dumbbells clear the hips and thighs on the way up.
- **The bottom keeps a 12 degree bend:** a straighter arm left the elbow wobbling as the curl began.
- **Head:** the male’s head tips back to rest on the pad, as in the incline press.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 14 of 14 pass, female: 14 of 14 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Arms hanging straight at the bottom (elbow) | 14 to 14 | 14 to 14 | 0 to 15 at bottom |
| Curled high at the top (elbow) | 130 to 130 | 126 to 126 | 110 to 145 at top |
| Upper arms stay down and back, never drifting forward (° forward of straight down) | -4.3 to -0.1 | -5.5 to 0.2 | -8 to 5, every frame |
| Back stays against the bench: hips and shoulders (cm) | 0.5 | 0.5 | at most 1.0 |
| Hands closed on the dumbbells (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 1.0 to 15 | 1.6 to 16 | 0.5 to 999, every frame |
| Dumbbells clear the floor (cm) | 35 to 95 | 32 to 89 | 1.0 to 999, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 231°/s (pinky_01_r, frame 15) | 233°/s (index_02_l, frame 15) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (trunk in seat_pad, frame 0) | 0.6 (trunk in back_pad, frame 30) | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Incline dumbbell curl. [strengthlog.com/incline-dumbbell-curl](https://www.strengthlog.com/incline-dumbbell-curl/). Read 18 December 2026.
- BarBend. Incline dumbbell curl. [barbend.com/incline-dumbbell-curl](https://barbend.com/incline-dumbbell-curl/). Read 18 December 2026.
