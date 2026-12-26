"""Paint the app's muscle map onto a figure body (plain Python).

    ./py tools/figure_regions.py <male|female> [texture size, default 4096]

The app's map (tools/muscle-map.json, read from the app by tools/muscle_map_export.ts) is a flat front and back
drawing. Here the same shapes are wrapped round the body: along each limb and the trunk by landmarks (shoulder, chest,
navel, crotch, knee, ankle, elbow, wrist), and round it by angle, so the front drawing covers the front half of a limb
and the back drawing the back half. Each shape then grows until it meets its neighbour, leaving a line of even width.

Writes characters/figure/<body>.regions.png: one 8-bit number per texel, looked up in <body>.regions.json (the map part, the
MuscleZone or zones it belongs to, front or back). The texture is fixed to the skin, so a region's edge is equally
crisp at any joint angle and cannot smear.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import toolenv  # noqa: E402
toolenv.require()
import numpy as np  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402
import svg_shapes  # noqa: E402
import figure_head  # noqa: E402
import figure_style  # noqa: E402
import map_proposal  # noqa: E402

ROOT = os.path.dirname(HERE)
CHAR = os.path.join(ROOT, "characters", "figure")
MAP = json.load(open(os.path.join(HERE, "muscle-map.json")))
PROPOSAL = os.environ.get("FIGURE_MAP") != "app"      # FIGURE_MAP=app paints exactly what the app draws today
if PROPOSAL:
    MAP["shapes"] = map_proposal.apply(MAP["shapes"])
K = 3              # map raster, pixels per map unit
UPPER_TRAP = -0.03   # m: moves the line between upper and middle trapezius up or down
LOWER_TRAP = 0.13    # m below the shoulder joints: where middle trapezius gives way to lower
GAP = 4.0          # the line between two muscles, map units (about 5 mm on the body)
HAIR = 120         # the label of the painted hair
FADE = 200         # from here, FADES labels take the hair from skin to full colour, so it has no hard edge
FADES = 24
GROW = 8.0         # a shape grows at most this far (map units) to meet its neighbour
CENTRE = {"male-front": 362, "male-back": 1085, "female-front": 319, "female-back": 1143}
PLAIN = ("hands", "feet", "head", "hair", "ankles", "knees")   # parts of the map that are not muscles

# Heights on the map (its own units) of each landmark, front and back, read off the drawing once. The body's own
# heights come from its joints and skin below.
ROWS = {
    "male-front": {"neck": 262, "collar": 306, "chest": 436, "navel": 577, "crotch": 722, "knee": 982, "ankle": 1236,
                   "shoulder": (92, 330), "elbow": (166, 500), "wrist": (232, 690)},
    "male-back": {"neck": 250, "collar": 296, "chest": 440, "navel": 600, "crotch": 782, "knee": 990, "ankle": 1292,
                  "shoulder": (92, 335), "elbow": (178, 515), "wrist": (236, 692)},
    "female-front": {"neck": 252, "collar": 304, "chest": 434, "navel": 556, "crotch": 700, "knee": 1002, "ankle": 1292,
                     "shoulder": (128, 312), "elbow": (164, 487), "wrist": (250, 655)},
    "female-back": {"neck": 222, "collar": 276, "chest": 428, "navel": 560, "crotch": 782, "knee": 996, "ankle": 1358,
                    "shoulder": (118, 320), "elbow": (166, 487), "wrist": (248, 652)},
}
ARM_PARTS = ("deltoids", "biceps", "triceps", "forearm")
LEG_PARTS = ("quadriceps", "adductors", "knees", "tibialis", "calves", "hamstring")
TRUNK_PARTS = ("neck", "trapezius", "chest", "abs", "obliques", "upper-back", "lower-back", "gluteal")


def zones_of(part, view, sub, d):
    """The MuscleZones a drawn shape stands for."""
    front = view.endswith("front")
    if part == "deltoids":
        return ["front_delts", "side_delts"] if front else ["rear_delts", "side_delts"]
    if part == "upper-back":
        # The big piece down the side of the back is latissimus, the small ones over the shoulder blade upper back.
        h = np.ptp([y for p in svg_shapes.polygons(d) for _, y in p])
        return ["lats"] if h > 130 else ["upper_back"]
    return {"chest": ["chest"], "biceps": ["biceps"], "triceps": ["triceps"], "forearm": ["forearms"], "abs": ["abs"],
            "obliques": ["obliques"], "quadriceps": ["quads"], "lower-back": ["lower_back"], "gluteal": ["glutes"],
            "hamstring": ["hamstrings"], "calves": ["calves"]}.get(part, [])


def half_shapes(view):
    """The right-hand half of a view (the body's left from the front), as polygons about the midline."""
    c, out = CENTRE[view], []
    for s in MAP["shapes"][view]:
        if s["part"] in ("hair", "head"):
            continue
        for i, d in enumerate(s["d"]):
            for poly in svg_shapes.polygons(d):
                p = np.array(poly) - [c, 0]
                if p[:, 0].mean() < 0 and s["side"] != "common":
                    continue
                out.append({"part": s["part"], "sub": i, "poly": p, "zones": zones_of(s["part"], view, i, d)})
    return out


def flood(seed, reach=64):
    """Nearest seed for every pixel (jump flooding): seed is -1 where empty. Returns (label, distance, second)."""
    H, W = seed.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.int32)
    sy, sx = np.where(seed >= 0, yy, -9999), np.where(seed >= 0, xx, -9999)
    step = 1
    while step < reach:
        step *= 2
    while step >= 1:
        for dy in (-step, 0, step):
            for dx in (-step, 0, step):
                if not (dy or dx):
                    continue
                ty, tx = np.full_like(sy, -9999), np.full_like(sx, -9999)
                a, b = slice(max(dy, 0), H + min(dy, 0)), slice(max(dx, 0), W + min(dx, 0))
                c, d = slice(max(-dy, 0), H + min(-dy, 0)), slice(max(-dx, 0), W + min(-dx, 0))
                ty[a, b], tx[a, b] = sy[c, d], sx[c, d]
                better = (ty - yy) ** 2 + (tx - xx) ** 2 < (sy - yy) ** 2 + (sx - xx) ** 2
                sy, sx = np.where(better, ty, sy), np.where(better, tx, sx)
        step //= 2
    dist = np.hypot((sy - yy).astype(np.float64), (sx - xx).astype(np.float64))
    lab = np.where(sy >= 0, seed[np.clip(sy, 0, H - 1), np.clip(sx, 0, W - 1)], -1)
    return lab, dist


