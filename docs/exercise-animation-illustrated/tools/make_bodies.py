# Builds the two illustrated characters with MPFB (MakeHuman for Blender) from CC0 assets, shaped to match the
# character sheets in reference/, and saves each to build/<body>.blend.
#
#   blender -b --factory-startup -P tools/make_bodies.py [-- male|female]
#
# Needs MPFB and the CC0 asset packs from the 3D pilot (../exercise-animation-3d-pilot/tools/setup.sh).
# The garments are cut and reshaped here (shorts from trousers, a quarter-zip collar, solid cartoon hair); colours and
# line work are set in tools/illustrated.py.
import importlib
import os
import sys

import addon_utils
import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(HERE, "..", "build")

PKG = next(m.__name__ for m in addon_utils.modules() if m.__name__.endswith(".mpfb"))
addon_utils.enable(PKG, default_set=True)
svc = lambda name: importlib.import_module(f"{PKG}.services.{name}")
HumanService = svc("humanservice").HumanService
LocationService = svc("locationservice").LocationService
DATA = LocationService.get_user_data()

INCH = 0.0254

BODIES = {
    # Regular gym-goer: muscular but not a bodybuilder.
    "male": {
        "macros": {"gender": 1.0, "age": 0.5, "muscle": 0.72, "weight": 0.45, "proportions": 0.85, "height": 0.55,
                   "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.2, "caucasian": 0.45, "african": 0.35}},
        "hair": "hair/short01/short01.mhclo",
        "top": "clothes/male_casualsuit04/male_casualsuit04.mhclo",  # the crew-neck tee only; the jeans are cut off
        "inseam": 7 * INCH,
        "brows": "eyebrows/eyebrow001/eyebrow001.mhclo",
    },
    # Clearly female athletic build: narrower shoulders, defined waist, wider hips, smooth thighs.
    "female": {
        "macros": {"gender": 0.0, "age": 0.5, "muscle": 0.6, "weight": 0.47, "proportions": 0.85, "height": 0.5,
                   "cupsize": 0.5, "firmness": 0.6, "race": {"asian": 0.25, "caucasian": 0.5, "african": 0.25}},
        "hair": "hair/ponytail01/ponytail01.mhclo",
        "top": "clothes/male_casualsuit02/male_casualsuit02.mhclo",  # the long-sleeve top only; the jeans are cut off
        "inseam": 4.5 * INCH,
        "brows": "eyebrows/eyebrow010/eyebrow010.mhclo",
    },
}
PANTS = "clothes/toigo_wool_pants/toigo_wool_pants.mhclo"  # cut to shorts
SHOES = "clothes/shoes06/shoes06.mhclo"  # trainers with crew socks


def world(o):
    mw = o.matrix_world
    return np.array([(mw @ v.co)[:] for v in o.data.vertices])


def activate(o):
    for x in bpy.context.view_layer.objects:
        x.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)


def bake_keys(o):
    if o.data.shape_keys:
        activate(o)
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)


def edit(o, fn):
    bake_keys(o)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    out = fn(bm, o.matrix_world)
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return out


def cut_plane(o, z, keep_above=True):
    """Cut a garment cleanly at height z (world), keeping one side."""
    def fn(bm, mw):
        inv = mw.inverted()
        co = inv @ Vector((0, 0, z))
        no = (inv.to_3x3() @ Vector((0, 0, 1))).normalized()
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no,
                               clear_inner=keep_above, clear_outer=not keep_above)
    edit(o, fn)


def unhide_body(body, group, keep):
    """Show skin again where a garment was cut away: drop body vertices from the garment's delete group."""
    vg = body.vertex_groups.get(group)
    if vg is None:
        return
    co = world(body)
    drop = [i for i in range(len(co)) if not keep(co[i])]
    vg.remove(drop)


def body_points(body):
    vg = body.vertex_groups["body"].index
    idx = [v.index for v in body.data.vertices if any(g.group == vg and g.weight > 0.5 for g in v.groups)]
    return world(body)[idx]


