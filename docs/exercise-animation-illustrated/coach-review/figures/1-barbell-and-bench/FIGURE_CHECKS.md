# Figure checks

Made by `tools/figure_checks.py`: joints and hands of the muscle-map figures, measured on every frame.

This batch only: 34 clips (each exercise, man and woman).

## barbell-curl.female (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 0.94 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.92 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.04 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.52x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.88 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.33 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.18 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 183 to 183 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.11 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 193 to 193 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.15 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 147 to 147 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.21 to -0.19 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 212 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## barbell-curl.male (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.90 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.16x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.63 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.13x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.39 to -0.38 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 198 to 198 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.18 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 209 to 209 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.23 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 162 to 162 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.39 to -0.38 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 221 to 221 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 3 | at most 20 | pass |

## barbell-row.female (90 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.24x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.92 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.33x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.57x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.29x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.35 to -0.26 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.21 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 176 to 192 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.13 to -0.08 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 186 to 200 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.17 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 131 to 163 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.30 to -0.12 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 205 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## barbell-row.male (90 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 0.98 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.33x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.81 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.24x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.59x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.27x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.31 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.30 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 190 to 204 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.21 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.30 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 216 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.24 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 144 to 184 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.41 to -0.20 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 215 to 221 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## barbell-shrug.female (102 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.79x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.03x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.29 to -0.29 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.20 to -0.20 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 188 to 188 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.10 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.21 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 189 to 189 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.15 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 137 to 138 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.24 to -0.23 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 208 to 209 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## barbell-shrug.male (102 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.91 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.36x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.08 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.21x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.36 to -0.35 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.27 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 200 to 200 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.18 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 206 to 207 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.23 to -0.23 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 155 to 156 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.39 to -0.39 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 220 to 220 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## chest-supported-row.female (102 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.26x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.98 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.93x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.96 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.23 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.12 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.23 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.20 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.27 to -0.25 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 12 | at most 20 | pass |

## chest-supported-row.male (102 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.95 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.28x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.91 to 1.12 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.31x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.96 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.15x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.25x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.39 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.35 to -0.27 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.24 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.36 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.29 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 13 | at most 20 | pass |

## close-grip-bench.female (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 1.01 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.59x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.93 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.29x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.04 to 1.04 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.95 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.10 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.00x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.35 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.20 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 184 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.15 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.21 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 193 to 203 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 145 to 172 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.21 to -0.07 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 212 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## close-grip-bench.male (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.92 to 1.12 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.80x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.81 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.16x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.03 to 1.03 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.41x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.36 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 187 to 199 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.23 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.30 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 207 to 218 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.24 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 157 to 191 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.39 to -0.12 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 218 to 221 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## db-chest-fly.female (120 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.02 to 1.12 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.64x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.30x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.04 to 1.04 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.95 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.10 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.00x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.17 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.27 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 8 to 12 | at most 20 | pass |

## db-chest-fly.male (120 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.09 to 1.19 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.74x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.05 to 1.06 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.58x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.03 to 1.03 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.41x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.38 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.17 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 8 to 12 | at most 20 | pass |

## db-pullover.female (126 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.92 to 1.04 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.77x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.64x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.04 to 1.04 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.95 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.10 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.00x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the dumbbell, every frame | yes | yes | pass |
| Palm touches the dumbbell (cm) | -0.43 to -0.43 | -0.8 to 0.5 | pass |
| Index touches the dumbbell (cm) | -0.46 to -0.46 | -0.8 to 0.5 | pass |
| Middle touches the dumbbell (cm) | -0.18 to -0.18 | -0.8 to 0.5 | pass |
| Ring touches the dumbbell (cm) | 0.04 to 0.04 | -0.8 to 0.5 | pass |
| Pinky touches the dumbbell (cm) | 0.36 to 0.36 | -0.8 to 0.5 | pass |
| Thumb touches the dumbbell (cm) | -0.51 to -0.51 | -0.8 to 0.5 | pass |

## db-pullover.male (126 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.04 to 1.12 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.68x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.07 to 1.09 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.03x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.03 to 1.03 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.41x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the dumbbell, every frame | yes | yes | pass |
| Palm touches the dumbbell (cm) | -0.56 to -0.56 | -0.8 to 0.5 | pass |
| Index touches the dumbbell (cm) | -0.66 to -0.66 | -0.8 to 0.5 | pass |
| Middle touches the dumbbell (cm) | 0.01 to 0.01 | -0.8 to 0.5 | pass |
| Ring touches the dumbbell (cm) | 0.12 to 0.12 | -0.8 to 0.5 | pass |
| Pinky touches the dumbbell (cm) | 0.35 to 0.35 | -0.8 to 0.5 | pass |
| Thumb touches the dumbbell (cm) | -0.57 to -0.57 | -0.8 to 0.5 | pass |

## deadlift.female (135 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.92 to 0.98 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.31x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.86x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 1.05 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.27 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 2.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.81x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.50 to -0.47 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.23 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 204 to 204 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.18 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.30 to -0.26 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 174 to 174 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.33 to -0.28 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 114 to 114 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.62 to -0.58 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 185 to 185 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 1 to 1 | at most 20 | pass |

