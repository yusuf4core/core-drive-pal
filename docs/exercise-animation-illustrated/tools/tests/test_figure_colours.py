"""The figures' muscle colours mean the same in light and dark. Plain Python, no packages.

    python3 tools/tests/test_figure_colours.py

Primary is always the stronger highlight (the app map's own "trained" purple), secondary always the lighter, softer one,
and every exercise's muscles get the colour the app's lists say.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import figure_style as F  # noqa: E402


def lab(s):
    """CIE Lab, and the luminance Y."""
    c = [int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    m = ((0.4124, 0.3576, 0.1805), (0.2126, 0.7152, 0.0722), (0.0193, 0.1192, 0.9505))
    x, y, z = (sum(a * b for a, b in zip(r, c)) for r in m)
    f = [v ** (1 / 3) if v > 0.008856 else 7.787 * v + 16 / 116 for v in (x / 0.9505, y, z / 1.089)]
    return (116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])), y


def chroma(s):
    (_, a, b), _ = lab(s)
    return (a * a + b * b) ** 0.5


def apart(s, t):
    return sum((a - b) ** 2 for a, b in zip(lab(s)[0], lab(t)[0])) ** 0.5


def main():
    for mode in ("light", "dark"):
        c = F.colours(mode)
        p, s, n = c["primary"], c["secondary"], c["neutral"]
        assert p == F.MAP["shades"][mode]["week"]["trained"], (mode, "primary is the map's trained purple", p)
        assert n == F.MAP["shades"][mode]["empty"], (mode, "an unworked muscle is the map's empty", n)
        assert lab(s)[1] > lab(p)[1], (mode, "secondary must be lighter than primary", s, p)
        assert chroma(p) > 2 * chroma(s), (mode, "primary must be the stronger colour", chroma(p), chroma(s))
        assert apart(p, n) > 1.5 * apart(s, n), (mode, "primary must stand out more from resting muscle")
        assert apart(s, n) > 20 and apart(p, s) > 30, (mode, "three shades that can be told apart")
        for name, ex in F.MAP["exercises"].items():
            for z in set(ex["primary"]) | set(ex["secondary"]):
                want = "primary" if z in ex["primary"] else "secondary"
                got = F.palette({"7": {"part": "x", "zones": [z]}}, name, mode)[7]
                assert got == c[want], (mode, name, z, want, got)
    print("figure colours OK:", len(F.MAP["exercises"]), "exercises, light and dark")


if __name__ == "__main__":
    main()
