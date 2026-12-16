# blender -b build/<exercise>.<body>.blend -P tools/render_clip.py -- <out_dir> [frames e.g. 0,60]
# Renders each frame twice, both on transparency, as 16-bit RGBA PNG:
#   <out_dir>/fill/####.png   flat colour and cel shade, no lines
#   <out_dir>/lines/####.png  the Freestyle ink lines only (every surface transparent), black
# tools/composite.py lays the lines over the fills in a dark colour (light mode) and a light one (dark mode).
import os
import sys
import time

import bpy

args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
sc = bpy.context.scene
vl = sc.view_layers[0]
frames = [int(x) for x in args[1].split(",")] if len(args) > 1 and args[1] else list(range(sc.frame_start, sc.frame_end + 1))
sc.camera = bpy.data.objects["three-quarter"]
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.render.image_settings.color_depth = "16"
clear = bpy.data.materials.new("clear")
clear.use_nodes = True
nt = clear.node_tree
nt.nodes.clear()
nt.links.new(nt.nodes.new("ShaderNodeBsdfTransparent").outputs[0], nt.nodes.new("ShaderNodeOutputMaterial").inputs[0])
clear.surface_render_method = "BLENDED"
times = {}
for kind in ("fill", "lines"):
    d = os.path.join(out, kind)
    os.makedirs(d, exist_ok=True)
    sc.render.use_freestyle = kind == "lines"
    vl.material_override = clear if kind == "lines" else None
    t0 = time.time()
    if len(args) > 1 and args[1]:
        for f in frames:
            sc.frame_set(f)
            sc.render.filepath = os.path.join(d, f"{f:04d}.png")
            bpy.ops.render.render(write_still=True)
    else:
        sc.render.filepath = os.path.join(d, "####")
        bpy.ops.render.render(animation=True)
    times[kind] = time.time() - t0
dt = sum(times.values())
n = max(len(frames), 1)
print(f"RENDERED {len(frames)} frames in {dt:.1f} s, {dt / n:.2f} s per frame "
      f"(fill {times['fill'] / n:.2f}, lines {times['lines'] / n:.2f})")