def raster(view, shapes, first):
    """The half view as label numbers: 0 is the line and the plain skin, shapes count from `first`."""
    W, H = int(330 * K), int(1480 * K)
    im = Image.new("I", (W, H), -1)
    dr = ImageDraw.Draw(im)
    X0 = 20
    for i, s in enumerate(shapes):
        dr.polygon([((x + X0) * K, y * K) for x, y in s["poly"]], fill=first + i)
    seed = np.array(im, np.int32)
    # Mirror the midline: the other half's shapes stop this half growing over it.
    mid = X0 * K
    lab, dist = flood(seed)
    far = np.where(np.isin(lab, [first + i for i, s in enumerate(shapes) if s["part"] == "trapezius"]), 40.0, GROW)
    lab = np.where(dist <= far * K, lab, 1)      # further out: plain skin, as the map leaves it empty
    plain = [first + i for i, s in enumerate(shapes) if s["part"] in ("hands", "feet", "head", "ankles")]
    lab = np.where(np.isin(lab, plain), 1, lab)
    # The line: every pixel within half a gap of another label.
    edge = np.zeros_like(lab, bool)
    edge[1:] |= lab[1:] != lab[:-1]
    edge[:, 1:] |= lab[:, 1:] != lab[:, :-1]
    e = np.where(edge, 1, -1).astype(np.int32)
    _, d = flood(e)
    lab = np.where(d < GAP * K / 2, 0, lab)
    xs = (np.arange(W) / K) - X0
    lab[:, np.abs(xs) < GAP / 2] = 0
    return lab, mid