## deadlift.male (135 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.92 to 0.95 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.39x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.09 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.28x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.95 to 1.12 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.98 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 2.34x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.86 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.84x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.29 to -0.27 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.31 to -0.27 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 207 to 207 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.17 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.33 to -0.29 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.32 to -0.25 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 141 to 141 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.41 to -0.34 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## dumbbell-bench-press.female (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.91 to 1.00 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.48x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.94 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.14x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.04 to 1.04 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.95 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.10 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.00x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.34 to -0.29 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.25 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 152 to 177 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.19 to -0.08 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.25 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 171 to 193 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.21 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 120 to 168 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.33 to -0.03 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 188 to 201 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## dumbbell-bench-press.male (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.02 to 1.05 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.60x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.25x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.03 to 1.03 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.41x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.26 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.33 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 177 to 213 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.24 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.31 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 186 to 215 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.32 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 123 to 192 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.75 to -0.17 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 192 to 218 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## hip-thrust.female (105 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.06 to 1.12 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.67x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.98 to 0.99 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.51x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.97 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.01 to 1.02 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.52x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.90 to 0.95 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.26 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.25x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.34 to -0.30 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.20 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 180 to 187 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.12 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.21 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 190 to 196 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 139 to 154 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.23 to -0.18 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 210 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## hip-thrust.male (105 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.10 to 1.17 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.77x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.88 to 0.94 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.37x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 1.03 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.56x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.29x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.39 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.31 to -0.27 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 176 to 186 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.30 to -0.22 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.32 to -0.29 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 219 to 223 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.26 to -0.23 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 193 to 206 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.12 to 0.08 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 218 to 218 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 1 to 1 | at most 20 | pass |

## incline-db-curl.female (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.98 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.25x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.93 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.05 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.36x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.01 to 1.02 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.13 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.90x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.34 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.05 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 150 to 150 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.23 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.37 to -0.26 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.44 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 172 to 172 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.14 to 0.01 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 201 to 201 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 1 to 6 | at most 20 | pass |

## incline-db-curl.male (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.18x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.88 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.09x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.40x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.85 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.94x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.41 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.03 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 182 to 182 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.22 to -0.18 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.48 to -0.29 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 212 to 212 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.59 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 182 to 182 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.33 to -0.20 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 215 to 215 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 4 | at most 20 | pass |

## incline-dumbbell-press.female (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.03 to 1.14 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.45x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.94 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.14x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.02 to 1.02 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.29x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.12 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.90x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.34 to -0.31 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 150 to 174 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.22 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.26 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 174 to 194 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 125 to 172 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.29 to -0.00 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 192 to 201 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## incline-dumbbell-press.male (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.05 to 1.21 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.36x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.12 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.26x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.33x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.85 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.94x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.29 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 175 to 199 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.25 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.31 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 197 to 216 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.25 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 141 to 194 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.40 to -0.14 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 207 to 218 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## lying-triceps-extension.female (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.98 to 0.99 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.70x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.95 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.07x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.04 to 1.04 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.95 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.10 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.00x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.33 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.18 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 182 to 184 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.11 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 193 to 194 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.15 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 146 to 149 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 212 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## lying-triceps-extension.male (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.09 to 1.11 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.85x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.26x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.03 to 1.03 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.41x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.96x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.40 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 197 to 198 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.18 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 208 to 210 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.23 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 160 to 165 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.39 to -0.37 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 221 to 221 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## overhead-press.female (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.93 to 1.09 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.68x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.90 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.57 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.93x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.85 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.35 to -0.24 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.25 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 173 to 197 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.13 to -0.08 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.22 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 180 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 123 to 168 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.48 to -0.09 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 198 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## overhead-press.male (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.91 to 1.18 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.51x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.43 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.41x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.87 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.21x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.57 to -0.25 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.32 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 192 to 223 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.27 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.37 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 184 to 215 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.39 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 117 to 179 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.75 to -0.27 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 192 to 221 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 5 | at most 20 | pass |

## reverse-curl.female (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 0.94 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.91 to 1.00 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.03 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.50x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.31 to -0.31 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 185 to 185 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.11 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 192 to 192 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.14 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 143 to 143 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.22 to -0.21 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 211 to 211 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## reverse-curl.male (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.91 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.16x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.81 to 1.08 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.04x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.36 to -0.36 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.28 to -0.27 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 200 to 200 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.17 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 220 to 220 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 207 to 207 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.24 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 155 to 156 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.39 to -0.39 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 220 to 220 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 3 | at most 20 | pass |

## seated-dumbbell-press.female (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 1.13 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.80x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.96 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.93x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.58x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.14 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.90x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.34 to -0.29 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.24 to -0.18 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 152 to 176 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.20 to -0.08 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.25 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 172 to 193 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.21 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 122 to 168 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.30 to -0.04 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 190 to 201 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## seated-dumbbell-press.male (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.03 to 1.19 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.52x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.86 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.17x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.62x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.85 to 0.85 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.94x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.48 to -0.26 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.33 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 176 to 216 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.25 to -0.15 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.34 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 183 to 215 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.36 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 119 to 193 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.78 to -0.15 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 184 to 218 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## trap-bar-deadlift.female (135 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.97 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.23x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.92x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.96 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.73x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.94 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.18 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.99x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.31 to -0.31 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.23 to -0.17 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.13 to -0.07 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.24 to -0.17 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.24 to -0.21 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 13 | at most 20 | pass |

## trap-bar-deadlift.male (135 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 0.97 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.31x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.10 to 1.12 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.35x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.94 to 1.02 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.97x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.99x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.38 to -0.35 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.33 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.23 to -0.14 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.34 to -0.26 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.29 to -0.21 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.35 to -0.34 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 13 | at most 20 | pass |

