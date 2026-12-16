# Checks a delivered character file against what the pipeline needs (README.md, "Character spec").
#
#   blender -b characters/male.blend -P tools/check_character.py -- male
#   blender -b --factory-startup -P tools/check_character.py -- --table     # the bone table as Markdown
#
# Exits 1 if anything required is missing or wrong; warnings do not fail.
import json
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))

# Every deform bone: (name, parent, what it controls, what the pipeline uses it for). Unreal Engine mannequin names.
SIDE = [
    ("clavicle_{s}", "spine_03", "Collarbone", "Pull-up: shrugged at the hang, pulled down at the top; counts as trunk in the bar checks"),
    ("upperarm_{s}", "clavicle_{s}", "Upper arm", "Arm IK (shoulder joint); grip width and pull-up checks"),
    ("lowerarm_{s}", "upperarm_{s}", "Forearm", "Arm IK (elbow); elbow angle checks"),
    ("hand_{s}", "lowerarm_{s}", "Hand (wrist joint)", "Hand placed on the bar; wrist bends on the pull-up"),
    ("thumb_01_{s}", "hand_{s}", "Thumb base", "Curled round the bar on its local X axis"),
    ("thumb_02_{s}", "thumb_01_{s}", "Thumb middle", "Curled round the bar on its local X axis"),
    ("thumb_03_{s}", "thumb_02_{s}", "Thumb tip", "Curled round the bar on its local X axis"),
    ("index_01_{s}", "hand_{s}", "Index finger base", "Wrapped round the bar; its head is a knuckle point for the hands-stay-put check"),
    ("index_02_{s}", "index_01_{s}", "Index finger middle", "Wrapped round the bar"),
    ("index_03_{s}", "index_02_{s}", "Index finger tip", "Wrapped round the bar"),
    ("middle_01_{s}", "hand_{s}", "Middle finger base", "Wrapped round the bar; knuckle point"),
    ("middle_02_{s}", "middle_01_{s}", "Middle finger middle", "Wrapped round the bar"),
    ("middle_03_{s}", "middle_02_{s}", "Middle finger tip", "Wrapped round the bar"),
    ("ring_01_{s}", "hand_{s}", "Ring finger base", "Wrapped round the bar; knuckle point"),
    ("ring_02_{s}", "ring_01_{s}", "Ring finger middle", "Wrapped round the bar"),
    ("ring_03_{s}", "ring_02_{s}", "Ring finger tip", "Wrapped round the bar"),
    ("pinky_01_{s}", "hand_{s}", "Little finger base", "Wrapped round the bar; knuckle point"),
    ("pinky_02_{s}", "pinky_01_{s}", "Little finger middle", "Wrapped round the bar"),
    ("pinky_03_{s}", "pinky_02_{s}", "Little finger tip", "Wrapped round the bar"),
    ("thigh_{s}", "pelvis", "Thigh (hip joint)", "Leg IK (hip); hip angle, knee-over-toes and grip-outside-legs checks"),
    ("calf_{s}", "thigh_{s}", "Shin (knee joint)", "Leg IK (knee); knee angle checks"),
    ("foot_{s}", "calf_{s}", "Foot (ankle joint)", "Foot planted flat; ankle angle and feet-stay-put checks"),
    ("ball_{s}", "foot_{s}", "Toes (ball of the foot); its tail is the toe tip", "Feet-stay-put check; toe direction"),
]
BONES = [
    ("Root", None, "Root at the origin, on the floor between the feet", "Not posed: everything hangs from it"),
    ("pelvis", "Root", "Hips", "Placed every frame from the hip solve; trunk lean"),
    ("spine_01", "pelvis", "Lower back", "Trunk lean share"),
    ("spine_02", "spine_01", "Mid back", "Trunk lean share"),
    ("spine_03", "spine_02", "Upper back and chest", "Trunk lean share; bar on the back check"),
    ("neck_01", "spine_03", "Neck", "Head position; squat bar placement"),
    ("head", "neck_01", "Head", "Head angle; the chin point for the pull-up check"),
] + [(n.format(s=s), (p.format(s=s) if p else None), ("Left " if s == "l" else "Right ") + c[0].lower() + c[1:], u)
     for s in ("l", "r") for n, p, c, u in SIDE]

PARTS = {"body": True, "hair": True, "top": True, "shorts": True, "shoes": True, "socks": False, "eyes": False,
         "brows": False}