def envelope(shapes, parts, along, n, cross, smooth):
    """Inner and outer edge of the parts at each step along an axis."""
    lo, hi = np.full(n, np.nan), np.full(n, np.nan)
    for s in shapes:
        if s["part"] not in parts:
            continue
        p = s["poly"]
        q = np.concatenate([p, p[:1]])
        q = np.concatenate([q[i] + (q[i + 1] - q[i]) * np.linspace(0, 1, 24)[:, None] for i in range(len(q) - 1)])
        a, c = along(q), cross(q)
        for k, x in zip(np.round(a).astype(int), c):
            if 0 <= k < n:
                lo[k] = x if np.isnan(lo[k]) else min(lo[k], x)
                hi[k] = x if np.isnan(hi[k]) else max(hi[k], x)
    ok = ~np.isnan(lo)
    i = np.arange(n)
    lo, hi = np.interp(i, i[ok], lo[ok]), np.interp(i, i[ok], hi[ok])
    pad = lambda v: np.pad(v, smooth, mode="edge")
    win = lambda v, f: np.array([f(pad(v)[k:k + 2 * smooth + 1]) for k in range(n)])
    box = np.ones(2 * smooth + 1) / (2 * smooth + 1)
    lo, hi = win(lo, np.min), win(hi, np.max)
    return np.convolve(pad(lo), box, "valid") - GAP / 2, np.convolve(pad(hi), box, "valid") + GAP / 2


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Body:
    def __init__(self, name):
        path = os.path.join(CHAR, f"{name}.rest.npz")
        r = subprocess.run([toolenv.BLENDER, "-b", os.path.join(CHAR, f"{name}.blend"), "-P",
                            os.path.join(HERE, "figure_rest.py"), "--", name, path], capture_output=True, text=True)
        assert "REST" in r.stdout, r.stdout[-2000:] + r.stderr[-2000:]
        z = np.load(path)
        self.co, self.tv, self.uv, self.W = z["co"], z["tv"], z["uv"], z["W"]
        self.b = list(z["bones"])
        self.head = dict(zip(self.b, z["heads"]))
        self.tail = dict(zip(self.b, z["tails"]))
        h = self.head
        w = lambda *pre: self.W[:, [i for i, n in enumerate(self.b) if n.startswith(pre)]].sum(1)
        self.arm_w = w("upperarm", "lowerarm", "scapula")
        self.hand_w = w("hand_", "thumb", "index", "middle", "ring", "pinky")
        self.leg_w = w("thigh", "calf", "foot", "ball")
        self.head_w = w("head")
        self.name = name
        hd = self.co[self.co[:, 2] > h["head"][2] + 0.05]
        self.head_box = hd[:, 2].max(), hd[:, 1].min(), hd[:, 1].max()
        hip, sh = h["thigh_l"][2], h["upperarm_l"][2]
        mid = self.co[(np.abs(self.co[:, 0]) < 0.01) & (self.co[:, 2] > h["calf_l"][2] + 0.1)]
        self.crotch = float(mid[:, 2].min())
        D = sh - hip
        self.z = {"neck": h["neck_01"][2] + 0.35 * (h["head"][2] - h["neck_01"][2]), "collar": h["clavicle_l"][2] + 0.02,
                  "chest": sh - (0.36 if name == "male" else 0.40) * D, "navel": sh - 0.72 * D, "crotch": self.crotch,
                  "knee": h["calf_l"][2], "ankle": h["foot_l"][2] + 0.02}
        print(name, {k: round(float(v), 3) for k, v in self.z.items()}, "shoulder", round(float(sh), 3))
        self.sections()

    def sections(self):
        """The centre line and half widths of trunk and limbs, from the skin itself, by height or along the bone."""
        co = self.co
        t = (self.arm_w < 0.25) & (self.hand_w < 0.1) & (self.leg_w < 0.6) & (self.head_w < 0.5)
        zz = np.linspace(self.crotch, co[t][:, 2].max(), 60)
        self.tz, rows = zz, []
        for z in zz:
            q = co[t & (np.abs(co[:, 2] - z) < 0.02)]
            rows.append([np.abs(q[:, 0]).max(), q[:, 1].min(), q[:, 1].max()] if len(q) > 6 else [np.nan] * 3)
        r = np.array(rows)
        for k in range(3):
            ok = ~np.isnan(r[:, k])
            r[:, k] = np.convolve(np.pad(np.interp(zz, zz[ok], r[ok, k]), 3, mode="edge"), np.ones(7) / 7, "valid")
        self.tr = r

    def along(self, P, a, b, mask, n=40):
        """Fraction along a to b, and the skin's own centre line at each of n steps."""
        L = np.linalg.norm(b - a)
        ax = (b - a) / L
        s = (P - a) @ ax / L
        sv = (self.co[mask] - a) @ ax / L
        cs = []
        for k in np.linspace(0, 1, n):
            q = self.co[mask][np.abs(sv - k) < 0.04]
            if len(q) < 6:
                cs.append([np.nan] * 3)
                continue
            off = q - (a + ax * k * L)
            # middle of the section's extent, in the two directions across the bone
            u = unit(np.cross(ax, [0.0, 1.0, 0.0]))
            v = np.cross(ax, u)
            cs.append(u * (np.ptp(off @ u) / 2 + (off @ u).min()) + v * (np.ptp(off @ v) / 2 + (off @ v).min()))
        cs = np.array(cs)
        g = np.linspace(0, 1, n)
        out = np.stack([np.interp(np.clip(s, 0, 1), g[~np.isnan(cs[:, 0])], cs[~np.isnan(cs[:, 0]), k]) for k in range(3)], -1)
        return s, ax, a + ax * (s[:, None] * L) + out


