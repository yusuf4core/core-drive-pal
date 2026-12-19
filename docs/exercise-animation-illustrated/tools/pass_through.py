# Every clip, every frame: how far the hands and arms sit inside the trunk, head or legs, and how far any piece of
# equipment sits inside the body (or the body inside it). Used by library.measure and, for the pilot's three clips,
# by meshy_textured.build. The rule that reads it is library_checks.no_pass_through.
#
# A point is inside a surface when the surface winds round it (the generalised winding number is over a half). That
# holds for the open, layered shells these characters are made of (skin, top, shorts, hair), where "behind the
# nearest face" is fooled by hems, sleeves and the caps hidden inside the wrists. Winding is slow, so it is only
# asked of points that are within 8 cm of a surface and behind its nearest face. The depth is the distance to that
# nearest face. Equipment is made of convex shapes, so the body-inside-equipment test is exact.
#
# Not covered: one arm against the other, an arm against its own upper arm (a bent elbow squashes there by design),
# the hands against what they hold (each grip has its own rule), and leg against leg.
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TARGETS = ("trunk", "head", "leg", "foot")
MOVERS = {"hand": TARGETS, "forearm": TARGETS, "upperarm": ("head", "leg", "foot")}
REACH = 0.08      # metres: nothing further than this from a surface is looked at
SPACING = 0.015   # metres between sample points on the equipment
MOST = 32         # the deepest candidates per test and frame that get the winding test


def _samples(co, tris):
    """Points on a triangle mesh about SPACING apart, its vertices included."""
    out = [co]
    for t in tris:
        a, b, c = co[t[0]], co[t[1]], co[t[2]]
        n = int(max(np.linalg.norm(b - a), np.linalg.norm(c - a), np.linalg.norm(b - c)) / SPACING) + 1
        if n < 2:
            out.append(((a + b + c) / 3)[None, :])
            continue
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1), indexing="ij")
        keep = i + j <= n
        u, v = i[keep] / n, j[keep] / n
        out.append(a[None, :] + u[:, None] * (b - a)[None, :] + v[:, None] * (c - a)[None, :])
    return np.concatenate(out)


def winding(q, a, b, c):
    """Generalised winding number of the triangles (a, b, c) round each point of q (van Oosterom and Strackee)."""
    out = np.empty(len(q))
    for k, x in enumerate(q):
        u, v, w = a - x, b - x, c - x
        lu, lv, lw = np.linalg.norm(u, axis=1), np.linalg.norm(v, axis=1), np.linalg.norm(w, axis=1)
        det = np.einsum("ij,ij->i", u, np.cross(v, w))
        den = (lu * lv * lw + np.einsum("ij,ij->i", u, v) * lw + np.einsum("ij,ij->i", v, w) * lu
               + np.einsum("ij,ij->i", w, u) * lv)
        out[k] = np.arctan2(det, den).sum() / (2 * np.pi)
    return out


