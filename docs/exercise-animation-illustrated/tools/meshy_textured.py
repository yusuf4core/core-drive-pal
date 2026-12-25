# The textured look for Meshy characters: Meshy's own painted texture, unlit, with the muscle tint over it and an
# outline round the silhouette only. Run inside Blender, in four steps:
#
#   texture  blender -b --factory-startup -P tools/meshy_textured.py -- texture <body> <meshy rigged .glb>
#            Saves the model's base colour as characters/meshy/<body>.basecolor.png (the converted .blend drops it),
#            or as the path given last: the texture is looked for beside the character file first.
#   hair     blender -b characters/meshy/<body>.blend -P tools/meshy_textured.py -- hair <out .blend> [voxel m]
#            Makes the hair one solid shape (strands closed up and remeshed), all on the head bone, UVs carried over.
#   build    blender -b --factory-startup -P tools/meshy_textured.py -- build <body> <exercise> <character .blend>
#            The pipeline's build_clip into build/textured/, with the grip set by MESHY_FINGER_R and MESHY_GRIP_OUT
#            (metres; defaults are the pipeline's). Measures go to out/measures as usual.
#   prep     blender -b --factory-startup -P tools/meshy_textured.py -- prep <body> <character .blend> <placeholder
#            .blend> <out .blend> [nohands] [noshoulders]
#            Even arm lengths, the placeholder's hands (mesh and weights) and its shoulder, armpit and lat weights.
#   render   blender -b build/textured/<exercise>.<body>.blend -P tools/meshy_textured.py -- render <out dir> <frames>
#            Frames as a list or a range: 0,30,66 or 0-122.
#            Writes <out dir>/light/####.png and dark/####.png: the figure on transparency, ink outline included.
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, HERE)

# Muscle tint: (colour, how far it covers the texture at full working weight) on skin and on the top and shorts.
# Chosen with MESHY_TINT: A (brand purple on skin, lavender on dark cloth), B (skin only), or round2 (Performance).
TINTS = {
    "A": {"skin": ("#5802AE", 0.25), "cloth": ("#B48CFF", 0.35)},
    "B": {"skin": ("#5802AE", 0.25), "cloth": ("#B48CFF", 0.0)},
    "round2": {"skin": ("#BF5AF2", 0.26), "cloth": ("#BF5AF2", 0.13)},
    "none": {"skin": ("#5802AE", 0.0), "cloth": ("#B48CFF", 0.0)},  # the range-of-motion sheets: no muscle tint
}
TINT = TINTS[os.environ.get("MESHY_TINT", "B")]
INK = {"light": "#1C1A1F", "dark": "#E6E6EA"}
OUT_RES = 1024  # final image size; rendered at twice this and reduced, which antialiases the outline
LINE_PX = 4.0  # outline width at OUT_RES: 2 px at 512


def args():
    return sys.argv[sys.argv.index("--") + 1:]


def texture_path(body):
    """The character's painted texture: <body>.basecolor.png beside the character file. A built clip records which
    character it was made from (scene["character"]); the Meshy folder is the fallback, as before."""
    here = []
    scene = bpy.context.scene
    if scene is not None and scene.get("character"):
        here.append(os.path.dirname(os.path.join(ROOT, scene["character"])))
    if bpy.data.filepath:
        here.append(os.path.dirname(bpy.data.filepath))
    here.append(os.path.join(ROOT, "characters", "meshy"))
    for d in here:
        if os.path.exists(os.path.join(d, f"{body}.basecolor.png")):
            return os.path.join(d, f"{body}.basecolor.png")
    return os.path.join(here[-1], f"{body}.basecolor.png")


def save_texture(body, glb, out=None):
    bpy.ops.import_scene.gltf(filepath=glb)
    img = None
    for m in bpy.data.materials:
        if m.use_nodes:
            for n in m.node_tree.nodes:
                b = n if n.type == "BSDF_PRINCIPLED" else None
                if b and b.inputs["Base Color"].is_linked:
                    src = b.inputs["Base Color"].links[0].from_node
                    if src.type == "TEX_IMAGE":
                        img = src.image
    if img is None:  # an unlit material (Rodin's shaded model): its one image
        img = next(n.image for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes
                   if n.type == "TEX_IMAGE" and n.image)
    if max(img.size) > 4096:
        img.scale(4096, 4096)
    out = out or texture_path(body)
    img.filepath_raw = out
    img.file_format = "PNG"
    img.save()
    print("TEXTURE", img.size[:], out)


def face_back_to_body(hair, rig):
    """The converter sorted some of the female's nose and lips into hair by colour (and cut them from the body).
    Move hair faces on the front of the face, below the brows, back into the body, with their UVs and weights."""
    body = bpy.data.objects[hair.name.split(".")[0] + ".body"]
    h = rig.matrix_world @ rig.data.bones["head"].head_local
    me = hair.data
    pick = []
    for p in me.polygons:
        c = hair.matrix_world @ p.center
        if abs(c.x - h.x) < 0.045 and h.z - 0.07 < c.z < h.z + 0.045 and c.y < h.y - 0.07:
            pick.append(p.index)
    if not pick:
        return 0
    part = hair.copy()
    part.data = me.copy()
    bpy.context.scene.collection.objects.link(part)
    bm = bmesh.new()
    bm.from_mesh(part.data)
    keep = set(pick)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context="FACES")
    bm.to_mesh(part.data)
    bm.free()
    part.data.materials.clear()
    for m in body.data.materials:
        part.data.materials.append(m)
    part.data.polygons.foreach_set("material_index", [0] * len(part.data.polygons))  # skin
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in pick], context="FACES")
    bm.to_mesh(me)
    bm.free()
    part.modifiers.clear()
    bpy.ops.object.select_all(action="DESELECT")
    part.select_set(True)
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    print("FACE", len(pick), "faces moved from the hair back to the body")
    return len(pick)