def loosen_legs(o, crotch_z, hem_z, rig, flare):
    """Training shorts hang off the thigh: push the leg openings out from the thigh axis, more towards the hem."""
    bones = rig.data.bones
    axes = {}
    for s in ("l", "r"):
        a = rig.matrix_world @ bones[f"thigh_{s}"].head_local
        b = rig.matrix_world @ bones[f"calf_{s}"].head_local
        axes[s] = (a, (b - a).normalized())

    def fn(bm, mw):
        inv = mw.inverted()
        for v in bm.verts:
            p = mw @ v.co
            if p.z > crotch_z:
                continue
            t = min(1.0, (crotch_z - p.z) / max(crotch_z - hem_z, 1e-3))
            a, d = axes["l" if p.x > 0 else "r"]
            foot = a + d * (p - a).dot(d)
            r = p - foot
            if r.length < 1e-4:
                continue
            v.co = inv @ (p + r.normalized() * flare * t ** 0.8)
    edit(o, fn)


def keep_components(o, keep):
    """Keep the loose parts of a mesh for which keep(mean world point) is true."""
    def fn(bm, mw):
        bm.verts.ensure_lookup_table()
        seen = set()
        kill = []
        for v in bm.verts:
            if v.index in seen:
                continue
            comp, stack = [], [v]
            seen.add(v.index)
            while stack:
                u = stack.pop()
                comp.append(u)
                for e in u.link_edges:
                    w = e.other_vert(u)
                    if w.index not in seen:
                        seen.add(w.index)
                        stack.append(w)
            mean = sum((mw @ u.co for u in comp), Vector()) / len(comp)
            if not keep(mean):
                kill += comp
        bmesh.ops.delete(bm, geom=kill, context="VERTS")
    edit(o, fn)


def mark_edges(o, edge_ids):
    me = o.data
    name = "freestyle_edge"
    a = me.attributes.get(name) or me.attributes.new(name, "BOOLEAN", "EDGE")
    vals = [False] * len(me.edges)
    for i in edge_ids:
        vals[i] = True
    a.data.foreach_set("value", vals)


def uv_seam_edges(bm):
    """Edges where the UV map is split: on these garments, where the panels are sewn together."""
    uv = bm.loops.layers.uv.active
    out = []
    if uv is None:
        return out
    for e in bm.edges:
        if len(e.link_faces) != 2:
            continue
        f1, f2 = e.link_faces
        for v in e.verts:
            l1 = next(l for l in f1.loops if l.vert == v)
            l2 = next(l for l in f2.loops if l.vert == v)
            if (l1[uv].uv - l2[uv].uv).length > 1e-4:
                out.append(e.index)
                break
    return out


def quarter_zip(o, shoulder_z, collar_h=0.035):
    """A stand collar on the neck opening and a zip line down the front from it, as on the female sheet."""
    def fn(bm, mw):
        inv = mw.inverted()
        rim = [e for e in bm.edges if len(e.link_faces) == 1 and all((mw @ v.co).z > shoulder_z for v in e.verts)]
        verts = {v for e in rim for v in e.verts}
        centre = sum((mw @ v.co for v in verts), Vector()) / len(verts)
        ret = bmesh.ops.extrude_edge_only(bm, edges=rim)
        new = [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]
        for v in new:
            p = mw @ v.co
            r = Vector((p.x - centre.x, p.y - centre.y, 0))
            v.co = inv @ (p + Vector((0, 0, collar_h)) - r * 0.06)
        top = max((mw @ v.co).z for v in new)
        bm.edges.ensure_lookup_table()
        bm.verts.ensure_lookup_table()
        # Zip: the front-most run of edges down the midline, 16 cm from the collar's top.
        zip_edges = []
        for e in bm.edges:
            a, b = (mw @ v.co for v in e.verts)
            if abs(a.x) < 0.006 and abs(b.x) < 0.006 and a.y < centre.y and b.y < centre.y \
                    and min(a.z, b.z) > top - 0.16 and abs(a.z - b.z) > abs(a.x - b.x):
                zip_edges.append(e.index)
        seams = uv_seam_edges(bm)
        return zip_edges, seams, len(rim)
    zip_edges, seams, n = edit(o, fn)
    print(f"COLLAR {o.name}: {n} rim edges, zip {len(zip_edges)} edges, {len(seams)} seam edges")
    return zip_edges + seams


