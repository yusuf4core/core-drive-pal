"""Exercise stills in the flat-figure style (tools/flat_style.py): the start, end and any middle pose of a built clip,
light and dark, from one orthographic camera that frames every pose, so the stills line up for a crossfade.

    blender -b build/textured/<ex>.<body>.blend -P tools/flat_stills.py -- <out dir> <ex> <body> <frames json>
            <azimuth> <elevation> <muscle regions, comma separated>

frames json: {"start": 0, "end": 64} (and "middle"). Writes <out dir>/<ex>-<body>-<position>-<light|dark>.png at
1024 px, transparent.

Optional 8th argument, options json: {"joint": "knee" (the main working joint, for the visibility check),
"focus": "upper" (frame the body from the hips up, for small movements), "zoom": 1.0}.

December 2026: clean region masks (tools/flat_masks.py) instead of the bodies' muscle groups and the garments' own
overlap; the ponytail smoothed; framing on the figure at one scale per body, equipment cropped to what the hands hold;
a visibility pass (equipment over the figure, face, hands, working joint) written beside the stills.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flat_style as S  # noqa: E402
import flat_masks  # noqa: E402
import figure_style  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402

PART_OF = {"body": "body", "hair": "body", "hands": "body", "top": "top", "shorts": "shorts", "socks": "socks",
           "shoes": "shoes"}


def figure_part(o, body):
    if not o.name.startswith(body + "."):
        return None
    return PART_OF.get(o.name.split(".", 1)[1].split(".")[0], "body")


def material(name, colour, highlight):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    base = nt.nodes.new("ShaderNodeRGB")
    base.outputs[0].default_value = (*colour, 1)
    if highlight:
        attr = nt.nodes.new("ShaderNodeAttribute")
        attr.attribute_type = "GEOMETRY"
        attr.attribute_name = "work"
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "GREATER_THAN"   # a hard edge: the highlight reads as a shape
        mul.inputs[1].default_value = 0.5
        nt.links.new(attr.outputs["Fac"], mul.inputs[0])
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        nt.links.new(mul.outputs[0], mix.inputs["Factor"])
        nt.links.new(base.outputs[0], mix.inputs["A"])
        mix.inputs["B"].default_value = (*S.rgb(S.highlighted(highlight)), 1)
        nt.links.new(mix.outputs["Result"], em.inputs["Color"])
    else:
        nt.links.new(base.outputs[0], em.inputs["Color"])
    return m


def body_material(mode):
    """The body: skin, or the colour of the garment over it (cover fields, a hard edge at 0.5), with the highlight
    over whichever it is (the work field, a hard edge at 0.5)."""
    st = S.STYLE[mode]
    m = bpy.data.materials.get(f"flat.body_regions.{mode}") or bpy.data.materials.new(f"flat.body_regions.{mode}")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(em.outputs[0], out.inputs["Surface"])

    def step(attr_name):
        a = nt.nodes.new("ShaderNodeAttribute")
        a.attribute_type = "GEOMETRY"
        a.attribute_name = attr_name
        g = nt.nodes.new("ShaderNodeMath")
        g.operation = "GREATER_THAN"
        g.inputs[1].default_value = 0.5
        nt.links.new(a.outputs["Fac"], g.inputs[0])
        return g.outputs[0]

    def chain(colours):
        prev = None
        for key, fac in colours:
            rgb = nt.nodes.new("ShaderNodeRGB")
            rgb.outputs[0].default_value = (*S.rgb(key), 1)
            if prev is None:
                prev = rgb.outputs[0]
                continue
            mx = nt.nodes.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            nt.links.new(fac, mx.inputs["Factor"])
            nt.links.new(prev, mx.inputs["A"])
            nt.links.new(rgb.outputs[0], mx.inputs["B"])
            prev = mx.outputs["Result"]
        return prev

    order = [("body", None), ("socks", step("cover_socks")), ("shorts", step("cover_shorts")), ("top", step("cover_top"))]
    base = chain([(st[k], f) for k, f in order])
    hi = chain([(S.highlighted(st[k]), f) for k, f in order])
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    nt.links.new(step("work"), mx.inputs["Factor"])
    nt.links.new(base, mx.inputs["A"])
    nt.links.new(hi, mx.inputs["B"])
    nt.links.new(mx.outputs["Result"], em.inputs["Color"])
    return m


CLIP = None      # the exercise, for the muscle-map figures


def is_figure(body_name):
    return bool(bpy.data.objects[f"{body_name}.body"].get("figure"))


def figure_material(body_name, mode):
    """The muscle-map figure's skin: the app's map painted in this exercise's colours (tools/figure_regions.py)."""
    base = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "characters", "figure", body_name)
    labels = json.load(open(base + ".regions.json"))
    if labels["map_sha"] != figure_style.MAP["sha"]:
        raise SystemExit("the figure was painted from an older muscle map: run tools/build_figures.sh")
    src = bpy.data.images.load(base + ".regions.png", check_existing=True)
    src.colorspace_settings.name = "Non-Color"
    w, h = src.size
    px = np.empty(w * h * 4, np.float32)
    src.pixels.foreach_get(px)
    parts = bpy.data.images.load(base + ".sides.png", check_existing=True)
    parts.colorspace_settings.name = "Non-Color"
    qx = np.empty(w * h * 4, np.float32)
    parts.pixels.foreach_get(qx)
    lut = np.ones((8, 256, 4), np.float32)
    for part in range(8):
        for k, c in figure_style.palette(labels["labels"], CLIP, mode, part).items():
            lut[part, k, :3] = S.rgb(c)
    im = bpy.data.images.new(f"figure.{mode}", w, h, float_buffer=True)
    im.colorspace_settings.name = "Linear Rec.709"
    im.pixels.foreach_set(lut[np.round(qx[0::4] * 255).astype(int), np.round(px[0::4] * 255).astype(int)].ravel())
    m = bpy.data.materials.new(f"figure.{mode}")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out, em, tex = (nt.nodes.new(n) for n in ("ShaderNodeOutputMaterial", "ShaderNodeEmission", "ShaderNodeTexImage"))
    tex.image = im
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


