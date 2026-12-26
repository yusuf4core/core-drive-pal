# Figure checks

Made by `tools/figure_checks.py`: joints and hands of the muscle-map figures, measured on every frame.

This batch only: 12 clips (each exercise, man and woman).

## back-squat.female (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.92 to 0.93 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.14 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.91 to 0.93 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.15 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.85x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.86 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.09 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 2.19x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.88 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.94 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.43x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.53 to -0.34 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.23 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 198 to 206 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.18 to -0.12 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.22 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 171 to 179 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.32 to -0.23 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 111 to 121 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.60 to -0.51 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 178 to 197 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 2 to 10 | at most 20 | pass |
| Hands the right width apart (times the shoulder joints') | 1.83 to 1.83 | 1.2 to 2.2 | pass |

## back-squat.male (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.88 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.90 to 0.94 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.27x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.88 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 1.22 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.76 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 2.46x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.50x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.57 to -0.43 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.32 to -0.28 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 221 to 223 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.27 to -0.22 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.38 to -0.33 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 184 to 189 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.40 to -0.35 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 117 to 122 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.75 to -0.66 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 192 to 198 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 3 to 11 | at most 20 | pass |
| Hands the right width apart (times the shoulder joints') | 1.68 to 1.68 | 1.2 to 2.2 | pass |

## bench-press.female (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.86 to 1.01 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.86x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.94 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.07x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.05 to 1.05 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.95 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.11 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.00x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.38 to -0.24 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 174 to 199 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.14 to -0.08 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.23 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 178 to 201 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.24 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 120 to 166 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.54 to -0.09 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 196 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## bench-press.male (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.93 to 1.00 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.65x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.83 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.25x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.03 to 1.03 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.42x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.57 to -0.25 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.32 to -0.27 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 199 to 223 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.26 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.38 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 184 to 207 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.40 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 117 to 157 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.75 to -0.34 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 192 to 220 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 3 | at most 20 | pass |

## lat-pulldown.female (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.84 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.11x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.90 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.03 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.59x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.87 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.51x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.14 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.90x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.44 to -0.26 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.28 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 155 to 192 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.21 to -0.08 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 192 to 192 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.26 to -0.20 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 168 to 200 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.27 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 112 to 178 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.55 to 0.12 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 180 to 204 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## lat-pulldown.male (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.83 to 0.99 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.99x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.09 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.05x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.52x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.85 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.94x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.57 to -0.25 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.32 to -0.23 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 188 to 223 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.25 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.37 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 184 to 217 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.39 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 117 to 188 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.75 to -0.15 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 192 to 221 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 3 | at most 20 | pass |

## lateral-raise.female (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 1.04 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.75x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.58x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.34 to -0.33 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.18 to 0.02 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 163 to 163 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.12 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.34 to -0.20 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 184 to 184 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.42 to -0.17 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 145 to 145 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.21 to -0.09 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## lateral-raise.male (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.87 to 1.07 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.72x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.05 to 1.07 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.85x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.39 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.24 to -0.02 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 185 to 185 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.20 to -0.17 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.47 to -0.29 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 210 to 210 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.55 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 176 to 176 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.35 to -0.22 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## push-up.female (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.42x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.94 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.04x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.09x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## push-up.male (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.98 to 1.01 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.84 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.25x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.09x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## romanian-deadlift.female (144 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.99 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.27x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.93x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.96 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.58x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.17x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.31 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.18 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 184 to 184 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.11 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 193 to 193 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 145 to 145 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.22 to -0.20 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 212 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 11 to 12 | at most 20 | pass |
| Hands the right width apart (times the shoulder joints') | 1.71 to 1.73 | 1.0 to 1.8 | pass |

## romanian-deadlift.male (144 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.92 to 0.99 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.10 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.36x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.94 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.60x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.98 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.16x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.38 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 199 to 199 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.18 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 208 to 208 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.23 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 159 to 159 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.39 to -0.38 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 221 to 221 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 2 to 2 | at most 20 | pass |
| Hands the right width apart (times the shoulder joints') | 1.12 to 1.13 | 1.0 to 1.8 | pass |

