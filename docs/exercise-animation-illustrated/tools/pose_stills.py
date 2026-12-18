# Pose guides: an exercise's start and end poses as stills to redraw from. Flat colours (each part's own colour, no
# lighting, no texture), no outline, no muscle tint, equipment included, on plain white. One orthographic camera frames
# both poses, so the two images line up exactly: same camera, same framing, same figure size.
#
#   blender -b build/textured/<exercise>.<body>.blend -P tools/pose_stills.py -- <out prefix> <start frame> <end frame>
#           <azimuth> <elevation> [size]
#
# Azimuth is degrees round from the front (0: facing the camera, 90: the body's left side), elevation degrees above
# level. Writes <out prefix>-start.png and <out prefix>-end.png, size x size (default 1024).
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

MARGIN = 1.10  # the frame is this much wider than the two poses together


def first_rgb(m):
    if m is None or not m.use_nodes:
        return None
    for nd in m.node_tree.nodes:
        if nd.type == "RGB":
            return tuple(nd.outputs[0].default_value[:3])
    return None


def flat(name, colour):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*colour, 1)
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


def flat_materials():
    """Every material replaced by its own colour, unlit. The hands take the body's skin colour (their material is a
    placeholder grey under painted vertex colour)."""
    body = next(o for o in bpy.data.objects if o.name.endswith(".body"))
    skin = next((first_rgb(s.material) for s in body.material_slots if s.material and s.material.name.startswith("skin")),
                (0.7, 0.4, 0.25))
    made = {}
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        for s in o.material_slots:
            if s.material is None:
                continue
            c = skin if o.name.endswith(".hands") else (first_rgb(s.material) or (0.5, 0.5, 0.5))
            if c not in made:
                made[c] = flat(f"flat{len(made)}", c)
            s.material = made[c]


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


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    prefix, f0, f1, az, el = a[0], int(a[1]), int(a[2]), float(a[3]), float(a[4])
    size = int(a[5]) if len(a) > 5 else 1024
    sc = bpy.context.scene
    flat_materials()
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.hide_render = True

    # The camera: looking at the body from (az, el), its right and up axes.
    d = Vector((math.sin(math.radians(az)) * math.cos(math.radians(el)), -math.cos(math.radians(az)) * math.cos(math.radians(el)),
                math.sin(math.radians(el))))
    right = (-d).cross(Vector((0, 0, 1))).normalized()
    up = right.cross(-d).normalized()
    pts = np.concatenate([points_at(f0), points_at(f1)])
    x, y, z = pts @ np.array(right), pts @ np.array(up), pts @ np.array(d)
    cx, cy = (x.min() + x.max()) / 2, (y.min() + y.max()) / 2
    span = max(x.max() - x.min(), y.max() - y.min()) * MARGIN
    cam_data = bpy.data.cameras.new("guide")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = span
    cam_data.clip_start, cam_data.clip_end = 0.01, 100.0
    cam = bpy.data.objects.new("guide", cam_data)
    sc.collection.objects.link(cam)
    loc = right * cx + up * cy + d * (float(z.max()) + 5.0)
    cam.matrix_world = Matrix.Translation(loc) @ Matrix((right, up, d)).transposed().to_4x4()
    sc.camera = cam

    # Plain white: the world is pure white, shown as it is.
    w = sc.world or bpy.data.worlds.new("white")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (1, 1, 1, 1)
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(bg.outputs[0], nt.nodes.new("ShaderNodeOutputWorld").inputs["Surface"])
    sc.render.film_transparent = False
    sc.render.use_freestyle = False
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "8"
    if hasattr(sc, "eevee"):
        sc.eevee.taa_render_samples = 32
    os.makedirs(os.path.dirname(os.path.abspath(prefix)), exist_ok=True)
    for name, f in (("start", f0), ("end", f1)):
        sc.frame_set(f)
        sc.render.filepath = f"{prefix}-{name}.png"
        bpy.ops.render.render(write_still=True)
    print("STILLS %s frames %d and %d, azimuth %.0f, elevation %.0f, frame %.2f m across" % (prefix, f0, f1, az, el, span))


main()