def set_colours(body_name, mode):
    st = S.STYLE[mode]
    fig = is_figure(body_name)
    if fig:
        st = {**st, **figure_style.colours(mode)}
    mats = {k: material(f"flat.{k}", S.rgb(st[k]), st[k] if k in ("top", "shorts", "socks") else None)
            for k in ("body", "top", "shorts", "socks", "shoes")}
    body_mat = figure_material(body_name, mode) if fig else body_material(mode)
    if fig:
        mats["hair"] = material("flat.hair", S.rgb(st["hair"]), None)
    kit = material("flat.kit", S.rgb(st["kit"]), False)
    kit_dark = material("flat.kit_dark", S.rgb(st["kit_dark"]), False)
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        part = figure_part(o, body_name)
        if part:
            mat = body_mat if o.name == f"{body_name}.body" else mats["hair"] if fig and ".hair" in o.name else mats[part]
        else:
            # Plates, frames and pads a shade darker than bars and handles, so the kit reads as parts.
            dark = any(s.material and s.material.name.split(".")[0] in ("plate", "frame", "pad", "rubber", "seat",
                                                                        "bench", "weight") for s in o.material_slots)
            if fig:          # remembered: the second mode finds this mode's materials here, not the kit's own names
                dark = o.get("kit_dark", int(dark))
                o["kit_dark"] = int(dark)
            mat = kit_dark if dark else kit
            if fig and o.get("kit_face"):
                mat = material("flat.kit_face", S.rgb(st["kit_face"]), False)
            if fig and (o.name == "mat" or o.get("quiet")):   # the floor: quiet, so hands and feet read on it
                mat = material("flat.mat", S.rgb(st["mat"]), False)
            if fig and o.get("cloth"):          # a folded towel: a shade off the mat, no dark slab
                mat = material("flat.cloth", S.rgb(figure_style.mix(st["mat"], st["kit"], 0.28)), False)
        if not o.material_slots:
            o.data.materials.append(mat)
        for s in o.material_slots:
            s.material = mat
        if fig and part == "shoes" and len(o.material_slots) > 1:
            o.material_slots[1].material = material("flat.sole", S.rgb(st["sole"]), None)
    for ls, key in ((FIG_LS, "outline"), (KIT_LS, "kit_outline")):
        ls.linestyle.color = S.rgb(st[key])