def table():
    rows = ["| Bone | Parent | Controls | Used by the pipeline for |", "| --- | --- | --- | --- |"]
    for n, p, c, u in BONES:
        rows.append(f"| `{n}` | {f'`{p}`' if p else '(none)'} | {c} | {u} |")
    return "\n".join(rows)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if args and args[0] == "--table":
        print(table())
        return 0
    body_name = args[0] if args else "male"
    errors, warns = [], []
    err, warn = errors.append, warns.append
    rigs = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    if len(rigs) != 1:
        err(f"expected one armature, found {len(rigs)}")
        return report(errors, warns)
    rig = rigs[0]
    if rig.matrix_world != rig.matrix_world.Identity(4):
        err("armature object must sit at the origin with no rotation and scale 1 (apply transforms)")
    bones = rig.data.bones
    for n, p, _, _ in BONES:
        b = bones.get(n)
        if b is None:
            err(f"missing bone {n}")
            continue
        if (b.parent.name if b.parent else None) != p:
            err(f"bone {n}: parent should be {p}, is {b.parent.name if b.parent else None}")
        if not b.use_deform and n != "Root":
            err(f"bone {n} must deform")
    extra = [b.name for b in bones if b.name not in {x[0] for x in BONES}]
    if extra:
        warn(f"extra bones (allowed, follow their parent rigidly, not animated): {', '.join(extra[:12])}")
    if not errors:
        h = lambda n: rig.matrix_world @ bones[n].head_local
        t = lambda n: rig.matrix_world @ bones[n].tail_local
        # A-pose: upper arms 35 to 55 degrees below horizontal.
        for s in ("l", "r"):
            d = t(f"upperarm_{s}") - h(f"upperarm_{s}")
            ang = math.degrees(math.atan2(-d.z, math.hypot(d.x, d.y)))
            if not 35 <= ang <= 55:
                err(f"upperarm_{s} is {ang:.0f} deg below horizontal; the rest pose is an A-pose, 35 to 55")
        if not h("upperarm_l").x > 0 > h("upperarm_r").x:
            err("left bones (_l) must be on +X (the character's left), right bones on -X")
        if not t("ball_l").y < h("foot_l").y:
            err("the character must face -Y (toes at lower Y than ankles)")
        if not h("head").z > h("pelvis").z > h("foot_l").z:
            err("Z must be up")
        height = max(max((o.matrix_world @ v.co).z for v in o.data.vertices) for o in bpy.data.objects if o.type == "MESH")
        if not 1.45 <= height <= 2.05:
            err(f"height {height:.2f}: scale must be metres (1 unit = 1 m), a real adult height")
    meshes = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    for part, required in PARTS.items():
        name = f"{body_name}.{part}"
        o = meshes.get(name)
        if o is None:
            (err if required else warn)(f"{'missing' if required else 'no'} mesh {name}")
            continue
        if o.parent != rig:
            err(f"{name} must be parented to the armature")
        if not any(m.type == "ARMATURE" and m.object == rig for m in o.modifiers):
            err(f"{name} needs an Armature modifier on the rig")
        if not o.material_slots or any(s.material is None for s in o.material_slots):
            err(f"{name}: every face needs a material (one per flat colour)")
        for s in o.material_slots:
            if s.material and s.material.use_nodes and any(n.type == "TEX_IMAGE" for n in s.material.node_tree.nodes):
                warn(f"{name}: material {s.material.name} has an image texture; only its Base Color is used")
        if part not in ("eyes", "brows"):
            unweighted = sum(1 for v in o.data.vertices if not any(g.weight > 0 and o.vertex_groups[g.group].name in bones for g in v.groups))
            if unweighted:
                err(f"{name}: {unweighted} vertices have no weight on a rig bone")
    others = [n for n in meshes if not n.startswith(f"{body_name}.") or n.split(".", 1)[1] not in PARTS]
    if others:
        warn(f"meshes the pipeline will treat as plain props (no tint): {', '.join(others[:8])}")
    body = meshes.get(f"{body_name}.body")
    if body is not None:
        with open(os.path.join(HERE, "muscle-weights.json")) as f:
            regions = json.load(f)["_regions"]
        have = {g.name[len("muscle."):] for g in body.vertex_groups if g.name.startswith("muscle.")}
        for r in regions:
            if r not in have:
                err(f"{body_name}.body: missing vertex group muscle.{r}")
        for r in sorted(have - set(regions)):
            err(f"{body_name}.body: muscle.{r} is not an app muscle region")
        mid = [v for v in body.data.vertices if abs((body.matrix_world @ v.co).x) < 0.008]
        if not mid:
            err(f"{body_name}.body: no vertices on the centre line (x = 0); the body must be symmetric about X = 0")
    return report(errors, warns)


def report(errors, warns):
    for w in warns:
        print("WARN ", w)
    for e in errors:
        print("ERROR", e)
    print("OK" if not errors else f"{len(errors)} errors")
    return 1 if errors else 0


sys.exit(main())
