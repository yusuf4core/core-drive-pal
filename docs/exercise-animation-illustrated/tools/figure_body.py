"""The muscle-map figures' bodies (redesign, December 2026): one clean mesh per body with real hands, from MakeHuman's
CC0 base mesh and targets, on the pipeline's 53-bone rig plus the twist and scapula bones.

    blender -b --factory-startup -P tools/figure_body.py -- <male|female> <out .blend>

What it makes, and why it is not the Meshy body any more:
  <body>.rig    MakeHuman's game_engine skeleton (the names and rolls the solver expects), with twist and scapula bones
  <body>.body   skin and hands in one mesh, about 13,000 vertices in clean loops, MakeHuman's own weights shared out
                over the twist bones, "Preserve Volume" (dual quaternion) on the armature
  <body>.hair   a plain cap of hair (and a bun for the woman) grown from the scalp: one shape, no strands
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
                        "buttocks-volume-incr": 0.35, "nipple-size-decr": 1.0, "nipple-point-decr": 1.0}},
    "female": {"macros": {"gender": 0.0, "age": 0.5, "muscle": 0.8, "weight": 0.46, "proportions": 0.9, "height": 0.52,
                          "cupsize": 0.3, "firmness": 0.9, "race": {"asian": .33, "caucasian": .34, "african": .33}},
               "detail": {"l-upperarm-shoulder-muscle-incr": 0.3, "r-upperarm-shoulder-muscle-incr": 0.3,
                          "l-lowerleg-muscle-incr": 0.25, "r-lowerleg-muscle-incr": 0.25,
                          "buttocks-volume-incr": 0.3, "nipple-size-decr": 1.0, "nipple-point-decr": 1.0}},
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


def hair(name, body, rig):
    """A cap grown from the scalp: the head's own faces above a hairline, pushed out and smoothed, closed round the
    edge; a bun for the woman, high enough to stay off a bench."""
    h = rig.matrix_world @ rig.data.bones["head"].head_local
    co = world(body)
    head = co[co[:, 2] > h.z + 0.02]
    top, front, back = head[:, 2].max(), head[:, 1].min(), head[:, 1].max()
    H = top - h.z
    mid = (front + back) / 2
    # Hairline height by where round the head: 0 at the forehead, 1 at the back.
    def line(p):
        t = np.clip((p[:, 1] - (front + 0.012)) / (back - front - 0.02), 0, 1)
        return h.z + H * np.interp(t, [0.0, 0.18, 0.40, 0.52, 0.66, 1.0], [0.80, 0.78, 0.60, 0.50, 0.24, 0.16])
    half = np.abs(co[:, 0])
    ear = (half > 0.92 * np.quantile(np.abs(head[:, 0]), 0.985)) & (co[:, 2] < h.z + 0.58 * H)
    keep = (co[:, 2] > line(co)) & ~ear & (co[:, 2] > h.z)
    o = body.copy()
    o.data = body.data.copy()
    o.name = f"{name}.hair"
    bpy.context.scene.collection.objects.link(o)
    o.modifiers.clear()
    delete(o, ~keep)
    # Only the piece on the outside (the base mesh has a mouth and eye bags inside the head).
    bm = bmesh.new()
    bm.from_mesh(o.data)
    seen, best = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        comp, st = [], [v]
        seen.add(v)
        while st:
            u = st.pop()
            comp.append(u)
            for e in u.link_edges:
                w = e.other_vert(u)
                if w not in seen:
                    seen.add(w)
                    st.append(w)
        if len(comp) > len(best):
            best = comp
    bs = set(best)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in bs], context="VERTS")
    for _ in range(12):   # an even hairline
        rim = {v for e in bm.edges if len(e.link_faces) == 1 for v in e.verts}
        new = {}
        for v in rim:
            nb = [e.other_vert(v) for e in v.link_edges if len(e.link_faces) == 1]
            if len(nb) == 2:
                new[v] = v.co * 0.4 + (nb[0].co + nb[1].co) * 0.3
        for v, c in new.items():
            v.co = c
    bm.normal_update()
    t = 0.013 if name == "male" else 0.010
    rim = {v for e in bm.edges if len(e.link_faces) == 1 for v in e.verts}
    for v in bm.verts:
        v.co += v.normal * (0.004 if v in rim else t)
    for _ in range(6):
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if v not in rim], factor=0.5, use_axis_x=True,
                              use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data)
    bm.free()
    parts = [o]
    if name == "female":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.036,
                                             location=(0, back - 0.012, h.z + H * 0.83))
        b = bpy.context.object
        b.scale = (1.0, 0.86, 0.95)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        parts.append(b)
    for q in parts:
        q.vertex_groups.clear()
        q.vertex_groups.new(name="head").add(range(len(q.data.vertices)), 1.0, "REPLACE")
    if len(parts) > 1:
        activate(o)
        parts[1].select_set(True)
        bpy.ops.object.join()
    m = o.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    o.parent = rig
    for p in o.data.polygons:
        p.use_smooth = True
    return o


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


def rigid_shoes(o):
    """A shoe moves with the foot alone, bending only at the ball, and stands on a flat sole."""
    names = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        ball = sum(g.weight for g in v.groups if names[g.group].startswith("ball_"))
        s = "l" if v.co.x > 0 else "r"
        for g in list(v.groups):
            o.vertex_groups[g.group].remove([v.index])
        for n, w in ((f"foot_{s}", 1 - ball), (f"ball_{s}", ball)):
            if w > 1e-3:
                (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([v.index], w, "REPLACE")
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
    cap = hair(name, body, rig)
    # Feet on the floor.
    dz = min(world(o)[:, 2].min() for o in (body, shoes))
    rig.location.z -= dz
    bpy.context.view_layer.update()
    activate(rig)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.view_layer.update()
    for o in (body, shoes, cap):
        activate(o)
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.parent = rig
    square_hands(rig)
    rigid_shoes(shoes)
    import meshy_rig
    meshy_rig.add_bones(rig)
    meshy_rig.reweigh(rig)
    for o in (body, shoes, cap):
        m = next(m for m in o.modifiers if m.type == "ARMATURE")
        m.use_deform_preserve_volume = True
    import figure_joints
    figure_joints.add(rig, body)
    import figure_grip
    hands = figure_grip.measure(rig, body)
    print("FIGURE hands", {s: {k: round(v * 1000, 1) for k, v in hands[s].items() if "_back" not in k} for s in "l"})
    body["figure"] = 1   # tools/flat_stills.py draws the app's muscle map on this body
    print("FIGURE", name, {o.name: (len(o.data.vertices), [round(x, 3) for x in (world(o).min(0)[2], world(o).max(0)[2])])
                           for o in (body, shoes, cap)})
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out)


main()