def drop_islands_group():
    """Geometry nodes: delete loose pieces of the hair (stray strands) with fewer than S.HAIR_MIN_ISLAND vertices."""
    ng = bpy.data.node_groups.get("flat.drop_islands")
    if ng:
        return ng
    ng = bpy.data.node_groups.new("flat.drop_islands", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n, L = ng.nodes, ng.links
    gi, go = n.new("NodeGroupInput"), n.new("NodeGroupOutput")
    isl = n.new("GeometryNodeInputMeshIsland")
    acc = n.new("GeometryNodeAccumulateField")
    acc.data_type = "INT"
    acc.domain = "POINT"
    acc.inputs[0].default_value = 1
    L.new(isl.outputs["Island Index"], acc.inputs["Group ID"] if "Group ID" in acc.inputs else acc.inputs[1])
    cmp = n.new("FunctionNodeCompare")
    cmp.data_type = "FLOAT"
    cmp.operation = "LESS_THAN"
    L.new(acc.outputs["Total"], cmp.inputs[0])
    cmp.inputs[1].default_value = float(S.HAIR_MIN_ISLAND)
    dele = n.new("GeometryNodeDeleteGeometry")
    dele.domain = "POINT"
    L.new(gi.outputs[0], dele.inputs["Geometry"])
    L.new(cmp.outputs[0], dele.inputs["Selection"])
    L.new(dele.outputs[0], go.inputs[0])
    return ng


def tidy_geometry(body_name):
    """The hair as one smooth shape (no strand noise in the outline), and the garments layered a few millimetres
    apart, the top over the shorts, so their edges meet cleanly instead of crossing."""
    if is_figure(body_name):   # one clean mesh already: only rounded off
        for o in bpy.data.objects:
            if o.type == "MESH" and o.name.startswith(body_name + "."):
                m = o.modifiers.new("flat_round", "SUBSURF")
                m.levels = m.render_levels = 1 if o.name.endswith(".body") else 2
                m.uv_smooth = "NONE"
        return
    for o in bpy.data.objects:
        if o.type != "MESH" or not o.name.startswith(body_name + "."):
            continue
        part = o.name.split(".", 1)[1].split(".")[0]
        if part == "hair":
            # Long hair (a ponytail) as one smooth shape; short hair is a thin cap that a remesh breaks into specks,
            # so it is only smoothed.
            long_hair = np.ptp(flat_masks.rest_points(o)[:, 2]) > S.LONG_HAIR_M
            sol = o.modifiers.new("flat_solid", "SOLIDIFY")   # a closed shell, so the remesh keeps a thin cap whole
            sol.thickness = 0.006
            r = o.modifiers.new("flat_remesh", "REMESH")
            r.mode = "VOXEL"
            r.voxel_size = S.HAIR_VOXEL_M if long_hair else S.SHORT_HAIR_VOXEL_M
            r.use_smooth_shade = True
            sm = o.modifiers.new("flat_smooth", "SMOOTH")
            sm.factor = 1.0
            sm.iterations = S.HAIR_SMOOTH_ITERS if long_hair else 3
            g = o.modifiers.new("flat_islands", "NODES")
            g.node_group = drop_islands_group()
        elif part in S.GARMENT_OFFSET_M:
            # Small folds smoothed out of the cloth, so its outline is clean.
            sm = o.modifiers.new("flat_smooth", "SMOOTH")
            sm.factor = 0.8
            sm.iterations = S.GARMENT_SMOOTH_ITERS
            d = o.modifiers.new("flat_layer", "DISPLACE")
            d.mid_level = 0.0
            d.strength = S.GARMENT_OFFSET_M[part]


def visible_meshes():
    return [o for o in bpy.data.objects if o.type == "MESH" and not o.hide_render and len(o.data.vertices)]


def points_at(frame, only=None):
    sc = bpy.context.scene
    sc.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in visible_meshes():
        if only is not None and not only(o):
            continue
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        co = np.empty(len(m.vertices) * 3)
        m.vertices.foreach_get("co", co)
        mw = np.array(e.matrix_world)
        out.append(co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3])
        e.to_mesh_clear()
    # No equipment at all (a lunge, a body-weight squat): nothing to join.
    return np.concatenate(out) if out else np.empty((0, 3))


