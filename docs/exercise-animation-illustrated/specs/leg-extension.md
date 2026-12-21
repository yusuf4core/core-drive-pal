# Seated leg extension (machine)

## Sources
- [Leg Extensions: Muscles Worked and Proper Form, StrengthLog](https://www.strengthlog.com/leg-extension/): adjust the machine to fit, back pressed firmly into the pad, line the machine pivot up with the knee joint, extend the knees under control until completely straight without overextending, lower slowly; faults: too much weight and momentum, arching the lower back, short range, hyperextending. Primary: quadriceps, especially rectus femoris.
- [Leg Press, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/leg-press): used only for the machine-setup convention of working from about 90 degrees of knee flexion and not snapping the knees into lockout; primary quadriceps.
- [Exercise Technique module 3.0 to 3.3 (TSAC), NSCA](https://www.nsca.com/contentassets/24f7e187e9aa4a588439c9612231c7fd/tsac-module-3.0--3.3.pdf): knee extension is a quadriceps action; machine training isolates single muscle groups.

Limitation: the web search budget for this run ran out before an ACE, NASM or peer-reviewed leg extension page could be found (ExRx refuses automated fetches). Only one source describes this exact exercise in detail, so all numbers are marked for a coach to check.

## Where sources disagree
- Lockout: StrengthLog says extend until completely straight but not past it; NASM (leg press) prefers stopping short of lockout. Chosen: knees straight, 165 to 180, not hyperextended.

## Start position
- Seated upright with the back against the pad (trunk 0 to 20 degrees reclined, that is -20 to 0), hips about 90 to 120, hands on the side handles.
- Knee joint in line with the machine pivot, shin pad on the lower shin just above the ankle.
- Knees bent about 75 to 100, feet relaxed or toes up, neutral spine, head neutral.

## End position
- Knees straight (165 to 180), the pad lifted in an arc, thighs and hips still on the seat, back still on the pad.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 0: knee angle, pivot alignment and the back staying on the pad are sagittal.

## Common faults
- Hips or buttocks lifting off the seat; back arching away from the pad.
- Kicking with momentum; knees snapping into hyperextension.
- Knee not aligned with the pivot; pad on the foot instead of the lower shin.
- Partial range (stopping well short of straight).

## Primary muscles
quadriceps

## Confidence
Low to medium. Technique is simple and consistent, but only one detailed source was opened.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 0, "why": "Knee extension, pivot alignment and back contact with the pad are all sagittal."},
  "symmetric": true,
  "middle": false,
  "muscles": ["quadriceps"],
  "start": {"knee": [75, 100], "hip": [90, 120], "trunk": [-20, 0], "spine": "neutral", "advisory": ["hip", "trunk"]},
  "end": {"knee": [160, 180], "hip": [90, 120], "trunk": [-20, 0], "spine": "neutral", "advisory": ["hip", "trunk"]},
  "confidence": "low",
  "coach_to_check": ["start knee 75 to 100", "hip 90 to 120", "trunk -20 to 0", "end knee 165 to 180"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 60, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 60, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Knee about 75 to 100 at the start and about 160 to 180 at the end, comfortably; hip 90 to 120 and trunk -20 to 0 depend on the machine.
- Machine pivot in line with the knee, the lower pad just above the ankle, thighs anchored; no kicking or forced hyperextension; adjustable seat and range.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against StrengthLog Leg Extensions; NASM Leg Press (set-up context)
Issues: none
Notes: Back on the pad, knee at the pivot, pad on the lower shin, knees bent at start and legs straight (not hyperextended) at end. Quads tinted.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `leg-extension`. Bodies: male and female.
Evidence: two written guides (StrengthLog and BarBend, read on 18 December 2026). PureGym returned 404.

### Positions

- **Bottom (start):** seated, back pressed against the back pad (both), the knees in line with the machine’s pivot (StrengthLog), bent at a right angle with the pad on the fronts of the lower shins (BarBend), hands on the handles at the sides (BarBend).
- **Top:** the knees straightened (StrengthLog: completely; BarBend: without locking or snapping them). The clip stops 5 degrees short of straight.
- **Return:** lower slowly with control (both).
- Throughout: no arch in the back (both), the hips down on the seat.

### Bar or hand path

The shin pad swings about the knees with the shins. The hands stay on the handles.

### Tempo

1.2 s up, 0.5 s at the top, 1.8 s down, 0.3 s at the bottom. Loop 3.8 s. Neither source gives counts.

### Breathing cue points

BarBend: breathe in to brace, breathe out as you straighten. Not drawn.

### Common faults the clip avoids

- Locking or snapping the knees (BarBend): the top stops short of straight.
- Arching the back (both): the back stays on the pad.
- Dropping the weight (BarBend): the lowering takes longer than the lift.

### On these characters

- **New kit: a seated leg machine,** shared with the seated leg curl. Seat, back pad, handles at the sides of the seat, a weight stack behind, and levers turning about pivots in line with the knees, carrying the shin pad, in the flat style.
- **Pad fitted** to the shins on each body: within 0.4 cm all the way.
- **Seat height:** the feet hang clear of the floor with the knees at a right angle.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 15 of 15 pass, female: 15 of 15 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Knees at a right angle at the bottom | 90 to 90 | 90 to 90 | 80 to 100 at bottom |
| Knees straight at the top, not locked hard (knee) | 5.0 to 5.0 | 5.0 | 0 to 12 at top |
| Knees in line with the machine's pivot (cm) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 3, every frame |
| Back against the pad (cm gap) | -0.4 to -0.4 | -0.4 to -0.4 | -1.0 to 1.0, every frame |
| Hips stay down on the seat (cm) | 0.0 | 0.0 | at most 0.5 |
| Pad on the fronts of the shins (cm gap) | 0.0 to 0.4 | 0.0 to 0.4 | -0.6 to 1.0, every frame |
| Feet clear of the floor (cm) | 12 to 55 | 11 to 50 | 1.0 to 999, every frame |
| Hands closed on the handles (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 12 | 11 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 166°/s (calf_l, frame 34) | 153°/s (calf_l, frame 34) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (leg in seat_pad, frame 10) | 0.6 (leg in seat_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Leg extension. [strengthlog.com/leg-extension](https://www.strengthlog.com/leg-extension/). Read 18 December 2026.
- BarBend. Leg extension. [barbend.com/leg-extension](https://barbend.com/leg-extension/). Read 18 December 2026.