class Through:
    def __init__(self, B, parts):
        self.B, self.parts = B, parts
        body = {o.name for o in B.meshes}
        self.kit = []
        for o in bpy.context.scene.objects:
            # The studio's floor plane is not equipment: the floor has its own rule.
            if o.type != "MESH" or o.name in body or o.name == "floor" or o.hide_render or not len(o.data.polygons):
                continue
            # The shape at its world size, in a frame that only turns and moves (boxes are unit cubes scaled).
            scl = np.array(o.matrix_world.decompose()[2][:])
            co = np.array([v.co[:] for v in o.data.vertices]) * scl
            o.data.calc_loop_triangles()
            tris = np.array([t.vertices[:] for t in o.data.loop_triangles])
            tree = BVHTree.FromPolygons(co.tolist(), tris.tolist())
            self.kit.append({"o": o, "tree": tree, "lo": co.min(0), "hi": co.max(0), "mid": Vector(co.mean(0)),
                             "pts": _samples(co, tris)})

    def _body(self):
        dg = bpy.context.evaluated_depsgraph_get()
        pts, cats, tris, hands, off = [], [], [], [], 0
        for o in self.B.meshes:
            e = o.evaluated_get(dg)
            m = e.to_mesh()
            m.calc_loop_triangles()
            n = len(m.vertices)
            co = np.empty(n * 3)
            m.vertices.foreach_get("co", co)
            vid = np.empty(n, dtype=np.int32)
            m.attributes["vid"].data.foreach_get("value", vid)
            t = np.empty(len(m.loop_triangles) * 3, dtype=np.int32)
            m.loop_triangles.foreach_get("vertices", t)
            mw = np.array(e.matrix_world)
            pts.append(co.reshape(n, 3) @ mw[:3, :3].T + mw[:3, 3])
            cats.append(self.parts[o.name][vid])
            tris.append(t.reshape(-1, 3) + off)
            hands.append(np.full(len(t) // 3, o.name.endswith(".hands")))
            off += n
            e.to_mesh_clear()
        return np.concatenate(pts), np.concatenate(cats), np.concatenate(tris), np.concatenate(hands)

    def measure(self):
        """{"arms_cm", "arms_where", "kit_cm", "kit_where"}: the deepest of each kind in this frame."""
        pts, cats, tris, hands = self._body()
        tcat = cats[tris[:, 0]]
        same = (cats[tris[:, 1]] == tcat) & (cats[tris[:, 2]] == tcat)
        plist = pts.tolist()

        def surface(mask):
            idx = np.nonzero(mask)[0]
            t = tris[idx]
            return {"tree": BVHTree.FromPolygons(plist, t.tolist()), "idx": idx, "a": pts[t[:, 0]], "b": pts[t[:, 1]],
                    "c": pts[t[:, 2]]}

        def behind(surf, points):
            """(depth, point, nearest triangle) for the points behind the nearest face of surf, deepest first."""
            out = []
            for q in points:
                loc, nor, i, dist = surf["tree"].find_nearest(q, REACH)
                if loc is not None and dist > 1e-6 and (Vector(q) - loc).dot(nor) < 0:
                    out.append((dist, q, surf["idx"][i]))
            out.sort(key=lambda r: -r[0])
            return out[:MOST]

        def inside(surf, cands, pick=None):
            """The deepest candidate the surface winds round, as (depth, triangle), or (0, None)."""
            if not cands:
                return 0.0, None
            a, b, c = (surf[k] if pick is None else surf[k][pick] for k in "abc")
            for k in range(0, len(cands), 8):  # deepest first, a few at a time: the first one inside settles it
                w = winding(np.array([r[1] for r in cands[k:k + 8]]), a, b, c)
                for r, wn in zip(cands[k:k + 8], w):
                    if wn > 0.5:
                        return r[0], r[2]
            return 0.0, None

        out = {"arms_cm": 0.0, "arms_where": "none", "kit_cm": 0.0, "kit_where": "none"}
        # Hands and arms into the trunk, head, legs or feet.
        target = surface(same & np.isin(tcat, TARGETS) & ~hands)
        for mover, into in MOVERS.items():
            pick = None if into == TARGETS else np.isin(tcat[target["idx"]], into)
            cands = [r for r in behind(target, pts[cats == mover].tolist()) if tcat[r[2]] in into]
            d, i = inside(target, cands, pick)
            if d * 100 > out["arms_cm"]:
                out["arms_cm"], out["arms_where"] = d * 100, f"{mover} in {tcat[i]}"
        # Equipment into the body, and the body into equipment. The hands are left out: they hold it.
        skin = surface(~hands & (tcat != "hand"))
        nothand = cats != "hand"
        lo, hi = pts[nothand].min(0) - 0.02, pts[nothand].max(0) + 0.02
        for k in self.kit:
            _, rot, _ = k["o"].matrix_world.decompose()
            R, org = np.array(rot.to_matrix()), np.array(k["o"].matrix_world.translation[:])
            w = k["pts"] @ R.T + org
            near = np.all((w > lo) & (w < hi), axis=1)
            d, i = inside(skin, behind(skin, w[near].tolist()))
            if d * 100 > out["kit_cm"]:
                out["kit_cm"], out["kit_where"] = d * 100, f"{k['o'].name} in {tcat[i]}"
            local = (pts - org) @ R
            hit = np.nonzero(nothand & np.all((local > k["lo"]) & (local < k["hi"]), axis=1))[0]
            for vi in hit.tolist():
                q = Vector(local[vi])
                loc, nor, _, dist = k["tree"].find_nearest(q)
                if loc is None or dist < 1e-6:
                    continue
                if nor.dot(loc - k["mid"]) < 0:
                    nor = -nor
                if (q - loc).dot(nor) < 0 and dist * 100 > out["kit_cm"]:
                    out["kit_cm"], out["kit_where"] = dist * 100, f"{cats[vi]} in {k['o'].name}"
        return out


def scan(B, parts, step=1):
    """Every frame of the scene as it is keyed now: a list of measure() results."""
    sc = bpy.context.scene
    t = Through(B, parts)
    out = []
    for f in range(sc.frame_start, sc.frame_end + 2, step):
        sc.frame_set(f)
        out.append(t.measure())
    return out
