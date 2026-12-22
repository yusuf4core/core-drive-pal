# World-space contact measures for every clip and frame (third-pass review, 22 December 2026, page 29: "Use
# world-space landmarks, not rendered pixel distances"). Runs inside Blender from library.measure; the rules that read
# these numbers are in tools/contact_checks.py (plain Python).
#
# Per frame, in centimetres:
#   sole_<l|r>_heel, sole_<l|r>_fore   the lowest point of the back quarter and of the front third of each shoe, above
#                                      whatever surface is under it (the floor at z = 0, or any piece of equipment).
#                                      Negative: the shoe sits inside that surface.
#   sole_<l|r>_<part>_on               the name of that surface ("floor" or the equipment's object name)
#   pelvis_clear, pelvis_on            the lowest point of the pelvis region (trunk and thigh skin within 18 cm of the
#                                      pelvis joint and below it) above the surface under it
#   head_kit, head_kit_on              the nearest any head or hair point comes to equipment that is not a support
#                                      (pads, benches, seats, mats are supports; ropes, bars, cables, plates are not);
#                                      negative inside it
#   near: {"<part>><object>": cm}      how near each body part comes to each support or handle, negative inside
#   heel_slider_<l|r>                  sideways and fore-aft distance from each heel's lowest point to the centre of the
#                                      nearest slider disc (only where there are sliders)
#   <name>_xyz                         the centre of each moving prop (bars, ropes, sliders, handles)
#
# Equipment is made of convex shapes (boxes, cylinders), so a point is inside one when it is behind every face plane;
# the distance outside is to the nearest of points sampled every 8 mm over the surface (within 6 mm of exact).
import re

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import bpy

SUPPORT = re.compile(r"(pad|bench|seat|mat$|^mat|chair|step|box|floor|table|towel|door|platform|base|foot|beam|"
                     r"post|column|stack|frame|upright|rail|strut|cross|track|top$|sled|spine|plate_arm|hack_plate|row_foot|foot_rest|knee_pad|roller)")
HANDLE = ("handle", "pec_arm", "pad_arm", "row_bar")
SPACING = 0.008


def _samples(co, tris):
    out = [co]
    for t in tris:
        a, b, c = co[t[0]], co[t[1]], co[t[2]]
        n = int(max(np.linalg.norm(b - a), np.linalg.norm(c - a), np.linalg.norm(b - c)) / SPACING) + 1
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1), indexing="ij")
        keep = i + j <= n
        u, v = i[keep] / n, j[keep] / n
        out.append(a[None, :] + u[:, None] * (b - a)[None, :] + v[:, None] * (c - a)[None, :])
    return np.concatenate(out)


class Kit:
    """One piece of equipment, in its own frame with its scale applied (it only turns and moves after that)."""

    def __init__(self, o):
        self.o, self.name = o, o.name
        loc, rot, scl = o.matrix_world.decompose()
        co = np.array([v.co[:] for v in o.data.vertices]) * np.array(scl[:])
        o.data.calc_loop_triangles()
        tris = np.array([t.vertices[:] for t in o.data.loop_triangles])
        self.tree = BVHTree.FromPolygons(co.tolist(), tris.tolist())
        a, b, c = co[tris[:, 0]], co[tris[:, 1]], co[tris[:, 2]]
        n = np.cross(b - a, c - a)
        ln = np.linalg.norm(n, axis=1)
        ok = ln > 1e-12
        n = n[ok] / ln[ok, None]
        a = a[ok]
        mid = co.mean(0)
        d = np.einsum("ij,ij->i", n, a)
        flip = (n @ mid - d) > 0         # normals point away from the centre
        n[flip], d[flip] = -n[flip], -d[flip]
        self.n, self.d = n, d
        self.lo, self.hi = co.min(0), co.max(0)

    def frame(self):
        loc, rot, scl = self.o.matrix_world.decompose()
        self.R = np.array(rot.to_matrix())
        self.t = np.array(loc[:])

    def local(self, q):
        return (q - self.t) @ self.R

    def near(self, q, reach=0.3):
        """Signed distance (m) of the nearest of the points q, or None when none is within reach of the box round it."""
        L = self.local(q)
        box = np.all((L > self.lo - reach) & (L < self.hi + reach), axis=1)
        if not box.any():
            return None
        L = L[box]
        inside = (L @ self.n.T - self.d).max(1)
        if (inside < 0).any():
            return float(inside.min())
        # Outside a convex shape the largest plane distance is a lower bound of the true distance (equal where the
        # nearest feature is a face): the exact nearest point is looked for only for the few best candidates.
        best = np.inf
        for i in np.argsort(inside)[:12]:
            loc, nor, j, d = self.tree.find_nearest(Vector(L[i].tolist()))
            if loc is not None:
                best = min(best, d)
        return float(best)

    def top_below(self, q):
        """Height of this object's surface under q (world), or None."""
        L = self.local(np.array([q[0], q[1], q[2] + 0.04]))
        dl = self.R.T @ np.array([0, 0, -1.0])
        loc, nor, i, d = self.tree.ray_cast(Vector(L.tolist()), Vector(dl.tolist()), 2.5)
        if loc is None:
            return None
        return float((self.R @ np.array(loc[:]) + self.t)[2])