def sweep(front, lateral):
    """-1 (medial) to 1 (lateral) over the front half, on to +-2 round the back."""
    return np.degrees(np.arctan2(lateral, front)) / 90.0


LINE_MM = 4.2       # the line between two muscles, on the body
SCRAP_MM = 50.0     # plain skin narrower than about this between muscles is a scrap, not a place
SMOOTH_MM = 14.0     # borders are smoothed over this distance
CHEST_MM = 55.0      # and the chest's, the biggest highlight, over this one: its top edge was scalloped


def blur(a, r):
    """Three box blurs, close to a Gaussian, on a float image."""
    for _ in range(3):
        for ax in (0, 1):
            pad = [(0, 0), (0, 0)]
            pad[ax] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad), axis=ax, dtype=np.float64)
            n = a.shape[ax]
            a = (np.take(c, np.arange(2 * r + 1, n + 2 * r + 1), ax) - np.take(c, np.arange(0, n), ax)).astype(np.float32) / (2 * r + 1)
    return a


def tidy(raw, right, solid, dens, quiet, keep_line, chest):
    """Smooth the borders between regions and draw the lines again, all of one width. The skin's triangles put small
    kinks in the wrapped shapes; here each border is eased over a few millimetres on the texture. raw: labels with
    their lines; right: the body's right side (the drawing is mirrored, so both sides carry the same numbers); solid:
    texels that belong to the skin; dens: texels per metre at each of them; quiet: where no line is drawn."""
    med = float(np.median(dens[solid]))
    side = np.where(right, 128, 0)
    seed = np.where(solid & (raw > 0), raw + np.where((raw > 1) & (raw != HAIR), side, 0), -1).astype(np.int32)
    full, _ = flood(seed, 32)
    full = np.where(solid & (full > 0), full, 0)
    # Scraps of plain skin left where three shapes meet go to the muscles beside them.
    k = max(1, int(round(SCRAP_MM / 1000 * med / 2)))
    skin = blur((full == 1).astype(np.float32), k) / np.maximum(blur(solid.astype(np.float32), k), 1e-3)
    full, _ = flood(np.where((full == 1) & (skin < 0.55) | (full == 0), -1, full).astype(np.int32), 128)
    full = np.where(solid & (full > 0), full, 0)
    r = max(1, int(round(SMOOTH_MM / 1000 * med / 2)))
    inside = blur(solid.astype(np.float32), r)
    best, win = np.zeros(raw.shape, np.float32), full.copy()
    for v in np.unique(full[full > 0]):
        ys, xs = np.nonzero(full == v)
        a = slice(max(ys.min() - 4 * r, 0), ys.max() + 4 * r + 1), slice(max(xs.min() - 4 * r, 0), xs.max() + 4 * r + 1)
        b = blur((full[a] == v).astype(np.float32), r) / np.maximum(inside[a], 1e-3)
        up = b > best[a]
        best[a] = np.where(up, b, best[a])
        win[a] = np.where(up, v, win[a])
    # The chest again, as one clean shape.
    r2 = max(1, int(round(CHEST_MM / 1000 * med / 2)))
    mine = np.isin(win, chest)
    full_chest = blur(mine.astype(np.float32), r2) / np.maximum(blur(solid.astype(np.float32), r2), 1e-3) > 0.5
    beside, _ = flood(np.where(solid & (win > 0) & ~mine, win, -1).astype(np.int32), 64)
    own, _ = flood(np.where(mine, win, -1).astype(np.int32), 64)
    win = np.where(mine & ~full_chest & (beside > 0), beside, np.where(~mine & full_chest & solid & (own > 0) & (win != HAIR), own, win))
    # Right at the edge of a texture island the wrapped shapes stay as they are, so both sides of a seam still meet.
    _, rim = flood(np.where(solid, -1, 1).astype(np.int32), 32)
    keep = rim < 4
    win = np.where(keep, full, win)
    edge = np.zeros(raw.shape, bool)
    for ax in (0, 1):
        a = [slice(None), slice(None)]
        b = [slice(None), slice(None)]
        a[ax], b[ax] = slice(1, None), slice(None, -1)
        a, b = tuple(a), tuple(b)
        d = (win[a] != win[b]) & solid[a] & solid[b]
        edge[a] |= d
        edge[b] |= d
    _, far = flood(np.where(edge, 1, -1).astype(np.int32), 32)
    # The abs keep their outline there: coloured, they would end in a ragged edge.
    _, off = flood(np.where(np.isin(win, keep_line), 1, -1).astype(np.int32), 32)
    line = (far < LINE_MM / 2000 * dens) & (~quiet | (off < LINE_MM / 1000 * dens))
    out = np.where(win > 128, win - 128, win)
    out = np.where(line | (keep & (raw == 0)), 0, out)
    # Past the edge of the skin's texture, the nearest skin: the closed eyes and mouth sampled the empty texels there and
    # left faint ghosts of a face.
    near, _ = flood(np.where(solid, out, -1).astype(np.int32), 64)
    return np.maximum(near, 0).astype(np.uint8)


