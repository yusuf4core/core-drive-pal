# Figure checks

Made by `tools/figure_checks.py`: joints and hands of the muscle-map figures, measured on every frame.

**12 of 12 clips pass.**

## back-squat.female (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 0.94 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.28x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.90 to 0.91 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.37 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.66x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.86 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.12 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 2.35x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.90 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.91 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.47x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.36 to -0.21 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.28 to -0.23 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 205 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.15 to -0.12 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 204 to 204 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.25 to -0.21 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 176 to 187 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.28 to -0.20 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 114 to 129 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.49 to -0.25 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 179 to 193 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 1 to 7 | at most 20 | pass |
| Hands the right width apart (times the shoulder joints') | 1.75 to 1.75 | 1.2 to 2.2 | pass |

## back-squat.male (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.88 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.85 to 0.88 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.66 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.22x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.88 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 1.23 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.95 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 2.52x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.51x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.57 to -0.44 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.32 to -0.28 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 221 to 223 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.27 to -0.22 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.38 to -0.34 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 184 to 188 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.40 to -0.36 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 117 to 122 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.75 to -0.67 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 192 to 198 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 3 to 11 | at most 20 | pass |
| Hands the right width apart (times the shoulder joints') | 1.74 to 1.74 | 1.2 to 2.2 | pass |

## bench-press.female (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 1.04 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.82x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.95 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.02x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.04 to 1.04 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.42x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.11 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.05x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.35 to -0.21 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.28 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 178 to 204 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.14 to -0.12 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 204 to 204 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.23 to -0.20 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 203 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.27 to -0.18 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 115 to 165 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.43 to -0.12 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 181 to 203 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## bench-press.male (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.97 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.65x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.84 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.24x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.03 to 1.03 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.46x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.85 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.57 to -0.25 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.32 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 203 to 223 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.26 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.38 to -0.29 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 184 to 203 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.40 to -0.23 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 117 to 147 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.75 to -0.34 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 192 to 216 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 5 | at most 20 | pass |

## lat-pulldown.female (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.93 to 1.06 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.28x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.90 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.54x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.86 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.01 to 1.02 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.58x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.15 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.95x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.35 to -0.26 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.25 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 154 to 187 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.22 to -0.08 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 192 to 192 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.27 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 173 to 201 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 119 to 179 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.52 to 0.14 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 194 to 204 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 3 | at most 20 | pass |

## lat-pulldown.male (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 1.14 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.46x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.03x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.63x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.85 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.95x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.25 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.32 to -0.23 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 187 to 218 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.22 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.31 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 193 to 218 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.32 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 127 to 191 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.58 to -0.11 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 203 to 221 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## lateral-raise.female (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 1.04 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.62x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.65x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.34 to -0.34 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.17 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 163 to 163 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.11 to -0.11 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.20 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 183 to 183 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.17 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 144 to 144 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.12 to -0.11 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## lateral-raise.male (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.87 to 1.06 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.59x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.07 to 1.08 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.93x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.42 to -0.42 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.25 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 188 to 188 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.19 to -0.18 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 208 to 208 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.23 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 170 to 170 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.25 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## push-up.female (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.98 to 1.00 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.37x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.94 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.23x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |

## push-up.male (99 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.97 to 1.01 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.44x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.84 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.25x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |

## romanian-deadlift.female (144 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 0.98 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.27x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.08x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.61x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.18x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.31 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 187 to 187 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.14 to -0.12 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 204 to 204 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.22 to -0.20 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 195 to 195 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.19 to -0.18 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 144 to 144 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.30 to -0.30 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 203 to 203 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 10 to 11 | at most 20 | pass |
| Hands the right width apart (times the shoulder joints') | 1.57 to 1.59 | 1.0 to 1.8 | pass |

## romanian-deadlift.male (144 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.93 to 1.00 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.36x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.10 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.36x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.95 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.62x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.97 to 1.00 | 0.75 to 1.25 | pass |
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
| Wrists straight over the forearms (degrees) | 6 to 6 | at most 20 | pass |
| Hands the right width apart (times the shoulder joints') | 1.32 to 1.34 | 1.0 to 1.8 | pass |