def _kit(c):
    if getattr(c, "_contact_kit", None) is None:
        # Every mesh that is not the body or the studio floor: the library's tagged kit and the pilot's bar (shaft,
        # sleeves, collars, plates), which has no tag.
        body = {o.name for o in c.B.meshes}
        c._contact_kit = [Kit(o) for o in bpy.context.scene.objects
                          if o.type == "MESH" and o.name not in body and o.name != "floor" and not o.hide_render
                          and len(o.data.polygons) and not o.name.startswith(("male.", "female."))]
    for k in c._contact_kit:
        k.frame()
    return c._contact_kit


def _surface_below(kit, q):
    best, name = 0.0, "floor"
    for k in kit:
        z = k.top_below(q)
        if z is not None and best < z < q[2] + 0.04:
            best, name = z, k.name
    return best, name


def measure(c, pts, cats, kinds, joints):
    kit = _kit(c)
    out = {}
    foot = cats == "foot"
    for s in "lr":
        a = np.array(joints[f"ankle_{s}"])
        o = np.array(joints[f"ankle_{'r' if s == 'l' else 'l'}"])
        heel, toe = np.array(joints[f"heel_{s}"]), np.array(joints[f"toe_{s}"])
        mine = foot & (np.linalg.norm(pts - a, axis=1) < np.linalg.norm(pts - o, axis=1))
        q = pts[mine]
        if not len(q):
            continue
        ax = toe - heel
        ax[2] = 0.0
        ln = np.linalg.norm(ax)
        ax = ax / ln if ln > 1e-6 else np.array([0, -1.0, 0])
        t = (q - heel) @ ax
        tmin, tmax = t.min(), t.max()
        span = max(tmax - tmin, 1e-6)
        for part, sel in (("heel", t <= tmin + 0.25 * span), ("fore", t >= tmax - 0.33 * span)):
            r = q[sel]
            low = r[np.argmin(r[:, 2])]
            z, n = _surface_below(kit, low)
            out[f"sole_{s}_{part}"] = (float(low[2]) - z) * 100
            out[f"sole_{s}_{part}_on"] = n
            out[f"sole_{s}_{part}_xy"] = [round(float(low[0]), 4), round(float(low[1]), 4)]
    pv = np.array(joints["pelvis"])
    reg = np.isin(cats, ["trunk", "leg"]) & (np.linalg.norm(pts - pv, axis=1) < 0.18) & (pts[:, 2] < pv[2])
    if reg.any():
        r = pts[reg]
        low = r[np.argmin(r[:, 2])]
        z, n = _surface_below(kit, low)
        out["pelvis_clear"] = (float(low[2]) - z) * 100
        out["pelvis_on"] = n
    def nearest(k, q, few, reach):
        """Every skin point within 5 cm of the kit when there is one (thinned points read up to 1 cm too far), else a
        thinned set over the longer reach."""
        d = k.near(q, 0.05)
        return d if d is not None else k.near(q[:: max(1, len(q) // few)], reach)

    head = pts[cats == "head"]
    if len(head):
        best, on = 999.0, ""
        for k in kit:
            if SUPPORT.search(k.name) and not k.name.startswith(HANDLE):
                continue
            d = nearest(k, head, 600, 0.25)
            if d is not None and d < best:
                best, on = d, k.name
        out["head_kit"] = best * 100
        out["head_kit_on"] = on
    near = {}
    for cat in ("head", "trunk", "leg", "foot", "hand"):
        q = pts[cats == cat]
        if not len(q):
            continue
        for k in kit:
            if not SUPPORT.search(k.name) and not k.name.startswith(HANDLE):
                continue
            d = nearest(k, q, 300, 0.3)
            if d is not None:
                near[f"{cat}>{k.name}"] = round(d * 100, 2)
    out["near"] = near
    sliders = [k for k in kit if k.name.startswith("slider_")]
    for s in "lr":
        key = f"sole_{s}_heel_xy"
        if sliders and key in out:
            h = np.array(out[key])
            out[f"heel_slider_{s}"] = float(min(np.linalg.norm(h - k.t[:2]) for k in sliders)) * 100
    for k in kit:
        if k.name.startswith(("slider_", "rope_", "latbar", "bar", "dumbbell", "db_", "handle", "clip", "plate", "load_plate", "band", "ez")):
            out[f"{k.name}_xyz"] = [round(float(v), 4) for v in k.t]
    return out
