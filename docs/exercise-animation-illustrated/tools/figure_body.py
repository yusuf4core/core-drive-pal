"""The muscle-map figures' bodies (redesign, December 2026): one clean mesh per body with real hands, from MakeHuman's
CC0 base mesh and targets, on the pipeline's 53-bone rig plus the twist and scapula bones.

    blender -b --factory-startup -P tools/figure_body.py -- <male|female> <out .blend>

What it makes, and why it is not the Meshy body any more:
  <body>.rig    MakeHuman's game_engine skeleton (the names and rolls the solver expects), with twist and scapula bones
  <body>.body   skin and hands in one mesh, about 13,000 vertices in clean loops, MakeHuman's own weights shared out
                over the twist bones, "Preserve Volume" (dual quaternion) on the armature
  <body>.hair   the woman's bun only: the rest of the hair is painted on the head, as a muscle is on the body
  <body>.shoes  plain trainers, flat soles
The muscle regions are not here: tools/figure_regions.py paints them from the app's own muscle map.
"""
import importlib
import math
import os
import sys

import addon_utils
import bmesh
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree  # noqa: E402
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

PKG = next(m.__name__ for m in addon_utils.modules() if m.__name__.endswith(".mpfb"))
addon_utils.enable(PKG, default_set=True)
svc = lambda n: importlib.import_module(f"{PKG}.services.{n}")
Human = svc("humanservice").HumanService
Target = svc("targetservice").TargetService
DATA = svc("locationservice").LocationService.get_user_data()

BODIES = {
    # Lean and muscular, so the muscle regions sit on real forms. Not a bodybuilder.
    "male": {"macros": {"gender": 1.0, "age": 0.5, "muscle": 0.92, "weight": 0.48, "proportions": 0.9, "height": 0.55,
                        "cupsize": 0.35, "firmness": 0.8, "race": {"asian": .33, "caucasian": .34, "african": .33}},
             "detail": {"l-upperarm-shoulder-muscle-incr": 0.5, "r-upperarm-shoulder-muscle-incr": 0.5,
                        "l-upperarm-muscle-incr": 0.35, "r-upperarm-muscle-incr": 0.35,
                        "l-lowerarm-muscle-incr": 0.3, "r-lowerarm-muscle-incr": 0.3,
                        "l-lowerleg-muscle-incr": 0.4, "r-lowerleg-muscle-incr": 0.4,
                        "buttocks-volume-incr": 0.2, "measure-shoulder-dist-incr": 0.35, "torso-vshape-incr": 0.35,
                        "torso-muscle-pectoral-incr": 0.35, "hip-scale-horiz-decr": 0.3, "measure-neck-circ-incr": 0.3,
                        "nipple-size-decr": 1.0, "nipple-point-decr": 1.0}},
    "female": {"macros": {"gender": 0.0, "age": 0.5, "muscle": 0.68, "weight": 0.47, "proportions": 0.9, "height": 0.52,
                          "cupsize": 0.60, "firmness": 0.9, "race": {"asian": .33, "caucasian": .34, "african": .33}},
               "detail": {"measure-shoulder-dist-decr": 0.6, "hip-scale-horiz-incr": 0.12, "measure-hips-circ-incr": 0.0,
                          "measure-waist-circ-decr": 0.25, "torso-vshape-decr": 0.3, "measure-neck-circ-decr": 0.3,
                          "l-lowerleg-muscle-incr": 0.25, "r-lowerleg-muscle-incr": 0.25,
                          "buttocks-volume-incr": 0.05, "nipple-size-decr": 1.0, "nipple-point-decr": 1.0}},
}
SHOES = "clothes/shoes06/shoes06.mhclo"
SHOE_TOP = 0.118   # m above the sole


def activate(o):
    for x in bpy.context.view_layer.objects:
        x.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)


def world(o):
    co = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", co)
    mw = np.array(o.matrix_world)
    return co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]


def group_mask(o, name, least=0.5):
    vg = o.vertex_groups.get(name)
    out = np.zeros(len(o.data.vertices), bool)
    if vg is None:
        return out
    for v in o.data.vertices:
        for g in v.groups:
            if g.group == vg.index and g.weight > least:
                out[v.index] = True
    return out


def delete(o, mask):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if mask[v.index]], context="VERTS")
    bm.to_mesh(o.data)
    bm.free()


