# blender -b build/<exercise>.<body>.blend -P tools/export_glb.py -- <out.glb>
# One skinned, animated GLB per clip: body, clothes, hair and equipment, with the 'work' mask as COLOR_0 so an app
# can tint the working muscles itself. Textures as JPEG, meshes Draco-compressed. No floor, lights or cameras.
import os
import sys

import bpy

args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
motion_only = "--motion-only" in args  # just the rig and its animation, for a body shipped once per app
os.makedirs(os.path.dirname(out), exist_ok=True)
keep = []
for o in bpy.data.objects:
    if o.type in {"LIGHT", "CAMERA", "EMPTY"} or o.name == "floor" or (motion_only and o.type != "ARMATURE"):
        o.select_set(False)
        continue
    o.select_set(True)
    keep.append(o)
for o in keep:
    if o.type == "MESH" and "work" in o.data.color_attributes:
        o.data.color_attributes.active_color = o.data.color_attributes["work"]
# Smaller textures for a phone: skin 1024 px, everything else 512 px.
for img in bpy.data.images:
    if img.size[0] == 0:
        continue
    target = 1024 if "skin" in img.name.lower() or "diffuse" in img.name.lower() and "hair" not in img.name.lower() and "short" not in img.name.lower() and "bob" not in img.name.lower() else 512
    if img.size[0] > target:
        img.scale(target, target * img.size[1] // img.size[0])
kw = dict(
    filepath=out,
    export_format="GLB",
    use_selection=True,
    export_animations=True,
    export_skins=True,
    export_morph=False,
    export_apply=True,
    export_image_format="JPEG",
    export_jpeg_quality=80,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
props = bpy.ops.export_scene.gltf.get_rna_type().properties
if "export_vertex_color" in props:
    kw["export_vertex_color"] = "ACTIVE"
elif "export_colors" in props:
    kw["export_colors"] = True
if "export_image_quality" in props:
    kw["export_image_quality"] = kw.pop("export_jpeg_quality")
kw = {k: v for k, v in kw.items() if k == "filepath" or k in props}
bpy.ops.export_scene.gltf(**kw)
print("GLB", out, os.path.getsize(out))
