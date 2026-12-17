# Incline push-up

Status: **needs coach review**. Clip id: `incline-push-up`. Bodies: male and female.
Evidence: written guidance (NASM, read on 17 December 2026) and one measured study of the load (Ebben 2011, according to PubMed, abstract only). Neither gives joint angles beyond NASM’s elbows at about 45° from the body.

## Positions

- **Start:** hands flat on a box, a little wider than the shoulders, feet back on the floor so the body slopes up to the hands. Arms straight but not locked. One line from head to heels, on the toes.
- **Descent:** the body lowers as one piece. Elbows bend back at about 45° from the body.
- **Bottom:** chest nearly on the box (5 cm off it in the clip), hands beside the chest.
- **Press:** push the box away until the arms are straight but not locked.

## Bar or hand path

The hands and toes do not move. The shoulders travel down and forward over the box, about 11 cm along the body, then back.

## Tempo

1.6 s down, 0.2 s at the bottom, 1.1 s up, 0.4 s at the top. Loop 3.3 s. Every move eases in and out. Lowering is never faster than lifting. None of the sources gives a tempo; this is the push-up clip’s.

## Breathing cue points

- In on the way down (frame 0 to 1.6 s).
- Out on the press (from 1.8 s).

None of the sources gives a breathing cue for this exercise. This is the general rule in the NSCA text, as in the push-up spec: breathe out through the hardest part and in on the way back.

## Common faults the clip avoids

NASM’s list, in its order:

- Hips sagging.
- Jerky movement or momentum.
- Elbows flaring wide.
- Stopping short because the hands are raised.
- Leaning too far forward.

## On these characters

- **Box height.** NASM names a bench or a wall and gives no height. The clip uses a 30.5 cm box, the lower of the two Ebben measured (30.48 and 60.96 cm). On it the body slopes 31° (him) and 34° (her) at the top. On the 61 cm box she would slope more than 45°, past the limit this spec set before the clip was built.
- **Where the hands go.** NASM does not say where the hands sit along the body. The first draft put them under the shoulders at the top, as the floor push-up’s rule asks, and then tried the arms square to the body. Both left the hands level with the neck at the bottom. The clip now sets them so the wrists are 4.5 cm towards the feet from the shoulder joints at the bottom, the same as the floor push-up, which puts them about 7 cm ahead of the shoulders at the top. **The rule changed with it:** “hands under the shoulders at the top” became “hands beside the chest at the bottom”. That is a rule changed after a clip had failed, and it is yours to accept or reverse.
- **Depth.** The first draft of the depth rule measured the chest alone. It now takes the nearer of the chest and the head, because on the decline push-up the head arrives first and the three variations share one rule set. Here the chest is still what stops the clip.
- **Lockout.** NASM says not to lock the elbows at the top. The clip stops 5° short of straight.
- **The box** is plain, in the kit colours, with its near edge 4 cm behind the heels of the hands.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| One line from shoulders to ankles, from the side (° at the hip, 180 is straight) | 180 to 180 | 179 to 180 | 170 to 180, every frame |
| Arms straight at the top: elbow | 4.9 to 5.0 | 5.0 to 5.0 | 0 to 12 at top |
| Elbows bend to a right angle or more at the bottom | 123 to 124 | 121 to 121 | 90 to 130 at bottom |
| Chest or head just off the surface under the hands at the bottom (cm, the nearer of the two) | 5.0 | 5.0 | 2 to 8 at bottom |
| Head and chest clear of that surface (cm) | 5.0 to 38 | 5.0 to 36 | 2 to 999, every frame |
| Elbows tucked at the bottom (° between upper arm and trunk) | 49 to 51 | 48 to 48 | 30 to 60 at bottom |
| Hands beside the chest at the bottom (cm towards the feet from the shoulder joints) | 4.2 to 4.8 | 4.1 to 4.9 | 0 to 12 at bottom |
| Hands a little wider than the shoulders (hand width / shoulder width) | 1.4 to 1.4 | 1.4 to 1.4 | 1.1 to 1.6, every frame |
| Hands stay put: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on their surface (cm, lowest point of the hands) | -0.2 to -0.2 | -0.2 to 0.1 | -0.6 to 0.5, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Toes on their surface (cm, lowest point of the feet) | 0.0 to 0.0 | -0.1 to -0.1 | -0.6 to 0.5, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the body (° between head and trunk) | 11 to 11 | 9.5 to 9.5 | 0 to 20, every frame |
| Body slopes up to the hands (° from level; Ebben 2011 used boxes of 30.5 and 61 cm) | 17 to 31 | 20 to 33 | 10 to 45, every frame |
| Only hands and toes touch: trunk and legs clear of the floor (cm) | 15 to 15 | 14 to 14 | 2 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.1 s up | 1.6 s down, 1.1 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.1 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 114°/s (upperarm_twist_01_l, frame 74) | 112°/s (upperarm_twist_02_r, frame 74) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- NASM Exercise Library: incline push-up. [nasm.org](https://www.nasm.org/resource-center/exercise-library/incline-push-up). Read 17 December 2026.
- Ebben WP, Wurm B, VanderZanden TL, Spadavecchia ML, Durocher JJ, Bickham CT, Petushek EJ. Kinetic analysis of several variations of push-ups. *J Strength Cond Res* 2011;25(10):2891-2894. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21873902/), [doi:10.1519/JSC.0b013e31820c8587](https://doi.org/10.1519/JSC.0b013e31820c8587). Abstract read.
- ACE Exercise Library: push-up, for what the variation shares with it. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/). Read 17 December 2026.
- ExRx refused the request, so its page was not read.
