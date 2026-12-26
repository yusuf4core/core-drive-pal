"""Hands, feet and tints of one built clip, in the frames that become stills. Runs inside Blender:

    blender -b <clip>.blend -P tools/view_checks_measure.py -- <out.json> <frames json> <azimuth> <elevation>

hands     how much of each hand's skin the camera sees, as a share of what it would see with nothing else in the scene
          (so a hand turned away from the camera is not counted as hidden): in the published view and in internal ones
feet      every shoe that rests on equipment: the contact patch (skin within 1 cm of the support's top), the share of it
          that lies over the support, and how far the patch reaches onto the support from the nearest edge (cm)
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

VIEWS = {"front": (0, 5), "left side": (90, 5), "right side": (-90, 5), "rear": (180, 5), "above": (0, 80), "below": (0, -60),
         "front, high": (30, 35), "rear, high": (150, 35), "head end, high": (0, 45)}


def towards(az, el):
    a, e = math.radians(az), math.radians(el)
    return Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))


def main():
    out, frames, az, el = sys.argv[sys.argv.index("--") + 1:][:4]
    frames, sc = json.loads(frames), bpy.context.scene
    views = {"published": (float(az), float(el)), **VIEWS}
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    name = rig.name.split(".")[0]
    body = bpy.data.objects[f"{name}.body"]
    for o in bpy.data.objects:
        for m in getattr(o, "modifiers", []):
            if m.type == "SUBSURF":
                m.show_viewport = False
    names = {g.index: g.name for g in body.vertex_groups}
    n = len(body.data.vertices)
    main_bone = [""] * n
    for v in body.data.vertices:
        if v.groups:
            main_bone[v.index] = names[max(v.groups, key=lambda g: g.weight).group]
    main_bone = np.array(main_bone)
    dig = ("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")
    of = lambda starts, s: np.array([b.startswith(starts) and b.endswith("_" + s) for b in main_bone])
    hand = {s: of(dig, s) for s in "lr"}
    foot = {s: of(("foot_", "ball_"), s) for s in "lr"}
    res = {}
    for pos, f in frames.items():
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        geo = {}
        for o in sc.objects:
            if o.type != "MESH" or o.hide_render or o.name == "floor":
                continue
            ev = o.evaluated_get(dg)
            me = ev.to_mesh()
            me.calc_loop_triangles()
            co = np.empty(len(me.vertices) * 3)
            me.vertices.foreach_get("co", co)
            M = np.array(ev.matrix_world)
            co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
            t = np.empty(len(me.loop_triangles) * 3, np.int32)
            me.loop_triangles.foreach_get("vertices", t)
            geo[o.name] = (co, t.reshape(-1, 3))
            ev.to_mesh_clear()
        trees = {k: BVHTree.FromPolygons(co.tolist(), t.tolist()) for k, (co, t) in geo.items() if len(t)}
        co, tri = geo[body.name]
        n3 = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
        norm = np.zeros((len(co), 3))
        for k in range(3):
            np.add.at(norm, tri[:, k], n3)
        norm /= np.maximum(np.linalg.norm(norm, axis=1, keepdims=True), 1e-12)
        shoes = [k for k in geo if k.startswith(name + ".") and "shoe" in k.lower()]
        r = {"hands": {}, "feet": {}}
        for s in "lr":
            idx = np.nonzero(hand[s])[0]
            own = BVHTree.FromPolygons(co.tolist(), tri[hand[s][tri].all(1)].tolist())
            idx = idx[:: max(1, len(idx) // 250)]
            r["hands"][s] = {}
            for v, (a, e) in views.items():
                d = towards(a, e)
                could = seen = 0
                for i in idx:
                    if norm[i] @ np.array(d) < 0.1:
                        continue
                    q = Vector(co[i]) + Vector(norm[i]) * 0.002 + d * 0.002
                    if own.ray_cast(q, d, 10)[0] is not None:
                        continue
                    could += 1
                    seen += all(t.ray_cast(q, d, 10)[0] is None for t in trees.values())
                r["hands"][s][v] = round(seen / max(could, 1), 3)
        for s in "lr":
            pts = [co[foot[s]]]
            for k in shoes:
                c = geo[k][0]
                near = np.linalg.norm(c - co[foot[s]].mean(0), axis=1) < np.linalg.norm(c - co[foot["r" if s == "l" else "l"]].mean(0), axis=1)
                pts.append(c[near])
            q = np.concatenate(pts)
            for k, (kc, kt) in geo.items():
                if k.startswith(name + ".") or not k.startswith(("bench_pad", "step", "block", "box", "slider_", "foot_box", "push_box")):
                    continue
                top = kc[:, 2].max()
                face = kc[kc[:, 2] > top - 0.002]
                patch = q[np.abs(q[:, 2] - top) < 0.010]
                if not len(patch):
                    continue
                if k.startswith("slider_"):
                    cen, rad = (face.min(0) + face.max(0)) / 2, (face[:, 0].max() - face[:, 0].min()) / 2
                    inn = rad - np.hypot(patch[:, 0] - cen[0], patch[:, 1] - cen[1])
                else:
                    lo, hi = face.min(0), face.max(0)
                    inn = np.minimum.reduce([patch[:, 0] - lo[0], hi[0] - patch[:, 0], patch[:, 1] - lo[1], hi[1] - patch[:, 1]])
                if (inn > 0).any():
                    r["feet"].setdefault(s, {})[k] = {"points": int(len(patch)), "over": round(float((inn >= 0).mean()), 3),
                                                      "length_cm": round(float(np.ptp(patch[inn >= 0][:, 1])) * 100, 1), "deepest_cm": round(float(inn.max()) * 100, 1),
                                                      "shoe_low_cm": round(float(q[:, 2].min()) * 100, 1)}
        res[pos] = r
    json.dump(res, open(out, "w"))
    print("VIEWCHECK", out)


main()