def target_path(name):
    root = os.path.join(os.path.dirname(sys.modules[PKG].__file__), "data", "targets")
    for d, _, fs in os.walk(root):
        for f in fs:
            if f.startswith(name + ".target"):
                return os.path.join(d, f)
    raise FileNotFoundError(name)


def simple_head(name, body, rig):
    """The head as plain as the rest of the map: one smooth form, with the nose, chin and ears only suggested. No eyes,
    mouth or nostrils. Short hair is a few millimetres of the head itself, easing in from the hairline, so there is no
    edge to read as a cap; tools/figure_regions.py paints it (figure_head.py holds the hairline for both)."""
    import figure_head
    hb = body.matrix_world.inverted() @ rig.matrix_world @ rig.data.bones["head"].head_local
    co = np.array([v.co[:] for v in body.data.vertices])
    H = co[:, 2].max() - hb.z
    centre = Vector((0, float(np.median(co[co[:, 2] > hb.z + 0.4 * H][:, 1])), hb.z + 0.45 * H))
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.normal_update()
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromBMesh(bm)
    inside = []
    for v in bm.verts:       # the mouth, the eye sockets and the nostrils: skin that cannot see out
        if v.co.z < hb.z - 0.05 or abs(v.co.x) > 0.055 or v.co.y > centre.y:
            continue
        out = (v.co - centre).normalized()
        seen = 0
        for dx in (-0.5, 0, 0.5):
            for dz in (-0.5, 0, 0.5):
                d = (out + Vector((dx, 0, dz))).normalized()
                seen += tree.ray_cast(v.co + d * 0.0012, d, 0.3)[0] is None
        if seen <= 3:
            inside.append(v)
    bmesh.ops.delete(bm, geom=list(inside), context="VERTS")
    uv = bm.loops.layers.uv.active
    rim = [e for e in bm.edges if len(e.link_faces) == 1 and all(v.co.z > hb.z - 0.06 for v in e.verts)]
    new = bmesh.ops.holes_fill(bm, edges=rim, sides=0)["faces"]
    new = bmesh.ops.triangulate(bm, faces=new)["faces"]
    for f in new:
        f.smooth = True
        for l in f.loops:
            o_ = next((q for q in l.vert.link_loops if q.face not in new), None)
            if o_:
                l[uv].uv = o_[uv].uv
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    P = np.array([v.co[:] for v in bm.verts])
    half = np.quantile(np.abs(P[P[:, 2] > hb.z + 0.6 * H][:, 0]), 0.98)
    front = np.clip((centre.y - 0.02 - P[:, 1]) / 0.02, 0, 1)      # in front down to the lip, behind to the skull's base
    w = np.clip((P[:, 2] - (hb.z + 0.02 - (0.095 if name == "male" else 0.078) * front)) / 0.03, 0, 1)
    w *= 1 - np.clip((np.abs(P[:, 0]) - half * 1.02) / 0.006, 0, 1) * (np.abs(P[:, 2] - centre.z) < 0.06)   # ears
    E = np.array([[e.verts[0].index, e.verts[1].index] for e in bm.edges])
    deg = np.bincount(E.ravel(), minlength=len(P)).astype(float)
    # The head's own size in every direction from its middle, eased over: each point is slid along that smooth form and
    # evened out among its neighbours, so the folds of lips and lids open flat.
    c = np.array(centre)
    nt, nf = 90, 180
    R = np.zeros((nt, nf))
    th, ph = (np.arange(nt) + 0.5) / nt * np.pi, np.arange(nf) / nf * 2 * np.pi
    bm.normal_update()
    tree = BVHTree.FromBMesh(bm)
    for i in range(nt):
        for j in range(nf):
            d = Vector((math.sin(th[i]) * math.sin(ph[j]), -math.sin(th[i]) * math.cos(ph[j]), math.cos(th[i])))
            hit = tree.ray_cast(centre + d * 0.4, -d, 0.4)[0]
            R[i, j] = (hit - centre).length if hit else 0.09
    side = np.abs(np.sin(ph)) > 0.75          # the ears are not part of the skull: taken off its sides
    low = R.copy()
    for op in (np.minimum, np.maximum):
        for _ in range(9):
            low = op.reduce([low] + [np.roll(low, k, 1) for k in (-1, 1)] + [np.roll(np.pad(low, ((1, 1), (0, 0)), mode="edge"), k, 0)[1:-1] for k in (-1, 1)])
    R = np.where(side[None, :] & (np.abs(np.degrees(th) - 95) < 45)[:, None], low, R)
    for _ in range(9):
        R = (R + np.roll(R, 1, 1) + np.roll(R, -1, 1)) / 3
        q = np.pad(R, ((1, 1), (0, 0)), mode="edge")
        R = (q[:-2] + q[1:-1] + q[2:]) / 3
    def on(P):
        q = P - c
        r = np.linalg.norm(q, axis=1)
        a = np.clip(np.arccos(np.clip(q[:, 2] / r, -1, 1)) / np.pi * nt - 0.5, 0, nt - 1.001)
        f = (np.arctan2(q[:, 0], -q[:, 1]) / (2 * np.pi) * nf) % nf
        i, j = a.astype(int), f.astype(int) % nf
        x, y = a - i, f - f.astype(int)
        k = (j + 1) % nf
        rr = R[i, j] * (1 - x) * (1 - y) + R[i + 1, j] * x * (1 - y) + R[i, k] * (1 - x) * y + R[i + 1, k] * x * y
        return c + q / r[:, None] * rr[:, None]
    for _ in range(90):
        A = np.zeros_like(P)
        np.add.at(A, E[:, 0], P[E[:, 1]])
        np.add.at(A, E[:, 1], P[E[:, 0]])
        Q = P + (0.6 * w)[:, None] * (A / np.maximum(deg, 1)[:, None] - P)
        P = P + w[:, None] * (on(Q) - P)
    for v, q in zip(bm.verts, P):
        v.co = q
    bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if w[v.index] > 0.99 and v.co.y < centre.y and abs(v.co.x) < 0.06], dist=0.0016)
    bm.normal_update()
    bm.verts.index_update()
    P, w = np.array([v.co[:] for v in bm.verts]), np.array([float(v.co.z > hb.z - 0.03) for v in bm.verts])
    grow = figure_head.depth(P, name, np.array(hb), w)
    for v, g in zip(bm.verts, grow):
        v.co += v.normal * float(g)
    bm.to_mesh(body.data)
    bm.free()
    print("FIGURE head", len(inside), "inner points out,", len(new), "faces closed")