def solid_hair(out, voxel=0.007):
    """Close the gaps between strands (thicken, remesh), smooth, then colour it from the hair texture
    (hair_colours). Every vertex goes on the head bone, as the strands were."""
    hair = next(o for o in bpy.data.objects if o.name.endswith(".hair"))
    rig = hair.parent
    face_back_to_body(hair, rig)
    src = hair.copy()
    src.data = hair.data.copy()
    bpy.context.scene.collection.objects.link(src)
    hair.modifiers.clear()
    # Strands are open sheets with mixed normals: give them thickness both ways so the remesh has a volume.
    so = hair.modifiers.new("thick", "SOLIDIFY")
    so.thickness, so.offset, so.use_even_offset, so.use_quality_normals = 0.010, 0.0, False, True
    with bpy.context.temp_override(object=hair, active_object=hair):
        bpy.ops.object.modifier_apply(modifier=so.name)
    bpy.context.view_layer.objects.active = hair
    hair.data.remesh_voxel_size = voxel
    hair.data.use_remesh_fix_poles = True
    with bpy.context.temp_override(object=hair, active_object=hair):
        bpy.ops.object.voxel_remesh()
    me = hair.data
    me.update()
    sm = hair.modifiers.new("smooth", "SMOOTH")
    sm.factor, sm.iterations = 0.8, 6
    with bpy.context.temp_override(object=hair, active_object=hair):
        bpy.ops.object.modifier_apply(modifier=sm.name)
    hair_colours(hair, src)
    hair.vertex_groups.clear()
    for b in rig.data.bones:
        hair.vertex_groups.new(name=b.name)
    hair.vertex_groups["head"].add(range(len(me.vertices)), 1.0, "REPLACE")
    if not any(m.type == "ARMATURE" for m in hair.modifiers):
        hair.modifiers.new("Armature", "ARMATURE").object = rig
    hair.data.materials.clear()
    for m in src.data.materials:
        hair.data.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    bpy.data.objects.remove(src)
    print("HAIR", len(me.vertices), "vertices, voxel", voxel)
    bpy.ops.wm.save_as_mainfile(filepath=out)


def hair_colours(hair, src):
    """Per-vertex colour for the solid hair, from the texture under the nearest strand face. Samples far from the
    hair's median colour (skin, scalp or white texels that strand UVs reach) are replaced by the median, then the
    colours are blurred a little along the mesh. Stored as the 'hair_colour' attribute, linear."""
    from mathutils.kdtree import KDTree
    body = hair.name.split(".")[0]
    img = bpy.data.images.load(texture_path(body))
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
    sm = src.data
    uv = sm.uv_layers.active.data
    luv = np.empty(len(sm.loops) * 2)
    uv.foreach_get("uv", luv)
    luv = luv.reshape(-1, 2)
    kd = KDTree(len(sm.polygons))
    cols = np.zeros((len(sm.polygons), 3))
    for p in sm.polygons:
        c = luv[list(p.loop_indices)].mean(0)
        x, y = int(c[0] % 1 * (w - 1)), int(c[1] % 1 * (h - 1))
        cols[p.index] = px[y, x]
        kd.insert(src.matrix_world @ p.center, p.index)
    kd.balance()
    med = np.median(cols, 0)
    far = np.abs(cols - med).max(1) > 0.16  # sRGB units: well away from the hair's own range
    cols[far] = med
    me = hair.data
    vc = np.array([cols[kd.find(hair.matrix_world @ v.co)[1]] for v in me.vertices])
    e = np.empty(len(me.edges) * 2, dtype=np.int32)
    me.edges.foreach_get("vertices", e)
    e = e.reshape(-1, 2)
    for _ in range(3):
        acc, cnt = vc.copy(), np.ones(len(vc))
        np.add.at(acc, e[:, 0], vc[e[:, 1]])
        np.add.at(acc, e[:, 1], vc[e[:, 0]])
        np.add.at(cnt, e[:, 0], 1)
        np.add.at(cnt, e[:, 1], 1)
        vc = acc / cnt[:, None]
    vc = np.where(vc <= 0.04045, vc / 12.92, ((vc + 0.055) / 1.055) ** 2.4)
    a = me.color_attributes.new("hair_colour", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([vc, np.ones((len(vc), 1))], 1).ravel().astype(np.float32))
    print("HAIR colours: median", med.round(3), "replaced", int(far.sum()), "of", len(cols), "strand faces")


# (along, finger, out). out: the man's palm is thick for his hand bones; at 0.036 x hand scale his thumb closed into
# the handle (the clip check's hand gap -0.9 cm, once the skin followed the evened arm bones). 1.2 gives -0.3 to
# -0.5; 1.35 and 1.6 were worse (-0.9, -1.4: the hand further out curls the thumb deeper).
GRIP_TWEAK = {"male": (1.0, 1.45, GRIP_OUT_MALE := float(os.environ.get("MESHY_OUT_MALE", "1.2"))), "female": (0.85, 1.0, 1.0)}
if os.environ.get("MESHY_GRIP_TWEAK"):
    GRIP_TWEAK = {b: tuple(float(x) for x in os.environ["MESHY_GRIP_TWEAK"].split(",")) for b in ("male", "female")}  # noqa


