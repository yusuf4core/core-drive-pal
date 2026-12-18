"""Clean region masks for the flat stills (run inside Blender, from tools/flat_stills.py).

Two kinds of field on the body, each 0 to 1 per vertex, smoothed over the mesh and drawn with a hard threshold at 0.5
so every region has a clean, smooth edge:

- Clothing: a body vertex covered by the top, shorts or socks takes that garment's colour (a ray from the skin along
  its normal meets the garment within COVER_M). Skin that pokes through a garment then shows the garment's colour,
  and the region edges follow the hems.
- Muscles: each of the app's 17 regions is built from the skeleton in the rest pose (position along a bone and around
  its axis for the limbs; height, width and front or back for the trunk), shaped like the app's muscle map. The Meshy
  bodies' own muscle vertex groups are blobs (the quadriceps only above the knee, almost no front deltoid), so they are
  not used here.

The garments take the muscle field from the nearest skin, only where the skin is close (MUSCLE_ON_CLOTH_M), so a
highlight never spreads across loose cloth.
"""
import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

COVER_M = {"top": 0.06, "shorts": 0.08, "socks": 0.03}
MUSCLE_ON_CLOTH_M = 0.05
INSIDE_M = 0.03        # cloth this far under the skin still covers it
SMOOTH_ITERS = 6
EDGE = 0.06            # soft width of each region's edges before the threshold (in each parameter's own units)


def _ss(x, a, b):
    """Smoothstep from 0 at a to 1 at b (a > b runs downwards)."""
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _band(x, lo, hi, w=EDGE):
    """1 inside [lo, hi], soft edges w wide."""
    return _ss(x, lo - w, lo + w) * _ss(x, hi + w, hi - w)


def _ang_band(th, lo, hi, w=15.0):
    """1 for angles (degrees, -180 to 180) inside [lo, hi] going anticlockwise from lo, soft edges w wide."""
    span = (hi - lo) % 360.0
    d = (th - lo) % 360.0
    inside = np.minimum(d, span - d)
    out = np.where(d <= span, inside, -np.minimum(d - span, 360.0 - d))
    return _ss(out, -w, w)


def rest_points(o):
    co = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", co)
    mw = np.array(o.matrix_world)
    return co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]


def rest_normals(o):
    no = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("normal", no)
    mw = np.array(o.matrix_world)[:3, :3]
    n = no.reshape(-1, 3) @ mw.T
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def smooth(o, field, iters=SMOOTH_ITERS):
    """Average each vertex with its neighbours (removes the vertex-by-vertex staircase before the threshold)."""
    e = np.empty(len(o.data.edges) * 2, dtype=np.int64)
    o.data.edges.foreach_get("vertices", e)
    e = e.reshape(-1, 2)
    n = len(field)
    deg = np.bincount(e.ravel(), minlength=n).astype(float)
    f = field.astype(float)
    for _ in range(iters):
        acc = np.zeros(n)
        np.add.at(acc, e[:, 0], f[e[:, 1]])
        np.add.at(acc, e[:, 1], f[e[:, 0]])
        f = 0.5 * f + 0.5 * np.where(deg > 0, acc / np.maximum(deg, 1), f)
    return f


class Skeleton:
    def __init__(self, arm):
        mw = arm.matrix_world
        self.b = {b.name: (np.array(mw @ b.head_local), np.array(mw @ b.tail_local)) for b in arm.data.bones}

    def head(self, n):
        return self.b[n][0]

    def tail(self, n):
        return self.b[n][1]


def limb(P, h, t, outward, nxt=None):
    """For a limb bone from h to t: s (0 at h, 1 at t), the angle around the axis (0 forward, +90 outward, 180 behind,
    -90 inward), and the distance from the axis."""
    u = t - h
    L = np.linalg.norm(u)
    u = u / L
    d = P - h
    s = d @ u / L
    r = d - np.outer(d @ u, u)
    fwd = np.array([0.0, -1.0, 0.0])
    fwd = fwd - (fwd @ u) * u
    fwd /= np.linalg.norm(fwd)
    side = np.cross(u, fwd)
    if side @ outward < 0:
        side = -side
    th = np.degrees(np.arctan2(r @ side, r @ fwd))
    return s, th, np.linalg.norm(r, axis=1), L


