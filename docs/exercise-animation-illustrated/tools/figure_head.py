"""The figures' hairline, shared by the mesh (tools/figure_body.py) and the paint (tools/figure_regions.py). Plain numpy."""
import numpy as np

# Height of the hairline above the head joint, as a share of the head's height, from the forehead (0) to the back (1).
AT = [0.00, 0.14, 0.30, 0.40, 0.46, 0.50, 0.55, 0.64, 0.70, 0.80, 1.00]
LINE = {"male": [0.87, 0.86, 0.79, 0.64, 0.22, 0.22, 0.42, 0.40, 0.05, -0.12, -0.12],
        "female": [0.89, 0.87, 0.78, 0.63, 0.36, 0.36, 0.42, 0.40, 0.12, 0.00, 0.00]}
DEEP = {"male": 0.0055, "female": 0.0045}     # how far the hair stands off the head (m)
FADE = {"male": 0.034, "female": 0.016}         # the hair's colour comes in over this height (m): his is cropped short
EASE = 0.035                                  # over this height it comes in from nothing


def above(P, name, joint, top=None, front=None, back=None):
    """Metres above the hairline (negative below it) for points on the head."""
    h = P[P[:, 2] > joint[2] + 0.05]
    top = h[:, 2].max() if top is None else top
    front = h[:, 1].min() if front is None else front
    back = h[:, 1].max() if back is None else back
    t = np.clip((P[:, 1] - front) / (back - front), 0, 1)
    fine = np.linspace(0, 1, 101)
    y = np.interp(fine, AT, LINE[name])
    y = np.convolve(np.pad(y, 4, mode="edge"), np.ones(9) / 9, "valid")
    return P[:, 2] - (joint[2] + (top - joint[2]) * np.interp(t, fine, y))


def depth(P, name, joint, head):
    a = np.clip(above(P, name, joint) / EASE, 0, 1)
    return DEEP[name] * a * a * (3 - 2 * a) * (head > 0.99)