def build(body, exercise, source):
    import illustrated
    import meshy_solver  # noqa: F401  (patches the pilot's solver for Meshy bodies)
    p = illustrated.pilot3d
    # Grip sizes: the pilot's are for the placeholder's hands; scale them with the hands this character carries.
    bpy.ops.wm.open_mainfile(filepath=source)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    hs = (rig.get("hand_scale_l", 0) + rig.get("hand_scale_r", 0)) / 2
    if hs:
        # Per body: where the bar sits along the hand (less: nearer the palm, so the fingers reach round it) and
        # the clearance the fingers keep (their knuckles are thicker for their bones than the placeholder's).
        along, finger, out = (GRIP_TWEAK.get(body, (1.0, 1.0, 1.0)) + (1.0,))[:3]
        p.GRIP_ALONG, p.GRIP_OUT, p.FINGER_R = 0.100 * hs * along, 0.036 * hs * out, 0.011 * hs * finger
        # The man's thumb is thick at its middle joint: with twice the fingers' clearance it closed 9 mm into the
        # handle's axis (the check allows 8).
        p.THUMB_R = 2.0 * float(os.environ.get("MESHY_THUMB_MALE", "2.2")) / finger if body == "male" else 2.0
        p.HANDLE_OUT_EXTRA = float(os.environ.get("MESHY_HANDLE_MALE", "-0.004")) if body == "male" else 0.0
    if os.environ.get("MESHY_GRIP_ALONG"):
        p.GRIP_ALONG = float(os.environ["MESHY_GRIP_ALONG"])
    if os.environ.get("MESHY_FINGER_R"):
        p.FINGER_R = float(os.environ["MESHY_FINGER_R"])
    if os.environ.get("MESHY_GRIP_OUT"):
        p.GRIP_OUT = float(os.environ["MESHY_GRIP_OUT"])
    if rig.get("figure_hands"):   # a muscle-map figure: its own hands' sizes and its own grip
        import figure_grip
        figure_grip.install(p, rig)
        # The figure's shins and feet are in proportion: he stands over his feet without the lean back the Meshy
        # body's thick thighs needed.
        meshy_solver.RDL_SHIN_BACK = {"male": -1.0, "female": 0.0}
        # Elbows a little out and hands nearer the shoulders on the squat bar: swept over grips and elbow directions
        # (25 December 2026), this is where the forearms run straightest into the hands.
        meshy_solver.SQUAT_ELBOW = 0.85
        meshy_solver.SQUAT_GRIP = {"male": 0.15, "female": 0.115}
        # Her hips are wide for her shoulders: the old stance, counted in hip widths, had her knees swing at the top,
        # and the deadlift grip, counted from the shoulders, came out wide.
        meshy_solver.SQUAT_STANCE = {"male": 1.85, "female": 1.6}
        p.RDL_GRIP_OUT = {"male": 0.150, "female": 0.1475}
    import clip_set
    p.ROOT = clip_set.root()  # measures go to <root>/out/measures: another set of bodies has its own root
    p.BUILD = os.path.join(p.ROOT, "build", "textured")
    os.makedirs(p.BUILD, exist_ok=True)
    # The pull-up rig is wider than the bodies: from the illustrated pipeline's distance its near foot is cut by the
    # bottom of the picture. A little further back the whole rig is in frame.
    p.CAMERAS["pull-up"] = {"three-quarter": (36, 8, 4.65, 50)}
    print("GRIP finger_r %.4f grip_out %.4f grip_along %.4f" % (p.FINGER_R, p.GRIP_OUT, p.GRIP_ALONG))
    import library
    # The back squat's knees jumped sideways as the legs left and reached straight (see meshy_solver, 12).
    meshy_solver.TRACK_NEAREST = exercise in ("back-squat",)
    # Still a 2.5 cm step at the top (frame 97, a full rebuild on 22 December 2026): with no pole that puts the
    # nearly straight knee on the foot line, the nearer end of the search swapped between frames. Blend from the
    # pilot's knee (along the foot) under 3 degrees of bend to tracking by 20 (meshy_solver, 12).
    # The figures' longer legs and wide hips need the blend spread over more of the bend.
    blend = (3.0, 40.0) if rig.get("figure_hands") else (3.0, 20.0)
    meshy_solver.TRACK_BLEND = blend if exercise == "back-squat" else None
    if exercise in library.EXERCISES:
        library.build_clip(body, exercise, source)
    else:
        p.build_clip(body, exercise, source=source)
        # The pilot's own build does not measure pass-through: do it on the saved clip and add it to its measures.
        import json
        import pass_through
        bpy.ops.wm.open_mainfile(filepath=os.path.join(p.BUILD, f"{exercise}.{body}.blend"))
        rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
        rig.data.pose_position = "REST"
        bpy.context.view_layer.update()
        B = p.Body(body)
        parts = p.tag_vertices(B)
        rig.data.pose_position = "POSE"
        bpy.context.view_layer.update()
        res = pass_through.scan(B, parts)
        path = os.path.join(p.ROOT, "out", "measures", f"{exercise}.{body}.json")
        with open(path) as fh:
            d = json.load(fh)
        assert len(res) == len(d["frames"]), (len(res), len(d["frames"]))
        for fr, t in zip(d["frames"], res):
            fr["through"] = p.rounded(t)
        # The spine's joints, for the neutral-spine check (the library's own builds measure them as they go).
        sc = bpy.context.scene
        for fr in d["frames"]:
            sc.frame_set(fr["f"])
            for n, v in library.spine_joints(rig).items():
                fr["joints"][f"sp_{n}"] = p.rounded(v)
        d["meta"]["spine_rest"] = p.rounded(library.spine_joints(rig, rest=True))
        # World-space contact numbers (tools/contact.py), as the library's builds measure them: feet, pelvis, head
        # clearance. The pilot's joints have no heel or pelvis: the ankle and the spine's pelvis joint stand in.
        import contact

        class Clip:
            pass
        cc = Clip()
        cc.B, cc.parts = B, parts
        for fr in d["frames"]:
            sc.frame_set(fr["f"])
            bpy.context.view_layer.update()
            pts, cats, kinds = library.eval_points(cc)
            j = dict(fr["joints"])
            for s_ in "lr":
                j.setdefault(f"heel_{s_}", j[f"ankle_{s_}"])
            j.setdefault("pelvis", j["sp_pelvis"])
            fr["contact"] = contact.measure(cc, pts, cats, kinds, j)
        with open(path, "w") as fh:
            json.dump(d, fh, separators=(",", ":"))
        import framing
        framing.fit(B.meshes)
        print("THROUGH", exercise, body, "arms %.1f kit %.1f cm" % (max(t["arms_cm"] for t in res), max(t["kit_cm"] for t in res)))
    # Which character the clip was made from: the render finds its texture beside that file.
    bpy.context.scene["character"] = os.path.relpath(os.path.abspath(source), ROOT)
    bpy.ops.wm.save_mainfile()