def muscle_fields(body, arm):
    """Every region's field on the body (rest pose), as {region: array}."""
    P = rest_points(body)
    sk = Skeleton(arm)
    F = {}
    hip = {s: sk.head(f"thigh_{s}") for s in "lr"}
    knee = {s: sk.head(f"calf_{s}") for s in "lr"}
    ankle = {s: sk.head(f"foot_{s}") for s in "lr"}
    sh = {s: sk.head(f"upperarm_{s}") for s in "lr"}
    elb = {s: sk.head(f"lowerarm_{s}") for s in "lr"}
    wri = {s: sk.head(f"hand_{s}") for s in "lr"}
    H = (hip["l"] + hip["r"]) / 2
    S = (sh["l"] + sh["r"]) / 2
    sw = abs(sh["l"][0] - sh["r"][0]) / 2
    zero = np.zeros(len(P))
    for k in ("quadriceps", "hamstring", "adductor", "abductors", "gluteal", "calves", "biceps", "triceps", "forearm",
              "front-deltoids", "back-deltoids"):
        F[k] = zero.copy()
    for s, sx in (("l", 1.0), ("r", -1.0)):
        out = np.array([sx, 0.0, 0.0])
        mine = (P[:, 0] * sx) > 0.005            # this side of the body only
        # Thigh
        st, th, rd, L = limb(P, hip[s], knee[s], out)
        near = mine & (rd < 0.11 * L / 0.42 + 0.02)
        widen = np.clip((st - 0.1) / 0.8, 0, 1)
        q = _band(st, 0.14, 0.90) * _ang_band(th, -40 - 35 * widen, 55 + 55 * widen)   # out round the side (vastus lateralis)
        F["quadriceps"] = np.maximum(F["quadriceps"], q * near)
        hm = _band(st, 0.18, 0.86) * _ang_band(th, 118, -118 + 360 - 360)
        F["hamstring"] = np.maximum(F["hamstring"], hm * near)
        ad = _band(st, 0.04, 0.62) * _ang_band(th, -125 + 25 * widen, -48)
        F["adductor"] = np.maximum(F["adductor"], ad * near)
        # Outer hip (gluteus medius): above and behind the top of the thigh, on the outside
        ab = _band(st, -0.24, 0.06) * _ang_band(th, 55, 140) * (rd < 0.16)
        F["abductors"] = np.maximum(F["abductors"], ab * mine)
        # Buttock: behind the hip, from above the hip joint down to the fold
        gl = _band(st, -0.30, 0.17) * _ang_band(th, 105, -160 + 360 - 360) * (rd < 0.17)
        F["gluteal"] = np.maximum(F["gluteal"], gl * mine)
        # Calf
        st, th, rd, L = limb(P, knee[s], ankle[s], out)
        near = mine & (rd < 0.08)
        cw = np.clip(1 - np.abs(st - 0.28) / 0.35, 0, 1)
        ca = _band(st, 0.06, 0.62) * _ang_band(th, 120 - 25 * cw, -120 + 25 * cw)
        F["calves"] = np.maximum(F["calves"], ca * near)
        # Upper arm
        st, th, rd, L = limb(P, sh[s], elb[s], out)
        near = mine & (rd < 0.075)
        F["biceps"] = np.maximum(F["biceps"], _band(st, 0.22, 0.86) * _ang_band(th, -55, 50) * near)
        F["triceps"] = np.maximum(F["triceps"], _band(st, 0.16, 0.90) * _ang_band(th, 125, -125) * near)
        cap = _band(st, -0.16, 0.40) * mine * (rd < 0.09)
        F["front-deltoids"] = np.maximum(F["front-deltoids"], cap * _ang_band(th, -70, 92))
        F["back-deltoids"] = np.maximum(F["back-deltoids"], cap * _ang_band(th, 88, -155))
        # Forearm
        st, th, rd, L = limb(P, elb[s], wri[s], out)
        F["forearm"] = np.maximum(F["forearm"], _band(st, 0.04, 0.66) * mine * (rd < 0.06))
    # Trunk: v from 0 at the hip joints to 1 at the shoulder joints; xn across (1 at the shoulder joint); front or
    # back of the trunk's middle at that height.
    v = (P[:, 2] - H[2]) / (S[2] - H[2])
    xn = np.abs(P[:, 0] - H[0]) / sw
    trunk = (xn < 1.05) & (v > -0.35) & (v < 1.30)
    # The trunk's front and back at each height (2 cm slices of the narrow middle)
    zb = np.round(P[:, 2] / 0.02).astype(int)
    mid = (xn < 0.45) & trunk
    yc = np.zeros(len(P))
    depth = np.ones(len(P)) * 0.1
    for z in np.unique(zb[trunk]):
        sel = mid & (zb == z)
        if sel.sum() < 4:
            continue
        lo, hi = P[sel, 1].min(), P[sel, 1].max()
        rows = zb == z
        yc[rows], depth[rows] = (lo + hi) / 2, max(hi - lo, 0.05) / 2
    rel = (P[:, 1] - yc) / depth                 # -1 front, +1 back
    front = _ss(rel, 0.15, -0.25)
    back = _ss(rel, -0.15, 0.25)
    side = _ss(np.abs(rel), 0.75, 0.35)
    lat = np.abs(P[:, 0] - H[0])
    t = trunk.astype(float)
    F["chest"] = t * front * _band(xn, 0.07, 0.92, 0.05) * _band(v, 0.70 + 0.10 * np.clip(xn, 0, 1), 0.98, 0.04)
    F["abs"] = t * front * _band(xn, -0.1, 0.30, 0.05) * _band(v, 0.10, 0.66, 0.04)
    F["obliques"] = t * side * _band(xn, 0.42, 1.0, 0.06) * _band(v, 0.14, 0.62, 0.05)
    F["lower-back"] = t * back * _band(xn, 0.04, 0.36, 0.05) * _band(v, 0.08, 0.44, 0.05)
    lat_w = 0.45 + 0.50 * np.clip((v - 0.35) / 0.55, 0, 1)
    F["upper-back"] = t * back * _band(xn, 0.12, lat_w, 0.05) * _band(v, 0.34, 0.90, 0.05)
    trap_w = np.interp(v, [0.70, 0.88, 1.00, 1.12, 1.25], [0.10, 0.40, 0.88, 0.40, 0.22])
    # From the front only the slope from the neck to the shoulder shows: the skin there faces up.
    up = _ss(rest_normals(body)[:, 2], 0.40, 0.65)
    top_of_shoulder = _ss(v, 1.02, 1.08) * _band(xn, 0.12, 0.88, 0.05) * up   # the upward-facing slope only, not the chest
    F["trapezius"] = t * np.maximum(back, top_of_shoulder) * _ss(rel, -1.0, -0.6) * _band(xn, -0.1, trap_w, 0.05) * _band(v, 0.70, 1.24, 0.04)
    del lat
    return F