FIG_LS = KIT_LS = None


def figure_kit(body_name):
    """For the muscle-map figures: a pale sole on the shoes, a raised face on plates and dumbbell heads so they read
    as round weights, and flat-shaded equipment (smooth shading put stray outlines inside round bars)."""
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            continue
        if o.name == f"{body_name}.shoes":
            me = o.data
            while len(me.materials) < 2:
                me.materials.append(None)
            for q in me.polygons:
                q.material_index = int(max(me.vertices[v].co.z for v in q.vertices) < 0.0201)
        elif figure_part(o, body_name) is None:
            for q in o.data.polygons:
                q.use_smooth = False
            if o.name.startswith(("plate", "trap_plate")) or "_head" in o.name:
                f = o.copy()
                f.data = o.data.copy()
                co = np.array([v.co[:] for v in f.data.vertices])
                dim = np.ptp(co, axis=0)
                ax = int(np.argmin(np.abs(dim - np.median(dim)) < 1e-4 * dim.max()))
                k = np.full(3, 0.70)
                k[ax] = 1.02
                mid = (co.max(0) + co.min(0)) / 2
                f.data.vertices.foreach_set("co", ((co - mid) * k + mid).ravel())
                f.data.update()
                f.name = "face_" + o.name
                f["kit_face"] = 1
                for c in o.users_collection:
                    c.objects.link(f)


def outlines(sc, body_name):
    """Freestyle silhouette lines only (the outer outline, and where a limb passes in front of the body), the figure
    and the kit each in their own colour."""
    global FIG_LS, KIT_LS
    fig = bpy.data.collections.new("figure")
    kit = bpy.data.collections.new("kit")
    sc.collection.children.link(fig)
    sc.collection.children.link(kit)
    for o in bpy.data.objects:
        if o.type == "MESH":
            if (o.name == "mat" or o.get("quiet") or o.get("cloth") or o.get("kit_face")) and is_figure(body_name):
                continue             # the floor has no outline: with one it read as a block the hands sank into
            (fig if figure_part(o, body_name) else kit).objects.link(o)
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = "ABSOLUTE"
    vl = sc.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    for ls in list(fs.linesets):
        fs.linesets.remove(ls)
    made = []
    for name, coll in (("figure", fig), ("kit", kit)):
        ls = fs.linesets.new(name)
        ls.select_by_visibility = True
        ls.visibility = "VISIBLE"
        ls.select_by_edge_types = True
        for t in ("silhouette", "border", "crease", "ridge_valley", "suggestive_contour", "material_boundary",
                  "contour", "external_contour", "edge_mark"):
            setattr(ls, f"select_{t}", False)
        ls.select_silhouette = True
        ls.select_external_contour = True
        ls.select_by_collection = True
        ls.collection = coll
        ls.linestyle = bpy.data.linestyles.new(name)
        ls.linestyle.thickness = S.LINE_PX * sc.render.resolution_x / S.SIZE
        ls.linestyle.caps = "ROUND"
        made.append(ls)
    FIG_LS, KIT_LS = made


JOINT_BONES = {"knee": "calf", "hip": "thigh", "elbow": "lowerarm", "shoulder": "upperarm", "ankle": "foot",
               "wrist": "hand"}


def bone_world(arm, name, where="head"):
    pb = arm.pose.bones[name]
    return arm.matrix_world @ (pb.head if where == "head" else (pb.head + pb.tail) / 2)