def lin(hexstr):
    h = hexstr.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def emission(name, colour=None, image=None, tint=0.0, attribute=None, tint_colour="#5802AE", gain=None):
    import illustrated
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputMaterial")
    em = N("ShaderNodeEmission")
    if attribute is not None:
        at = N("ShaderNodeAttribute")
        at.attribute_type = "GEOMETRY"
        at.attribute_name = attribute
        col = at.outputs["Color"]
    elif image is not None:
        tex = N("ShaderNodeTexImage")
        tex.image = image
        tex.interpolation = "Linear"
        col = tex.outputs["Color"]
        if gain is not None:  # a per-vertex colour that takes baked lighting out of the texture
            ga = N("ShaderNodeAttribute")
            ga.attribute_type = "GEOMETRY"
            ga.attribute_name = gain
            mg = N("ShaderNodeMix")
            mg.data_type = "RGBA"
            mg.blend_type = "MULTIPLY"
            mg.inputs["Factor"].default_value = 1.0
            L(col, mg.inputs["A"])
            L(ga.outputs["Color"], mg.inputs["B"])
            col = mg.outputs["Result"]
    else:
        rgb = N("ShaderNodeRGB")
        rgb.outputs[0].default_value = (*colour, 1)
        col = rgb.outputs[0]
    if tint > 0:
        attr = N("ShaderNodeAttribute")
        attr.attribute_type = "GEOMETRY"
        attr.attribute_name = "work"
        mul = N("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = tint
        L(attr.outputs["Fac"], mul.inputs[0])
        mix = N("ShaderNodeMix")
        mix.data_type = "RGBA"
        L(mul.outputs[0], mix.inputs["Factor"])
        L(col, mix.inputs["A"])
        mix.inputs["B"].default_value = (*lin(tint_colour), 1)
        col = mix.outputs["Result"]
    L(col, em.inputs["Color"])
    L(em.outputs[0], out.inputs["Surface"])
    return m


def hands_tint(body):
    """The build tints the body only: give the swapped-in hands the working mask of the nearest skin, so the tint
    runs on past the wrist."""
    from mathutils.kdtree import KDTree
    hands = bpy.data.objects.get(f"{body}.hands")
    skin = bpy.data.objects.get(f"{body}.body")
    if hands is None or skin is None or skin.data.color_attributes.get("work") is None:
        return
    a = skin.data.color_attributes["work"]
    m = np.empty(len(a.data) * 4, dtype=np.float32)
    a.data.foreach_get("color", m)
    m = m[0::4]
    kd = KDTree(len(skin.data.vertices))
    for v in skin.data.vertices:
        kd.insert(skin.matrix_world @ v.co, v.index)
    kd.balance()
    out = np.array([m[kd.find(hands.matrix_world @ v.co)[1]] for v in hands.data.vertices])
    w = hands.data.color_attributes.get("work") or hands.data.color_attributes.new("work", "FLOAT_COLOR", "POINT")
    w.data.foreach_set("color", np.repeat(out, 4).astype(np.float32))
    hands.data.update()
    hands.data.update_tag()


def textured_materials():
    import illustrated
    body = next(o for o in bpy.data.objects if o.name.endswith(".body")).name.split(".")[0]
    img = bpy.data.images.load(texture_path(body))
    mats = {}
    hands_tint(body)
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        n = o.name
        if n.startswith(body + "."):
            k = "skin" if n.endswith(".hands") else illustrated.kind_of(n)
            tc, tint = TINT["skin"] if k == "skin" else TINT["cloth"] if k in ("top", "shorts") else ("#000000", 0.0)
            painted = next((n for n in ("paint", "hair_colour") if o.data.color_attributes.get(n) is not None), None)
            if painted:
                key = ("paint", painted, tc, tint)
                if key not in mats:
                    mats[key] = emission(painted, attribute=painted, tint=tint, tint_colour=tc)
            else:
                gain = "delight" if n.endswith(".body") and o.data.color_attributes.get("delight") is not None else None
                key = ("tex", tc, tint, gain)
                if key not in mats:
                    mats[key] = emission(f"tex{tint}{gain or ''}", image=img, tint=tint, tint_colour=tc, gain=gain)
            o.data.materials.clear()
            o.data.materials.append(mats[key])
            o.data.polygons.foreach_set("material_index", [0] * len(o.data.polygons))
        elif o.data.materials:
            # Kit: its flat colour, unlit.
            for s in o.material_slots:
                if s.material is None:
                    continue
                c = None
                for nd in s.material.node_tree.nodes:
                    if nd.type == "RGB":
                        c = tuple(nd.outputs[0].default_value[:3])
                        break
                key = ("kit", s.material.name)
                if key not in mats:
                    mats[key] = emission("kit." + s.material.name, colour=c or (0.5, 0.5, 0.5))
                s.material = mats[key]


def dilate(mask, r):
    """Grow a mask by r pixels. Nothing wraps round the picture's edges: a figure cut by the bottom edge must not
    draw a line along the top."""
    ri = int(np.ceil(r))
    h, w = mask.shape
    padded = np.zeros((h + 2 * ri, w + 2 * ri), dtype=bool)
    padded[ri:ri + h, ri:ri + w] = mask
    out = mask.copy()
    for dy in range(-ri, ri + 1):
        for dx in range(-ri, ri + 1):
            if dx * dx + dy * dy <= r * r:
                out |= padded[ri + dy:ri + dy + h, ri + dx:ri + dx + w]
    return out


SPECK_PX = 14  # at twice the output size: enclosed gaps smaller than this both ways are closed, not outlined


def specks(inside):
    """Tiny enclosed gaps in the silhouette (between curled fingers, between a hand and a thigh). Outlined like any
    other edge they fill with ink and read as black dots that come and go; they are painted over instead. Returns
    the pixels of each one. Gaps open to the outside and anything larger keep their outline."""
    ys, xs = np.nonzero(inside)
    if not len(ys):
        return []
    k = SPECK_PX // 2
    y0, y1 = max(ys.min() - k - 2, 0), min(ys.max() + k + 3, inside.shape[0])
    x0, x1 = max(xs.min() - k - 2, 0), min(xs.max() + k + 3, inside.shape[1])
    m = inside[y0:y1, x0:x1]
    closed = ~dilate(~dilate(m, k), k)
    cand = closed & ~m
    by_open = dilate(~closed, 1.5)
    todo = set(zip(*(int_list(v) for v in np.nonzero(cand))))
    found = []
    while todo:
        seed = todo.pop()
        comp, stack = [seed], [seed]
        while stack:
            y, x = stack.pop()
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    q = (y + dy, x + dx)
                    if q in todo:
                        todo.remove(q)
                        comp.append(q)
                        stack.append(q)
        cy = np.array([q[0] for q in comp])
        cx = np.array([q[1] for q in comp])
        if np.ptp(cy) < SPECK_PX and np.ptp(cx) < SPECK_PX and not by_open[cy, cx].any():
            found.append((cy + y0, cx + x0))
    return found


def int_list(v):
    return [int(i) for i in v]


def render(out, frames, camera=None, materials=True, size=None):
    """camera: another camera object (close-ups); materials=False when they are already textured; size: output
    pixels (the outline stays LINE_PX wide)."""
    import OpenImageIO as oiio
    global OUT_RES
    OUT_RES = size or OUT_RES
    sc = bpy.context.scene
    if materials:
        textured_materials()
    sc.render.use_freestyle = False  # no Freestyle at all: the outline is drawn from the silhouette below
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.hide_render = True
    sc.camera = camera or bpy.data.objects["three-quarter"]
    big = OUT_RES * 2
    sc.render.resolution_x = sc.render.resolution_y = big
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_depth = "32"
    sc.eevee.taa_render_samples = 16
    sc.view_settings.view_transform = "Standard"
    raw = os.path.join(out, "raw")
    os.makedirs(raw, exist_ok=True)
    for t in INK:
        os.makedirs(os.path.join(out, t), exist_ok=True)
    r = LINE_PX  # half the width each side of the edge, at twice the size
    for f in frames:
        sc.frame_set(f)
        p = os.path.join(raw, f"{f:04d}.exr")
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        i = oiio.ImageInput.open(p)
        px = i.read_image(format=oiio.FLOAT)
        i.close()
        a = px[..., 3]
        inside = a > 0.5
        # Colour: straight (unpremultiplied) render colour, linear -> sRGB.
        rgb = px[..., :3] / np.maximum(a[..., None], 1e-6)
        rgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(np.clip(rgb, 0, None), 1 / 2.4) - 0.055)
        for cy, cx in specks(inside):
            ya, yb, xa, xb = max(cy.min() - 3, 0), cy.max() + 4, max(cx.min() - 3, 0), cx.max() + 4
            around = inside[ya:yb, xa:xb].copy()
            if not around.any():
                continue
            colour = rgb[ya:yb, xa:xb][around].mean(0)
            a[ya:yb, xa:xb][around] = 1.0
            rgb[cy, cx] = colour
            a[cy, cx] = 1.0
            inside[cy, cx] = True
        ring = dilate(inside, r) & dilate(~inside, r)
        for theme, ink in INK.items():
            c = np.array([int(ink.lstrip("#")[k:k + 2], 16) / 255 for k in (0, 2, 4)])
            col = np.where(ring[..., None], c, rgb)
            al = np.where(ring, 1.0, a)
            # Reduce 2x with premultiplied box filtering.
            pm = np.concatenate([col * al[..., None], al[..., None]], -1)
            pm = pm.reshape(OUT_RES, 2, OUT_RES, 2, 4).mean((1, 3))
            alpha = pm[..., 3:4]
            img = np.concatenate([pm[..., :3] / np.maximum(alpha, 1e-6), alpha], -1)
            dst = os.path.join(out, theme, f"{f:04d}.png")
            o = oiio.ImageOutput.create(dst)
            o.open(dst, oiio.ImageSpec(OUT_RES, OUT_RES, 4, oiio.UINT8))
            o.write_image(np.clip(img, 0, 1).astype(np.float32))
            o.close()
    print("TEXTURED", len(frames), "frames to", out)



