# blender -b --factory-startup -P tools/rodin_rig_view.py -- <rigged .glb with its animation> <crouch|reach|bend> <out dir>
# (merge Hyper3D's animation file into the rigged model first: tools/glb_merge_anim.py)
# Rodin's own rig and skin weights on their own: one of Hyper3D's catalog motions, retargeted by Hyper3D onto the
# rigged model, shown at its deepest frame. The figure is rendered with our outline (meshy_textured.render), unlit,
# from the model's own texture. The muscle tint is left off: it is painted from our rig's muscle regions, which this
# rig does not have.
# Writes <out dir>/<view>/<light|dark>/####.png for the views full, shoulders (from behind), hips, knees, elbows,
# hands, and <out dir>/frame.json with the frame chosen and why.
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import meshy_textured as mt  # noqa: E402
import library as L  # noqa: E402

p = L.p


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    rigged, mode, out = a[0], a[1], a[2]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=rigged)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    body = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices))
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o is not body:
            bpy.data.objects.remove(o)
    action = rig.animation_data.action
    missing = []
    f0, f1 = (int(x) for x in action.frame_range)
    sc = bpy.context.scene
    pb = rig.pose.bones
    mw = rig.matrix_world

    def at(name):
        return mw @ pb[name].head

    # Feet on the floor at rest, the floor at z = 0.
    sc.frame_set(f0)
    bpy.context.view_layer.update()
    low = min((body.matrix_world @ v.co).z for v in body.data.vertices)
    rig.location.z -= low
    score = {"crouch": lambda: -at("Hips").z, "reach": lambda: at("LeftHand").z + at("RightHand").z,
             "bend": lambda: -(at("LeftHand").z + at("RightHand").z)}[mode]
    best, best_f = None, f0
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        s = score()
        if best is None or s > best:
            best, best_f = s, f
    sc.frame_set(best_f)
    # Material: the model's own base colour, unlit.
    img = None
    for m in body.data.materials:
        for nd in (m.node_tree.nodes if m and m.use_nodes else []):
            if nd.type == "TEX_IMAGE" and nd.image is not None:
                img = img or nd.image
    mat = mt.emission("rodin", image=img) if img else mt.emission("rodin", colour=(0.6, 0.5, 0.45))
    body.name = "male.body"  # the studio set-up looks the body up by this name
    body.data.materials.clear()
    body.data.materials.append(mat)
    tgt = bpy.data.objects.new("look", None)
    sc.collection.objects.link(tgt)
    views = {"full": ("Hips", "Head", (38, 8, 2.6, 50)), "shoulders": ("LeftShoulder", "RightShoulder", (165, 10, 1.1, 50)),
             "hips": ("LeftUpLeg", "RightUpLeg", (25, 5, 1.1, 50)), "knees": ("LeftLeg", "RightLeg", (60, 5, 1.1, 50)),
             "elbows": ("LeftForeArm", "LeftForeArm", (55, 10, 0.9, 50)), "hands": ("LeftHand", "LeftHand", (30, 15, 0.7, 50))}
    done = {}
    for name, (b1, b2, cam) in views.items():
        for o in list(bpy.data.objects):
            if o.type in ("CAMERA", "LIGHT") or o.name.startswith("floor"):
                bpy.data.objects.remove(o)
        centre = (at(b1) + at(b2)) / 2
        if name == "full":
            centre = (at("Hips") + at("Head")) / 2
        if name == "hands":
            centre = at("LeftHand") + (at("LeftHand") - at("LeftForeArm")).normalized() * 0.07
        tgt.location = centre
        p.studio(tgt, {name: cam})
        for o in list(bpy.data.objects):
            if o.name.startswith("floor"):
                bpy.data.objects.remove(o)
        mt.render(os.path.join(out, name), [best_f], camera=bpy.data.objects[name], materials=False, size=768)
        done[name] = [round(x, 3) for x in centre]
    with open(os.path.join(out, "frame.json"), "w") as f:
        json.dump({"mode": mode, "frame": best_f, "range": [f0, f1], "missing_bones": missing, "centres": done}, f, indent=1)
    print("RODIN RIG VIEW", mode, "frame", best_f, "of", f0, f1, "missing", missing)


main()