def solid_hair(o, rig, below=None):
    """Hair cards become one solid, smooth mass (a cartoon hair shape) that follows the head."""
    if below is not None:
        def trim(bm, mw):
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if (mw @ v.co).z < below], context="VERTS")
        edit(o, trim)
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    activate(o)
    s = o.modifiers.new("thick", "SOLIDIFY")
    s.thickness = 0.014
    s.offset = 0
    r = o.modifiers.new("remesh", "REMESH")
    r.mode = "VOXEL"
    r.voxel_size = 0.006
    sm = o.modifiers.new("smooth", "SMOOTH")
    sm.factor = 0.8
    sm.iterations = 12
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    for g in list(o.vertex_groups):
        o.vertex_groups.remove(g)
    o.vertex_groups.new(name="head").add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    a = o.modifiers.new("Armature", "ARMATURE")
    a.object = rig
    for p in o.data.polygons:
        p.use_smooth = True
    print(f"HAIR {o.name}: {len(o.data.vertices)} verts")


def smooth_subdiv(o):
    m = o.modifiers.new("subdiv", "SUBSURF")
    m.levels = m.render_levels = 1
    for p in o.data.polygons:
        p.use_smooth = True


def build(name, spec):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    body = HumanService.create_human(macro_detail_dict=spec["macros"])
    body.name = f"{name}.body"
    rig = HumanService.add_builtin_rig(body, "game_engine")
    rig.name = f"{name}.rig"
    assets = [("Eyes", "eyes/high-poly/high-poly.mhclo"), ("Eyebrows", spec["brows"]), ("Hair", spec["hair"]),
              ("Clothes", spec["top"]), ("Clothes", PANTS), ("Clothes", SHOES)]
    objs = {}
    for kind, rel in assets:
        path = os.path.join(DATA, rel)
        if not os.path.isfile(path):
            raise FileNotFoundError(path)
        before = set(bpy.data.objects)
        HumanService.add_mhclo_asset(path, body, asset_type=kind, subdiv_levels=0, material_type="MAKESKIN")
        objs[rel] = next(o for o in bpy.data.objects if o not in before and o.type == "MESH")
    bones = rig.data.bones
    hz = lambda b: (rig.matrix_world @ bones[b].head_local).z
    hip_z, knee_z, sh_z, neck_z = hz("thigh_l"), hz("calf_l"), hz("upperarm_l"), hz("neck_01")
    bp = body_points(body)
    mid = bp[(np.abs(bp[:, 0]) < 0.006) & (bp[:, 2] > knee_z)]
    crotch_z = float(mid[:, 2].min())
    hem_z = crotch_z - spec["inseam"]
    top, pants = objs[spec["top"]], objs[PANTS]

    # The top: only the top of the casual suit (the jeans are a separate part), and for the female a quarter-zip collar.
    keep_components(top, lambda p: p.z > hip_z + 0.12)
    top_hem = float(world(top)[:, 2].min())
    # Shorts: the trousers cut at the inseam, the waist hidden under the top, the legs loosened.
    cut_plane(pants, hem_z, keep_above=True)
    cut_plane(pants, top_hem + 0.05, keep_above=False)
    loosen_legs(pants, crotch_z, hem_z, rig, flare=0.022 if name == "male" else 0.014)
    # Skin shows again below the shorts and below the top's hem (the casual suit's jeans are gone).
    unhide_body(body, f"Delete.{os.path.basename(PANTS)[:-6]}", lambda p: p[2] > hem_z + 0.05)
    unhide_body(body, f"Delete.{os.path.basename(spec['top'])[:-6]}", lambda p: p[2] > top_hem + 0.03)
    marks = []
    if name == "female":
        marks = quarter_zip(top, sh_z)
    else:
        marks = edit(top, lambda bm, mw: uv_seam_edges(bm))
    mark_edges(top, marks)
    mark_edges(pants, edit(pants, lambda bm, mw: uv_seam_edges(bm)))
    # Hair: a solid shape. The ponytail ends above the base of the neck, so a bar on the back clears it.
    solid_hair(objs[spec["hair"]], rig, below=neck_z + 0.06 if name == "female" else None)
    for o in (top, pants, objs[SHOES]):
        smooth_subdiv(o)
    meta = {"crotch_z": crotch_z, "hem_z": hem_z, "top_hem": top_hem, "hip_z": hip_z, "knee_z": knee_z}
    body["illustrated"] = str(meta)
    os.makedirs(BUILD, exist_ok=True)
    out = os.path.join(BUILD, f"{name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print("BUILT", name, out, meta, [o.name for o in bpy.data.objects])


only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(BODIES)
for n in only:
    build(n, BODIES[n])