# ---------------------------------------------------------------------------------------------------------------------
# prep: the placeholder's hands and shoulder weights on a Meshy character, and even arm lengths.

HAND_PREFIX = ("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")
JOIN = (-0.005, 0.025)  # metres past the wrist: the new hand follows Meshy's outline fully before the first, not at all by the second
STUB = 0.05  # metres of forearm the new hand brings with it
CUT = 0.02  # metres of Meshy's forearm, before the wrist, that the new hand replaces (the rest of the stub lies inside)
INSIDE = 0.97  # the stub's radius over Meshy's where they overlap
SEAM_FADE = 0.07  # metres over which the hand's colour eases from the forearm's, from the join


def evaluated_rest(o):
    """Vertex positions with shape keys but no armature or mask (same indices as the mesh)."""
    saved = [(m, m.show_viewport) for m in o.modifiers]
    for m, _ in saved:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    me = o.evaluated_get(dg).to_mesh()
    n = len(me.vertices)
    co = np.empty(n * 3)
    me.vertices.foreach_get("co", co)
    o.evaluated_get(dg).to_mesh_clear()
    for m, v in saved:
        m.show_viewport = v
    mw = np.array(o.matrix_world)
    return co.reshape(n, 3) @ mw[:3, :3].T + mw[:3, 3]


def read_template(path):
    bpy.ops.wm.open_mainfile(filepath=path)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    body = next(o for o in bpy.data.objects if o.name.endswith(".body"))
    bones = {b.name: Matrix(rig.matrix_world @ b.matrix_local) for b in rig.data.bones}
    lengths = {b.name: b.length for b in rig.data.bones}
    co = evaluated_rest(body)
    names = {g.index: g.name for g in body.vertex_groups}
    w = [dict() for _ in body.data.vertices]
    keep = np.zeros(len(co), dtype=bool)
    for v in body.data.vertices:
        for g in v.groups:
            nm = names[g.group]
            if nm == "body" and g.weight > 0.5:
                keep[v.index] = True
            elif nm in bones and g.weight > 0:
                w[v.index][nm] = g.weight
    faces = [list(p.vertices) for p in body.data.polygons]
    return {"bones": bones, "lengths": lengths, "co": co, "w": w, "keep": keep, "faces": faces}


def dominant(wd):
    return max(wd, key=wd.get) if wd else ""


# Hand length (wrist to the tip of the middle finger) as a share of height, and breadth across the knuckles as a
# share of length, read off the hand panels and the arms-up panels of the reference sheets.
HAND_LENGTH = {"male": 0.105, "female": 0.098}
HAND_BREADTH = {"male": 0.50, "female": 0.47}
BREADTH_LIMIT = (1.0, 1.15)  # how far the placeholder's hand may be widened towards that


def template_hand(T, s):
    """The placeholder's hand in its own hand-bone frame: (length, breadth at the knuckles, frame, wrist)."""
    tm = T["bones"][f"hand_{s}"]
    rt = np.array(tm.to_3x3().normalized())
    tdom = np.array([dominant(x) for x in T["w"]])
    th = T["keep"] & np.array([d.startswith(HAND_PREFIX) and d.endswith("_" + s) for d in tdom])
    local = (T["co"][th] - np.array(tm.translation)) @ rt
    mcp = np.mean([((np.array(T["bones"][f"{f}_01_{s}"].translation) - np.array(tm.translation)) @ rt)[1]
                   for f in ("index", "middle", "ring", "pinky")])
    fingers = np.array([d.startswith(("index_", "middle_", "ring_", "pinky_", "hand_")) for d in tdom[th]])
    band = fingers & (np.abs(local[:, 1] - mcp) < 0.012)
    return float(local[:, 1].max()), float(np.ptp(local[band, 0])), rt, np.array(tm.translation)


