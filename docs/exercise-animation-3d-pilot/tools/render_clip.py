# blender -b build/<exercise>.<body>.blend -P tools/render_clip.py -- <camera> <out_dir> [frames e.g. 0,60] [samples]
# Renders transparent PNG frames (RGBA, floor shadows kept by the shadow catcher). Prints seconds per frame.
import os
import sys
import time

import bpy

args = sys.argv[sys.argv.index("--") + 1:]
cam, out = args[0], args[1]
sc = bpy.context.scene
frames = [int(x) for x in args[2].split(",")] if len(args) > 2 and args[2] else list(range(sc.frame_start, sc.frame_end + 1))
if len(args) > 3:
    sc.cycles.samples = int(args[3])
sc.camera = bpy.data.objects[cam]
if cam == "side":
    # The side camera is on +x: ghost the near plate so it doesn't hide the lifter.
    ghost = bpy.data.materials.new("ghost")
    ghost.use_nodes = True
    nt = ghost.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = 0.85
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.03, 0.03, 0.035, 1)
    nt.links.new(bsdf.outputs[0], mix.inputs[1])
    nt.links.new(nt.nodes.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out_n.inputs["Surface"])
    for o in bpy.data.objects:
        if o.name.startswith("plate") and o.matrix_world.translation.x > 0:
            o.data.materials.clear()
            o.data.materials.append(ghost)
            o.visible_shadow = False
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = True
sc.cycles.device = "GPU"
os.makedirs(out, exist_ok=True)
sc.render.use_persistent_data = True  # keep the scene on the GPU between frames
t0 = time.time()
if len(args) > 2 and args[2]:
    for f in frames:
        sc.frame_set(f)
        sc.render.filepath = os.path.join(out, f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
else:
    sc.render.filepath = os.path.join(out, "####")
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    bpy.ops.render.render(animation=True)
dt = time.time() - t0
print(f"RENDERED {len(frames)} frames in {dt:.1f} s, {dt / max(len(frames), 1):.2f} s per frame")
