# Rig additions for a Meshy character, so limbs and shoulders deform more like a body. Run on a reshaped character:
#
#   blender -b <character .blend> -P tools/meshy_rig.py -- <body> <out .blend> [notwist] [noscapula] [nokeys]
#
# Added bones (the 53 pipeline bones keep their names, parents and places; check_character.py lists these as extra):
#   upperarm_twist_01/02_<s>, thigh_twist_01/02_<s>   children of the limb bone, at its root and middle. The limb
#       bone carries all of the limb's twist (at the elbow or knee end), 02 half and 01 none, so a turn of the arm
#       or leg spreads along it instead of wringing the shoulder or hip.
#   lowerarm_twist_02/01_<s>   children of the forearm, at one and two thirds: half and all of the hand's turn.
#   scapula_<s>   child of the clavicle, at the shoulder joint: takes SCAPULA_SHARE of the upper arm's swing, and
#       the skin between trunk and arm (armpit, top of the lats, back of the shoulder) is weighted to it.
#   elev_ref_<s>  child of spine_03, not deforming: a point one upper-arm length below the shoulder joint. Its
#       distance to the elbow gives the arm's elevation to the corrective shape keys' drivers.
# The solver (meshy_solver.py) poses the added bones; left unposed they follow their parents, as before.
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

TWIST = {
    # limb: [(bone, place along the limb 0..1 for its weights' peak)], from the root; the limb bone itself last or
    # first according to which end carries the full twist.
    "upperarm": [("upperarm_twist_01", 0.0), ("upperarm_twist_02", 0.5), ("upperarm", 1.0)],
    "thigh": [("thigh_twist_01", 0.0), ("thigh_twist_02", 0.5), ("thigh", 1.0)],
    "lowerarm": [("lowerarm", 0.0), ("lowerarm_twist_02", 0.5), ("lowerarm_twist_01", 1.0)],
}
CHILD = {"upperarm": "lowerarm", "lowerarm": "hand", "thigh": "calf"}
SMOOTHED = ("body", "top", "shorts")
VOLUME = "smooth"  # tried: "dq" (preserve volume) balloons the hips and elbows; "smooth" is clean
SCAPULA_PEAK = 0.75  # share of the skin's weight the scapula takes where trunk and arm weigh the same


def add_bones(rig, twist=True, scapula=True):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    added = []
    for s in "lr":
        if twist:
            for limb, parts in TWIST.items():
                src = eb[f"{limb}_{s}"]
                end = eb[f"{CHILD[limb]}_{s}"].head
                for name, t in parts:
                    if name == limb:
                        continue
                    b = eb.new(f"{name}_{s}")
                    t0 = min(t, 0.6)
                    b.head = src.head + (end - src.head) * t0
                    b.tail = src.head + (end - src.head) * (t0 + 0.3)
                    b.roll = 0
                    b.align_roll(src.z_axis)
                    b.parent = src
                    b.use_connect = False
                    b.use_deform = True
                    added.append(b.name)
        up = eb[f"upperarm_{s}"]
        if scapula:
            b = eb.new(f"scapula_{s}")
            b.head = up.head
            b.tail = up.head + (up.tail - up.head) * 0.4
            b.align_roll(up.z_axis)
            b.parent = eb[f"clavicle_{s}"]
            b.use_connect = False
            b.use_deform = True
            added.append(b.name)
        b = eb.new(f"elev_ref_{s}")
        L = (eb[f"lowerarm_{s}"].head - up.head).length
        b.head = up.head + Vector((0, 0, -L))
        b.tail = b.head + Vector((0, 0, -0.05))
        b.parent = eb["spine_03"]
        b.use_connect = False
        b.use_deform = False
        added.append(b.name)
    bpy.ops.object.mode_set(mode="OBJECT")
    return added


def weights_of(o, bones):
    names = {g.index: g.name for g in o.vertex_groups}
    out = []
    for v in o.data.vertices:
        out.append({names[g.group]: g.weight for g in v.groups if names.get(g.group) in bones and g.weight > 0})
    return out


def write_weights(o, bones, W):
    for n in bones:
        if n not in o.vertex_groups:
            o.vertex_groups.new(name=n)
    groups = {n: o.vertex_groups[n] for n in bones}
    for g in groups.values():
        g.remove(range(len(o.data.vertices)))
    for i, wd in enumerate(W):
        top = sorted(wd.items(), key=lambda kv: -kv[1])[:6]
        tot = sum(x for _, x in top) or 1.0
        for n, x in top:
            if x / tot > 1e-4:
                groups[n].add([i], x / tot, "REPLACE")


