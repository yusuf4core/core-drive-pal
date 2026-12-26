"""Rest-pose geometry of a figure body for tools/figure_regions.py, as .npz.
    blender -b characters/figure/<body>.blend -P tools/figure_rest.py -- <body> <out .npz>"""
import sys

import bpy
import numpy as np

name, out = sys.argv[sys.argv.index("--") + 1:][:2]
rig, o = bpy.data.objects[f"{name}.rig"], bpy.data.objects[f"{name}.body"]
bones = [b.name for b in rig.data.bones]
names = {g.index: g.name for g in o.vertex_groups}
# One subdivision, the same as the stills are drawn with, so region edges follow the smooth surface. The groups go
# through the modifier as attributes.
for b in bones:
    if b in o.vertex_groups:
        gi = o.vertex_groups[b].index
        a = o.data.attributes.new(f"w.{b}", "FLOAT", "POINT")
        a.data.foreach_set("value", [next((g.weight for g in v.groups if g.group == gi), 0.0) for v in o.data.vertices])
for m in list(o.modifiers):
    o.modifiers.remove(m)
s = o.modifiers.new("s", "SUBSURF")
s.levels, s.uv_smooth, s.boundary_smooth = 1, "NONE", "ALL"
e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
me = e.to_mesh()
me.calc_loop_triangles()
n = len(me.vertices)
co = np.empty(n * 3)
me.vertices.foreach_get("co", co)
nt = len(me.loop_triangles)
tv, tl = np.empty(nt * 3, np.int32), np.empty(nt * 3, np.int32)
me.loop_triangles.foreach_get("vertices", tv)
me.loop_triangles.foreach_get("loops", tl)
uv = np.empty(len(me.loops) * 2)
me.uv_layers.active.data.foreach_get("uv", uv)
W = np.zeros((n, len(bones)), np.float32)
for i, b in enumerate(bones):
    a = me.attributes.get(f"w.{b}")
    if a:
        x = np.empty(n)
        a.data.foreach_get("value", x)
        W[:, i] = x
np.savez(out, co=co.reshape(-1, 3), tv=tv.reshape(-1, 3), uv=uv.reshape(-1, 2)[tl].reshape(-1, 3, 2), W=W, bones=bones,
         heads=np.array([rig.data.bones[b].head_local[:] for b in bones]),
         tails=np.array([rig.data.bones[b].tail_local[:] for b in bones]))
print("REST", name, n, nt, uv.min(), uv.max())