def main():
    name = sys.argv[1]
    size = int(sys.argv[2]) if len(sys.argv) > 2 else 4096
    B = Body(name)
    views, legend, first = {}, {"0": {"part": "line"}, "1": {"part": "skin"}, str(HAIR): {"part": "hair"}}, 2
    for side in ("front", "back"):
        v = f"{name}-{side}"
        sh = half_shapes(v)
        lab, _ = raster(v, sh, first)
        for i, s in enumerate(sh):
            legend[str(first + i)] = {"part": s["part"], "side": side, "zones": s["zones"]}
        first += len(sh)
        R = ROWS[v]
        S_, E_, Wr = (np.array(R[k], float) for k in ("shoulder", "elbow", "wrist"))
        u1, u2 = unit(E_ - S_), unit(Wr - E_)
        L1, L2 = np.linalg.norm(E_ - S_), np.linalg.norm(Wr - E_)
        # The drawn arm is nearly straight: one axis per bone, distance along it counted from 60 above the shoulder.
        n1, n2 = np.array([u1[1], -u1[0]]), np.array([u2[1], -u2[0]])   # towards the outside of the arm
        views[side] = {
            "lab": lab, "rows": R, "arm": (S_, E_, Wr, u1, u2, L1, L2, n1, n2),
            "trunk": envelope(sh, TRUNK_PARTS, lambda p: p[:, 1], 1480, lambda p: np.abs(p[:, 0]), 26),
            "leg": envelope(sh, LEG_PARTS, lambda p: p[:, 1], 1480, lambda p: p[:, 0], 22),
            "upper": envelope(sh, ("deltoids", "biceps", "triceps"), lambda p: (p - S_) @ u1 + 60, int(L1 + 60), lambda p: (p - S_) @ n1, 14),
            "fore": envelope(sh, ("forearm",), lambda p: (p - E_) @ u2 + 20, int(L2 + 20), lambda p: (p - E_) @ n2, 10),
        }
    # Rasterise the UV layout: which triangle and where in it, for every texel.
    N = size
    tri = np.full((N, N), -1, np.int32)
    bary = np.zeros((N, N, 2), np.float32)
    P = B.uv.copy()
    P[..., 1] = 1 - P[..., 1]
    P = P * N - 0.5
    for i, (a, b, c) in enumerate(P):
        x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 2, 0)
        x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 3, N)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        v = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / d
        w = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / d
        # A margin of 2 texels outside each triangle bleeds over the seams, but never over another triangle's texels.
        e = 2.0 / max(np.sqrt(abs(d)), 1e-3)
        inside = (v >= 0) & (w >= 0) & (v + w <= 1)
        near = (v >= -e) & (w >= -e) & (v + w <= 1 + e)
        cur = tri[y0:y1, x0:x1]
        put = inside | (near & (cur < 0))
        cur[put] = i
        bb = bary[y0:y1, x0:x1]
        bb[put, 0], bb[put, 1] = v[put], w[put]
    ys, xs = np.nonzero(tri >= 0)
    print("texels", len(ys))
    out = np.zeros((N, N), np.uint8)
    right = np.zeros((N, N), bool)
    lower = np.zeros((N, N), bool)      # below the line from the top of the shoulder to the base of the neck: not upper trapezius
    lowest = np.zeros((N, N), bool)     # below the shoulder blades' middle: lower trapezius
    armw, fold = np.zeros((N, N), np.float32), np.zeros((N, N), bool)
    hair = np.full((N, N), -2.0, np.float32)      # 0 to 1 through the hairline; -2 off the head
    quiet = np.zeros((N, N), bool)      # the groin fold itself: bent, the skin draws that line, and a painted one doubled it
    q3 = B.co[B.tv]
    a3 = np.linalg.norm(np.cross(q3[:, 1] - q3[:, 0], q3[:, 2] - q3[:, 0]), axis=1)
    a2 = np.abs((P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 2, 0] - P[:, 0, 0]) * (P[:, 1, 1] - P[:, 0, 1]))
    per_m = np.sqrt(a2 / np.maximum(a3, 1e-12)).astype(np.float32)
    for k in range(0, len(ys), 600_000):
        y, x = ys[k:k + 600_000], xs[k:k + 600_000]
        t = B.tv[tri[y, x]]
        v, w = bary[y, x, 0][:, None], bary[y, x, 1][:, None]
        mix = lambda A: (A[t[:, 0]].T * (1 - v - w)[:, 0] + A[t[:, 1]].T * v[:, 0] + A[t[:, 2]].T * w[:, 0]).T
        at = mix(B.co)
        right[y, x] = at[:, 0] < 0
        sh_ = B.head["upperarm_l"]
        lower[y, x] = at[:, 2] < np.interp(np.abs(at[:, 0]), [0, abs(sh_[0])], [B.head["neck_01"][2] + UPPER_TRAP, sh_[2] + UPPER_TRAP])
        lowest[y, x] = at[:, 2] < sh_[2] - LOWER_TRAP
        up = figure_head.above(at, B.name, B.head["head"], *B.head_box)
        skull = (at[:, 2] > B.head["head"][2] - 0.03) & (mix(B.arm_w) < 0.01) & (up > -0.02)
        q = np.clip(up / figure_head.FADE[B.name] + 0.5, 0, 1)
        hair[y, x] = np.where(skull, q * q * (3 - 2 * q), -2.0)
        lw = mix(B.leg_w)
        armw[y, x] = mix(B.arm_w)
        quiet[y, x] = (lw > 0.4) & (lw < 0.8) & (at[:, 1] < B.head["thigh_l"][1] - 0.02) & (at[:, 2] > B.crotch)
        fold[y, x] = (lw > 0.25) & (lw < 0.75) & (at[:, 1] < B.head["thigh_l"][1] - 0.02) & (at[:, 2] > B.crotch)
        out[y, x] = label(B, views, at, {q: mix(getattr(B, q)) for q in ("arm_w", "hand_w", "leg_w", "head_w")})
    solid = tri >= 0
    armw, fold = np.where(solid, armw, 0), fold & solid
    # On the man's flat map a sliver of neck shows beside the collarbone; wrapped, it is an island on top of the shoulder.
    m2 = lambda i: float((1.0 / np.maximum(per_m[tri[out == i]], 1.0) ** 2).sum())
    for i in [int(k) for k, v in legend.items() if v["part"] == "neck"]:
        if 0 < m2(i) < 0.0022:
            print("dropped a neck sliver of", round(m2(i) * 1e4, 1), "cm2")
            out[out == i] = 0
    # Each muscle stays on its own limb: the wrap ran the chest in a spike down the inner arm and left chips of
    # shoulder on the ribs. And at the hip the two drawings' shapes made rings where the thigh folds: there the muscles
    # above and below grow to meet in one line.
    ids = lambda *parts: [int(k) for k, v in legend.items() if v["part"] in parts]
    out[(np.isin(out, ids(*ARM_PARTS)) & (armw < 0.12)) | (np.isin(out, ids("chest", "obliques", "abs", "upper-back")) & (armw > 0.55))] = 0
    out[fold] = 0
    # The strips of inner thigh and hip crease are one plain area: drawn apart they made two rings round a bent hip.
    crease = [k for k in ids("adductors") if legend[str(k)]["side"] == "front"]
    out[np.isin(out, crease)] = crease[0]
    out = tidy(out, right, solid, np.where(solid, per_m[np.maximum(tri, 0)], 0), quiet & solid, [i + k for i in ids("abs", "quadriceps") for k in (0, 128)],
               [i + k for i in ids("chest") for k in (0, 128)])
    # The hair comes in from the skin over a few centimetres, as short hair does.
    k = np.round(np.clip(hair, 0, 1) * (FADES - 1)).astype(np.int32)
    out = np.where(solid & (hair > -1), np.where(k > 0, FADE + k, 1), out).astype(np.uint8)
    for i in range(1, FADES):
        legend[str(FADE + i)] = {"part": "hair", "mix": round(i / (FADES - 1), 3)}
    os.makedirs(CHAR, exist_ok=True)
    # Which side of the body, and which part of the trapezius, for exercises that do not work both alike (figure_style).
    Image.fromarray((right * figure_style.RIGHT + lower * figure_style.LOWER + lowest * figure_style.LOWEST).astype(np.uint8)).save(os.path.join(CHAR, f"{name}.sides.png"), optimize=True)
    Image.fromarray(out).save(os.path.join(CHAR, f"{name}.regions.png"), optimize=True)
    json.dump({"map_sha": MAP["sha"], "map": "proposal" if PROPOSAL else "app", "labels": legend}, open(os.path.join(CHAR, f"{name}.regions.json"), "w"), indent=1)
    print("REGIONS", name, N, {legend[str(i)]["part"]: int((out == i).sum()) for i in range(2, first)})