def reweigh(rig, twist=True, scapula=True):
    bones = {b.name for b in rig.data.bones}
    h = lambda n: np.array(rig.matrix_world @ rig.data.bones[n].head_local)
    for o in [c for c in rig.children if c.type == "MESH"]:
        W = weights_of(o, bones)
        co = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])
        moved = 0
        for s in "lr":
            if scapula:
                trunk = (f"clavicle_{s}", "spine_03", "spine_02", "neck_01")
                for wd in W:
                    wu = wd.get(f"upperarm_{s}", 0.0)
                    wt = sum(wd.get(n, 0.0) for n in trunk)
                    if wu <= 0 or wt <= 0:
                        continue
                    a = wu / (wu + wt)
                    take = SCAPULA_PEAK * 4 * a * (1 - a)
                    for n in (f"upperarm_{s}",) + trunk:
                        if n in wd:
                            wd[n] *= 1 - take
                    wd[f"scapula_{s}"] = (wu + wt) * take
                    moved += 1
            if twist:
                for limb, parts in TWIST.items():
                    a, b = h(f"{limb}_{s}"), h(f"{CHILD[limb]}_{s}")
                    axis = (b - a) / np.dot(b - a, b - a)
                    for i, wd in enumerate(W):
                        w = wd.pop(f"{limb}_{s}", 0.0)
                        if w <= 0:
                            continue
                        t = float(np.clip((co[i] - a) @ axis, 0, 1))
                        for name, peak in parts:
                            x = max(0.0, 1 - abs(t - peak) * 2)
                            if x > 0:
                                wd[f"{name}_{s}"] = wd.get(f"{name}_{s}", 0.0) + w * x
        write_weights(o, bones, W)
        print(f"RIG weights {o.name}: {len(W)} vertices, {moved} shared with the scapula")


MERGE = {"upperarm_twist": "upperarm", "lowerarm_twist": "lowerarm", "thigh_twist": "thigh", "scapula": "upperarm"}
JOINT_BONES = ("upperarm", "lowerarm", "thigh", "calf")


def joint_group(rig, o, name="joints"):
    """A vertex group that is 1 where two bones share a vertex evenly at a shoulder, elbow, hip or knee and 0 where
    one bone holds it: where a corrective smooth may act."""
    names = {g.index: g.name for g in o.vertex_groups}
    vg = o.vertex_groups.get(name) or o.vertex_groups.new(name=name)
    for v in o.data.vertices:
        w = {}
        for g in v.groups:
            nm = names.get(g.group, "")
            if nm not in rig.data.bones:
                continue
            for a, b in MERGE.items():
                if nm.startswith(a):
                    nm = b + nm[-2:]
            w[nm] = w.get(nm, 0.0) + g.weight
        if not w:
            continue
        top = sorted(w.items(), key=lambda kv: -kv[1])
        tot = sum(w.values())
        limb = sum(x for n, x in w.items() if n.startswith(JOINT_BONES)) / tot
        x = min(1.0, 2.5 * (1 - top[0][1] / tot)) * min(1.0, 2 * limb)
        if x > 0.02:
            vg.add([v.index], x, "REPLACE")
    return vg


def volume(rig, mode):
    """mode "dq": the armature's preserve volume (dual quaternion) skinning. "smooth": a corrective smooth after the
    armature, only at the shoulders, elbows, hips and knees. "linear": neither."""
    for o in [c for c in rig.children if c.type == "MESH"]:
        for m in list(o.modifiers):
            if m.type == "CORRECTIVE_SMOOTH":
                o.modifiers.remove(m)
        arm = next(m for m in o.modifiers if m.type == "ARMATURE")
        arm.use_deform_preserve_volume = mode == "dq"
        if mode == "smooth" and o.name.split(".")[-1] in SMOOTHED:
            joint_group(rig, o)
            m = o.modifiers.new("joints", "CORRECTIVE_SMOOTH")
            m.vertex_group = "joints"
            m.factor, m.iterations, m.smooth_type = 0.6, 8, "LENGTH_WEIGHTED"
            m.rest_source = "ORCO"
            m.use_only_smooth = False
            m.use_pin_boundary = True


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    body, out, flags = a[0], a[1], set(a[2:])
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    only = next((f.split("=")[1].split("+") for f in flags if f.startswith("only=")), None)
    if only:  # a character that is already rigged: just this step (hips)
        if "hips" in only:
            import meshy_hips
            meshy_hips.reweigh(rig)
            volume(rig, VOLUME)
        bpy.ops.wm.save_as_mainfile(filepath=out)
        print("RIG saved", out)
        return
    if "nolegs" not in flags:
        import meshy_legs
        meshy_legs.even(rig)
    added = add_bones(rig, "notwist" not in flags, "noscapula" not in flags)
    reweigh(rig, "notwist" not in flags, "noscapula" not in flags)
    print("RIG added bones:", ", ".join(added))
    if "nohips" not in flags:
        import meshy_hips
        meshy_hips.reweigh(rig)
    if "nokeys" not in flags:
        import meshy_correctives
        meshy_correctives.build(body, rig)
    mode = next((f.split("=")[1] for f in flags if f.startswith("volume=")), VOLUME)
    volume(rig, mode)
    print("RIG volume:", mode)
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print("RIG saved", out)


if __name__ == "__main__":
    main()