def plain_chest(o, rig, body_male):
    """The front of the chest as one plain rounded form: the map marks no nipples, and two cones came to points in every
    bent-over view. The chest's depth is read on a grid from in front, blurred, and the skin laid on it."""
    sh = rig.data.bones["upperarm_l"].head_local
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for sx in (1, -1):         # the small dense ring of the nipple becomes one point of the plain skin
        near = [v for v in bm.verts if 0.04 < v.co.x * sx < sh.x and sh.z - 0.28 < v.co.z < sh.z and v.co.y < sh.y]
        # its tightest spot: the point with most neighbours within 5 mm
        tip = max(near, key=lambda v: sum((u.co - v.co).length < 0.005 for u in near)).co.copy()
        ring = [v for v in near if (v.co - tip).length < 0.009]
        print("FIGURE nipple ring", len(ring), "points to one at", [round(q, 3) for q in tip])
        bmesh.ops.pointmerge(bm, verts=ring, merge_co=sum((v.co for v in ring), Vector()) / len(ring))
    bm.to_mesh(o.data)
    tree = BVHTree.FromBMesh(bm)
    step, X, Z = 0.004, sh.x * 1.25, (sh.z - 0.36, sh.z + 0.12)
    xs, zs = np.arange(-X, X, step), np.arange(*Z, step)
    D = np.full((len(zs), len(xs)), np.nan)
    for i, z in enumerate(zs):
        for j, x in enumerate(xs):
            hit = tree.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)), 2.0)[0]
            D[i, j] = hit.y if hit else np.nan
    bm.free()
    D = np.where(np.isnan(D) | (D > sh.y + 0.04), sh.y + 0.04, D)
    k = np.exp(-0.5 * (np.arange(-30, 31) * step / (0.022 if body_male else 0.030)) ** 2)
    k /= k.sum()
    B = D
    for ax in (0, 1):
        B = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 30, mode="edge"), k, "valid"), ax, B)
    if not body_male:      # a wide blur rounds her chest off with no corner at the top; then it is brought back to its depth
        B = sh.y + (B - sh.y) * (sh.y - D.min()) / (sh.y - B.min())
    co = np.array([v.co[:] for v in o.data.vertices])
    fx, fz = (co[:, 0] + X) / step, (co[:, 2] - Z[0]) / step
    j, i = np.clip(fx.astype(int), 0, len(xs) - 2), np.clip(fz.astype(int), 0, len(zs) - 2)
    u, v = np.clip(fx - j, 0, 1), np.clip(fz - i, 0, 1)
    at = lambda M: (M[i, j] * (1 - u) + M[i, j + 1] * u) * (1 - v) + (M[i + 1, j] * (1 - u) + M[i + 1, j + 1] * u) * v
    ease = lambda q, lo, hi: np.clip((q - lo) / (hi - lo), 0, 1)
    w = (ease(co[:, 2], sh.z - 0.31, sh.z - 0.25) * (1 - ease(co[:, 2], sh.z - (0.06 if body_male else 0.0), sh.z + (0.0 if body_male else 0.06)))
         * (1 - ease(np.abs(co[:, 0]), sh.x * (0.8 if body_male else 0.65), sh.x * 1.05)) * (1 - ease(co[:, 1], sh.y - 0.04, sh.y)))
    # Skin seen from in front goes to the rounded form. Skin turned away from that view (the sides, the fold underneath)
    # is carried along by its neighbours, so nothing tears between what moves and what does not.
    seen = np.abs(co[:, 1] - at(D)) < 0.006
    move = np.where(seen, w * (at(B) - co[:, 1]), 0.0)
    E = np.array([e.vertices[:] for e in o.data.edges])
    deg = np.maximum(np.bincount(E.ravel(), minlength=len(co)), 1)
    free = (w > 0) & ~seen
    for _ in range(400):
        A = np.bincount(E[:, 0], move[E[:, 1]], len(co)) + np.bincount(E[:, 1], move[E[:, 0]], len(co))
        move[free] = (A / deg)[free]
    co[:, 1] += move
    # The side of her chest, between the two, evened out over distance.
    if not body_male:
        soft = free.astype(float)
        for _ in range(6):
            soft = np.maximum(soft, 0.8 * (np.bincount(E[:, 0], soft[E[:, 1]], len(co)) + np.bincount(E[:, 1], soft[E[:, 0]], len(co))) / deg)
        soft *= np.clip(w * 3, 0, 1)
        for _ in range(60):
            near = 1 / np.maximum(np.linalg.norm(co[E[:, 0]] - co[E[:, 1]], axis=1), 1e-4)
            tot = np.bincount(E[:, 0], near, len(co)) + np.bincount(E[:, 1], near, len(co))
            A = np.stack([np.bincount(E[:, 0], near * co[E[:, 1], a], len(co)) + np.bincount(E[:, 1], near * co[E[:, 0], a], len(co))
                          for a in range(3)], 1)
            co += (0.5 * soft)[:, None] * (A / tot[:, None] - co)
    o.data.vertices.foreach_set("co", co.ravel())


def bun(name, body, rig):
    """The woman's hair: a neat low-profile bun set into the back of the crown, above where a bench meets the head."""
    h = rig.matrix_world @ rig.data.bones["head"].head_local
    co = world(body)
    head = co[co[:, 2] > h.z + 0.03]
    H = head[:, 2].max() - h.z
    up, back = math.sin(math.radians(BUN[0])), math.cos(math.radians(BUN[0]))
    mid = Vector((0, (head[:, 1].min() + head[:, 1].max()) / 2, h.z + 0.55 * H))
    d = Vector((0, back, up))
    q = head[np.abs(head[:, 0]) < 0.02] - np.array(mid)
    r = float((q @ np.array(d)).max())
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=BUN[1], location=(0, 0, 0))
    b = bpy.context.object
    b.data.transform(Matrix.Diagonal((1.0, 1.0, BUN[2], 1)))
    b.data.transform(Matrix.Translation(mid + d * (r + BUN[1] * BUN[2] * 0.45)) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4())
    b.name = f"{name}.hair"
    b.vertex_groups.new(name="head").add(range(len(b.data.vertices)), 1.0, "REPLACE")
    m = b.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    b.parent = rig
    for p in b.data.polygons:
        p.use_smooth = True
    return b


BUN = (44.0, 0.035, 0.80)     # degrees above the horizontal, radius (m), flattened to this share


def square_hands(rig):
    """The hand bone laid along the middle knuckle with its x along the knuckle row and its z out of the palm. The
    solver puts a bar along the hand's x; as MakeHuman ships it the bone is rolled 39 degrees off the knuckles, so
    a bar crossed the palm askew and only the fingertips reached it."""
    activate(rig)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    for s in "lr":
        h = eb[f"hand_{s}"]
        K = {f: eb[f"{f}_01_{s}"].head.copy() for f in ("index", "middle", "ring", "pinky")}
        L = h.length
        y = (K["middle"] - h.head).normalized()
        row = K["pinky"] - K["index"]
        row = (row - y * row.dot(y)).normalized()
        z = row.cross(y)
        curl = eb[f"middle_03_{s}"].tail - eb[f"middle_01_{s}"].head
        if z.dot(curl) < 0:   # out of the palm: the side the fingers curl to
            z = -z
        h.tail = h.head + y * L
        h.align_roll(z)
    bpy.ops.object.mode_set(mode="OBJECT")


def rigid_shoes(o, rig):
    """A slim trainer that moves with the foot and bends only at the ball, over a few centimetres, on a flat sole. The
    asset's own weights bent it all along its length, and on the toes it curled up like a club."""
    co = np.array([v.co[:] for v in o.data.vertices])
    for s in "lr":
        ball = np.array(rig.data.bones[f"ball_{s}"].head_local[:])
        ank = np.array(rig.data.bones[f"foot_{s}"].head_local[:])
        fwd = (ball - ank) * [1, 1, 0]
        fwd /= np.linalg.norm(fwd)
        mine = (co[:, 0] > 0) == (s == "l")
        side = np.array([fwd[1], -fwd[0], 0])
        a = (co - ball) @ fwd
        c = float(np.median(((co - ball) @ side)[mine]))
        # Slimmer: the toe box lower, the sides in.
        t = np.clip((a + 0.09) / 0.09, 0, 1)
        z = co[:, 2]
        co[mine, 2] = np.where(z > 0.026, 0.026 + (z - 0.026) * (1 - 0.28 * t), z)[mine]
        co[mine] -= (np.outer(((co - ball) @ side - c) * 0.10, side))[mine]
        bend = np.clip((a + 0.004) / 0.030 + 0.5, 0, 1)
        bend = bend * bend * (3 - 2 * bend)
        for v in o.data.vertices:
            if not mine[v.index]:
                continue
            v.co = co[v.index]
            for g in list(v.groups):
                o.vertex_groups[g.group].remove([v.index])
            for n, w in ((f"foot_{s}", 1 - bend[v.index]), (f"ball_{s}", bend[v.index])):
                if w > 1e-3:
                    (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([v.index], float(w), "REPLACE")
    z = world(o)[:, 2]
    for v in o.data.vertices:
        if v.co.z < 0.026:
            t = v.co.z / 0.026
            v.co.z = 0.026 * max(0.0, (t - 0.75) / 0.25)
    bm = bmesh.new()      # a level line round the shoe for the sole (tools/flat_stills.py colours below it)
    bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0.020), plane_no=(0, 0, 1))
    bm.to_mesh(o.data)
    bm.free()
    print("FIGURE soles flat, from", round(float(z.min()), 4))


FOREARM = {"female": 0.148}   # elbow to wrist as a share of her height. MakeHuman's came out at 0.134, against 0.146 in
                              # the usual tables (Drillis and Contini, in Winter) and 0.152 on the man.


def long_forearms(name, body, rig):
    """Her forearms brought to a normal length: the skin between elbow and wrist is spread along the bone, the hand
    moves out whole."""
    if name not in FOREARM:
        return
    H = world(body)[:, 2].max()
    names = {g.index: g.name for g in body.vertex_groups}
    for s in "lr":
        b = rig.data.bones
        a, w = b[f"lowerarm_{s}"].head_local.copy(), b[f"hand_{s}"].head_local.copy()
        L, d = (w - a).length, (w - a).normalized()
        extra = FOREARM[name] * H - L
        part = ("lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky")
        for v in body.data.vertices:
            m = sum(g.weight for g in v.groups if names[g.group].endswith(f"_{s}") and names[g.group].startswith(part))
            if m > 0:
                v.co += d * extra * min(1.0, max(0.0, (v.co - a).dot(d) / L)) * min(1.0, m * 2)
        activate(rig)
        bpy.ops.object.mode_set(mode="EDIT")
        eb = rig.data.edit_bones
        old = [(e, e.head.copy(), e.tail.copy()) for e in eb if e.name.endswith(f"_{s}")]
        for e, h, t in old:
            if e.name.startswith(part[1:]):
                e.head, e.tail = h + d * extra, t + d * extra
        eb[f"lowerarm_{s}"].tail = eb[f"lowerarm_{s}"].head + (eb[f"lowerarm_{s}"].tail - eb[f"lowerarm_{s}"].head) * (1 + extra / L)
        bpy.ops.object.mode_set(mode="OBJECT")
        print("FIGURE forearm", s, "%.1f cm to %.1f cm" % (L * 100, (L + extra) * 100))


