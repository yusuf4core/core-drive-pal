# Standing calf raise (machine)

Status: **needs coach review**. Clip id: `calf-raise`. Library id: `calf-raise`. Bodies: male and female.
Evidence: one measured range (Kassiano 2023, abstract only, on a leg-press machine, not standing) and one written
description of the machine version (Liftosaur, a commercial app’s exercise page). ExRx and Muscle & Strength have
pages for this exercise but refuse automated reading, and ACE and NASM have no page for the machine version that I
could find. This is the thinnest evidence of any spec so far.

## Positions

- **Start (the stretch):** balls of the feet on the edge of the block, hip-width, toes forward, heels hanging below
  the block. Shoulders under the pads, hands on the handles. Knees straight but not locked. Body upright.
- **Raise:** push through the balls of the feet and lift the heels as high as the ankles go. Only the ankles move.
- **Top:** a short pause, up on the balls of the feet.
- **Lower:** slowly, under control, until the heels are below the block again. A short pause. No bounce.

## Bar or hand path

The body and the pads travel straight up and down, about 10 cm on these characters. The hands ride with the pads.

## Ankle range

Kassiano 2023 defines the full range as 25° either side of a right angle between foot and shin (-25° stretched,
+25° raised). The clip goes from 20° below to 25° above. The 20° is mine: standing on a block with straight knees, few
people reach 25° of stretch, and Wikipedia notes the straight knee is what stretches the gastrocnemius. The same
study found training in the stretched half built more muscle than the full range. That is a programming question and
the clip shows the full range.

## Tempo

1.0 s up, 0.6 s at the top, 2.0 s down, 0.5 s in the stretch. Loop 4.1 s. Every move eases in and out. Lowering is
never faster than lifting. No source gives a tempo: Liftosaur says only “controlled”, with a brief hold at the top.

## Breathing cue points

- Out on the way up.
- In on the way down.

No source gives breathing for this exercise. This is the general rule in the NSCA text: breathe out through the
hardest part of the lift and in on the way back.

## Common faults the clip avoids

- Bouncing out of the bottom.
- Cutting the range short, at the top or the bottom.
- Bending and straightening the knees to help.

## On these characters

The machine is a plain one in the kit’s style: a block, a column behind, and a yoke with two shoulder pads and two
handles that rides up and down with the shoulders. No real machine was copied. Where the hands go is not in any
source I could read: handles in front of the pads are common on these machines, and it keeps the arms out of the way.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Heels below the balls of the feet at the bottom (ankle, ° past a right angle: - is the stretch) | -21 to -21 | -20 to -20 | -25 to -15 at bottom |
| Up on the balls of the feet at the top (ankle, ° past a right angle) | 24 to 24 | 25 to 25 | 20 to 30 at top |
| Knees straight, not locked: knee | 4.0 to 4.0 | 4.0 to 4.0 | 1 to 8, every frame |
| Knees do not bend and straighten | 0.0 | 0.0 | at most 3 |
| Body upright: trunk | -0.0 to -0.0 | 0.2 to 0.2 | -5 to 5, every frame |
| Hips over the ankles (cm in front) | 0.0 to 0.0 | 0.0 to 0.0 | -4 to 4, every frame |
| Balls of the feet stay put on the block: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Toes on the block, not through it or off it (cm, lowest point of the toes above the block) | 0.1 to 0.5 | -0.0 to 0.2 | -0.6 to 1.0, every frame |
| Heels stay off the floor (cm, lowest point of the feet) | 5.6 to 10 | 5.3 to 10 | 1.0 to 999, every frame |
| Both heels move together: heel heights (cm apart) | 0.0 to 0.0 | 0.0 to 0.1 | 0 to 1.0, every frame |
| Shoulder pads rest on the shoulders (cm gap) | 0.2 to 0.2 | 0.2 to 0.2 | -0.6 to 1.0, every frame |
| Hands closed on the handles (cm gap) | -0.8 to -0.8 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Head level (° between head and trunk) | 0.5 to 0.5 | 1.8 to 1.8 | 0 to 15, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 5.6 | 5.3 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 84°/s (foot_l, frame 15) | 85°/s (foot_l, frame 16) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0.2 (block in foot, frame 0) | 0.4 (block in foot, frame 0) | at most 1.0 |
<!-- checks:end -->

## Sources

- Kassiano W, Costa B, Kunevaliki G, et al. Greater gastrocnemius muscle hypertrophy after partial range of motion training performed at long muscle lengths. *J Strength Cond Res* 2023;37(9):1746-1753. Found through PubMed, abstract only. [DOI](https://doi.org/10.1519/JSC.0000000000004460)
- Liftosaur. [Leverage machine standing calf raise](https://liftosaur.com/exercises/leverage-machine-standing-calf-raise). Shoulders under the pads, feet hip-width with the balls of the feet on the edge, legs straight but not locked, heels as high as possible with a brief hold, then below the platform, no bouncing.
- Wikipedia. [Calf raises](https://en.wikipedia.org/wiki/Calf_raises). A raised surface lets the heel drop below the toes; a straight knee stretches the gastrocnemius more than a bent one.
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Breathing rule. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