def fit_hand_bones(name, rig, T):
    """Put the hand and finger bones where the hand should be: the wrist at the centre of the arm's cross-section
    where Meshy's hand begins, the hand straight on from the forearm with the palm facing the thigh (so a T-pose
    has the palms down), and the placeholder's hand sized to the reference: HAND_LENGTH of the height long, widened
    towards HAND_BREADTH. The bones are the placeholder's, carried over whole, so its hand mesh fits them."""
    body = bpy.data.objects[f"{name}.body"]
    names = {g.index: g.name for g in body.vertex_groups}
    co = np.array([(body.matrix_world @ v.co)[:] for v in body.data.vertices])
    height = max((o.matrix_world @ v.co).z for o in rig.children if o.type == "MESH" for v in o.data.vertices)
    dom = []
    for v in body.data.vertices:
        best, b = "", 0.0
        for g in v.groups:
            if g.weight > b and names[g.group] in rig.data.bones:
                best, b = names[g.group], g.weight
        dom.append(best)
    dom = np.array(dom)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    for s, sx in (("l", 1), ("r", -1)):
        hand = np.array([d.startswith(HAND_PREFIX) and d.endswith("_" + s) for d in dom])
        fore = dom == f"lowerarm_{s}"
        e = np.array(eb[f"lowerarm_{s}"].head)
        ch = co[hand].mean(0)
        f = co[fore]
        u = np.linalg.svd(f - f.mean(0))[2][0]
        u = u if np.dot(ch - e, u) > 0 else -u
        t = (co[hand] - e) @ u
        tw = np.percentile(t, 3)
        line = lambda pts: np.linalg.norm((pts - e) - np.outer((pts - e) @ u, u), axis=1)
        arm = hand | fore
        ring = arm & (np.abs((co - e) @ u - tw) < 0.008) & (line(co) < 0.07)
        w_new = co[ring].mean(0)
        u = (w_new - e) / np.linalg.norm(w_new - e)  # elbow to wrist
        length, breadth, rt, tw0 = template_hand(T, s)
        k = HAND_LENGTH[name] * height / length
        bx = float(np.clip(HAND_BREADTH[name] / (breadth / length), *BREADTH_LIMIT))
        inward = np.array([-sx, 0.0, 0.0])
        z = inward - u * (inward @ u)
        z /= np.linalg.norm(z)
        x = np.cross(u, z)
        target = np.stack([x, u, z], axis=1)
        m = target @ np.diag([k * bx, k, k]) @ rt.T
        rot = target @ rt.T
        w_old = np.array(eb[f"hand_{s}"].head)
        for bone in eb:
            if bone.name.startswith(HAND_PREFIX) and bone.name.endswith("_" + s):
                tb = T["bones"][bone.name]
                h0 = np.array(tb.translation)
                t0 = h0 + np.array(tb.to_3x3().col[1]) * T["lengths"][bone.name]
                bone.head = Vector(w_new + m @ (h0 - tw0))
                bone.tail = Vector(w_new + m @ (t0 - tw0))
                bone.align_roll(Vector(rot @ np.array(tb.to_3x3().col[2])))
        lo = eb[f"lowerarm_{s}"]
        zl = lo.z_axis.copy()
        lo.tail = Vector(w_new)
        lo.align_roll(zl)
        rig[f"hand_scale_{s}"] = k
        rig[f"hand_breadth_{s}"] = bx
        print(f"HAND BONES {s}: wrist moved {np.linalg.norm(w_new - w_old) * 100:.1f} cm, hand {length * k * 100:.1f} cm "
              f"long (x{k:.2f} of the placeholder's), breadth x{bx:.2f}")
    bpy.ops.object.mode_set(mode="OBJECT")