def cover_fields(body, garments):
    """For each garment part, 1 where the body is under it (a ray along the skin's normal meets it within COVER_M)."""
    P = rest_points(body)
    N = rest_normals(body)
    out = {}
    for part, objs in garments.items():
        f = np.zeros(len(P))
        trees = []
        for o in objs:
            V = rest_points(o)
            polys = [tuple(p.vertices) for p in o.data.polygons]
            trees.append(BVHTree.FromPolygons([Vector(x) for x in V], polys))
        lim = COVER_M[part]
        for i in range(len(P)):
            p, n = Vector(P[i] - N[i] * 0.004), Vector(N[i])
            for tr in trees:
                # Out along the normal to the cloth, or a little inwards where the cloth sits just under the skin
                # (a seated thigh pushes through the shorts).
                if tr.ray_cast(p, n, lim + 0.004)[0] is not None or tr.ray_cast(p + n * 0.008, -n, INSIDE_M)[0] is not None:
                    f[i] = 1.0
                    break
        out[part] = smooth(body, f, SMOOTH_ITERS + 2)
    return out


def posed(o, dg):
    """The evaluated (posed) vertex positions and normals of o, world space."""
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    co = np.empty(len(m.vertices) * 3)
    no = np.empty(len(m.vertices) * 3)
    m.vertices.foreach_get("co", co)
    m.vertices.foreach_get("normal", no)
    polys = [tuple(p.vertices) for p in m.polygons]
    mw = np.array(e.matrix_world)
    P = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    N = no.reshape(-1, 3) @ mw[:3, :3].T
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    e.to_mesh_clear()
    return P, N, polys