def label(B, views, P, w):
    """Label number for points on the rest skin. Everything is worked out on the body's left and mirrored."""
    P = P * [1.0, 1.0, 1.0]
    P[:, 0] = np.abs(P[:, 0])
    h = B.head
    n = len(P)
    ip = np.interp
    # Trunk.
    hw, y0, y1 = (ip(P[:, 2], B.tz, B.tr[:, k]) for k in range(3))
    tt = sweep((y0 + y1) / 2 - P[:, 1], P[:, 0] * ((y1 - y0) / 2) / hw)
    # Leg: thigh, then shank.
    hip, knee, ankle = h["thigh_l"], h["calf_l"], h["foot_l"]
    side = B.co[:, 0] > 0
    sT, _, cT = B.along(P, hip, knee, side & (B.leg_w > 0.8) & (B.co[:, 2] > knee[2] - 0.05))
    sS, _, cS = B.along(P, knee, ankle, side & (B.leg_w > 0.8) & (B.co[:, 2] < knee[2] + 0.05))
    k = np.clip((sT - 0.93) / 0.14, 0, 1)[:, None]
    off = P - (cT * (1 - k) + cS * k)
    tl = sweep(-off[:, 1], off[:, 0])
    # Arm. Upper arm: out from the elbow's hinge; forearm: the thumb side, turning from the elbow to the wrist.
    s_, e_, w_ = h["upperarm_l"], h["lowerarm_l"], h["hand_l"]
    arm = side & (B.arm_w > 0.8)
    au, af = unit(e_ - s_), unit(w_ - e_)
    hinge = unit(np.cross(af, au))        # points out of the elbow, away from the body when the palm faces forward
    if hinge[0] < 0:
        hinge = -hinge
    sU, _, cU = B.along(P, s_, e_, arm)
    sF, _, cF = B.along(P, e_, w_, arm)
    front_u = unit(np.cross(au, hinge))
    if front_u[1] > 0:
        front_u = -front_u
    thumb = unit(h["index_01_l"] - h["pinky_01_l"])
    thumb = unit(thumb - af * (thumb @ af))
    palm = np.cross(af, thumb)
    he = unit(hinge - af * (hinge @ af))
    fe = np.cross(af, he)
    if fe @ front_u < 0:
        fe = -fe
    if palm @ (h["middle_03_l"] - h["middle_01_l"] - af * ((h["middle_03_l"] - h["middle_01_l"]) @ af)) < 0:
        palm = -palm
    m = np.clip(sF, 0, 1)[:, None]
    lat_f, fro_f = unit(he * (1 - m) + thumb * m), unit(fe * (1 - m) + palm * m)
    oU, oF = P - cU, P - cF
    tu = sweep(oU @ front_u, oU @ hinge)
    tf = sweep((oF * fro_f).sum(1), (oF * lat_f).sum(1))
    fk = np.clip((sF + 0.06) / 0.12, 0, 1)
    ta = np.where(fk > 0.5, tf, tu)
    # Which segment holds the point, softly.
    wa, wl = np.clip(w["arm_w"] + w["hand_w"], 0, 1), np.clip(w["leg_w"], 0, 1)
    wt = np.clip(1 - wa - wl, 0, 1)
    round_ = wa * np.abs(ta) + wl * np.abs(tl) + wt * np.abs(tt)
    lab = np.zeros(n, np.int64)
    for side_name, pick in (("front", round_ <= 1), ("back", round_ > 1)):
        V = views[side_name]
        R = V["rows"]
        def fold(t):
            q = np.sign(np.where(t == 0, 1, t)) * (2 - np.abs(t)) if side_name == "back" else t
            return np.clip(q, -1, 1)
        # The slope from neck to shoulder is trapezius behind: its top edge is the skin's own, not the collarbone's height.
        zc = dict(B.z, collar=(B.z["collar"] * 0.35 + B.z["neck"] * 0.65)) if side_name == "back" else B.z
        zs = [zc[q] for q in ("ankle", "knee", "crotch", "navel", "chest", "collar", "neck")]
        ym = ip(P[:, 2], zs, [R[q] for q in ("ankle", "knee", "crotch", "navel", "chest", "collar", "neck")])
        ym = np.where(P[:, 2] > zs[-1], R["neck"] - (P[:, 2] - zs[-1]) * 800, ym)
        rows = np.arange(1480)
        lo, hi = V["trunk"]
        X = np.zeros((n, 2))
        X += wt[:, None] * np.stack([fold(tt) * ip(ym, rows, hi), ym], -1)
        lo, hi = V["leg"]
        f = (fold(tl) + 1) / 2
        X += wl[:, None] * np.stack([ip(ym, rows, lo) * (1 - f) + ip(ym, rows, hi) * f, ym], -1)
        S_, E_, Wr, u1, u2, L1, L2, n1, n2 = V["arm"]
        lo, hi = V["upper"]
        f = (fold(tu) + 1) / 2
        d = sU * L1
        c = ip(d + 60, np.arange(len(lo)), lo) * (1 - f) + ip(d + 60, np.arange(len(hi)), hi) * f
        XU = S_ + d[:, None] * u1 + c[:, None] * n1
        lo, hi = V["fore"]
        f = (fold(tf) + 1) / 2
        d = sF * L2
        c = ip(d + 20, np.arange(len(lo)), lo) * (1 - f) + ip(d + 20, np.arange(len(hi)), hi) * f
        XF = E_ + d[:, None] * u2 + c[:, None] * n2
        X += wa[:, None] * (XU * (1 - fk)[:, None] + XF * fk[:, None])
        L = V["lab"]
        ix = np.clip(((X[:, 0] + 20) * K).round().astype(int), 0, L.shape[1] - 1)
        iy = np.clip((X[:, 1] * K).round().astype(int), 0, L.shape[0] - 1)
        lab = np.where(pick, L[iy, ix], lab)
    # Where the front drawing meets the back one: a line of the same width down the side of each limb and the trunk.
    radius = wa * 0.045 + wl * 0.07 + wt * ((y1 - y0) / 2)
    seam = np.abs(round_ - 1) * (np.pi / 2) * radius < 0.0022
    lab = np.where(seam, 0, lab)
    lab = np.where((w["head_w"] > 0.3) | (w["hand_w"] > 0.5), 1, lab)
    # Hair, painted like a muscle: a flat region with the same line round it.
    lab = np.where((P[:, 2] > h["head"][2] - 0.03) & (w["arm_w"] < 0.01) & (figure_head.above(P, B.name, h["head"], *B.head_box) > 0), HAIR, lab)
    return lab


if __name__ == "__main__":
    main()