def even_arms(rig):
    """Both arms get the mean upper-arm and forearm lengths (Meshy's fitted joints left them up to 1 cm apart, which
    the solver, sizing both arms from the left, shows as a bent right elbow at the dead hang)."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    lu = np.mean([(eb[f"lowerarm_{s}"].head - eb[f"upperarm_{s}"].head).length for s in "lr"])
    lf = np.mean([(eb[f"hand_{s}"].head - eb[f"lowerarm_{s}"].head).length for s in "lr"])
    for s in "lr":
        up, lo, ha = eb[f"upperarm_{s}"], eb[f"lowerarm_{s}"], eb[f"hand_{s}"]
        sh, e0, w0 = up.head.copy(), lo.head.copy(), ha.head.copy()
        e1 = sh + (e0 - sh).normalized() * lu
        w1 = e1 + (w0 - e0).normalized() * lf
        for b, h, t in ((up, sh, e1), (lo, e1, w1)):
            z = b.z_axis.copy()
            b.head, b.tail = h, t
            b.align_roll(z)
        d = w1 - w0
        for b in eb:
            if b.name.startswith(HAND_PREFIX) and b.name.endswith("_" + s):
                b.head += d
                b.tail += d
        print(f"ARMS {s}: elbow moved {(e1 - e0).length * 1000:.1f} mm, wrist {(w1 - w0).length * 1000:.1f} mm")
    bpy.ops.object.mode_set(mode="OBJECT")


def sample_texture(img, me, faces):
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
    uv = me.uv_layers.active.data
    out = []
    for f in faces:
        p = me.polygons[f]
        c = np.mean([uv[i].uv[:] for i in p.loop_indices], axis=0)
        out.append(px[int(c[1] % 1 * (h - 1)), int(c[0] % 1 * (w - 1))])
    out = np.array(out)
    gain = me.color_attributes.get("delight")
    if gain is not None and len(out):
        # A body whose baked lighting is taken out in the material (see meshy_to_character.delight): the same here.
        g = np.array([np.mean([gain.data[v].color[:3] for v in me.polygons[f].vertices], axis=0) for f in faces])
        out = linear_to_srgb(np.clip(srgb_to_linear(out) * g, 0, 1))
    return out


def linear_to_srgb(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)


def srgb_to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def replace_hands(name, rig, T):
    """Delete Meshy's hands beyond the wrist and put the placeholder's in, carried onto this rig's hand bones (the
    converter fitted those from the placeholder's, so the fingers' bones and mesh line up), with the placeholder's
    weights. The new hands take over the last 2 cm of the forearm and run 3 cm further inside it, following Meshy's outline and weights there, and take one flat colour:
    the Meshy texture's skin just past the wrist."""
    body = bpy.data.objects[f"{name}.body"]
    img = bpy.data.images.load(texture_path(name))
    bw = {g.index: g.name for g in body.vertex_groups}
    co = np.array([(body.matrix_world @ v.co)[:] for v in body.data.vertices])
    dom = []
    for v in body.data.vertices:
        best, b = "", 0.0
        for g in v.groups:
            if g.weight > b and bw[g.group] in rig.data.bones:
                best, b = bw[g.group], g.weight
        dom.append(best)
    dom = np.array(dom)
    new_verts, new_faces, new_w, colours = [], [], [], []
    delete = np.zeros(len(co), dtype=bool)
    for s in "lr":
        ob = rig.data.bones
        hm = rig.matrix_world @ ob[f"hand_{s}"].matrix_local
        tm = T["bones"][f"hand_{s}"]
        sc = rig.get(f"hand_scale_{s}") or ob[f"hand_{s}"].length / T["lengths"][f"hand_{s}"]
        bx = rig.get(f"hand_breadth_{s}", 1.0)
        A = Matrix.Translation(hm.translation) @ (hm.to_3x3().normalized() @ Matrix.Diagonal((sc * bx, sc, sc))
                                                  @ tm.to_3x3().normalized().transposed()).to_4x4() \
            @ Matrix.Translation(-tm.translation)
        wrist = np.array(hm.translation)
        elbow = np.array((rig.matrix_world @ ob[f"lowerarm_{s}"].head_local)[:])
        axis = (wrist - elbow) / np.linalg.norm(wrist - elbow)
        # Template vertices: the hand and fingers, plus the forearm's last STUB metres.
        tco = T["co"]
        tw = T["w"]
        twrist = np.array(tm.translation)
        tel = np.array(T["bones"][f"lowerarm_{s}"].translation)
        tax = (twrist - tel) / np.linalg.norm(twrist - tel)
        tproj = (tco - twrist) @ tax
        tdom = np.array([dominant(x) for x in tw])
        is_hand = np.array([d.startswith(HAND_PREFIX) and d.endswith("_" + s) for d in tdom])
        sel = T["keep"] & ((is_hand & (tproj > -0.04)) | ((tdom == f"lowerarm_{s}") & (tproj > -STUB / sc) & (tproj < 0.01)))
        idx = np.nonzero(sel)[0]
        remap = {int(i): k for k, i in enumerate(idx)}
        faces = [f for f in T["faces"] if all(v in remap for v in f)]
        used = sorted({v for f in faces for v in f})
        remap = {v: k for k, v in enumerate(used)}
        pts = np.array([(A @ Vector(tco[v]))[:] for v in used])
        # Size the forearm end to Meshy's wrist.
        proj = (pts - wrist) @ axis
        radial = (pts - wrist) - np.outer(proj, axis)
        rd = np.linalg.norm(radial, axis=1)
        mproj = (co - wrist) @ axis
        mrad = np.linalg.norm((co - wrist) - np.outer(mproj, axis), axis=1)
        # The new hand's forearm end takes Meshy's own outline there: each vertex up to JOIN[1] past the wrist moves
        # in or out to the radius Meshy's arm has at its place along and round the arm, fully at JOIN[0] before the
        # wrist and easing off to none. A hair inside, so the two skins do not flicker where they overlap.
        e1 = np.cross(axis, [0.0, 0.0, 1.0])
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(axis, e1)
        mrel = (co - wrist) - np.outer(mproj, axis)
        mang = np.arctan2(mrel @ e2, mrel @ e1)
        near_arm = (mrad < 0.08) & (mproj > -STUB - 0.03) & (mproj < JOIN[1] + 0.01)
        ang = np.arctan2(radial @ e2, radial @ e1)
        target = rd.copy()
        k = []
        for i in np.nonzero(proj < JOIN[1])[0]:
            c = near_arm & (np.abs(mproj - proj[i]) < 0.007)
            if c.sum() < 3:
                continue
            d = np.abs((mang[c] - ang[i] + np.pi) % (2 * np.pi) - np.pi)
            r = float(mrad[c][np.argsort(d)[:3]].mean()) * INSIDE
            f = float(np.clip((JOIN[1] - proj[i]) / (JOIN[1] - JOIN[0]), 0, 1))
            target[i] = rd[i] * (1 - f) + r * f
            k.append(r / max(rd[i], 1e-6))
        k = float(np.median(k)) if k else 1.0
        pts = wrist + np.outer(proj, axis) + radial * (target / np.maximum(rd, 1e-6))[:, None]
        print(f"HANDS {s}: {len(used)} vertices, {len(faces)} faces, scale {sc:.3f}, wrist fit x{k:.3f}")
        base = len(new_verts)
        new_verts += [tuple(p) for p in pts]
        new_faces += [tuple(base + remap[v] for v in f) for f in faces]
        # Weights: where the new hand lies inside Meshy's forearm it moves exactly as that skin does (each vertex
        # takes the weights of the 3 nearest forearm vertices that stay), easing into the placeholder's own weights
        # from where Meshy's skin ends to 1 cm past the wrist. So the join cannot open when the wrist bends.
        stay = np.nonzero(near_arm & (mproj <= -CUT))[0]
        for i, v in enumerate(used):
            wd = {n: x for n, x in tw[v].items()}
            tot = sum(wd.values()) or 1.0
            wd = {n: x / tot for n, x in wd.items()}
            if proj[i] < 0.01 and len(stay):
                near3 = stay[np.argsort(((co[stay] - pts[i]) ** 2).sum(1))[:3]]
                wb = {}
                for j in near3:
                    for g in body.data.vertices[int(j)].groups:
                        nm = bw[g.group]
                        if nm in rig.data.bones:
                            wb[nm] = wb.get(nm, 0.0) + g.weight
                tb = sum(wb.values()) or 1.0
                f = float(np.clip((proj[i] + CUT) / (CUT + 0.01), 0, 1))
                f = f * f * (3 - 2 * f)
                wd = {n: wd.get(n, 0.0) * f + wb.get(n, 0.0) / tb * (1 - f) for n in set(wd) | set(wb)}
            new_w.append(wd)
        # Meshy's hand beyond the wrist goes.
        mine = np.array([d.startswith(HAND_PREFIX) and d.endswith("_" + s) for d in dom])
        delete |= mine  # all of Meshy's hand, the thumb's base beside the wrist included
        # and the last 2 cm of Meshy's forearm skin (its texture paints the cuff there): the placeholder's forearm
        # end, sized to Meshy's wrist, takes over.
        delete |= (mproj > -CUT) & (mrad < 0.08) & (mproj < 0.25)
        # Colour: the forearm's own skin where the new hand starts (the ring of Meshy's forearm that stays), carried
        # down the hand: each new vertex takes the ring's colour at its place round the arm, easing over SEAM_FADE
        # into the ring's middle colour, so there is no step at the join and the hand is one tone beyond it.
        ringf = [p.index for p in body.data.polygons if p.material_index == 0
                 and all(-0.05 < mproj[v] < -0.02 and mrad[v] < 0.08 for v in p.vertices)]
        rc = sample_texture(img, body.data, ringf)
        rp = np.array([np.mean([co[v] for v in body.data.polygons[f].vertices], axis=0) for f in ringf])
        flat = np.median(rc, axis=0)
        near = [p.index for p in body.data.polygons if p.material_index == 0
                and all(mine[v] and 0.02 < mproj[v] < 0.06 for v in p.vertices)]
        skin = np.median(sample_texture(img, body.data, near), axis=0) if near else flat
        if np.abs(flat - skin).max() > 0.2:
            # A sleeve covers the forearm here (the ring is cloth): the hand takes the skin of Meshy's own hand.
            # Where the lighting baked into the skin was taken out, the tone it was brought to is the better guide:
            # the little skin a long sleeve leaves at the wrist is painted in the cuff's shadow.
            if body.data.get("skin_tone") is not None:
                skin = np.array(body.data["skin_tone"][:], dtype=float)
            rc = np.tile(skin, (len(rc), 1))
            flat = skin
        fade = np.clip((proj + 0.02) / SEAM_FADE, 0, 1)
        fade = fade * fade * (3 - 2 * fade)
        d2 = ((pts[:, None, :] - rp[None, :, :]) ** 2).sum(-1)
        near3 = np.argsort(d2, axis=1)[:, :3]
        local = rc[near3].mean(1)
        colours.append(local * (1 - fade)[:, None] + flat[None, :] * fade[:, None])
        print(f"HANDS {s} colour: sRGB {np.round(flat, 3)}")
    col = srgb_to_linear(np.median(np.concatenate(colours), axis=0))
    vcol = srgb_to_linear(np.concatenate(colours))
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(delete)[0]], context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    # The top's cuffs can reach past the wrist over Meshy's hand: trim them at the wrist too.
    top = bpy.data.objects.get(f"{name}.top")
    if top is not None:
        tco = np.array([(top.matrix_world @ v.co)[:] for v in top.data.vertices])
        cut = np.zeros(len(tco), dtype=bool)
        for s in "lr":
            wrist = np.array((rig.matrix_world @ rig.data.bones[f"hand_{s}"].head_local)[:])
            elbow = np.array((rig.matrix_world @ rig.data.bones[f"lowerarm_{s}"].head_local)[:])
            axis = (wrist - elbow) / np.linalg.norm(wrist - elbow)
            pr = (tco - wrist) @ axis
            rad = np.linalg.norm((tco - wrist) - np.outer(pr, axis), axis=1)
            cut |= (pr > -0.004) & (pr < 0.25) & (rad < 0.08)
        if cut.any():
            bm = bmesh.new()
            bm.from_mesh(top.data)
            bm.verts.ensure_lookup_table()
            bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(cut)[0]], context="VERTS")
            bm.to_mesh(top.data)
            bm.free()
        print("HANDS top trimmed at the wrists:", int(cut.sum()), "vertices")
    me = bpy.data.meshes.new(f"{name}.hands")
    me.from_pydata(new_verts, [], new_faces)
    me.update()
    o = bpy.data.objects.new(f"{name}.hands", me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = rig
    for b in rig.data.bones:
        o.vertex_groups.new(name=b.name)
    for i, wd in enumerate(new_w):
        tot = sum(wd.values()) or 1.0
        for nm, x in wd.items():
            o.vertex_groups[nm].add([i], x / tot, "REPLACE")
    o.modifiers.new("Armature", "ARMATURE").object = rig
    a = me.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([vcol, np.ones((len(vcol), 1))], 1).ravel().astype(np.float32))
    for p in me.polygons:
        p.use_smooth = True
    m = bpy.data.materials.new("skin.hands")
    m.diffuse_color = (*col, 1)
    me.materials.append(m)
    return o


