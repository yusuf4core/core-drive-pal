# Figure checks

Made by `tools/figure_checks.py`: joints and hands of the muscle-map figures, measured on every frame.

This batch only: 26 clips (each exercise, man and woman).

## dead-bug.female (186 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.93 to 1.06 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.83x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.01 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.77x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.94 to 1.01 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.54x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.12 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## dead-bug.male (186 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.04 to 1.14 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.64x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.08 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.15x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.94 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.64x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.99 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |

## decline-push-up.female (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.02 to 1.03 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.55x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.93 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.23x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## decline-push-up.male (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.02 to 1.10 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.65x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.21x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.09x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## diamond-push-up.female (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.97 to 0.99 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.33x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.91 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.41x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.09x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## diamond-push-up.male (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.98 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.81 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.22 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.26x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.09x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## glute-bridge.female (120 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.97 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.36x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.89 to 0.93 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.98 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.43x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |

## glute-bridge.male (120 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.20x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.02 to 1.03 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.94 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.36x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.86 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.45x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |

## hamstring-walkout.female (234 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.95 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.21x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.97 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.18x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.82x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## hamstring-walkout.male (234 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.91 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.18x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.02 to 1.03 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.39x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.02 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.29x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.86 to 0.98 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.81x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |

## incline-push-up.female (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.99 to 1.01 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.32x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.93 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.26x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.08x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## incline-push-up.male (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.01 to 1.05 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.47x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.24x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.09x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |

## pike-push-up.female (168 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.93 to 1.08 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.78x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.97 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.84x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.96 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.70x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |

## pike-push-up.male (168 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.03 to 1.19 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.54x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.84 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.17x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.95 to 1.01 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |

## plank.female (90 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.58x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.69x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.97 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.09x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## plank.male (90 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.09 to 1.09 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.76x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.88 to 0.89 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.33x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.09x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## prone-back-extension.female (132 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.11 to 1.11 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.54x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.90 to 0.91 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.04 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.70x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.86 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.18x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## prone-back-extension.male (132 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.11 to 1.12 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.41x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.91 to 0.93 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.82 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.46x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.86 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.01 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |

## prone-ytw-raise.female (180 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.06 to 1.16 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.50x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.95 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.95x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## prone-ytw-raise.male (180 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.03 to 1.18 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.18x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.85 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.12x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |

## reverse-snow-angel.female (144 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 1.16 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.85x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.77x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.14x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## reverse-snow-angel.male (144 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.92 to 1.19 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.49x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.09 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.14x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |

## single-leg-bridge.female (120 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.97 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.89 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.98 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.43x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |

## single-leg-bridge.male (120 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.20x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.02 to 1.03 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.93 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.46x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |

## sliding-leg-curl.female (132 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.95 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.21x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.97 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.24x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.86x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## sliding-leg-curl.male (132 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.91 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.19x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.02 to 1.03 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.40x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.02 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.33x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.85 to 0.98 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.88x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |

