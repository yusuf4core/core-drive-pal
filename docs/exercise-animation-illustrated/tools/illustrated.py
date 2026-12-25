# The illustrated look, run inside Blender. The motion, solving and per-frame measuring are the 3D pilot's
# (../exercise-animation-3d-pilot/tools/pilot3d.py), unchanged; this file swaps its studio and materials for:
#   - flat colour with one cel-shade tone per colour (EEVEE, Shader to RGB),
#   - Freestyle ink lines on their own render pass, so one render gives dark lines (light mode) and light lines
#     (dark mode),
#   - transparent background, no floor, no shadows.
import json
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
PILOT3D = os.path.normpath(os.path.join(ROOT, "..", "exercise-animation-3d-pilot", "tools"))
sys.path.insert(0, PILOT3D)
import pilot3d  # noqa: E402

pilot3d.ROOT = ROOT
pilot3d.BUILD = os.path.join(ROOT, "build")

# Colours from the character sheets in reference/ (picked by eye, then set as one flat value each).
PALETTE = {
    "male": {"skin": "#D0915F", "hair": "#2B211C", "top": "#46474D", "shorts": "#1F2023"},
    "female": {"skin": "#DCA27A", "hair": "#5A3A27", "top": "#46474D", "shorts": "#1F2023"},
}
COMMON = {"sock": "#F5F5F3", "shoe": "#F7F7F5", "sole": "#E4E4E6", "accent": "#5802AE", "iris": "#3B2A20",
          "eye": "#FAFAF7", "steel": "#C3C6CC", "plate": "#3A3C42", "frame": "#5C606A"}
PERFORMANCE = "#BF5AF2"  # Performance, dark theme value: reads on skin and through dark cloth
TINT = {"skin": 0.24, "cloth": 0.08}
SHADE = 0.74  # one shade tone per colour: the base colour darkened, with a slight cool shift
THRESHOLD = 0.42  # light level below which a surface takes its shade tone
LINE = {"outline": 2.3, "detail": 1.15, "muscle": 0.9}  # line widths in pixels at 720 px
MUSCLE_LINES = {"male": True, "female": False}  # placeholders only: muscle lines on the male's arms and legs

# Three-quarter front only, closer than the 3D pilot: the figure fills more of the frame.
pilot3d.CAMERAS = {
    "pull-up": {"three-quarter": (36, 8, 4.3, 50)},
    "back-squat": {"three-quarter": (36, 10, 3.55, 50)},
    "romanian-deadlift": {"three-quarter": (36, 10, 3.45, 50)},
}
# Her hips are wider and her shorts hang off the thigh: the hands go a little wider to pass outside them.
pilot3d.RDL_GRIP_OUT = {"male": 0.14, "female": 0.155}
pilot3d.TARGET_Z = {"pull-up": 1.19, "back-squat": 1.0, "romanian-deadlift": 0.86}


def lin(hexstr):
    return pilot3d.srgb(hexstr)


def shade_of(c):
    r, g, b = c
    return (r * SHADE * 0.97, g * SHADE * 0.97, b * SHADE * 1.04)


# Commissioned characters (README.md): meshes named <body>.<part>, one vertex group per app muscle region on the
# body (muscle.<region>), every material one flat colour. Files without muscle groups are the MPFB placeholders.
PARTS = {"body": "skin", "hair": "hair", "top": "top", "shorts": "shorts", "shoes": "shoes", "socks": "socks",
         "eyes": "eyes", "brows": "brows"}
CLOTH = ("top", "shorts", "socks")
MUSCLE_PREFIX = "muscle."
with open(os.path.join(HERE, "muscle-weights.json")) as _f:
    MUSCLE_WEIGHTS = json.load(_f)  # pipeline exercise -> {app muscle region: 1 primary or 0.5 secondary}


def commissioned(B):
    return any(g.name.startswith(MUSCLE_PREFIX) for g in B.body.vertex_groups)


def kind_of(name):
    n = name.lower()
    part = n.rsplit(".", 1)[-1]
    if part in PARTS:
        return PARTS[part]
    if "shoes" in n:
        return "shoes"
    if "shirt" in n or "casualsuit" in n:
        return "top"
    if "pants" in n:
        return "shorts"
    if "high-poly" in n:
        return "eyes"
    if "eyebrow" in n:
        return "brows"
    if any(h in n for h in ("short0", "ponytail", "bob0", "hair")):
        return "hair"
    if n.endswith(".body"):
        return "skin"
    return None