def shoulder_weights(name, rig, T):
    """The placeholder's skin weights over the shoulders, armpits and lats, on the body and the top: the
    placeholder is carried onto this rig bone by bone (its weights blend the bones' rest-to-rest moves), and each
    vertex in the region takes the weights of the 6 nearest placeholder vertices, fully within REGION[0] of the
    line from the shoulder joint down the side to the bottom of the lats, fading out by REGION[1]."""
    from mathutils.kdtree import KDTree
    bones = rig.data.bones
    ours = {b.name: rig.matrix_world @ b.matrix_local for b in bones}
    M = {n: np.array(ours[n] @ T["bones"][n].inverted()) for n in ours if n in T["bones"]}
    keep = np.nonzero(T["keep"])[0]
    warped = np.zeros((len(keep), 3))
    for k, i in enumerate(keep):
        wd = T["w"][i]
        tot = sum(x for n, x in wd.items() if n in M)
        if not tot:
            warped[k] = T["co"][i]
            continue
        p = np.append(T["co"][i], 1.0)
        warped[k] = sum((M[n] @ p)[:3] * x for n, x in wd.items() if n in M) / tot
    kd = KDTree(len(keep))
    for k, p in enumerate(warped):
        kd.insert(p, k)
    kd.balance()
    h = lambda n: np.array((rig.matrix_world @ bones[n].head_local)[:])
    height = max(np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])[:, 2].max()
                 for o in rig.children if o.type == "MESH")
    s = height / 1.8
    region = (0.085 * s, 0.15 * s)
    segs = []
    for side, sx in (("l", 1), ("r", -1)):
        a = h(f"upperarm_{side}")
        b = np.array([sx * abs(a[0]) * 0.75, h("spine_02")[1], h("spine_02")[2]])
        segs.append((a, b))

    def factor(p):
        d = 9.0
        for a, b in segs:
            t = np.clip(np.dot(p - a, b - a) / np.dot(b - a, b - a), 0, 1)
            d = min(d, np.linalg.norm(p - (a + t * (b - a))))
        x = np.clip((region[1] - d) / (region[1] - region[0]), 0, 1)
        return x * x * (3 - 2 * x)

    for part in ("body", "top"):
        o = bpy.data.objects.get(f"{name}.{part}")
        if o is None:
            continue
        names = {g.index: g.name for g in o.vertex_groups}
        changed = 0
        for v in o.data.vertices:
            p = np.array((o.matrix_world @ v.co)[:])
            r = factor(p)
            if r <= 0:
                continue
            near = kd.find_n(p, 6)
            tw = {}
            wsum = 0.0
            for _, k, dist in near:
                iw = 1.0 / max(dist, 1e-4)
                wsum += iw
                for n, x in T["w"][keep[k]].items():
                    if n in bones:
                        tw[n] = tw.get(n, 0.0) + x * iw
            tw = {n: x / wsum for n, x in tw.items()}
            old = {names[g.group]: g.weight for g in v.groups if names[g.group] in bones}
            new = {n: (1 - r) * old.get(n, 0.0) + r * tw.get(n, 0.0) for n in set(old) | set(tw)}
            top4 = sorted(new.items(), key=lambda kv: -kv[1])[:4]
            tot = sum(x for _, x in top4) or 1.0
            for n in old:
                o.vertex_groups[n].remove([v.index])
            for n, x in top4:
                if x > 1e-4:
                    o.vertex_groups[n].add([v.index], x / tot, "REPLACE")
            changed += 1
        print(f"SHOULDERS {part}: {changed} vertices reweighted")


def prep(name, src, template, out, hands=True, shoulders=True):
    T = read_template(template)
    bpy.ops.wm.open_mainfile(filepath=src)
    rig = bpy.data.objects[f"{name}.rig"]
    fit_hand_bones(name, rig, T)
    even_arms(rig)
    if hands:
        replace_hands(name, rig, T)
    if shoulders:
        shoulder_weights(name, rig, T)
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print("PREPPED", out)


def main():
    a = args()
    if a[0] == "texture":
        save_texture(a[1], a[2], a[3] if len(a) > 3 else None)
    elif a[0] == "hair":
        solid_hair(a[1], float(a[2]) if len(a) > 2 else 0.007)
    elif a[0] == "build":
        build(a[1], a[2], a[3])
    elif a[0] == "prep":
        flags = set(a[5:])
        prep(a[1], a[2], a[3], a[4], hands="nohands" not in flags, shoulders="noshoulders" not in flags)
    elif a[0] == "render":
        frames = []
        for part in a[2].split(","):  # "0,30,66" or a range, "0-122"
            lo, _, hi = part.partition("-")
            frames += list(range(int(lo), int(hi or lo) + 1))
        render(a[1], frames)


if __name__ == "__main__":
    main()