def main():
    name, out = sys.argv[sys.argv.index("--") + 1:][:2]
    spec = BODIES[name]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    body = Human.create_human(macro_detail_dict=spec["macros"])
    for t, w in spec["detail"].items():
        Target.load_target(body, target_path(t), weight=w)
    rig = Human.add_builtin_rig(body, "game_engine")
    rig.name, body.name = f"{name}.rig", f"{name}.body"
    before = set(bpy.data.objects)
    Human.add_mhclo_asset(os.path.join(DATA, SHOES), body, asset_type="Clothes", subdiv_levels=0,
                          material_type="MAKESKIN")
    shoes = next(o for o in bpy.data.objects if o not in before and o.type == "MESH")
    shoes.name = f"{name}.shoes"
    for o in (body, shoes):
        activate(o)
        if o.data.shape_keys:
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
        for m in list(o.modifiers):
            if m.type != "ARMATURE":
                o.modifiers.remove(m)
    # Low trainers: the asset's crew sock is cut off just above the ankle bone, and the shin shows again.
    floor = world(shoes)[:, 2].min()
    bm = bmesh.new()      # cut on a level line, not along the faces, which left a ragged collar
    bm.from_mesh(shoes.data)
    inv = shoes.matrix_world.inverted()
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=inv @ Vector((0, 0, floor + SHOE_TOP)),
                           plane_no=(shoes.matrix_world.to_3x3().transposed() @ Vector((0, 0, 1))).normalized(), clear_outer=True)
    bm.to_mesh(shoes.data)
    bm.free()
    hidden = group_mask(body, "Delete.shoes06", 0.1) & (world(body)[:, 2] < floor + SHOE_TOP - 0.02)
    print("FIGURE hidden under shoes", int(hidden.sum()))
    delete(body, ~group_mask(body, "body") | hidden)
    bones = {b.name for b in rig.data.bones}
    for o in (body, shoes):
        for g in list(o.vertex_groups):
            if g.name not in bones:
                o.vertex_groups.remove(g)
        o.parent = rig
        for p in o.data.polygons:
            p.use_smooth = True
        o.data.materials.clear()
    simple_head(name, body, rig)
    cap = [bun(name, body, rig)] if name == "female" else []
    # Feet on the floor.
    dz = min(world(o)[:, 2].min() for o in (body, shoes))
    rig.location.z -= dz
    bpy.context.view_layer.update()
    activate(rig)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.view_layer.update()
    for o in (body, shoes, *cap):
        activate(o)
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.parent = rig
    long_forearms(name, body, rig)
    plain_chest(body, rig, name == "male")
    square_hands(rig)
    rigid_shoes(shoes, rig)
    import meshy_rig
    meshy_rig.add_bones(rig)
    meshy_rig.reweigh(rig)
    for o in (body, shoes, *cap):
        m = next(m for m in o.modifiers if m.type == "ARMATURE")
        m.use_deform_preserve_volume = True
    import figure_joints
    figure_joints.add(rig, body)
    import figure_grip
    hands = figure_grip.measure(rig, body)
    print("FIGURE hands", {s: {k: round(v * 1000, 1) for k, v in hands[s].items() if "_back" not in k} for s in "l"})
    body["figure"] = 1   # tools/flat_stills.py draws the app's muscle map on this body
    print("FIGURE", name, {o.name: (len(o.data.vertices), [round(x, 3) for x in (world(o).min(0)[2], world(o).max(0)[2])])
                           for o in (body, shoes, *cap)})
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out)


main()
