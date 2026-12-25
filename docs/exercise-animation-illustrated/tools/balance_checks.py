"""Do the primary muscles lead in every still? Measured on the finished raw pictures of the muscle-map figures.

    CLIP_SET=figure ./py tools/balance_checks.py [clip ...]     -> <clip set>/out/BALANCE_CHECKS.md

For each still, the colour a role puts on the page is its visible area times how colourful it is (CIE Lab chroma).
The primary muscles must put down at least LEAD times what all the secondary muscles together do.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "tests")]
import toolenv  # noqa: E402
toolenv.require()
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402
import clip_set  # noqa: E402
import figure_style as F  # noqa: E402
from test_figure_colours import chroma  # noqa: E402

LEAD = 1.25
PILOT = ["back-squat", "bench-press", "romanian-deadlift", "push-up", "lateral-raise", "lat-pulldown"]


def areas(path, mode):
    a = np.array(Image.open(path).convert("RGBA")).astype(int)
    c = F.colours(mode)
    rgb = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
    return [int(((np.abs(a[..., :3] - rgb(c[k])).sum(-1) < 16) & (a[..., 3] > 250)).sum()) for k in ("primary", "secondary")]


def main():
    out, bad = clip_set.root(), 0
    rows = ["| Still | Theme | Primary area | Secondary area | Primary's colour against secondary's | Pass |", "|---|---|---|---|---|---|"]
    for ex in sys.argv[1:] or PILOT:
        for body in ("male", "female"):
            for pose in ("start", "end"):
                for mode in ("light", "dark"):
                    p, s = areas(os.path.join(out, "out", "stills", "raw", f"{ex}-{body}-{pose}-{mode}.png"), mode)
                    c = F.colours(mode)
                    lead = p * chroma(c["primary"]) / max(s * chroma(c["secondary"]), 1)
                    ok = lead >= LEAD
                    bad += not ok
                    if not ok:
                        print("FAIL", ex, body, pose, mode, p, s, round(lead, 2))
                    rows.append(f"| {ex} {body} {pose} | {mode} | {p} | {s} | {'over 20' if lead > 20 else f'{lead:.1f}'} | {'yes' if ok else 'NO'} |")
    n = len(rows) - 2
    head = f"# Primary muscles lead\n\nMade by tools/balance_checks.py. Pixels of the 1024 px stills; at least {LEAD} times the colour (area times CIE Lab chroma).\n\n{n - bad} of {n} pass.\n\n"
    with open(os.path.join(out, "out", "BALANCE_CHECKS.md"), "w") as fh:
        fh.write(head + "\n".join(rows) + "\n")
    print("BALANCE", n - bad, "of", n, "pass")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