def cover_posed(body_name):
    """The cover fields for the current frame, on the posed figure: in a deep pose (seated, squatting) the skin
    pushes through cloth that cleared it at rest, so the rest-pose test is not enough."""
    dg = bpy.context.evaluated_depsgraph_get()
    body = bpy.data.objects[f"{body_name}.body"]
    P, N, _ = posed(body, dg)
    for part, lim in COVER_M.items():
        objs = [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(f"{body_name}.{part}")]
        trees = []
        for o in objs:
            V, _, polys = posed(o, dg)
            trees.append(BVHTree.FromPolygons([Vector(x) for x in V], polys))
        f = np.zeros(len(P))
        for i in range(len(P)):
            p, n = Vector(P[i] - N[i] * 0.004), Vector(N[i])
            for tr in trees:
                if tr.ray_cast(p, n, lim + 0.004)[0] is not None or tr.ray_cast(p + n * 0.008, -n, INSIDE_M)[0] is not None:
                    f[i] = 1.0
                    break
        f = np.maximum(f, REST_COVER[body_name][part])
        write_attr(body, f"cover_{part}", smooth(body, f, SMOOTH_ITERS + 2))


REST_COVER = {}


def write_attr(o, name, values):
    a = o.data.attributes.get(name)
    if a is not None:
        o.data.attributes.remove(a)
    a = o.data.attributes.new(name, "FLOAT", "POINT")
    a.data.foreach_set("value", np.asarray(values, dtype=np.float32))


def paint(body_name, regions):
    """Write the 'work' field (the exercise's regions) and the clothing cover fields on the body, and 'work' on the
    garments (from the nearest close skin)."""
    body = bpy.data.objects[f"{body_name}.body"]
    arm = next(m.object for m in body.modifiers if m.type == "ARMATURE")
    F = muscle_fields(body, arm)
    work = np.zeros(len(body.data.vertices))
    for r in regions:
        if r in F:
            work = np.maximum(work, F[r])
    work = smooth(body, work)
    write_attr(body, "work", work)
    garments = {}
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name.startswith(body_name + "."):
            part = o.name.split(".", 1)[1].split(".")[0]
            if part in COVER_M:
                garments.setdefault(part, []).append(o)
    cover = cover_fields(body, garments)
    REST_COVER[body_name] = {}
    for part in COVER_M:
        c = cover.get(part, np.zeros(len(work)))
        REST_COVER[body_name][part] = (c > 0.5).astype(float)
        write_attr(body, f"cover_{part}", c)
    from mathutils.kdtree import KDTree
    P = rest_points(body)
    kd = KDTree(len(P))
    for i, p in enumerate(P):
        kd.insert(Vector(p), i)
    kd.balance()
    for o in bpy.data.objects:
        if o.type != "MESH" or o == body or not o.name.startswith(body_name + "."):
            continue
        part = o.name.split(".", 1)[1].split(".")[0]
        m = np.zeros(len(o.data.vertices))
        if part in COVER_M:
            # Only from skin close by that faces the same way (the collar does not take the back of the neck).
            Ns = rest_normals(body)
            for i, (p, n) in enumerate(zip(rest_points(o), rest_normals(o))):
                _, j, dist = kd.find(Vector(p))
                m[i] = work[j] if dist < MUSCLE_ON_CLOTH_M and abs(float(n @ Ns[j])) > 0.5 else 0.0
            m = smooth(o, m, 3)
        write_attr(o, "work", m)
    return F