# The pilot tints clothes by whether it has a colour for them.
pilot3d.clothes_colour = lambda name: "x" if kind_of(name) in ("top", "shorts", "shoes", "socks") else None
_pilot_paint_working = pilot3d.paint_working


def paint_working(B, ex_id):
    """The Performance tint mask. With the artist's muscle groups: per vertex, the highest of (region weight from
    packages/core: 1 primary, 0.5 secondary) x (group weight), copied to the clothes from the nearest skin vertex.
    Without them (placeholders): the 3D pilot's estimate from bone weights."""
    if B.body.get("figure"):   # the muscle-map figures are coloured when the stills are drawn (tools/figure_style.py)
        for o in B.meshes:
            pilot3d.write_mask(o, np.zeros(len(o.data.vertices)))
        return None
    if not commissioned(B):
        return _pilot_paint_working(B, ex_id)
    body = B.body
    n = len(body.data.vertices)
    weights = MUSCLE_WEIGHTS[ex_id]
    idx = {g.index: g.name[len(MUSCLE_PREFIX):] for g in body.vertex_groups if g.name.startswith(MUSCLE_PREFIX)}
    unknown = sorted(set(idx.values()) - set(MUSCLE_WEIGHTS["_regions"]))
    if unknown:
        raise ValueError(f"muscle groups not in the app's muscle map: {unknown}")
    mask = np.zeros(n)
    for v in body.data.vertices:
        for g in v.groups:
            region = idx.get(g.group)
            if region in weights:
                mask[v.index] = max(mask[v.index], weights[region] * g.weight)
    pilot3d.write_mask(body, mask)
    co = np.array([(body.matrix_world @ v.co)[:] for v in body.data.vertices])
    kd = pilot3d.KDTree(n)
    for i, c in enumerate(co):
        kd.insert(c, i)
    kd.balance()
    for o in B.meshes:
        if o == body:
            continue
        m = np.zeros(len(o.data.vertices))
        if kind_of(o.name) in CLOTH:
            for i, v in enumerate(o.data.vertices):
                _, j, dist = kd.find(o.matrix_world @ v.co)
                m[i] = mask[j] if dist < 0.08 else 0.0
        pilot3d.write_mask(o, m)
    return mask


pilot3d.paint_working = paint_working


def toon(name, colour, tint=0.0, image=None, alpha_clip=False, two_tone=None, shade=None, linear=False):
    """Flat colour plus one shade tone, from a white diffuse lit by the key light. Optional Performance tint by the
    'work' attribute; optional texture-driven two tones (eyes); optional alpha clip (brows)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    L = nt.links.new
    out = N("ShaderNodeOutputMaterial")
    diff = N("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1, 1, 1, 1)
    s2r = N("ShaderNodeShaderToRGB")
    L(diff.outputs[0], s2r.inputs[0])
    bw = N("ShaderNodeRGBToBW")
    L(s2r.outputs["Color"], bw.inputs[0])
    step = N("ShaderNodeMath")
    step.operation = "GREATER_THAN"
    step.inputs[1].default_value = THRESHOLD
    L(bw.outputs[0], step.inputs[0])

    def colour_socket(c):
        rgb = N("ShaderNodeRGB")
        rgb.outputs[0].default_value = (*c, 1)
        return rgb.outputs[0]

    if two_tone and image is not None:
        tex = N("ShaderNodeTexImage")
        tex.image = image
        lum = N("ShaderNodeRGBToBW")
        L(tex.outputs["Color"], lum.inputs[0])
        gt = N("ShaderNodeMath")
        gt.operation = "GREATER_THAN"
        gt.inputs[1].default_value = 0.42
        L(lum.outputs[0], gt.inputs[0])
        pick = N("ShaderNodeMix")
        pick.data_type = "RGBA"
        L(gt.outputs[0], pick.inputs["Factor"])
        L(colour_socket(lin(two_tone[0])), pick.inputs["A"])
        L(colour_socket(lin(two_tone[1])), pick.inputs["B"])
        base = pick.outputs["Result"]
        shade = base
    else:
        c = tuple(colour) if linear else lin(colour)
        sc = (tuple(shade) if linear else lin(shade)) if shade is not None else shade_of(c)
        base, shade = colour_socket(c), colour_socket(sc)
    if tint > 0:
        attr = N("ShaderNodeAttribute")
        attr.attribute_type = "GEOMETRY"
        attr.attribute_name = "work"
        mul = N("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = tint
        L(attr.outputs["Fac"], mul.inputs[0])
        p = lin(PERFORMANCE)
        for which in ("base", "shade"):
            mix = N("ShaderNodeMix")
            mix.data_type = "RGBA"
            L(mul.outputs[0], mix.inputs["Factor"])
            L(base if which == "base" else shade, mix.inputs["A"])
            L(colour_socket(p if which == "base" else shade_of(p)), mix.inputs["B"])
            if which == "base":
                base = mix.outputs["Result"]
            else:
                shade = mix.outputs["Result"]
    cel = N("ShaderNodeMix")
    cel.data_type = "RGBA"
    L(step.outputs[0], cel.inputs["Factor"])
    L(shade, cel.inputs["A"])
    L(base, cel.inputs["B"])
    em = N("ShaderNodeEmission")
    L(cel.outputs["Result"], em.inputs["Color"])
    if alpha_clip and image is not None:
        tex = N("ShaderNodeTexImage")
        tex.image = image
        gt = N("ShaderNodeMath")
        gt.operation = "GREATER_THAN"
        gt.inputs[1].default_value = 0.5
        L(tex.outputs["Alpha"], gt.inputs[0])
        mixs = N("ShaderNodeMixShader")
        L(gt.outputs[0], mixs.inputs["Fac"])
        L(N("ShaderNodeBsdfTransparent").outputs[0], mixs.inputs[1])
        L(em.outputs[0], mixs.inputs[2])
        L(mixs.outputs[0], out.inputs["Surface"])
        m.surface_render_method = "DITHERED"
    else:
        L(em.outputs[0], out.inputs["Surface"])
    return m


def first_image(mat, prefer=("diffuse", "color", "")):
    if mat is None or not mat.use_nodes:
        return None
    imgs = [n.image for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image]
    for p in prefer:
        for im in imgs:
            if p in im.name.lower():
                return im
    return None


def assign(o, mats, index=None):
    o.data.materials.clear()
    for m in mats:
        o.data.materials.append(m)
    if index is not None:
        o.data.polygons.foreach_set("material_index", index)


def shoe_regions(B, o):
    """Socks above the collar, a sole band, a violet heel counter, the rest white."""
    me = o.data
    co = np.array([(o.matrix_world @ v.co)[:] for v in me.vertices])
    rig = B.rig
    idx = np.zeros(len(me.polygons), dtype=np.int32)
    for s in ("l", "r"):
        ankle = rig.matrix_world @ rig.data.bones[f"foot_{s}"].head_local
        sign = 1 if s == "l" else -1
        side = co[:, 0] * sign > 0
        sole = co[side][:, 2].min()
        heel = co[side][:, 1].max()
        toe = co[side][:, 1].min()
        for p in me.polygons:
            c = co[list(p.vertices)].mean(0)
            if c[0] * sign <= 0:
                continue
            h = c[2] - sole
            along = (heel - c[1]) / (heel - toe)  # 0 at the heel, 1 at the toe
            if c[2] > ankle.z + 0.012:
                idx[p.index] = 1  # sock
            elif h < 0.016:
                idx[p.index] = 2  # sole
            elif along < 0.24 and h < 0.075:
                idx[p.index] = 3  # heel counter
    return idx


def smooth_cloth_masks(B, rounds=12):
    """The pilot copies the muscle mask to clothes by nearest skin vertex, which is patchy on loose cloth: blur it
    along the garment's own edges so the tint reads as a soft glow through the fabric."""
    for o in B.meshes:
        if kind_of(o.name) not in ("top", "shorts"):
            continue
        me = o.data
        a = me.color_attributes.get("work")
        if a is None:
            continue
        n = len(me.vertices)
        c = np.empty(n * 4, dtype=np.float32)
        a.data.foreach_get("color", c)
        m = c[0::4].astype(np.float64)
        e = np.empty(len(me.edges) * 2, dtype=np.int32)
        me.edges.foreach_get("vertices", e)
        e = e.reshape(-1, 2)
        for _ in range(rounds):
            acc, cnt = np.zeros(n), np.zeros(n)
            np.add.at(acc, e[:, 0], m[e[:, 1]])
            np.add.at(acc, e[:, 1], m[e[:, 0]])
            np.add.at(cnt, e[:, 0], 1)
            np.add.at(cnt, e[:, 1], 1)
            m = 0.4 * m + 0.6 * acc / np.maximum(cnt, 1)
        pilot3d.write_mask(o, m)


def mark_muscle_faces(B):
    """Freestyle face marks on the skin of the arms and legs: the only places muscle lines are drawn."""
    body = B.body
    names = {g.index: g.name for g in body.vertex_groups}
    limb = np.zeros(len(body.data.vertices), dtype=bool)
    for v in body.data.vertices:
        best, bw = "", 0.0
        for g in v.groups:
            nm = names.get(g.group, "")
            if nm in B.rig.data.bones and g.weight > bw:
                best, bw = nm, g.weight
        limb[v.index] = best.startswith(("thigh_", "calf_", "upperarm_", "lowerarm_"))
    me = body.data
    a = me.attributes.get("freestyle_face") or me.attributes.new("freestyle_face", "BOOLEAN", "FACE")
    a.data.foreach_set("value", [bool(limb[list(p.vertices)].all()) for p in me.polygons])


def flat_colour(m):
    """An artist's material as one linear colour: the Principled BSDF's Base Color, else the viewport colour."""
    if m.use_nodes:
        b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if b is not None:
            return tuple(b.inputs["Base Color"].default_value[:3])
    return tuple(m.diffuse_color[:3])


def commissioned_materials(B):
    """Every material becomes its toon version, keeping its own colour. Its shade tone is the material's custom
    property 'shade' (a hex colour) if set, otherwise worked out. Material names starting 'noline' and the brows draw
    no ink lines. Freestyle edge and face marks in the file are kept."""
    nolines = bpy.data.collections.get("nolines") or bpy.data.collections.new("nolines")
    if nolines.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(nolines)
    for o in B.meshes:
        k = kind_of(o.name)
        tint = TINT["skin"] if k == "skin" else TINT["cloth"] if k in CLOTH else 0.0
        for slot in o.material_slots:
            m = slot.material
            if m is None:
                continue
            shade = m.get("shade")
            slot.material = toon(m.name, flat_colour(m), tint=tint, linear=True,
                                 shade=lin(shade) if isinstance(shade, str) else None)
        if k == "brows" or any(s.material and s.material.name.startswith("noline") for s in o.material_slots):
            if o.name not in nolines.objects:
                nolines.objects.link(o)


def set_materials(B):
    if commissioned(B):
        smooth_cloth_masks(B, rounds=4)
        commissioned_materials(B)
        return
    smooth_cloth_masks(B)
    if MUSCLE_LINES[B.name]:
        mark_muscle_faces(B)
    pal = PALETTE[B.name]
    col = {**COMMON, **pal}
    for o in B.meshes:
        k = kind_of(o.name)
        old = o.data.materials[0] if o.data.materials else None
        if k == "skin":
            assign(o, [toon("skin", col["skin"], tint=TINT["skin"])])
        elif k in ("top", "shorts"):
            assign(o, [toon(k, col[k], tint=TINT["cloth"])])
        elif k == "hair":
            assign(o, [toon("hair", col["hair"])])
        elif k == "eyes":
            assign(o, [toon("eyes", None, image=first_image(old), two_tone=(col["iris"], col["eye"]))])
        elif k == "brows":
            assign(o, [toon("brows", col["hair"], image=first_image(old), alpha_clip=True)])
            nolines = bpy.data.collections.get("nolines") or bpy.data.collections.new("nolines")
            if nolines.name not in bpy.context.scene.collection.children:
                bpy.context.scene.collection.children.link(nolines)
            nolines.objects.link(o)
        elif k == "shoes":
            assign(o, [toon("shoe", col["shoe"]), toon("sock", col["sock"]), toon("sole", col["sole"]),
                       toon("accent", col["accent"])], shoe_regions(B, o))


