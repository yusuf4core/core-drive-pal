# Frames a built clip on the figure: the camera keeps its direction and distance, and its aim and lens change until
# the body and whatever it moves (bar, dumbbells) span FILL of the square picture over the whole clip. Fixed
# equipment (bench, box, rig, machine) is not part of the fit, so the picture shows as much of it as lies round the
# body and no more; an exercise can name fixed pieces that must be in the picture whole.
import bpy
import numpy as np
from mathutils import Vector

FILL = 0.90


def _animated(o):
    while o is not None:
        if o.animation_data and o.animation_data.action:
            return True
        o = o.parent
    return False


def fit(meshes, whole=(), step=3):
    """meshes: the character's mesh objects. whole: names of fixed equipment to keep whole in the picture."""
    sc = bpy.context.scene
    cam = bpy.data.objects["three-quarter"]
    tgt = cam.constraints[0].target
    body = {o.name for o in meshes}
    kit = [o for o in sc.objects if o.type == "MESH" and o.name not in body and o.name != "floor"
           and (o.name in whole or _animated(o))]
    pts = []
    for f in range(sc.frame_start, sc.frame_end + 1, step):
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        for o in meshes:
            e = o.evaluated_get(dg)
            m = e.to_mesh()
            co = np.empty(len(m.vertices) * 3)
            m.vertices.foreach_get("co", co)
            mw = np.array(e.matrix_world)
            pts.append((co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3])[::6])
            e.to_mesh_clear()
        for o in kit:
            mw = o.evaluated_get(dg).matrix_world
            pts.append(np.array([(mw @ Vector(b))[:] for b in o.bound_box]))
    pts = np.concatenate(pts)
    off = cam.location - tgt.location
    fwd = -off.normalized()
    right = fwd.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(fwd)
    R, U, F = (np.array(v[:]) for v in (right, up, fwd))
    before = (cam.data.lens, tuple(tgt.location))
    for _ in range(6):
        half = cam.data.sensor_width / 2 / cam.data.lens
        v = pts - np.array((tgt.location + off)[:])
        depth = v @ F
        x, y = (v @ R) / depth / half, (v @ U) / depth / half
        cx, cy = (x.max() + x.min()) / 2, (y.max() + y.min()) / 2
        tgt.location += (right * cx + up * cy) * half * off.length
        cam.location = tgt.location + off
        span = max(x.max() - x.min(), y.max() - y.min()) / 2
        cam.data.lens *= FILL / span
    bpy.context.view_layer.update()
    print("FRAMED lens %.0f to %.0f mm, aim moved %.2f m, %d fixed pieces kept whole" % (
        before[0], cam.data.lens, (tgt.location - Vector(before[1])).length, sum(o.name in whole for o in kit)))
