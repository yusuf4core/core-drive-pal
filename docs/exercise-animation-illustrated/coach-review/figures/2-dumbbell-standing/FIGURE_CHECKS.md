# Figure checks

Made by `tools/figure_checks.py`: joints and hands of the muscle-map figures, measured on every frame.

This batch only: 28 clips (each exercise, man and woman).

## db-overhead-tricep.female (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.91 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.80x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.95 to 1.03 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.18x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.04x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## db-overhead-tricep.male (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 1.02 to 1.03 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.72x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.83 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.06x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.08x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## dumbbell-curl.female (207 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.16x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.92 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.04 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.42x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.33 to -0.33 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.24 to -0.24 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 154 to 154 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.18 to -0.17 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.24 to -0.23 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 191 to 191 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 164 to 164 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.08 to -0.08 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 201 to 201 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 5 | at most 20 | pass |

## dumbbell-curl.male (207 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.91 to 0.91 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.15x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.12 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.78 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.31x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.43 to -0.42 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.18 to -0.14 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 184 to 184 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.15 to -0.14 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 211 to 211 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.21 to -0.18 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 206 to 206 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.13 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 169 to 169 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.25 to -0.23 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 218 to 218 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 5 | at most 20 | pass |

## dumbbell-rdl.female (144 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.99 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.31x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.01 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.90x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.96 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.60x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.17x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## dumbbell-rdl.male (144 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.91 to 1.00 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.43x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.09 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.22x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.94 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.65x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.98 to 0.99 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.15x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 1 to 1 | at most 20 | pass |

## dumbbell-row.female (90 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.98 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.32x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.95 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.10x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.61x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.26x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 4 | at most 20 | pass |

## dumbbell-row.male (90 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.88 to 1.00 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.45x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.10 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.17x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.97 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.68x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.24x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 1 | at most 20 | pass |