def frame_points(body_name, arm, frames, focus=None, whole=()):
    """What the camera frames: the figure in every pose, plus the equipment within HELD_M of a hand (what the hands
    hold), so racks, towers and long bars are cropped to what the exercise needs. whole: names (or their beginnings)
    of equipment that must be wholly in the picture, as the spec's camera asks ("full equipment in frame": third-pass
    review, 22 December 2026)."""
    out = []
    for f in frames.values():
        fig = points_at(f, lambda o: figure_part(o, body_name) is not None)
        if focus == "upper":
            hip_z = min(bone_world(arm, f"thigh_{s}").z for s in "lr")
            fig = fig[fig[:, 2] > hip_z - 0.10]
        elif focus == "lower":
            # A movement at the ankles (a calf raise): the legs from mid-thigh down.
            knee_z = max(bone_world(arm, f"calf_{s}").z for s in "lr")
            fig = fig[fig[:, 2] < knee_z + 0.22]
        kit = points_at(f, lambda o: figure_part(o, body_name) is None)
        hands = np.array([list(bone_world(arm, f"hand_{s}", "mid")) for s in "lr"])
        if len(kit):
            d = np.min(np.linalg.norm(kit[:, None, :] - hands[None, :, :], axis=2), axis=1)
            kit = kit[d < S.HELD_M]
            if focus == "upper":
                kit = kit[kit[:, 2] > fig[:, 2].min()]
            elif focus == "lower":
                kit = kit[kit[:, 2] < fig[:, 2].max()]
        out += [fig, kit]
        if whole:
            out.append(points_at(f, lambda o: figure_part(o, body_name) is None and o.name.startswith(tuple(whole))))
    return np.concatenate([o for o in out if len(o)])


def emission(name, colour):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*colour, 1)
    nt.links.new(e.outputs[0], o.inputs["Surface"])
    return m


def read_png(path):
    im = bpy.data.images.load(path)
    w, h = im.size
    px = np.array(im.pixels[:]).reshape(h, w, 4)[::-1]
    bpy.data.images.remove(im)
    return px