pilot3d.set_materials = set_materials


def kit_materials():
    steel, plate, frame = toon("steel", COMMON["steel"]), toon("plate", COMMON["plate"]), toon("frame", COMMON["frame"])
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        n = o.name
        if n.startswith(("shaft", "collar", "sleeve", "pullup_bar")):
            assign(o, [steel])
        elif n.startswith("plate"):
            assign(o, [plate])
        elif n.startswith(("upright", "foot")):
            assign(o, [frame])


def muscle_lines(sc):
    """Muscle definition lines (suggestive contours) only where the body has Freestyle face marks: on the placeholder
    male, the arms and legs; on a commissioned body, wherever the artist marked faces."""
    body = next((o for o in bpy.data.objects if o.name.endswith(".body")), None)
    if body is None:
        return False
    a = body.data.attributes.get("freestyle_face")
    if a is None:
        return False
    v = np.zeros(len(body.data.polygons), dtype=bool)
    a.data.foreach_get("value", v)
    return bool(v.any())


def lines(sc):
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = "ABSOLUTE"
    vl = sc.view_layers[0]
    fs = vl.freestyle_settings
    fs.as_render_pass = False  # the pass is not written to files; tools/render_clip.py renders lines on their own
    fs.crease_angle = __import__("math").radians(118)
    fs.use_suggestive_contours = True
    fs.use_culling = False
    fs.use_smoothness = True
    for ls in list(fs.linesets):
        fs.linesets.remove(ls)
    nolines = bpy.data.collections.get("nolines")

    def lineset(name, width, **types):
        ls = fs.linesets.new(name)
        ls.select_by_visibility = True
        ls.visibility = "VISIBLE"
        ls.select_by_edge_types = True
        ls.edge_type_combination = "OR"
        for t in ("silhouette", "border", "crease", "ridge_valley", "suggestive_contour", "material_boundary",
                  "contour", "external_contour", "edge_mark"):
            setattr(ls, f"select_{t}", bool(types.get(t)))
        if nolines:
            ls.select_by_collection = True
            ls.collection = nolines
            ls.collection_negation = "EXCLUSIVE"
        st = ls.linestyle
        st.color = (0, 0, 0)
        st.thickness = width
        st.thickness_position = "CENTER"
        st.caps = "ROUND"
        st.chaining = "PLAIN"
        st.use_same_object = True
        return ls

    lineset("outline", LINE["outline"], silhouette=True, border=True, external_contour=True, contour=True)
    lineset("detail", LINE["detail"], crease=True, material_boundary=True, edge_mark=True)
    if muscle_lines(sc):
        ls = lineset("muscle", LINE["muscle"], suggestive_contour=True)
        ls.select_by_face_marks = True
        ls.face_mark_condition = "ONE"
        ls.face_mark_negation = "INCLUSIVE"


def studio(view_target, cam_specs, res=720):
    sc = bpy.context.scene
    sc["body"] = next(o.name.split(".")[0] for o in bpy.data.objects if o.name.endswith(".body"))
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 16
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.fps = pilot3d.FPS
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    world = bpy.data.worlds.new("flat")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    sc.world = world
    # One key light from above, front and to the camera's left: it only decides which side takes the shade tone.
    sun = bpy.data.lights.new("key", "SUN")
    sun.energy = 3.0
    sun.use_shadow = False
    so = bpy.data.objects.new("key", sun)
    sc.collection.objects.link(so)
    so.rotation_euler = (pilot3d.D(48), 0, pilot3d.D(-38))
    kit_materials()
    lines(sc)
    cams = {}
    for name, (az, el, dist, lens) in cam_specs.items():
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        co = bpy.data.objects.new(name, cd)
        sc.collection.objects.link(co)
        a, e = pilot3d.D(az), pilot3d.D(el)
        co.location = view_target.location + pilot3d.Vector((np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e))) * dist
        t = co.constraints.new("TRACK_TO")
        t.target = view_target
        t.track_axis = "TRACK_NEGATIVE_Z"
        t.up_axis = "UP_Y"
        cams[name] = co
    sc.camera = cams.get("three-quarter")
    return cams


pilot3d.studio = studio
