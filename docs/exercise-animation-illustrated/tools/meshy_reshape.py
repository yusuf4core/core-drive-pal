# Reshapes a Meshy character's proportions through its rig, then sets its height. Called by meshy_fit.py:
#
#   blender -b <character .blend> -P tools/meshy_fit.py -- reshape <body> <out .blend> [name=factor ...]
#
# Each change scales the part of the body that follows one bone (by its skin weights, so it blends into its
# neighbours), about that bone's joint; bones further down the limb move with it but keep their own size. The
# factors below are where the bodies differed clearly, and the same way in every view, from the reference sheets
# (meshy_fit.py overlay prints the measurements). name=factor on the command line overrides one.
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

import meshy_fit

# name: (bones; _s stands for both sides, how). How: "width" (side to side), "depth" (front to back), "thick" (across
# the bone), "all".
PARTS = {
    "head_width": (["head"], "width"),
    "neck_thick": (["neck_01"], "thick"),
    "chest_width": (["spine_03"], "width"),
    "chest_depth": (["spine_03"], "depth"),
    "waist_width": (["spine_01", "spine_02"], "width"),
    "waist_depth": (["spine_01", "spine_02"], "depth"),
    "hips_width": (["pelvis"], "width"),
    "hips_depth": (["pelvis"], "depth"),
    "thigh_thick": (["thigh_s"], "thick"),
    "calf_thick": (["calf_s"], "thick"),
    "foot": (["foot_s"], "all"),
    "upperarm_thick": (["upperarm_s"], "thick"),
    "forearm_thick": (["lowerarm_s"], "thick"),
}
RESHAPE = {
    # Lower legs and feet were 8 to 15 percent slimmer than drawn in every panel, heads 7 to 10 percent narrower,
    # and both waists deeper front to back (the male's also 6 to 12 percent narrower side to side with the arms up).
    "male": {"head_width": 1.07, "calf_thick": 1.10, "foot": 1.12, "waist_depth": 0.93, "waist_width": 1.04},
    "female": {"head_width": 1.06, "calf_thick": 1.10, "foot": 1.10, "waist_depth": 0.87, "chest_depth": 0.94},
}


def bone_scale(bone, how, k):
    y = np.array(bone.matrix_local.to_3x3().col[1])
    if how == "width":
        return np.diag([k, 1.0, 1.0])
    if how == "depth":
        return np.diag([1.0, k, 1.0])
    if how == "thick":
        return k * np.eye(3) + (1 - k) * np.outer(y, y)
    return k * np.eye(3)


def run(body, out, extra):
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    # "plain" starts from no changes (a body from another generator: the factors above are what Meshy's needed).
    factors = {} if "plain" in extra else dict(RESHAPE[body])
    for a in extra:
        if a == "plain":
            continue
        k, v = a.split("=")
        factors[k] = float(v)
    before = meshy_fit.girths(rig, bpy.data.objects[f"{body}.body"])
    bones = rig.data.bones
    S = {b.name: np.eye(3) for b in bones}
    for name, k in factors.items():
        names, how = PARTS[name]
        for n in names:
            for bn in ([n.replace("_s", "_l"), n.replace("_s", "_r")] if n.endswith("_s") else [n]):
                S[bn] = bone_scale(bones[bn], how, k) @ S[bn]
    # Each bone's move: its joint goes where its parent takes it, and its own part is scaled about the joint.
    A = {}
    order = sorted(bones, key=lambda b: len(b.parent_recursive))
    head = {b.name: np.array(b.head_local) for b in bones}
    tail = {b.name: np.array(b.tail_local) for b in bones}
    zax = {b.name: np.array(b.matrix_local.to_3x3().col[2]) for b in bones}
    for b in order:
        p = head[b.name]
        p2 = p if b.parent is None else A[b.parent.name][0] @ p + A[b.parent.name][1]
        A[b.name] = (S[b.name], p2 - S[b.name] @ p)
    meshes = meshy_fit.character_meshes(rig)
    for o in meshes:
        me = o.data
        n = len(me.vertices)
        co = np.empty(n * 3)
        me.vertices.foreach_get("co", co)
        co = co.reshape(n, 3)
        names = {g.index: g.name for g in o.vertex_groups}
        acc = np.zeros((n, 3))
        tot = np.zeros(n)
        for v in me.vertices:
            for g in v.groups:
                nm = names.get(g.group)
                if nm in A and g.weight > 0:
                    m, t = A[nm]
                    acc[v.index] += g.weight * (m @ co[v.index] + t)
                    tot[v.index] += g.weight
        ok = tot > 0
        co[ok] = acc[ok] / tot[ok, None]
        me.vertices.foreach_set("co", co.ravel())
        me.update()
    top = max(float(np.array([v.co.z for v in o.data.vertices]).max()) for o in meshes)
    floor = min(float(np.array([v.co.z for v in o.data.vertices]).min()) for o in meshes)
    k = meshy_fit.HEIGHT[body] / (top - floor)
    fix = lambda p: (p - np.array([0, 0, floor])) * k
    for o in meshes:
        me = o.data
        n = len(me.vertices)
        co = np.empty(n * 3)
        me.vertices.foreach_get("co", co)
        me.vertices.foreach_set("co", fix(co.reshape(n, 3)).ravel())
        me.update()
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for eb in rig.data.edit_bones:
        m, t = A[eb.name]
        z = m @ zax[eb.name]
        eb.head = Vector(fix(m @ head[eb.name] + t))
        eb.tail = Vector(fix(m @ tail[eb.name] + t))
        eb.align_roll(Vector(z / np.linalg.norm(z)))
    bpy.ops.object.mode_set(mode="OBJECT")
    for s in "lr":
        if rig.get(f"hand_scale_{s}"):
            rig[f"hand_scale_{s}"] = rig[f"hand_scale_{s}"] * k
    after = meshy_fit.girths(rig, bpy.data.objects[f"{body}.body"])
    print("RESHAPE", body, factors, "height x%.4f" % k)
    print("RESHAPE before", before)
    print("RESHAPE after ", after)
    bpy.ops.wm.save_as_mainfile(filepath=out)