def visibility(sc, cam, body_name, arm, frames, joint, out_dir, ex):
    """How much of the figure the equipment covers, and whether it covers the face, the hands (where they hold the
    load) or the main working joint, per position; and how much the figure's outline changes from start to end."""
    keep = (sc.render.resolution_x, sc.render.use_freestyle, sc.eevee.taa_render_samples)
    sc.render.resolution_x = sc.render.resolution_y = S.VIS_SIZE
    sc.render.use_freestyle = False
    sc.eevee.taa_render_samples = 1
    white, black = emission("vis.fig", (1, 1, 1)), emission("vis.kit", (0, 0, 0))
    kit_objs = [o for o in visible_meshes() if figure_part(o, body_name) is None]
    for o in visible_meshes():
        mat = white if figure_part(o, body_name) else black
        for sl in o.material_slots:
            sl.material = mat
    res, masks = {}, {}
    for pos, f in frames.items():
        sc.frame_set(f)
        paths = {}
        for k, hide in (("all", False), ("fig", True)):
            for o in kit_objs:
                o.hide_render = hide
            paths[k] = os.path.join(out_dir, f".vis-{ex}-{body_name}-{pos}-{k}.png")
            sc.render.filepath = paths[k]
            bpy.ops.render.render(write_still=True)
        for o in kit_objs:
            o.hide_render = False
        A, Fg = read_png(paths["all"]), read_png(paths["fig"])
        for pth in paths.values():
            os.remove(pth)
        fig = Fg[..., 3] > 0.5
        seen = (A[..., 3] > 0.5) & (A[..., 0] > 0.5)
        masks[pos] = fig
        cover = 1.0 - seen.sum() / max(fig.sum(), 1)
        n = S.VIS_SIZE

        def covered(co):
            v = world_to_camera_view(sc, cam, co)
            x, y = int(v.x * n), int((1 - v.y) * n)
            win = (slice(max(y - 2, 0), y + 3), slice(max(x - 2, 0), x + 3))
            on = fig[win].sum()
            if on == 0:
                return None
            return float(seen[win].sum()) / on < 0.5

        def depth(co):
            return world_to_camera_view(sc, cam, co).z

        points = {"face": [bone_world(arm, "head", "mid")]}
        kit_pts = points_at(f, lambda o: figure_part(o, body_name) is None)
        for s in "lr":
            h = bone_world(arm, f"hand_{s}", "mid")
            if len(kit_pts) and np.min(np.linalg.norm(kit_pts - np.array(h), axis=1)) < S.HOLD_M:
                points.setdefault("hands", []).append(h)
        if joint in JOINT_BONES:
            pair = [bone_world(arm, f"{JOINT_BONES[joint]}_{s}") for s in "lr"]
            points[joint] = [min(pair, key=depth)]            # the near side
        hits = []
        for what, cos in points.items():
            for co in cos:
                if covered(co):
                    hits.append(what)
        marks = {}
        for sd in "lr":
            for nm, bone in (("shoulder", "upperarm"), ("hip", "thigh"), ("ankle", "foot"), ("knee", "calf")):
                v = world_to_camera_view(sc, cam, bone_world(arm, f"{bone}_{sd}"))
                marks[f"{nm}_{sd}"] = [round(v.x, 4), round(1 - v.y, 4)]
        res[pos] = {"cover": round(float(cover), 3), "covered": sorted(set(hits)), "marks": marks}
    if "start" in masks and "end" in masks:
        a, b = masks["start"], masks["end"]
        res["change"] = round(float((a ^ b).sum()) / max(float((a | b).sum()), 1), 3)
    sc.render.resolution_x = sc.render.resolution_y = keep[0]
    sc.render.use_freestyle, sc.eevee.taa_render_samples = keep[1], keep[2]
    with open(os.path.join(out_dir, f"{ex}-{body_name}.vis.json"), "w") as fh:
        json.dump(res, fh)
    return res


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    out_dir, ex, body_name, frames, az, el = a[0], a[1], a[2], json.loads(a[3]), float(a[4]), float(a[5])
    global CLIP
    CLIP = ex
    regions = [r for r in (a[6].split(",") if len(a) > 6 else []) if r]
    opts = json.loads(a[7]) if len(a) > 7 and a[7] else {}
    sc = bpy.context.scene
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.hide_render = True
    body = bpy.data.objects[f"{body_name}.body"]
    arm = next(m.object for m in body.modifiers if m.type == "ARMATURE")
    if not is_figure(body_name):
        flat_masks.paint(body_name, regions)
    tidy_geometry(body_name)
    if is_figure(body_name):
        figure_kit(body_name)

    d = Vector((math.sin(math.radians(az)) * math.cos(math.radians(el)),
                -math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el))))
    right = (-d).cross(Vector((0, 0, 1))).normalized()
    up = right.cross(-d).normalized()
    pts = frame_points(body_name, arm, frames, opts.get("focus"), opts.get("whole", ()))
    x, y, z = pts @ np.array(right), pts @ np.array(up), pts @ np.array(d)
    cx, cy = (x.min() + x.max()) / 2, (y.min() + y.max()) / 2
    rest_h = float(np.ptp(flat_masks.rest_points(body)[:, 2]))
    least = rest_h * S.FIGURE_SPAN * (S.FOCUS_SPAN if opts.get("focus") else 1.0)
    span = max(max(x.max() - x.min(), y.max() - y.min()) * S.MARGIN, least) / float(opts.get("zoom", 1.0))
    cd = bpy.data.cameras.new("still")
    cd.type = "ORTHO"
    cd.ortho_scale = span
    cd.clip_start, cd.clip_end = 0.01, 100.0
    cam = bpy.data.objects.new("still", cd)
    sc.collection.objects.link(cam)
    zmax = float(np.max(points_at(list(frames.values())[0]) @ np.array(d)))
    cam.matrix_world = (Matrix.Translation(right * cx + up * cy + d * (max(float(z.max()), zmax) + 5.0))
                        @ Matrix((right, up, d)).transposed().to_4x4())
    sc.camera = cam

    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.render.resolution_x = sc.render.resolution_y = S.SIZE
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    if hasattr(sc, "eevee"):
        sc.eevee.taa_render_samples = 16
    outlines(sc, body_name)
    os.makedirs(out_dir, exist_ok=True)
    for mode in ("light",) if os.environ.get("ONLY_LIGHT") else ("light", "dark"):   # one theme is enough to try a view
        set_colours(body_name, mode)
        for pos, f in frames.items():
            sc.frame_set(f)
            if not is_figure(body_name):
                flat_masks.cover_posed(body_name)
            sc.render.filepath = os.path.join(out_dir, f"{ex}-{body_name}-{pos}-{mode}.png")
            bpy.ops.render.render(write_still=True)
    vis = visibility(sc, cam, body_name, arm, frames, opts.get("joint"), out_dir, ex)
    print("FLAT %s %s %s azimuth %.0f elevation %.0f, %.2f m across, muscles %s" % (ex, body_name, frames, az, el, span,
                                                                                 regions))
    print("VIS " + json.dumps(vis))


main()
