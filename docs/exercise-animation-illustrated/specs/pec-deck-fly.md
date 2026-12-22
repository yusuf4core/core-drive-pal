# Pec deck machine fly

Note: ExRx and NASM had no page I could open; ACE only names the pec deck as a top chest exercise. Sources below are a gym operator's guide, a medically reviewed (NASM-CPT) article and an encyclopedia entry, so confidence is limited.

## Sources
- [Machine Fly, PureGym](https://puregym.com/exercises/chest/chest-fly/machine-fly): seat set so the handles are at chest height and in line with the shoulders, never further back; sit upright, head and back on the pad, shoulder blades back, soft elbow bend, bring the handles together in front of the chest; pectorals primary.
- [Pec Deck, Healthline (medically reviewed by Daniel Bubnis, NASM-CPT)](https://www.healthline.com/health/pec-deck): back pressed into the pad, feet flat, arms bent about 90 degrees with elbows at chest level (pad version), bring handles or pads together in front of the chest; faults: too much weight, rocking.
- [Machine fly, Wikipedia](https://en.wikipedia.org/wiki/Machine_fly): seated lever fly holds handles at shoulder height with a fixed elbow angle; the pec deck pad version puts the forearms on pads at chest height; sternal pectoralis major primary, anterior deltoid assists.
- [Be a Chest Day Champion, ACE](https://www.acefitness.org/resources/pros/expert-articles/8972/be-a-chest-day-champion-an-evidence-based-approach-to-training-the-chest/): ACE-sponsored EMG study ranked the pec deck among the three most effective pectoralis exercises.

## Where sources disagree
- Elbow angle: handle machines keep a soft bend (PureGym, Wikipedia seated lever fly), pad machines bend the elbows to about 90 (Healthline, Wikipedia pec dec). Chosen: handle version with a soft, fixed bend (elbow 140 to 175), the common modern machine.
- Handle height: chest height (PureGym, Healthline) vs shoulder height (Wikipedia). Chosen: hands at about mid-chest to shoulder height, upper arms close to horizontal.

## Start position
- Seated upright, back and head on the pad, feet flat, knees about 90 degrees.
- Arms out to the sides at about shoulder height, hands level with or just in front of the shoulders (not pulled further back), palms facing forward or in, elbows softly bent.
- Shoulder blades back and down, chest up. Spine neutral, head on the pad.

## End position
- Hands (or pads) together in front of the mid-chest, arms still at shoulder height, same soft elbow bend.
- Back and head still on the pad, shoulders not rolled forward.

## Middle position (if needed)
Not needed.

## Camera
Third-pass review, 22 December 2026: now front three-quarter, azimuth 40, elevation 10. The hands meet at chest height and both elbows show; the whole machine is in frame. The text below is the earlier choice.

Front elevated view (azimuth 0, elevation 30). The movement is horizontal adduction, so it is only readable from the front or above; a raised front view shows both arms opening and closing and that they stay at shoulder height.

## Common faults
- Handles set or allowed to drift behind the shoulder line at the start.
- Elbows bending and straightening during the rep (turns it into a press).
- Shoulders rolling forward or the back leaving the pad at the end.
- Elbows dropping well below or rising above shoulder height.
- Rocking the trunk.

## Primary muscles
pectorals, anterior deltoid

## Confidence
Low. Shape is consistent but sources are weak and give few numbers. The checker keys do not measure horizontal adduction, so the start and end differ mainly in what the camera shows (coach to check).

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 40, "elevation": 10, "whole": ["pec_"], "why": "The hands meet at chest height and both elbows show; the whole machine is in frame."},
  "symmetric": true,
  "middle": false,
  "muscles": ["pectorals", "anterior deltoid"],
  "start": {"trunk": [-15, 5], "hip": [80, 115], "knee": [70, 115], "elbow": [140, 175], "shoulder": [70, 100], "spine": "neutral"},
  "end": {"trunk": [-15, 5], "hip": [80, 115], "knee": [70, 115], "elbow": [140, 175], "shoulder": [70, 100], "spine": "neutral"},
  "confidence": "low",
  "coach_to_check": ["elbow 140 to 175 (handle machine)", "shoulder 70 to 100", "hip and knee seated ranges", "horizontal abduction at the start: hands no further back than the shoulder line"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 59, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 59, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- A handle-type pec deck, the hands on the handles throughout, joints below or level with shoulder height.
- Elbow 140 to 175 and fixed, shoulders about 70 to 100; measure horizontal abduction and adduction from the front or above.
- Open only to a comfortable stretch; pelvis and back supported; no shrugging or forced reach back.

View asked for, after launch (Yusuf, 21 December 2026): front or overhead view for horizontal abduction and adduction.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Machine Fly (PureGym) and Pec Deck (Healthline)
Issues:
- Both, end: the fingers look open beside the handles. Close the hands round them so the grip is clear (PureGym: grab the handles)
Notes: Coach's points mostly met: handle version shown, body seated and supported, arms close in a level arc at chest height with a soft elbow. Chest and front shoulder tint is right. The head looks slightly forward of its pad, but this angle cannot confirm it: check from the side (PureGym: head and back against the seat).

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `pec-deck-fly`. Bodies: male and female.
Evidence: four written guides (StrengthLog, PureGym, BarBend and Legion, read on 18 December 2026). BarBend’s
`pec-deck-fly` and `machine-fly` pages and PureGym’s `pec-deck` page returned 404.

### Positions

- **Set-up:** seated, back against the pad (all), the head against it too (PureGym), feet flat, the handles at chest height (StrengthLog, PureGym, Legion; BarBend: about armpit height), palms facing (PureGym), shoulder blades back and down (PureGym, Legion).
- **Open (start):** the arms out to the sides with a slight elbow bend, the upper arms just behind the body (Legion), never further back than that (PureGym, Legion: too far back strains the shoulders).
- **Closed:** the handles meet in front of the chest (StrengthLog, PureGym, Legion), a brief squeeze (Legion).
- **Return:** slowly back to open (all).
- Throughout: the same slight elbow bend (all; Legion calls a deepening bend the most common mistake).

### Bar or hand path

Each handle swings on a circle about an upright axis through the shoulder joint, at chest height. The machine’s levers turn about the same axes.

### Tempo

1.2 s in, 0.4 s squeeze, 1.8 s out, 0.4 s at the open position. Loop 3.8 s. All sources ask for a slow return; none gives counts.

### Breathing cue points

PureGym: breathe in before pushing the handles together. Not drawn.

### Common faults the clip avoids

- Bending the elbows more as the handles close (Legion, StrengthLog, PureGym): the bend stays between 5 and 35 degrees.
- Opening too far (Legion, PureGym, BarBend): the elbows stop 0 to 8 cm behind the shoulder joints.
- Leaving the back pad (StrengthLog): the back stays within 1 cm of it.

### On these characters

- **New kit: a pec deck.** Seat, back pad and headrest on a post, a weight stack behind, and two levers turning about upright pivots above the shoulders, each dropping to an upright handle, in the flat style. The headrest is fitted to the back of each head (the female’s ponytail included).
- **Elbow bend 16 degrees**, the upper arms 10 degrees below level so the handles sit at chest height.
- At the squeeze the levers’ upright bars pass in front of the face, as on a real handle pec deck. Legion also describes a version with elbow pads; this clip shows handles, the version all four sources describe.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 15 of 15 pass, female: 15 of 15 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Slight elbow bend that does not change (°) | 12 to 15 | 12 to 15 | 5 to 35, every frame |
| Handles meet in front of the chest (cm apart) | 5.2 | 4.4 | 0 to 12 at squeeze |
| Open: upper arms just behind the body, no further (cm, elbow behind the shoulder joint) | 2.0 | 2.3 | 0 to 8 at open |
| Handles at chest height (cm below the shoulder joints) | 11 to 11 | 9.9 to 9.9 | 0 to 20, every frame |
| Back against the pad (cm gap) | -0.4 to -0.4 | -0.4 to -0.4 | -1.0 to 1.0, every frame |
| Head against the pad (cm gap) | -0.5 to -0.5 | -0.3 to -0.3 | -1.0 to 1.0, every frame |
| Seated still: hips and shoulders stay put (cm) | 0.0 | 0.0 | at most 0.5 |
| Hands closed on the handles (cm gap) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 176°/s (lowerarm_r, frame 33) | 168°/s (upperarm_twist_01_r, frame 31) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.6 (leg in seat_pad, frame 0) | 0.6 (leg in seat_pad, frame 0) | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Machine chest fly. [strengthlog.com/machine-chest-fly](https://www.strengthlog.com/machine-chest-fly/). Read 18 December 2026.
- PureGym. Machine fly. [puregym.com/exercises/chest/chest-fly/machine-fly](https://puregym.com/exercises/chest/chest-fly/machine-fly). Read 18 December 2026.
- BarBend. Chest flye machine. [barbend.com/chest-flye-machine](https://barbend.com/chest-flye-machine/). Read 18 December 2026.
- Legion. Pec deck. [legionathletics.com/pec-deck](https://legionathletics.com/pec-deck/). Updated 14 October 2026, read 18 December 2026.
