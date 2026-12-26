# blender -b <built clip .blend> -P tools/kit_still.py -- <out dir> [frame]
# A still of a clip's equipment on its own: the character hidden, the kit drawn with our outline from a three-quarter
# view that fits all of it. For the report, whenever a new piece of kit is built.
# Writes <out dir>/<light|dark>/<frame>.png.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import meshy_textured as mt  # noqa: E402


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    out, frame = a[0], int(a[1]) if len(a) > 1 else 0
    sc = bpy.context.scene
    sc.frame_set(frame)
    kit = []
    for o in bpy.data.objects:
        if o.type == "ARMATURE" or (o.type == "MESH" and o.name.split(".")[0] in ("male", "female")):
            o.hide_render = True
        elif o.type == "MESH" and (o.get("kit") or o.name.startswith(("rope", "cable", "bar", "plate", "rack"))):
            kit.append(o)
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in kit:
        e = o.evaluated_get(dg)
        pts += [e.matrix_world @ Vector(c) for c in e.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    centre, size = (lo + hi) / 2, (hi - lo).length
    az, el = math.radians(35), math.radians(14)
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    cam_data = bpy.data.cameras.new("kit")
    cam_data.lens = 50
    cam = bpy.data.objects.new("kit", cam_data)
    sc.collection.objects.link(cam)
    fov = 2 * math.atan(18 / 50)
    cam.location = centre + d * (size * 0.55 / math.tan(fov / 2))
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name.startswith("Plane"):
            o.hide_render = True
    mt.render(out, [frame], camera=cam, size=768)


main()