## front-raise.female (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.97 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.64x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.77x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.34 to -0.33 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.18 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 167 to 167 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.10 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.20 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 180 to 180 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.17 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 136 to 136 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## front-raise.male (114 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.94 to 1.03 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.78x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.08 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.18x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.40 to -0.40 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.25 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 191 to 191 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.17 to -0.17 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 205 to 205 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.23 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 162 to 162 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.34 to -0.33 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## goblet-squat.female (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.21x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.94 to 0.95 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.16x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.04 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.92x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.88 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.96 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.50x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
| Both hands on the dumbbell, every frame | yes | yes | pass |
| Palm touches the dumbbell (cm) | -0.12 to -0.12 | -0.8 to 0.5 | pass |
| Index touches the dumbbell (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle touches the dumbbell (cm) | -0.36 to -0.36 | -0.8 to 0.5 | pass |
| Ring touches the dumbbell (cm) | -0.04 to -0.04 | -0.8 to 0.5 | pass |
| Pinky touches the dumbbell (cm) | -0.05 to -0.05 | -0.8 to 0.5 | pass |
| Thumb touches the dumbbell (cm) | -0.06 to -0.06 | -0.8 to 0.5 | pass |

## goblet-squat.male (123 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.88 to 0.88 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.18x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 0.83 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.07 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.68x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.92 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.25 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.59 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 2.55x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.53x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Both hands on the dumbbell, every frame | yes | yes | pass |
| Palm touches the dumbbell (cm) | -0.56 to -0.56 | -0.8 to 0.5 | pass |
| Index touches the dumbbell (cm) | -0.11 to -0.11 | -0.8 to 0.5 | pass |
| Middle touches the dumbbell (cm) | -0.43 to -0.43 | -0.8 to 0.5 | pass |
| Ring touches the dumbbell (cm) | 0.08 to 0.08 | -0.8 to 0.5 | pass |
| Pinky touches the dumbbell (cm) | -0.02 to -0.02 | -0.8 to 0.5 | pass |
| Thumb touches the dumbbell (cm) | -0.15 to -0.15 | -0.8 to 0.5 | pass |

## hammer-curl.female (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.16x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.92 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.42x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.05x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.13x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 5 | at most 20 | pass |

## hammer-curl.male (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.91 to 0.91 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.15x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.82 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.06 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.21x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.01 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.06x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 3 | at most 20 | pass |

## rear-delt-fly.female (117 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.93 to 1.03 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.55x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.58x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.60x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 1.00 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.20x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 1.00 | at least 0.85 | pass |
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

## rear-delt-fly.male (117 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.87 to 1.06 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.52x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.06 to 1.08 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.86x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.97 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.68x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.97 to 0.97 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.19x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.42 to -0.39 | -0.8 to 0.5 | pass |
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

## reverse-lunge.female (162 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.17x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.95 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.51x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.06 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.91x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 14 to 14 | at most 20 | pass |

## reverse-lunge.male (162 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.91 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.11x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.07 to 1.08 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.86x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.93 to 1.06 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.61x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 1.01 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.02x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.95 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.38 to -0.38 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.27 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 10 to 10 | at most 20 | pass |

## single-arm-db-row.female (132 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 1.03 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.54x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.97 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.82x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.96 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.61x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.95 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.11 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.90x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| The working hand on the handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 1 to 11 | at most 20 | pass |

## single-arm-db-row.male (132 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.89 to 1.10 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.74x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.86 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.15x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.94 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.96 to 0.98 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.72x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.85 to 0.98 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.95x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.96 | at least 0.85 | pass |
| The working hand on the handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 2 | at most 20 | pass |

## single-leg-db-calf-raise.female (138 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 0.97 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.22x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.97 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.86x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.96 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.98 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.08x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.96 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.82x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| The working hand on the handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.36 to -0.36 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.25 to -0.25 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 183 to 183 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.11 to -0.11 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 166 to 166 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.23 to -0.23 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 112 to 112 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.52 to -0.52 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 179 to 179 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 1 to 1 | at most 20 | pass |

## single-leg-db-calf-raise.male (138 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.90 to 0.92 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.19x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.84 to 1.09 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.01 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.98x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.93 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.97 to 0.99 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.10x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.86 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.83x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.96 | at least 0.85 | pass |
| The working hand on the handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.27 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 195 to 195 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 201 to 201 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 152 to 152 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 212 to 212 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## single-leg-rdl.female (135 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 1.00 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.38x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.77x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.94 to 1.01 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.62x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.99 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.24x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| The working hand on the handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.19 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 1 to 2 | at most 20 | pass |

## single-leg-rdl.male (135 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.91 to 1.08 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.58x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.05 to 1.10 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.14x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.93 to 1.01 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.78x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.97 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 1.23x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| The working hand on the handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.37 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.36 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 0 | at most 20 | pass |

## split-squat.female (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.96 to 0.96 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.17x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.00 to 1.01 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.35x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.98 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.95 to 1.01 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.54x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.88 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.99 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.48x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.32 to -0.32 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.19 to -0.19 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 171 to 171 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.09 to -0.09 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 186 to 186 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.20 to -0.20 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 177 to 177 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 130 to 130 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 195 to 195 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 14 to 14 | at most 20 | pass |

## split-squat.male (108 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.92 to 0.93 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 1.11x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 1.07 to 1.07 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 1.83x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.99 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.93 to 1.00 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.59x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.54 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.76x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.89 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.38 to -0.38 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.26 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.16 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.28 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 11 to 11 | at most 20 | pass |

## thruster-db.female (127 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.95 to 1.14 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.69x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.90 to 1.02 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.82x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.86 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.04 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 1.92x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.88 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.96 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.50x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.90 | at least 0.85 | pass |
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
| Wrists straight over the forearms (degrees) | 0 to 14 | at most 20 | pass |

## thruster-db.male (127 frames): pass

| Check | Measured | Wanted | |
|---|---|---|---|
| Shoulder: keeps its volume (share of rest) | 0.93 to 1.19 | 0.75 to 1.25 | pass |
| Shoulder: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Shoulder: no stretched skin (99% of patches grow by at most) | 2.43x | at most 3.0x | pass |
| Elbow: keeps its volume (share of rest) | 0.83 to 1.11 | 0.75 to 1.25 | pass |
| Elbow: skin never passes through itself (cm) | 0.12 | at most 1.0 | pass |
| Elbow: no stretched skin (99% of patches grow by at most) | 2.29x | at most 3.0x | pass |
| Elbow: never pinched (thinnest place, share of rest) | 0.88 | at least 0.85 | pass |
| Hip: keeps its volume (share of rest) | 0.99 to 1.22 | 0.75 to 1.25 | pass |
| Hip: skin never passes through itself (cm) | 0.71 | at most 1.0 | pass |
| Hip: no stretched skin (99% of patches grow by at most) | 2.43x | at most 3.0x | pass |
| Knee: keeps its volume (share of rest) | 0.84 to 1.00 | 0.75 to 1.25 | pass |
| Knee: skin never passes through itself (cm) | 0.00 | at most 1.0 | pass |
| Knee: no stretched skin (99% of patches grow by at most) | 2.56x | at most 3.0x | pass |
| Knee: never pinched (thinnest place, share of rest) | 0.91 | at least 0.85 | pass |
| Both hands on the bar or handle, every frame | yes | yes | pass |
| Palm against the handle (cm) | -0.38 to -0.37 | -0.8 to 0.5 | pass |
| Index finger touches the handle (cm) | -0.27 to -0.26 | -0.8 to 0.5 | pass |
| Index finger wrapped round it (degrees) | 194 to 194 | at least 140 | pass |
| Middle finger touches the handle (cm) | -0.17 to -0.16 | -0.8 to 0.5 | pass |
| Middle finger wrapped round it (degrees) | 214 to 214 | at least 140 | pass |
| Ring finger touches the handle (cm) | -0.29 to -0.28 | -0.8 to 0.5 | pass |
| Ring finger wrapped round it (degrees) | 202 to 202 | at least 140 | pass |
| Pinky finger touches the handle (cm) | -0.22 to -0.22 | -0.8 to 0.5 | pass |
| Pinky finger wrapped round it (degrees) | 153 to 153 | at least 110 | pass |
| Thumb touches the handle (cm) | -0.37 to -0.36 | -0.8 to 0.5 | pass |
| Thumb wrapped round it (degrees) | 213 to 213 | at least 120 | pass |
| Wrists straight over the forearms (degrees) | 0 to 11 | at most 20 | pass |

