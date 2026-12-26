"""Flatten SVG path data to polygons (every command the muscle map's paths use, arcs included). Plain Python."""
import math
import re

_TOK = re.compile(r"([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?)")


def _arc(p, rx, ry, phi, large, sweep, q, n=14):
    if p == q or rx == 0 or ry == 0:
        return [q]
    rx, ry, phi = abs(rx), abs(ry), math.radians(phi)
    c, s = math.cos(phi), math.sin(phi)
    dx, dy = (p[0] - q[0]) / 2, (p[1] - q[1]) / 2
    x1, y1 = c * dx + s * dy, -s * dx + c * dy
    k = (x1 / rx) ** 2 + (y1 / ry) ** 2
    if k > 1:
        rx, ry = rx * math.sqrt(k), ry * math.sqrt(k)
    den = (rx * y1) ** 2 + (ry * x1) ** 2
    m = math.sqrt(max(0.0, ((rx * ry) ** 2 - den) / den)) * (-1 if large == sweep else 1)
    cx, cy = m * rx * y1 / ry, -m * ry * x1 / rx
    ox, oy = c * cx - s * cy + (p[0] + q[0]) / 2, s * cx + c * cy + (p[1] + q[1]) / 2
    a0 = math.atan2((y1 - cy) / ry, (x1 - cx) / rx)
    a1 = math.atan2((-y1 - cy) / ry, (-x1 - cx) / rx)
    d = a1 - a0
    if sweep and d < 0:
        d += 2 * math.pi
    if not sweep and d > 0:
        d -= 2 * math.pi
    out = []
    for i in range(1, n + 1):
        a = a0 + d * i / n
        x, y = rx * math.cos(a), ry * math.sin(a)
        out.append((c * x - s * y + ox, s * x + c * y + oy))
    return out


def _args(d):
    """Tokens, splitting an arc's flags where they run together ("a1 1 0 01.5 3")."""
    out, i, cmd, k = [], 0, "", 0
    while i < len(d):
        ch = d[i]
        if ch in " ,\n\t":
            i += 1
            continue
        if ch.isalpha():
            cmd, k = ch, 0
            out.append(ch)
            i += 1
            continue
        if cmd in "aA" and k % 7 in (3, 4):
            out.append(float(ch))
            i += 1
        else:
            m = re.compile(r"[-+]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?").match(d, i)
            out.append(float(m.group()))
            i = m.end()
        k += 1
    return out


def polygons(d, n=14):
    """The path's sub-paths as lists of (x, y)."""
    t, i, polys, cur = _args(d), 0, [], []
    p = start = (0.0, 0.0)
    cmd = ctrl = None
    while i < len(t):
        if isinstance(t[i], str):
            cmd = t[i]
            i += 1
            if cmd in "zZ":
                if cur:
                    polys.append(cur)
                cur, p = [], start
                continue
        rel = cmd.islower()
        C = cmd.upper()
        o = p if rel else (0.0, 0.0)
        take = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "S": 4, "Q": 4, "T": 2, "A": 7}[C]
        a = t[i:i + take]
        i += take
        if C == "M":
            if cur:
                polys.append(cur)
            p = start = (o[0] + a[0], o[1] + a[1])
            cur = [p]
            cmd = "l" if rel else "L"
        elif C in "LHV":
            p = (o[0] + a[0], o[1] + a[1]) if C == "L" else (o[0] + a[0], p[1]) if C == "H" else (p[0], o[1] + a[0])
            if not cur:
                cur = [start]
            cur.append(p)
        elif C == "A":
            q = (o[0] + a[5], o[1] + a[6])
            cur += _arc(p, a[0], a[1], a[2], bool(a[3]), bool(a[4]), q, n)
            p = q
        else:
            pts = [(o[0] + a[j], o[1] + a[j + 1]) for j in range(0, take, 2)]
            if C == "S":
                pts = [(2 * p[0] - ctrl[0], 2 * p[1] - ctrl[1]) if ctrl else p] + pts
            if C == "T":
                pts = [(2 * p[0] - ctrl[0], 2 * p[1] - ctrl[1]) if ctrl else p] + pts
            for j in range(1, n + 1):
                u = j / n
                q = [p] + pts
                while len(q) > 1:
                    q = [(x[0] * (1 - u) + y[0] * u, x[1] * (1 - u) + y[1] * u) for x, y in zip(q, q[1:])]
                cur.append(q[0])
            ctrl, p = pts[-2], pts[-1]
            continue
        ctrl = None
    if cur:
        polys.append(cur)
    return polys
