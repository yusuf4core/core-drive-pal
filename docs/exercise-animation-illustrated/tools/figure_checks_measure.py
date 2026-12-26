"""Every frame of one built clip: do the joints keep their shape, and do the hands hold what they hold?
Runs inside Blender on a built clip:  blender -b <clip>.blend -P tools/figure_checks_measure.py -- <out.json>

Joints (shoulder, elbow, hip, knee, both sides), from the skin as posed against the skin at rest:
  volume   the skin round the joint seen as a cone from the joint's centre (each half of a hinge keeps its cone's
           volume exactly when it turns, so 1.0 is no loss), as a share of the volume at rest
  narrow   the thinnest ring of skin round the limb near the joint, against the same ring at rest (a twisted or
           pinched limb narrows here)
  stretch  the 99th percentile of how much a skin triangle's area grew, and the 1st of how much it shrank
  cross    how deep one half of the limb pushes through the other half's skin (cm)
Hands on a handle: gaps (cm) from the palm, each finger and the thumb to the handle's surface, how far round the
handle the fingers and the thumb reach, the wrist's bend, and the distance between the hands.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
FINGERS = ("index", "middle", "ring", "pinky")
JOINTS = {"shoulder": ("upperarm", 0.13), "elbow": ("lowerarm", 0.10), "hip": ("thigh", 0.15), "knee": ("calf", 0.13)}
HANDLES = ("bar", "db_", "dumbbell", "latbar", "handle", "ez", "rope", "barbell", "trap_handle", "pullup_bar",
           "vh_grip", "band", "hack_handle", "abd_handle")
NOT_HANDLES = ("plate", "head", "collar", "rope_stop", "rope_clip", "band_sole", "db_l_head", "db_r_head", "db_head")
CUPPED = ("goblet-squat", "db-pullover")   # the palms hold the dumbbell's end, not its handle: every part of it counts


def tris_of(o):
    o.data.calc_loop_triangles()
    t = np.empty(len(o.data.loop_triangles) * 3, dtype=np.int32)
    o.data.loop_triangles.foreach_get("vertices", t)
    return t.reshape(-1, 3)


def main():
    out = sys.argv[sys.argv.index("--") + 1]
    sc = bpy.context.scene
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    name = rig.name.split(".")[0]
    body = bpy.data.objects[f"{name}.body"]
    for m in body.modifiers:
        if m.type == "SUBSURF":
            m.show_viewport = False
    b = rig.data.bones
    rest = np.array([v.co[:] for v in body.data.vertices])
    tri = tris_of(body)
    names = {g.index: g.name for g in body.vertex_groups}
    W = {}
    for v in body.data.vertices:
        for g in v.groups:
            if g.weight > 0.01:
                W.setdefault(names[g.group], np.zeros(len(rest)))[v.index] = g.weight
    zero = np.zeros(len(rest))

    def group(*starts, side):
        w = zero.copy()
        for n, x in W.items():
            if n.endswith(f"_{side}") and n.startswith(starts):
                w = w + x
        return w

    def sidew(side):
        return sum((x for n, x in W.items() if n.endswith(f"_{side}")), zero.copy())

    PART = {"upperarm": ("upperarm",), "lowerarm": ("lowerarm",), "thigh": ("thigh",), "calf": ("calf",)}
    J = {}
    for j, (bone, rad) in JOINTS.items():
        for s in "lr":
            B = b[f"{bone}_{s}"]
            c = np.array(B.head_local[:])
            reach = {"shoulder": ("clavicle", "scapula", "upperarm"), "elbow": ("upperarm", "lowerarm"),
                     "hip": ("thigh",), "knee": ("thigh", "calf")}[j]
            w = group(*reach, side=s)
            if j in ("shoulder", "hip"):   # the trunk's skin next to the joint belongs to it too
                w = w + sum((W.get(n, zero) for n in ("spine_01", "spine_02", "spine_03", "pelvis")), zero)
            near = (np.linalg.norm(rest - c, axis=1) < rad) & (w > 0.5)
            T = tri[near[tri].all(1)]
            down = group(*PART[bone], side=s) > 0.5
            d = {"bone": f"{bone}_{s}", "T": T, "rest": rest[T], "c0": c,
                 "far": tri[(down & near)[tri].all(1)],
                 "up": tri[((~down) & near)[tri].all(1)]}
            d["down_v"] = np.nonzero(down & near)[0]
            # Triangles on the open edge of the cut-out patch: nothing is "behind" those.
            es = {}
            for t in d["up"]:
                for a_, b_ in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                    es[(min(a_, b_), max(a_, b_))] = es.get((min(a_, b_), max(a_, b_)), 0) + 1
            edge = {x for e_, k_ in es.items() if k_ == 1 for x in e_}
            d["rim"] = [any(x in edge for x in t) for t in d["up"].tolist()]
            # Rings of skin across the limb: on the lower half just past the joint, on the upper half just before it.
            rings = []
            if j in ("elbow", "knee"):
                up = {"elbow": "upperarm", "knee": "thigh"}[j]
                for bn, lo, hi in ((f"{up}_{s}", 0.60, 0.96), (B.name, 0.06, 0.45)):
                    Q = b[bn]
                    h, t = np.array(Q.head_local[:]), np.array(B.head_local[:] if bn != B.name else {
                        "elbow": b[f"hand_{s}"], "knee": b[f"foot_{s}"]}[j].head_local[:])
                    ax = t - h
                    L = np.linalg.norm(ax)
                    ax = ax / L
                    mine = group(*PART[bn[:-2]], side=s) > 0.5
                    u = (rest - h) @ ax / L
                    for x in np.arange(lo, hi, 0.06):
                        sel = np.nonzero(mine & (np.abs(u - x) < 0.035))[0]
                        if len(sel) > 11:
                            rings.append((bn, sel))
            d["rings"] = rings
            J[f"{j}_{s}"] = d

    def cone(P, c):
        a, bb, cc = P[:, 0] - c, P[:, 1] - c, P[:, 2] - c
        return float(np.einsum("ij,ij->i", a, np.cross(bb, cc)).sum() / 6)

    def area(P):
        return np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2

    def girth(Q):
        """Radius of the ring's thinnest direction: the smaller spread of its two across-the-limb axes."""
        q = Q - Q.mean(0)
        s = np.linalg.svd(q, compute_uv=False) / math.sqrt(len(q))
        return float(np.sqrt(max(s[0] * s[1], 1e-12)))

    for d in J.values():
        d["v0"] = cone(d["rest"], d["c0"])
        d["a0"] = area(d["rest"])
        d["g0"] = [girth(rest[r]) for _, r in d["rings"]]

    # The hands: pads of the palm and each digit, on the side that faces the handle.
    held = []
    skin = {}
    own = [max(v.groups, key=lambda g: g.weight, default=None) for v in body.data.vertices]
    own = np.array([names[g.group] if g else "" for g in own])
    kit = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith(name) and o.name != "floor"
           and not o.hide_render and o.data.polygons]

    def top_name(o):
        n = [o.name]
        while o.parent:
            o = o.parent
            n.append(o.name)
        return n
    handles = [o for o in kit if any(x.startswith(HANDLES) for x in top_name(o)) and not o.name.startswith(NOT_HANDLES)]
    cupped = os.path.basename(out).startswith(CUPPED)
    if cupped:
        handles = [o for o in kit if any(x.startswith("db") for x in top_name(o))]
    trees = []
    for o in handles:
        scl = np.array(o.matrix_world.decompose()[2][:])
        co = np.array([v.co[:] for v in o.data.vertices]) * scl
        trees.append((o, BVHTree.FromPolygons(co.tolist(), tris_of(o).tolist())))
    for s in "lr":
        skin[s] = {"palm": np.nonzero(own == f"hand_{s}")[0]}
        for f in FINGERS + ("thumb",):
            for i in (1, 2, 3):
                skin[s][f"{f}{i}"] = np.nonzero(own == f"{f}_0{i}_{s}")[0]
    grips = json.loads(rig.get("figure_hands", "{}"))
    frames = []
    for f in range(sc.frame_start, sc.frame_end + 1):
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        e = body.evaluated_get(dg)
        me = e.to_mesh()
        co = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("co", co)
        mw = np.array(e.matrix_world)
        P = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
        e.to_mesh_clear()
        if len(P) != len(rest):
            raise SystemExit("the skin has a modifier that adds points: turn it off for this check")
        pl = P.tolist()
        rec = {"f": f, "joints": {}, "hands": {}}
        for k, d in J.items():
            c = np.array((rig.matrix_world @ rig.pose.bones[d["bone"]].head)[:])
            Q = P[d["T"]]
            ratio = area(Q) / d["a0"]
            r = {"volume": cone(Q, c) / d["v0"], "grew": float(np.percentile(ratio, 99)),
                 "shrank": float(np.percentile(ratio, 1))}
            if d["rings"]:
                r["narrow"] = min(girth(P[i]) / g for (_, i), g in zip(d["rings"], d["g0"]))
            # One half through the other's skin.
            deep = 0.0
            if len(d["up"]) and len(d["down_v"]):
                tr = BVHTree.FromPolygons(pl, d["up"].tolist())
                rim = d["rim"]
                for i in d["down_v"]:
                    loc, nor, fi, dist = tr.find_nearest(pl[i], 0.05)
                    if loc is not None and not rim[fi] and dist > deep and (Vector(pl[i]) - loc).dot(nor) < -0.6 * dist:
                        deep = dist
            r["cross_cm"] = deep * 100
            rec["joints"][k] = {a: round(float(x), 3) for a, x in r.items()}
        for s in "lr":
            hm = rig.matrix_world @ rig.pose.bones[f"hand_{s}"].matrix
            hc = hm @ Vector((0, rig.pose.bones[f"hand_{s}"].length * 0.9, 0.03))
            best = None
            for o, tr in trees:
                R = o.matrix_world.to_quaternion().to_matrix().to_4x4()
                R.translation = o.matrix_world.translation
                I = R.inverted()
                loc, nor, _, dist = tr.find_nearest(I @ hc, 0.12)
                if loc is not None and (best is None or dist < best[0]):
                    best = (dist, o, tr, I, R)
            if best is None:
                continue
            _, o, tr, I, R = best
            gap = {}
            touch = {}
            if cupped:       # the nearest part of the dumbbell to each part of the hand
                for part, ix in skin[s].items():
                    lo = 9.0
                    for o2, t2 in trees:
                        R2 = o2.matrix_world.to_quaternion().to_matrix().to_4x4()
                        R2.translation = o2.matrix_world.translation
                        I2 = R2.inverted()
                        for i in ix:
                            q = I2 @ Vector(pl[i])
                            loc, nor, _, dist = t2.find_nearest(q, 0.12)
                            if loc is not None:
                                # Beside a rim the nearest face can look away though the point is outside: inside is well behind it.
                                lo = min(lo, -dist if (q - loc).dot(nor) < -0.5 * dist else dist)
                    gap[part] = lo * 100
                rec["hands"][s] = {"on": "dumbbell", "gap": {k: round(v, 2) for k, v in gap.items()}}
                continue
            for part, ix in skin[s].items():
                lo, at = 9.0, None
                for i in ix:
                    q = I @ Vector(pl[i])
                    loc, nor, _, dist = tr.find_nearest(q, 0.12)
                    if loc is None:
                        continue
                    sd = -dist if (q - loc).dot(nor) < 0 else dist
                    if sd < lo:
                        lo, at = sd, i
                gap[part] = lo * 100
                touch[part] = at
            # Round the handle: the angle each digit reaches, about the handle's axis (the hand's x), from the palm.
            g = grips.get(s, {})
            hx = hm.to_3x3().col[0].normalized()
            r_h = None
            # The handle's centre line near the hand: halfway between the surface points either side of it.
            I3 = I.to_3x3()
            origin = hm @ Vector((0, g.get("along", 0.09), g.get("palm", 0.02) + 0.015))
            pn = hm.to_3x3().col[2].normalized()
            y_ = hm.to_3x3().col[1].normalized()
            for step in (0, 1, -1, 2, -2, 3, -3, 4, -4):      # a thin rope can lie a little up or down the hand from there
                o_ = origin + y_ * 0.007 * step
                a1 = tr.ray_cast(I @ (o_ - pn * 0.06), I3 @ pn, 0.12)
                a2 = tr.ray_cast(I @ (o_ + pn * 0.06), I3 @ -pn, 0.12)
                if a1[0] is not None and a2[0] is not None:
                    break
            if a1[0] is not None and a2[0] is not None:
                ctr = R @ ((a1[0] + a2[0]) / 2)
                yy = hm.to_3x3().col[1].normalized()
                ang = {}
                for fg in FINGERS + ("thumb",):
                    B = rig.pose.bones[f"{fg}_03_{s}"]
                    v = rig.matrix_world @ B.tail - ctr
                    v = v - hx * v.dot(hx)
                    # 0 at the palm, on through the fingertips' side (90), out opposite the palm (180), to the wrist's side.
                    a = math.degrees(math.atan2(v.dot(yy), -v.dot(pn)))
                    ang[fg] = (a if fg != "thumb" else -a) % 360
                rec["hands"].setdefault(s, {})["round"] = {k: round(v, 1) for k, v in ang.items()}
                rec["hands"][s]["centre"] = [round(x, 4) for x in ctr]
            fore = (rig.matrix_world @ rig.pose.bones[f"hand_{s}"].head - rig.matrix_world @ rig.pose.bones[f"lowerarm_{s}"].head).normalized()
            hy = hm.to_3x3().col[1].normalized()
            ext = math.degrees(math.asin(max(-1, min(1, fore.dot(pn)))))
            dev = math.degrees(math.asin(max(-1, min(1, fore.dot(hx)))))
            rec["hands"].setdefault(s, {}).update({
                "on": o.name, "gap": {k: round(v, 2) for k, v in gap.items()}, "wrist_bend": round(math.degrees(fore.angle(hy)), 1),
                "wrist_ext": round(ext, 1), "wrist_side": round(dev, 1)})
        w = [rig.matrix_world @ rig.pose.bones[f"upperarm_{s}"].head for s in "lr"]
        rec["shoulders"] = round((w[0] - w[1]).length, 4)
        frames.append(rec)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w") as fh:
        json.dump({"clip": os.path.basename(out)[:-5], "frames": frames}, fh)
    print("FIGCHECK", out, len(frames))


main()
