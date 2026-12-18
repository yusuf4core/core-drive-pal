# Pec deck machine fly

Status: **needs coach review**. Clip id: `pec-deck-fly`. Bodies: male and female.
Evidence: four written guides (StrengthLog, PureGym, BarBend and Legion, read on 18 December 2026). BarBend’s
`pec-deck-fly` and `machine-fly` pages and PureGym’s `pec-deck` page returned 404.

## Positions

- **Set-up:** seated, back against the pad (all), the head against it too (PureGym), feet flat, the handles at chest height (StrengthLog, PureGym, Legion; BarBend: about armpit height), palms facing (PureGym), shoulder blades back and down (PureGym, Legion).
- **Open (start):** the arms out to the sides with a slight elbow bend, the upper arms just behind the body (Legion), never further back than that (PureGym, Legion: too far back strains the shoulders).
- **Closed:** the handles meet in front of the chest (StrengthLog, PureGym, Legion), a brief squeeze (Legion).
- **Return:** slowly back to open (all).
- Throughout: the same slight elbow bend (all; Legion calls a deepening bend the most common mistake).

## Bar or hand path

Each handle swings on a circle about an upright axis through the shoulder joint, at chest height. The machine’s levers turn about the same axes.

## Tempo

1.2 s in, 0.4 s squeeze, 1.8 s out, 0.4 s at the open position. Loop 3.8 s. All sources ask for a slow return; none gives counts.

## Breathing cue points

PureGym: breathe in before pushing the handles together. Not drawn.

## Common faults the clip avoids

- Bending the elbows more as the handles close (Legion, StrengthLog, PureGym): the bend stays between 5 and 35 degrees.
- Opening too far (Legion, PureGym, BarBend): the elbows stop 0 to 8 cm behind the shoulder joints.
- Leaving the back pad (StrengthLog): the back stays within 1 cm of it.

## On these characters

- **New kit: a pec deck.** Seat, back pad and headrest on a post, a weight stack behind, and two levers turning about upright pivots above the shoulders, each dropping to an upright handle, in the flat style. The headrest is fitted to the back of each head (the female’s ponytail included).
- **Elbow bend 16 degrees**, the upper arms 10 degrees below level so the handles sit at chest height.
- At the squeeze the levers’ upright bars pass in front of the face, as on a real handle pec deck. Legion also describes a version with elbow pads; this clip shows handles, the version all four sources describe.

## Checks and what the clips measure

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

## Sources

- StrengthLog. Machine chest fly. [strengthlog.com/machine-chest-fly](https://www.strengthlog.com/machine-chest-fly/). Read 18 December 2026.
- PureGym. Machine fly. [puregym.com/exercises/chest/chest-fly/machine-fly](https://puregym.com/exercises/chest/chest-fly/machine-fly). Read 18 December 2026.
- BarBend. Chest flye machine. [barbend.com/chest-flye-machine](https://barbend.com/chest-flye-machine/). Read 18 December 2026.
- Legion. Pec deck. [legionathletics.com/pec-deck](https://legionathletics.com/pec-deck/). Updated 14 October 2026, read 18 December 2026.
