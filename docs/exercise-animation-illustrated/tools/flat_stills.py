"""Exercise stills in the flat-figure style (tools/flat_style.py): the start, end and any middle pose of a built clip,
light and dark, from one orthographic camera that frames every pose, so the stills line up for a crossfade.

    blender -b build/textured/<ex>.<body>.blend -P tools/flat_stills.py -- <out dir> <ex> <body> <frames json>
            <azimuth> <elevation> <muscle regions, comma separated>

frames json: {"start": 0, "end": 64} (and "middle"). Writes <out dir>/<ex>-<body>-<position>-<light|dark>.png at
1024 px, transparent.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flat_style as S  # noqa: E402

PART_OF = {"body": "body", "hair": "body", "hands": "body", "top": "top", "shorts": "shorts", "socks": "socks",
           "shoes": "shoes"}


def figure_part(o, body):
    if not o.name.startswith(body + "."):
        return None
    return PART_OF.get(o.name.split(".", 1)[1].split(".")[0], "body")


def paint_work(body_name, regions):
    """'work' per vertex: 1 on the highlighted muscle groups (their group weight), copied to the clothes from the
    nearest skin, nothing on the hair, hands or shoes."""
    body = bpy.data.objects[f"{body_name}.body"]
    idx = {g.index for g in body.vertex_groups if g.name.startswith("muscle.") and g.name[7:] in regions}
    n = len(body.data.vertices)
    mask = np.zeros(n)
    for v in body.data.vertices:
        for g in v.groups:
            if g.group in idx:
                mask[v.index] = max(mask[v.index], g.weight)
    mask = np.clip((mask - 0.15) / 0.25, 0, 1)  # a firm edge: the highlight reads as a shape, not a glow

    def write(o, m):
        a = o.data.attributes.get("work")
        if a is not None:
            o.data.attributes.remove(a)
        a = o.data.attributes.new("work", "FLOAT", "POINT")
        a.data.foreach_set("value", m.astype(np.float32))

    write(body, mask)
    kd = KDTree(n)
    for v in body.data.vertices:
        kd.insert(body.matrix_world @ v.co, v.index)
    kd.balance()
    for o in bpy.data.objects:
        if o.type != "MESH" or o == body or figure_part(o, body_name) is None:
            continue
        m = np.zeros(len(o.data.vertices))
        if figure_part(o, body_name) in ("top", "shorts", "socks"):
            for i, v in enumerate(o.data.vertices):
                _, j, dist = kd.find(o.matrix_world @ v.co)
                m[i] = mask[j] if dist < 0.08 else 0.0
        write(o, m)


def material(name, colour, highlight):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    base = nt.nodes.new("ShaderNodeRGB")
    base.outputs[0].default_value = (*colour, 1)
    if highlight:
        attr = nt.nodes.new("ShaderNodeAttribute")
        attr.attribute_type = "GEOMETRY"
        attr.attribute_name = "work"
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.use_clamp = True
        mul.inputs[1].default_value = 1.0
        nt.links.new(attr.outputs["Fac"], mul.inputs[0])
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        nt.links.new(mul.outputs[0], mix.inputs["Factor"])
        nt.links.new(base.outputs[0], mix.inputs["A"])
        mix.inputs["B"].default_value = (*S.rgb(S.highlighted(highlight)), 1)
        nt.links.new(mix.outputs["Result"], em.inputs["Color"])
    else:
        nt.links.new(base.outputs[0], em.inputs["Color"])
    return m


def set_colours(body_name, mode):
    st = S.STYLE[mode]
    mats = {k: material(f"flat.{k}", S.rgb(st[k]), st[k] if k in ("body", "top", "shorts", "socks") else None)
            for k in ("body", "top", "shorts", "socks", "shoes")}
    kit = material("flat.kit", S.rgb(st["kit"]), False)
    kit_dark = material("flat.kit_dark", S.rgb(st["kit_dark"]), False)
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        part = figure_part(o, body_name)
        if part:
            mat = mats[part]
        else:
            # Plates, frames and pads a shade darker than bars and handles, so the kit reads as parts.
            dark = any(s.material and s.material.name.split(".")[0] in ("plate", "frame", "pad", "rubber", "seat",
                                                                        "bench", "weight") for s in o.material_slots)
            mat = kit_dark if dark else kit
        if not o.material_slots:
            o.data.materials.append(mat)
        for s in o.material_slots:
            s.material = mat
    for ls, key in ((FIG_LS, "outline"), (KIT_LS, "kit_outline")):
        ls.linestyle.color = S.rgb(st[key])


def visible_meshes():
    return [o for o in bpy.data.objects if o.type == "MESH" and not o.hide_render and len(o.data.vertices)]


def points_at(frame):
    sc = bpy.context.scene
    sc.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in visible_meshes():
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        co = np.empty(len(m.vertices) * 3)
        m.vertices.foreach_get("co", co)
        mw = np.array(e.matrix_world)
        out.append(co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3])
        e.to_mesh_clear()
    return np.concatenate(out)


FIG_LS = KIT_LS = None


def outlines(sc, body_name):
    """Freestyle silhouette lines only (the outer outline, and where a limb passes in front of the body), the figure
    and the kit each in their own colour."""
    global FIG_LS, KIT_LS
    fig = bpy.data.collections.new("figure")
    kit = bpy.data.collections.new("kit")
    sc.collection.children.link(fig)
    sc.collection.children.link(kit)
    for o in bpy.data.objects:
        if o.type == "MESH":
            (fig if figure_part(o, body_name) else kit).objects.link(o)
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = "ABSOLUTE"
    vl = sc.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    for ls in list(fs.linesets):
        fs.linesets.remove(ls)
    made = []
    for name, coll in (("figure", fig), ("kit", kit)):
        ls = fs.linesets.new(name)
        ls.select_by_visibility = True
        ls.visibility = "VISIBLE"
        ls.select_by_edge_types = True
        for t in ("silhouette", "border", "crease", "ridge_valley", "suggestive_contour", "material_boundary",
                  "contour", "external_contour", "edge_mark"):
            setattr(ls, f"select_{t}", False)
        ls.select_silhouette = True
        ls.select_external_contour = True
        ls.select_by_collection = True
        ls.collection = coll
        ls.linestyle = bpy.data.linestyles.new(name)
        ls.linestyle.thickness = S.LINE_PX * sc.render.resolution_x / S.SIZE
        ls.linestyle.caps = "ROUND"
        made.append(ls)
    FIG_LS, KIT_LS = made


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    out_dir, ex, body_name, frames, az, el = a[0], a[1], a[2], json.loads(a[3]), float(a[4]), float(a[5])
    regions = [r for r in (a[6].split(",") if len(a) > 6 else []) if r]
    sc = bpy.context.scene
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.hide_render = True
    paint_work(body_name, regions)

    d = Vector((math.sin(math.radians(az)) * math.cos(math.radians(el)),
                -math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el))))
    right = (-d).cross(Vector((0, 0, 1))).normalized()
    up = right.cross(-d).normalized()
    pts = np.concatenate([points_at(f) for f in frames.values()])
    x, y, z = pts @ np.array(right), pts @ np.array(up), pts @ np.array(d)
    cx, cy = (x.min() + x.max()) / 2, (y.min() + y.max()) / 2
    span = max(x.max() - x.min(), y.max() - y.min()) * S.MARGIN
    cd = bpy.data.cameras.new("still")
    cd.type = "ORTHO"
    cd.ortho_scale = span
    cd.clip_start, cd.clip_end = 0.01, 100.0
    cam = bpy.data.objects.new("still", cd)
    sc.collection.objects.link(cam)
    cam.matrix_world = (Matrix.Translation(right * cx + up * cy + d * (float(z.max()) + 5.0))
                        @ Matrix((right, up, d)).transposed().to_4x4())
    sc.camera = cam

    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.render.resolution_x = sc.render.resolution_y = S.SIZE
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    if hasattr(sc, "eevee"):
        sc.eevee.taa_render_samples = 16
    outlines(sc, body_name)
    os.makedirs(out_dir, exist_ok=True)
    for mode in ("light", "dark"):
        set_colours(body_name, mode)
        for pos, f in frames.items():
            sc.frame_set(f)
            sc.render.filepath = os.path.join(out_dir, f"{ex}-{body_name}-{pos}-{mode}.png")
            bpy.ops.render.render(write_still=True)
    print("FLAT %s %s %s azimuth %.0f elevation %.0f, %.2f m across, muscles %s" % (ex, body_name, frames, az, el, span,
                                                                                 regions))


main()
