# Turns a generated character into the layout the pipeline needs (README.md, "Character spec"), as far as code can.
# Two kinds of model are accepted: a Meshy auto-rigged one (one fused, textured mesh, Mixamo-style 24-bone rig), and
# a model with no rig at all standing in a T-pose (Rodin). For the second, the joints are found on the mesh itself
# and a first set of skin weights comes from Blender's bone heat on those joints (load_rodin); the rest is the same.
#
#   blender -b --factory-startup -P tools/meshy_to_character.py -- <body> <model .glb> <template .blend> <out .blend> [triangles]
#
# RODIN_WEIGHTS=<Hyper3D rigged .glb of the same generation>: for a model with no rig, take the first set of skin
# weights from Hyper3D's own rig (rodin_generate_rigging) instead of bone heat. Each vertex gets the weights of the
# nearest point on the rigged model's surface, its bones renamed to ours; finger weights go to the hand, as with bone
# heat (the hand swap brings its own). The rigged model is lined up with this one by its bounding box first.
# triangles: reduce the mesh to about this many triangles first (a model with no rig only). Such a model also has
# the lighting baked into its skin texture taken out (delight); "keeplight" as a last argument leaves it in.
#
# - Our 53-bone rig, taken from the template (the MPFB placeholder, build/<body>.blend) and fitted to the mesh: legs from
#   Meshy's joints, spine and neck down the middle of the body, arms from the arm's own centre line, and the 30 finger
#   bones by fitting the template's hand onto the Meshy hand.
# - Weights from Blender's automatic (heat) weights on the fitted rig; hair is rigid on the head.
# - The single mesh split by texture colour into <body>.body/hair/top/shorts/socks/shoes, one flat-colour material
#   each. The body keeps every face: under clothes, hair and shoes it is pushed in by a few millimetres, so the tint
#   always has skin under the cloth.
# - The 17 muscle.<region> groups, estimated from bone weights and rest position (a first guess for an artist to
#   repaint).
# - Rest pose turned to an A-pose with the upper arms at A_POSE_DEG below horizontal, if they are outside 35 to 55.
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

A_POSE_DEG = 47
FACE_FEATURES = False  # eyes and brows from the texture: too unreliable on Meshy's faces (an artist's job)
INSET = 0.0025  # skin under clothes, hair and shoes, pushed in along the normal (m)

PALETTE = {
    "male": {"skin": "#D0915F", "hair": "#2B211C", "top": "#46474D", "shorts": "#1F2023"},
    "female": {"skin": "#DCA27A", "hair": "#5A3A27", "top": "#46474D", "shorts": "#1F2023"},
}
COMMON = {"sock": "#F5F5F3", "shoe": "#F7F7F5", "sole": "#E4E4E6", "accent": "#5802AE", "eye_white": "#FAFAF7",
          "iris": "#3B2A20", "brows": None}
CLASSES = ["skin", "hair", "top", "shorts", "sock", "shoe", "sole", "accent", "eye_white", "iris", "brows"]
OBJECT_OF = {"skin": "body", "eye_white": "body", "iris": "body", "brows": "body", "hair": "hair", "top": "top",
             "shorts": "shorts", "sock": "socks", "shoe": "shoes", "sole": "shoes", "accent": "shoes"}
MESHY_LEG = {"thigh": "UpLeg", "calf": "Leg", "foot": "Foot", "ball": "ToeBase"}
SIDES = {"l": ("Left", 1.0), "r": ("Right", -1.0)}
HAND_BONES = ("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")


def srgb_to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def hexrgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def world_co(o):
    n = len(o.data.vertices)
    co = np.empty(n * 3)
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(n, 3)
    mw = np.array(o.matrix_world)
    return co @ mw[:3, :3].T + mw[:3, 3]


def kdtree(pts):
    kd = KDTree(len(pts))
    for i, p in enumerate(pts):
        kd.insert(p, i)
    kd.balance()
    return kd


# ---------------------------------------------------------------------------------------------------------------------
# Loading

def load_template(path):
    bpy.ops.wm.open_mainfile(filepath=path)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    body = next(o for o in bpy.data.objects if o.name.endswith(".body"))
    bones = {b.name: (Matrix(b.matrix_local), b.length) for b in rig.data.bones}
    # Template hand points (left and right), in world space: body vertices mostly weighted to the hand and fingers.
    co = world_co(body)
    names = {g.index: g.name for g in body.vertex_groups}
    hands = {"l": [], "r": []}
    for v in body.data.vertices:
        best, bw = "", 0.0
        for g in v.groups:
            if g.weight > bw and names[g.group] in rig.data.bones:
                best, bw = names[g.group], g.weight
        if best.startswith(HAND_BONES):
            hands[best[-1]].append(co[v.index])
    # Top of the head with the hair, as Meshy's height includes it.
    height = max(world_co(o)[:, 2].max() for o in bpy.data.objects if o.type == "MESH" and o.parent == rig)
    parents = {b.name: (b.parent.name if b.parent else None) for b in rig.data.bones}
    return {"bones": bones, "parents": parents, "hands": {s: np.array(p) for s, p in hands.items()}, "height": height}


def load_meshy(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    mesh = next(o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm)
    joints = {b.name: Vector(arm.matrix_world @ b.head_local) for b in arm.data.bones}
    # glTF splits the surface at every UV seam: weld it (vertex groups and UVs are kept), so seams neither break
    # the colour clean-up into islands nor draw as open edges.
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    before = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    print("WELD", before, "->", len(bm.verts))
    bm.to_mesh(mesh.data)
    bm.free()
    weights = {}
    names = {g.index: g.name for g in mesh.vertex_groups}
    n = len(mesh.data.vertices)
    for v in mesh.data.vertices:
        for g in v.groups:
            weights.setdefault(names[g.group], np.zeros(n))[v.index] = g.weight
    # Bake the mesh into world space, unparented, no modifiers, no groups.
    mw = mesh.matrix_world.copy()
    mesh.modifiers.clear()
    mesh.parent = None
    mesh.matrix_world = Matrix.Identity(4)
    mesh.data.transform(mw)
    mesh.vertex_groups.clear()
    for o in list(bpy.data.objects):
        if o != mesh:
            bpy.data.objects.remove(o)
    img = None
    for m in mesh.data.materials:
        for nd in m.node_tree.nodes if m and m.use_nodes else []:
            if nd.type == "TEX_IMAGE" and nd.image and img is None:
                img = nd.image
    return mesh, joints, weights, img


# ---------------------------------------------------------------------------------------------------------------------
# A model with no rig (Rodin): joints from the mesh, weights from bone heat

ROUGH_HEIGHT = {"male": 1.80, "female": 1.68}  # the reshape step sets the final height; the fits here work in metres
# Where Meshy's own rigs put the joints on these two characters, as shares of the height or of a landmark span. The
# leg landmarks (narrowest shin below the knee, the top of the shoe, the shorts' crotch) sit at the same shares on a
# Rodin body, so the same shares give the same joints.
HIP_ABOVE_CROTCH = 0.105  # hip joints above the crotch of the shorts, share of the height
KNEE_ABOVE_NARROW = 0.028  # knee joint above the narrowest point of the leg below it
BALL_ALONG_FOOT = 0.575  # ball of the foot, from heel to toe
TRUNK = {"Hips": 0.185, "Spine02": 0.432, "Spine01": 0.680, "Spine": 0.935, "neck": 1.10, "Head": 1.253}  # 0 hips, 1 shoulders
ARMPIT_TO_JOINT = 0.015  # shoulder joint, outside the armpit (m at 1.80 m)


def _rings(pts, along, lo, hi, step, across):
    """Cross-sections of pts along one axis: (position, lowest, highest on each of the two across axes, count)."""
    out = []
    for x in np.arange(lo, hi, step):
        s = pts[np.abs(pts[:, along] - x) < step]
        if len(s) < 6:
            continue
        a, b = across
        out.append((x, s[:, a].min(), s[:, a].max(), s[:, b].min(), s[:, b].max()))
    return np.array(out)


def rodin_joints(co, body):
    """Mixamo-style joints for a T-pose body with its feet on the floor, facing -y, scaled to metres. Each comes from
    a landmark on the mesh: the crotch, the narrowest points of the leg and arm, the armpit, the fingertips."""
    H = co[:, 2].max()
    k = H / 1.80
    J, note = {}, {}
    mid = co[(np.abs(co[:, 0]) < 0.012 * k) & (co[:, 2] > 0.25 * H) & (co[:, 2] < 0.65 * H)]
    crotch = float(mid[:, 2].min())
    hip_z = crotch + HIP_ABOVE_CROTCH * H
    ring = co[(np.abs(co[:, 2] - hip_z) < 0.006) & (np.abs(co[:, 0]) < 0.30 * k)]
    hip_x = 0.25 * (ring[:, 0].max() - ring[:, 0].min())
    hip_y = ring[:, 1].min() + 0.62 * (ring[:, 1].max() - ring[:, 1].min())
    # Landmarks on each side, then one answer for both: a body is close to a mirror image of itself, and the mean of
    # two readings is steadier than either. (Read apart, the knees came out 1.5 cm different in height.)
    chest = co[(np.abs(co[:, 2] - 0.70 * H) < 0.01) & (np.abs(co[:, 0]) < 0.30 * k)]
    cx = float(chest[:, 0].min() + chest[:, 0].max()) / 2  # the trunk's own middle, for the arms
    side = {}
    for s, (pre, sx) in SIDES.items():
        leg = co[(co[:, 0] * sx > 0.02 * k) & (co[:, 2] < crotch - 0.01)]
        R = _rings(leg, 2, 0.02 * H, crotch - 0.02, 0.005 * k, (0, 1))
        width = R[:, 2] - R[:, 1]
        sel = (R[:, 0] > 0.24 * H) & (R[:, 0] < 0.32 * H)
        knee_z = float(R[sel][np.argmin(width[sel]), 0]) + KNEE_ABOVE_NARROW * H
        # The ankle: just under the top of the shoe, which is the lowest ring that is nearly as slim front to back
        # as the leg above it. (The narrowest ring is higher, in the sock.)
        sel = (R[:, 0] > 0.05 * H) & (R[:, 0] < 0.12 * H)
        depth = R[sel][:, 4] - R[sel][:, 3]
        ankle_z = float(R[sel][depth <= 1.15 * depth.min()][0, 0]) - 0.005 * H
        # The arm, out along x: the armpit is where the body under the arm stops, the wrist the narrowest ring before
        # the hand, the elbow the narrowest ring between the upper arm and the forearm.
        up = co[co[:, 2] > 0.60 * H].copy()
        up[:, 0] = (up[:, 0] - cx) * sx
        tip = float(up[:, 0].max())
        A = _rings(up, 0, 0.06 * H, tip, 0.004 * k, (1, 2))
        arm = A[A[:, 3] > 0.64 * H]
        if tip < 0.40 * H or len(arm) < 20:
            raise RuntimeError("a model with no rig must stand in a T-pose, arms out to the sides")
        armpit = float(arm[0, 0])
        girth = (A[:, 2] - A[:, 1]) * (A[:, 4] - A[:, 3])
        sel = (A[:, 0] > tip - 0.14 * H) & (A[:, 0] < tip - 0.08 * H)
        wrist = float(A[sel][np.argmin(girth[sel]), 0])
        sh = armpit + ARMPIT_TO_JOINT * k
        sel = (A[:, 0] > sh + 0.35 * (wrist - sh)) & (A[:, 0] < sh + 0.65 * (wrist - sh))
        share = (float(A[sel][np.argmin(girth[sel]), 0]) - sh) / (wrist - sh)
        if not 0.44 < share < 0.60:  # no clear narrowing at the elbow: the usual share of the arm
            share = 0.53
        side[s] = {"R": R, "A": A, "leg": leg, "knee": knee_z, "ankle": ankle_z, "armpit": armpit, "tip": tip,
                   "hand": tip - wrist, "share": share}
        note[s] = "armpit %.3f elbow at %.2f of the arm, wrist %.3f tip %.3f; knee %.3f ankle %.3f" % (
            armpit, share, wrist, tip, knee_z, ankle_z)
    both = lambda key: (side["l"][key] + side["r"][key]) / 2
    knee_z, ankle_z, armpit, hand, share, reach = (both(x) for x in ("knee", "ankle", "armpit", "hand", "share", "tip"))
    ankle_z = min(side["l"]["ankle"], side["r"]["ankle"])  # the shoe top reads high on a side where a sock bulges
    sh_z = {}
    for s, (pre, sx) in SIDES.items():
        R, A, leg = side[s]["R"], side[s]["A"], side[s]["leg"]
        centre = lambda z: (lambda r: ((r[1] + r[2]) / 2, (r[3] + r[4]) / 2))(R[np.argmin(np.abs(R[:, 0] - z))])
        foot = leg[leg[:, 2] < 0.05 * k]
        heel, toe = foot[:, 1].max(), foot[:, 1].min()
        J[pre + "UpLeg"] = Vector((sx * hip_x, hip_y, hip_z))
        J[pre + "Leg"] = Vector((*centre(knee_z), knee_z))
        J[pre + "Foot"] = Vector((*centre(ankle_z), ankle_z))
        J[pre + "ToeBase"] = Vector(((foot[:, 0].min() + foot[:, 0].max()) / 2, heel + BALL_ALONG_FOOT * (toe - heel),
                                     0.0236 * H))
        J[pre + "_toe"] = Vector((J[pre + "ToeBase"].x, toe, 0.02))
        mid_of = lambda x: (lambda r: Vector((cx + sx * r[0], (r[1] + r[2]) / 2, (r[3] + r[4]) / 2)))(
            A[np.argmin(np.abs(A[:, 0] - x))])
        # The arms' joints are the same distance out on both sides, measured from the legs' middle (x = 0), with
        # each one's height and depth read from its own arm. A generated body is not quite a mirror image (Rodin's
        # male: the trunk 1.2 cm to one side of the legs, one arm 1.1 cm longer), and arms of two lengths cannot both
        # hang straight from a bar.
        tip = side[s]["tip"]
        sh, wrist = armpit + ARMPIT_TO_JOINT * k, reach - hand

        def joint(x):
            j = mid_of(min(x, tip - 0.004 * k))
            j.x = sx * x
            return j
        J[pre + "Arm"] = joint(sh + 0.03 * k)
        J[pre + "Arm"].x = sx * sh
        J[pre + "ForeArm"], J[pre + "Hand"] = joint(sh + share * (wrist - sh)), joint(wrist)
        J[pre + "_tip"] = joint(reach - 0.004 * k)
        sh_z[s] = J[pre + "Arm"].z
    top = (sh_z["l"] + sh_z["r"]) / 2
    for n, t in TRUNK.items():
        z = hip_z + t * (top - hip_z)
        ring = co[(np.abs(co[:, 2] - z) < 0.012) & (np.abs(co[:, 0]) < 0.06)]
        front, back = ring[:, 1].min(), ring[:, 1].max()
        J[n] = Vector((0, front + (0.5 if n in ("neck", "Head") else 0.62) * (back - front), z))
    J["_top"] = Vector((0, J["Head"].y, H))
    for s, (pre, sx) in SIDES.items():
        J[pre + "Shoulder"] = Vector((sx * 0.0215 * H, J["Spine"].y, top - 0.004 * H))
    print("RODIN height %.3f crotch %.3f hips %.3f (x %.3f), trunk middle x %.3f" % (H, crotch, hip_z, hip_x, cx))
    for s in "lr":
        print("RODIN", s, note[s])
    return J


RODIN_CHAIN = [("Hips", None, "Spine02"), ("Spine02", "Hips", "Spine01"), ("Spine01", "Spine02", "Spine"),
               ("Spine", "Spine01", "neck"), ("neck", "Spine", "Head"), ("Head", "neck", "_top")]
for _pre in ("Left", "Right"):
    RODIN_CHAIN += [(_pre + "Shoulder", "Spine", _pre + "Arm"), (_pre + "Arm", _pre + "Shoulder", _pre + "ForeArm"),
                    (_pre + "ForeArm", _pre + "Arm", _pre + "Hand"), (_pre + "Hand", _pre + "ForeArm", _pre + "_tip"),
                    (_pre + "UpLeg", "Hips", _pre + "Leg"), (_pre + "Leg", _pre + "UpLeg", _pre + "Foot"),
                    (_pre + "Foot", _pre + "Leg", _pre + "ToeBase"), (_pre + "ToeBase", _pre + "Foot", _pre + "_toe")]


# Hyper3D's human skeleton (Mixamo-style) to the names heat_weights uses.
RODIN_RIG_NAMES = {"Hips": "Hips", "Spine": "Spine02", "Spine1": "Spine01", "Spine2": "Spine", "Neck": "neck", "Head": "Head"}
for _pre in ("Left", "Right"):
    for _n in ("Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase"):
        RODIN_RIG_NAMES[_pre + _n] = _pre + _n
    for _f in ("Thumb", "Index", "Middle", "Ring", "Pinky"):
        for _k in "123":
            RODIN_RIG_NAMES[f"{_pre}Hand{_f}{_k}"] = _pre + "Hand"


def rodin_weights(mesh, rigged_path):
    """Skin weights from Hyper3D's rig of the same model, under heat_weights' names (see RODIN_WEIGHTS above)."""
    from mathutils.bvhtree import BVHTree
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=rigged_path)
    new = [o for o in bpy.data.objects if o not in before]
    src = max((o for o in new if o.type == "MESH"), key=lambda o: len(o.data.vertices))
    for m in list(src.modifiers):
        src.modifiers.remove(m)
    sco = np.array([(src.matrix_world @ v.co)[:] for v in src.data.vertices])
    dco = world_co(mesh)
    # Line the rigged model up with this one: same height, feet on the same floor, same middle.
    k = np.ptp(dco[:, 2]) / np.ptp(sco[:, 2])
    sco = (sco - [sco[:, 0].mean(), sco[:, 1].mean(), sco[:, 2].min()]) * k + [dco[:, 0].mean(), dco[:, 1].mean(), dco[:, 2].min()]
    names = {g.index: g.name for g in src.vertex_groups}
    order = sorted(set(RODIN_RIG_NAMES.values()))
    col = {n: i for i, n in enumerate(order)}
    SW = np.zeros((len(sco), len(order)))
    for v in src.data.vertices:
        for g in v.groups:
            n = RODIN_RIG_NAMES.get(names[g.group])
            if n:
                SW[v.index, col[n]] += g.weight
    tris = [t.vertices[:] for t in _triangles(src)]
    bvh = BVHTree.FromPolygons([Vector(c) for c in sco], tris)
    W = np.zeros((len(dco), len(order)))
    gap = np.zeros(len(dco))
    for i, c in enumerate(dco):
        loc, _, fi, d = bvh.find_nearest(Vector(c))
        a, b, cc = (Vector(sco[j]) for j in tris[fi])
        from mathutils.geometry import barycentric_transform
        bt = barycentric_transform(loc, a, b, cc, Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
        bw = np.clip(np.array(bt[:]), 0, None)
        bw = bw / max(bw.sum(), 1e-9)
        W[i] = bw @ SW[list(tris[fi])]
        gap[i] = d
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    for o in new:
        bpy.data.objects.remove(o)
    print("RODIN WEIGHTS from", os.path.basename(rigged_path), len(dco), "vertices; surface gap mean %.2f mm, 99th %.1f mm, max %.1f mm"
          % (gap.mean() * 1000, np.percentile(gap, 99) * 1000, gap.max() * 1000))
    return {name: W[:, col[name]] if name in col else np.zeros(len(dco)) for name, _, _ in RODIN_CHAIN}


def _triangles(o):
    o.data.calc_loop_triangles()
    return o.data.loop_triangles


def heat_weights(mesh, J):
    """Skin weights by bone heat on a throwaway armature through the joints, under Meshy's group names."""
    arm = bpy.data.objects.new("proxy", bpy.data.armatures.new("proxy"))
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, end in RODIN_CHAIN:
        b = arm.data.edit_bones.new(name)
        b.head, b.tail = J[name], J[end]
        if parent:
            b.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in bpy.context.selected_objects:
        o.select_set(False)
    mesh.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    n = len(mesh.data.vertices)
    names = {g.index: g.name for g in mesh.vertex_groups}
    weights = {name: np.zeros(n) for name, _, _ in RODIN_CHAIN}
    for v in mesh.data.vertices:
        for g in v.groups:
            weights[names[g.group]][v.index] = g.weight
    total = sum(weights.values())
    missing = np.nonzero(total < 1e-6)[0]
    if len(missing) == n:
        raise RuntimeError("bone heat found no weights for this mesh")
    if len(missing):  # islands the heat did not reach: the weights of the nearest vertex that has some
        co = world_co(mesh)
        has = np.nonzero(total >= 1e-6)[0]
        kd = kdtree(co[has])
        src = np.array([has[kd.find(co[i])[1]] for i in missing])
        for w in weights.values():
            w[missing] = w[src]
    print("HEAT", n, "vertices,", len(missing), "filled from their neighbours")
    wm = mesh.matrix_world.copy()
    mesh.modifiers.clear()
    mesh.parent = None
    mesh.matrix_world = wm
    mesh.vertex_groups.clear()
    bpy.data.objects.remove(arm)
    return weights


def load_rodin(path, body, triangles=None):
    """As load_meshy, for a model that has no rig: the mesh scaled to a person's height with its feet on the floor,
    joints found on it, and weights from bone heat."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    bpy.context.view_layer.objects.active = meshes[0]
    for o in meshes:
        o.select_set(True)
    if len(meshes) > 1:
        bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    before = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    print("WELD", before, "->", len(bm.verts))
    bm.to_mesh(mesh.data)
    bm.free()
    mw = mesh.matrix_world.copy()
    mesh.parent = None
    mesh.matrix_world = Matrix.Identity(4)
    mesh.data.transform(mw)
    for o in list(bpy.data.objects):
        if o != mesh:
            bpy.data.objects.remove(o)
    co = world_co(mesh)
    low = co[co[:, 2] < co[:, 2].min() + 0.03 * (co[:, 2].max() - co[:, 2].min())]
    turn = Matrix.Identity(4)
    if abs(low[:, 1].max()) > abs(low[:, 1].min()) * 1.15:  # the toes point to +y: turn it round to face -y
        turn = Matrix.Rotation(math.pi, 4, "Z")
    k = ROUGH_HEIGHT[body] / (co[:, 2].max() - co[:, 2].min())
    mesh.data.transform(Matrix.Scale(k, 4) @ turn)
    co = world_co(mesh)
    legs = co[co[:, 2] < 0.3 * co[:, 2].max()]
    mesh.data.transform(Matrix.Translation((-(legs[:, 0].min() + legs[:, 0].max()) / 2, 0, -co[:, 2].min())))
    mesh.data.update()
    # Joints from the mesh as it came, then fewer faces: two reductions of one model get the same skeleton.
    J = rodin_joints(world_co(mesh), body)
    tris = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
    if triangles and tris > triangles:
        mod = mesh.modifiers.new("fewer", "DECIMATE")
        mod.ratio = triangles / tris
        bpy.ops.object.modifier_apply(modifier=mod.name)
        print("FEWER", tris, "->", sum(len(p.vertices) - 2 for p in mesh.data.polygons), "triangles")
    weights = heat_weights(mesh, J)
    if os.environ.get("RODIN_WEIGHTS"):
        # Bone heat still places the arm's centre line (fit_arm), so the skeleton is the one the heat version gets;
        # only the skin weights (weigh) come from Hyper3D's rig.
        weights["_skin"] = rodin_weights(mesh, os.environ["RODIN_WEIGHTS"])
    joints = {n: v for n, v in J.items() if not n.startswith("_")}
    img = None
    for m in mesh.data.materials:
        for nd in m.node_tree.nodes if m and m.use_nodes else []:
            if nd.type == "TEX_IMAGE" and nd.image and img is None:
                img = nd.image
    return mesh, joints, weights, img


def has_rig(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    return any(o.type == "ARMATURE" for o in bpy.data.objects)


# ---------------------------------------------------------------------------------------------------------------------
# Joints

def slab(co, centre, axis, half=0.012):
    d = (co - centre) @ axis
    return co[np.abs(d) < half]


def centre_of(co, centre, axis, radius, half=0.012):
    """Centroid of the surface ring cut by the plane through centre, normal axis, within radius."""
    s = slab(co, np.array(centre), np.array(axis), half)
    s = s[np.linalg.norm(s - np.array(centre), axis=1) < radius]
    if len(s) < 6:
        return Vector(centre)
    return Vector(s.mean(axis=0))


def fit_joints(co, mj, mw, T):
    """Joint positions in world space for the main chain. co: mesh vertices; mj: Meshy joints; mw: Meshy weights;
    T: template."""
    J = {}
    tb = {n: m.translation for n, (m, _) in T["bones"].items()}
    up = np.array([0, 0, 1.0])
    for s, (pre, sx) in SIDES.items():
        for ours, theirs in MESHY_LEG.items():
            J[f"{ours}_{s}"] = Vector(mj[pre + theirs])
        # Knee and hip: centre of the leg's cross-section, horizontal cut.
        leg = co[(co[:, 0] * sx > 0.02)]
        J[f"calf_{s}"] = centre_of(leg, J[f"calf_{s}"], up, 0.10)
        J[f"foot_{s}"] = centre_of(leg, J[f"foot_{s}"], up, 0.07)
        # Toe tip: the front of the shoe on this side, at the ball's height.
        foot = leg[(leg[:, 2] < 0.05) & (np.abs(leg[:, 0] - J[f"ball_{s}"].x) < 0.05)]
        toe = foot[np.argmin(foot[:, 1])]
        J[f"ball_{s}"] = Vector((J[f"ball_{s}"].x, J[f"ball_{s}"].y, 0.02))
        J[f"toe_{s}"] = Vector((toe[0], toe[1], 0.02))
    # Symmetry: put x = 0 halfway between the ankles, y = 0 at the ankles (as the template).
    shift = Vector((-(J["foot_l"].x + J["foot_r"].x) / 2, -(J["foot_l"].y + J["foot_r"].y) / 2, 0))
    # Trunk heights from the template, scaled between the hip joints and the top of the head.
    top = co[:, 2].max()
    hip_z = (J["thigh_l"].z + J["thigh_r"].z) / 2
    t_hip = (tb["thigh_l"].z + tb["thigh_r"].z) / 2
    k = (top - hip_z) / (T["height"] - t_hip)
    zmap = lambda z: hip_z + (z - t_hip) * k
    mid = co[np.abs(co[:, 0]) < 0.25]
    for n in ("pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "head"):
        z = zmap(tb[n].z)
        ring = mid[np.abs(mid[:, 2] - z) < 0.012]
        ring = ring[np.abs(ring[:, 0]) < 0.06]
        front, back = ring[:, 1].min(), ring[:, 1].max()
        y = front + (0.62 if n.startswith(("spine", "pelvis")) else 0.5) * (back - front)
        J[n] = Vector((0, y, z))
    J["head_top"] = Vector((0, J["head"].y, top))
    for s, (pre, sx) in SIDES.items():
        J[f"clavicle_{s}"] = Vector((tb[f"clavicle_{s}"].x * k, J["spine_03"].y - 0.01, zmap(tb[f"clavicle_{s}"].z)))
        fit_arm(co, mj, mw, s, pre, sx, J)
    J = {n: (p + shift if isinstance(p, Vector) else p) for n, p in J.items()}
    return J, shift


def fit_arm(co, mj, mw, s, pre, sx, J):
    """Shoulder, elbow and wrist: Meshy's joints, each moved to the centre of the limb's cross-section. The hand's
    points and tip (the arm point farthest beyond the wrist) for the finger fit."""
    names = [pre + "Arm", pre + "ForeArm", pre + "Hand"]
    others = [n for n in mw if n not in names]
    w_arm = sum(mw.get(n, 0) for n in names)
    w_other = np.maximum.reduce([mw[n] for n in others])
    arm = co[(w_arm > w_other) & (co[:, 0] * sx > 0.05)]
    kd = kdtree(arm)
    sh, el, wr = (Vector(mj[pre + n]) for n in ("Arm", "ForeArm", "Hand"))
    for nm, p in (("elbow", el), ("wrist", wr)):
        d = kd.find(p)[2]
        if d > 0.06:
            print(f"WARN {s} {nm}: Meshy joint is {d * 100:.0f} cm from the arm surface; the rig will be off here")
    upper = (el - sh).normalized()
    fore = (wr - el).normalized()
    shoulder = centre_of(arm, sh, np.array(upper), 0.08, 0.015)
    elbow = centre_of(arm, el, np.array((upper + fore).normalized()), 0.07)
    wrist = centre_of(arm, wr, np.array(fore), 0.05)
    beyond = arm[(arm - np.array(wrist)) @ np.array(fore) > -0.005]
    tip = Vector(beyond[np.argmax(np.linalg.norm(beyond - np.array(wrist), axis=1))])
    J[f"upperarm_{s}"], J[f"lowerarm_{s}"], J[f"hand_{s}"] = shoulder, elbow, wrist
    J[f"handtip_{s}"] = tip
    J[f"_handpts_{s}"] = beyond


# ---------------------------------------------------------------------------------------------------------------------
# Fingers: fit the template's hand onto the Meshy hand (scale, then a roll search and rigid ICP).

def best_rotation(a, b):
    """Rotation R minimising |R a - b| for centred point sets (Kabsch)."""
    h = a.T @ b
    u, _, vt = np.linalg.svd(h)
    d = np.sign(np.linalg.det(vt.T @ u.T))
    return vt.T @ np.diag([1, 1, d]) @ u.T


def fit_hand(tmpl_pts, tmpl_wrist, tmpl_tip, pts, wrist, tip):
    """Affine map (4x4) taking template hand space to the Meshy hand."""
    a0 = (tmpl_tip - tmpl_wrist).normalized()
    a1 = (tip - wrist).normalized()
    scale = (tip - wrist).length / (tmpl_tip - tmpl_wrist).length
    align = a0.rotation_difference(a1).to_matrix()
    kd = kdtree(pts)
    best = None
    for roll in range(0, 360, 15):
        R = Matrix.Rotation(math.radians(roll), 3, a1) @ align
        M = np.array(R) * scale
        t = np.array(wrist) - M @ np.array(tmpl_wrist)
        for _ in range(10):
            src = tmpl_pts @ M.T + t
            dst = np.array([kd.find(p)[0] for p in src])
            # Rigid update (scale fixed): rotate src about its centroid onto dst.
            cs, cd = src.mean(axis=0), dst.mean(axis=0)
            Rk = best_rotation(src - cs, dst - cd)
            M = Rk @ M
            t = Rk @ (t - cs) + cd
        src = tmpl_pts @ M.T + t
        err = float(np.mean([kd.find(p)[2] for p in src]))
        # Back direction too: every Meshy hand point should be near the template.
        kt = kdtree(src)
        err += float(np.mean([kt.find(p)[2] for p in pts[::3]]))
        if best is None or err < best[0]:
            best = (err, M.copy(), t.copy(), roll)
    err, M, t, roll = best
    A = Matrix.Identity(4)
    for i in range(3):
        for j in range(3):
            A[i][j] = M[i, j]
        A[i][3] = t[i]
    return A, err, roll


# ---------------------------------------------------------------------------------------------------------------------
# The rig

def build_rig(name, T, J, hand_maps):
    arm_data = bpy.data.armatures.new(f"{name}.rig")
    rig = bpy.data.objects.new(f"{name}.rig", arm_data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones
    parents = T["parents"]
    for n in parents:
        m, length = T["bones"][n]
        b = eb.new(n)
        b.head, b.tail = (0, 0, 0), (0, 1, 0)
        b.matrix = m
        b.length = length
    for n, p in parents.items():
        if p:
            eb[n].parent = eb[p]

    def put(n, head, tail):
        b = eb[n]
        roll_vec = b.z_axis.copy()
        b.head, b.tail = head, tail
        b.align_roll(roll_vec)

    for s in ("l", "r"):
        put(f"thigh_{s}", J[f"thigh_{s}"], J[f"calf_{s}"])
        put(f"calf_{s}", J[f"calf_{s}"], J[f"foot_{s}"])
        put(f"foot_{s}", J[f"foot_{s}"], J[f"ball_{s}"])
        put(f"ball_{s}", J[f"ball_{s}"], J[f"toe_{s}"])
        put(f"clavicle_{s}", J[f"clavicle_{s}"], J[f"upperarm_{s}"])
        put(f"upperarm_{s}", J[f"upperarm_{s}"], J[f"lowerarm_{s}"])
        A = hand_maps[s]
        wrist = A @ T["bones"][f"hand_{s}"][0].translation
        put(f"lowerarm_{s}", J[f"lowerarm_{s}"], wrist)
        # Hand and fingers: the template's bones carried over by the fitted map (keeps the thumbs' roll).
        R = A.to_3x3()
        sc = R.median_scale
        Rn = R.normalized()
        for n in [n for n in parents if n.startswith(HAND_BONES) and n.endswith("_" + s)]:
            m, length = T["bones"][n]
            nm = Rn.to_4x4() @ m
            nm.translation = A @ m.translation
            eb[n].matrix = nm
            eb[n].length = length * sc
    put("pelvis", J["pelvis"], J["spine_01"])
    put("spine_01", J["spine_01"], J["spine_02"])
    put("spine_02", J["spine_02"], J["spine_03"])
    put("spine_03", J["spine_03"], J["neck_01"])
    put("neck_01", J["neck_01"], J["head"])
    put("head", J["head"], Vector((J["head"].x, J["head"].y, J["head"].z + 0.6 * (J["head_top"].z - J["head"].z))))
    eb["Root"].head, eb["Root"].tail = (0, 0, 0), (0, 0.03, 0)
    for b in eb:
        b.use_connect = False
        b.use_deform = True
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


# ---------------------------------------------------------------------------------------------------------------------
# Colour classes per face

def face_colours(mesh, img):
    w, h = img.size
    px = np.array(img.pixels[:]).reshape(h, w, 4)[..., :3]
    me = mesh.data
    uv = me.uv_layers.active.data
    nl = len(me.loops)
    luv = np.empty(nl * 2)
    uv.foreach_get("uv", luv)
    luv = luv.reshape(nl, 2)
    cols = np.zeros((len(me.polygons), 3))
    for p in me.polygons:
        acc = np.zeros(3)
        ls = list(p.loop_indices)
        # The face centre and its corners pulled halfway in: five samples.
        c = luv[ls].mean(axis=0)
        samples = [c] + [(c + luv[i]) / 2 for i in ls]
        for u, v in samples:
            acc += px[min(int((v % 1) * h), h - 1), min(int((u % 1) * w), w - 1)]
        cols[p.index] = acc / len(samples)
    return cols  # as stored in the image (sRGB-encoded floats for a colour texture)


def delight(mesh, cls, cols, strength=0.9, reach=0.05):
    """Takes baked lighting out of the skin. Some generators paint light and shadow into the texture (Rodin: the tops
    of the arms 2.5 times as bright as their undersides, the underside of the chin darker still), which is right
    only in the pose the model was made in. This reads the skin's colour blurred over `reach` metres of the surface,
    takes the well-lit 80th percentile as the skin's true tone, and stores per vertex the gain that brings the
    blurred colour to it, as the colour attribute 'delight'. The material multiplies the texture by it, so drawn
    detail finer than the blur (muscle lines, the face) stays. Returns the lit tone, linear."""
    me = mesh.data
    n = len(me.vertices)
    lin = srgb_to_lin(cols)
    acc, cnt = np.zeros((n, 3)), np.zeros(n)
    for p in me.polygons:
        if cls[p.index] == "skin":
            for v in p.vertices:
                acc[v] += lin[p.index]
                cnt[v] += 1
    has = cnt > 0
    logc = np.zeros((n, 3))
    logc[has] = np.log(np.maximum(acc[has] / cnt[has][:, None], 2e-3))
    edges = np.array([e.vertices[:] for e in me.edges])
    e = edges[has[edges[:, 0]] & has[edges[:, 1]]]
    co = world_co(mesh)
    rounds = max(4, int(round((reach / np.linalg.norm(co[e[:, 0]] - co[e[:, 1]], axis=1).mean()) ** 2)))
    deg = np.zeros(n)
    np.add.at(deg, e[:, 0], 1)
    np.add.at(deg, e[:, 1], 1)
    m = deg > 0
    for _ in range(rounds):
        s = np.zeros((n, 3))
        np.add.at(s, e[:, 0], logc[e[:, 1]])
        np.add.at(s, e[:, 1], logc[e[:, 0]])
        logc[m] = 0.5 * logc[m] + 0.5 * s[m] / deg[m][:, None]
    ref = np.percentile(logc[has], 80, axis=0)
    gain = np.ones((n, 4))
    gain[has, :3] = np.clip(np.exp(strength * (ref - logc[has])), 0.8, 8.0)
    attr = me.color_attributes.new("delight", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", gain.ravel())
    lit = np.exp(ref)
    me["skin_tone"] = [float(x) for x in np.where(lit <= 0.0031308, lit * 12.92, 1.055 * lit ** (1 / 2.4) - 0.055)]  # sRGB
    g = gain[has, :3]
    print("DELIGHT %d skin vertices, blur %d rounds, lit tone (linear) %s, gain median %s, most %s" % (
        int(has.sum()), rounds, np.exp(ref).round(3), np.median(g, axis=0).round(2), g.max(axis=0).round(2)))
    return np.exp(ref)


def hsv(c):
    mx, mn = c.max(axis=1), c.min(axis=1)
    d = mx - mn + 1e-9
    r, g, b = c[:, 0], c[:, 1], c[:, 2]
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return hue, d / (mx + 1e-9), mx


def classify(mesh, cols, J, body):
    """Colour first (the texture's clusters are clear: skin warm and light, hair brown, top mid grey, shorts near
    black, trainers white and violet), then the body's zones to tell apart what shares a colour."""
    me = mesh.data
    cen = np.array([p.center[:] for p in me.polygons])
    nrm = np.array([p.normal[:] for p in me.polygons])
    x, y, z = cen[:, 0], cen[:, 1], cen[:, 2]
    hue, sat, val = hsv(cols)
    neck_z, head_z = J["neck_01"].z, J["head"].z
    knee_z = (J["calf_l"].z + J["calf_r"].z) / 2
    ankle_z = (J["foot_l"].z + J["foot_r"].z) / 2
    skin = (hue > 5) & (hue < 50) & (sat > 0.2) & (val > 0.55)
    grey = (sat < 0.25) & (val >= 0.19) & (val < 0.6)
    black = (val < 0.19) & (sat < 0.35)
    white = (sat < 0.2) & (val >= 0.6)
    purple = (hue > 230) & (hue < 310) & (sat > 0.2)
    head = z > head_z
    head_skin = (hue > 5) & (hue < 50) & (sat > 0.2) & (val > 0.33)
    cls = np.full(len(cen), "skin", dtype=object)
    waist = J["spine_01"].z
    cls[grey] = "top"
    cls[black & (z < waist)] = "shorts"
    cls[black & (z >= waist)] = "top"
    # Head: hair is whatever is not skin, apart from the top's collar low on the neck.
    cls[head & ~head_skin] = "hair"
    cls[head & grey & (z < head_z)] = "top"
    # Back and crown of the skull, and anything well off the skull (the ponytail), are hair even where light.
    centre = np.array([0, J["head"].y, head_z + 0.08])
    off = np.linalg.norm(cen - centre, axis=1)
    cls[head & (z > head_z + 0.05) & (nrm[:, 1] > 0.35)] = "hair"
    cls[head & (off > 0.14)] = "hair"
    # Feet: socks above the trainer, then trainer, violet accent and sole.
    low = z <= knee_z
    cls[low & white & (z > ankle_z + 0.03)] = "sock"
    shoe = low & (z <= ankle_z + 0.03) & ~skin
    cls[shoe] = "shoe"
    cls[shoe & purple] = "accent"
    cls[low & (z < 0.02) & ~purple & ~skin] = "sole"
    cls[low & purple] = "accent"
    # Face: below the hairline on the front of the head, what is not skin is brows (upper band) or eyes.
    hh = J["head_top"].z - head_z
    if not FACE_FEATURES:
        return cls
    face = head & (nrm[:, 1] < -0.35) & (np.abs(x) < 0.065) & (z < head_z + 0.6 * hh) & (z > head_z + 0.22 * hh)
    face_skin = (hue > 5) & (hue < 50) & (sat > 0.2) & (val > 0.33)
    feat = face & ~face_skin & ((val < 0.3) | white)
    cls[face & ~feat] = "skin"
    cls[feat & (z >= head_z + 0.42 * hh)] = "brows"
    cls[feat & (z < head_z + 0.42 * hh) & white] = "eye_white"
    cls[feat & (z < head_z + 0.42 * hh) & ~white] = "iris"
    return cls


def neighbours(me):
    """Face adjacency through shared edges."""
    edge_faces = {}
    for p in me.polygons:
        for ek in p.edge_keys:
            edge_faces.setdefault(ek, []).append(p.index)
    nb = [[] for _ in me.polygons]
    for fs in edge_faces.values():
        for a in fs:
            for b in fs:
                if a != b:
                    nb[a].append(b)
    return nb


def clean(cls, nb, keep_small=("eye_white", "iris", "brows"), rounds=8, min_island=40):
    """Majority filter, then merge islands smaller than min_island faces into their surroundings."""
    cls = cls.copy()
    for _ in range(rounds):
        new = cls.copy()
        for i, ns in enumerate(nb):
            if cls[i] in keep_small or not ns:
                continue
            votes = {}
            for j in ns + [i]:
                votes[cls[j]] = votes.get(cls[j], 0) + 1
            top = max(votes, key=votes.get)
            if votes[top] > votes.get(cls[i], 0):
                new[i] = top
        cls = new
    seen = np.zeros(len(cls), dtype=bool)
    for i in range(len(cls)):
        if seen[i]:
            continue
        comp, stack = [], [i]
        seen[i] = True
        while stack:
            f = stack.pop()
            comp.append(f)
            for j in nb[f]:
                if not seen[j] and cls[j] == cls[i]:
                    seen[j] = True
                    stack.append(j)
        limit = 3 if cls[i] in keep_small else min_island
        border = {}
        cs = set(comp)
        for f in comp:
            for j in nb[f]:
                if j not in cs:
                    border[cls[j]] = border.get(cls[j], 0) + 1
        total = sum(border.values())
        enclosed = (cls[i] not in keep_small + ("sock", "sole", "accent", "hair") and len(comp) < 400 and total
                    and max(border.values()) > 0.9 * total)
        if len(comp) < limit or enclosed:
            if border:
                fill = max(border, key=border.get)
                for f in comp:
                    cls[f] = fill
    return cls


# ---------------------------------------------------------------------------------------------------------------------
# Muscle groups (a first estimate)

def muscle_groups(body, rig, J):
    me = body.data
    n = len(me.vertices)
    co = world_co(body)
    nrm = np.array([v.normal[:] for v in me.vertices])
    w = {}
    names = {g.index: g.name for g in body.vertex_groups}
    for v in me.vertices:
        for g in v.groups:
            w.setdefault(names[g.group], np.zeros(n))[v.index] = g.weight
    W = lambda *ns: np.maximum.reduce([w.get(nm, np.zeros(n)) for nm in ns])
    S = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    ax = np.abs(x)
    ny, nx = nrm[:, 1], nrm[:, 0]
    sx = np.sign(x)
    hip_z = J["thigh_l"].z
    knee_z = J["calf_l"].z
    sh_z = J["upperarm_l"].z
    sh_x = J["upperarm_l"].x
    hip_x = J["thigh_l"].x
    waist_z = J["spine_01"].z
    chest_lo = J["spine_02"].z + 0.03
    thigh = W("thigh_l", "thigh_r")
    calf = W("calf_l", "calf_r")
    upper = W("upperarm_l", "upperarm_r")
    fore = W("lowerarm_l", "lowerarm_r")
    trunk = W("pelvis", "spine_01", "spine_02", "spine_03")
    chesty = W("spine_02", "spine_03", "clavicle_l", "clavicle_r")
    out = nx * sx  # outward-facing
    # Arm frames: front of the upper arm faces -y in the A-pose.
    r = {}
    r["chest"] = S(chesty, 0.3, 0.6) * S(-ny, 0.3, 0.6) * S(z, chest_lo, chest_lo + 0.04) * S(sh_z - z, 0.0, 0.04) * S(sh_x + 0.02 - ax, 0, 0.04)
    delt = S(upper + W("clavicle_l", "clavicle_r"), 0.3, 0.6) * S(z, sh_z - 0.12, sh_z - 0.06) * S(ax, sh_x - 0.05, sh_x - 0.01)
    r["front-deltoids"] = delt * S(-ny + 0.2, 0.1, 0.5)
    r["back-deltoids"] = delt * S(ny + 0.2, 0.1, 0.5)
    r["trapezius"] = S(W("spine_03", "neck_01", "clavicle_l", "clavicle_r"), 0.3, 0.6) * S(ny + 0.1, 0.1, 0.5) * S(z, chest_lo, chest_lo + 0.05) * S(sh_x - ax, 0.0, 0.05) * S(J["head"].z - z, 0.0, 0.04)
    r["upper-back"] = S(trunk + W("clavicle_l", "clavicle_r"), 0.3, 0.6) * S(ny + 0.35, 0.2, 0.6) * S(z, waist_z, waist_z + 0.06) * S(sh_z - 0.05 - z, 0, 0.05) * S(ax, 0.04, 0.08)
    r["lower-back"] = S(trunk, 0.3, 0.6) * S(ny, 0.25, 0.6) * S(0.08 - ax, 0, 0.03) * S(z, hip_z + 0.04, hip_z + 0.09) * S(waist_z + 0.12 - z, 0, 0.05)
    r["biceps"] = S(upper, 0.4, 0.8) * S(-ny, 0.15, 0.5)
    r["triceps"] = S(upper, 0.4, 0.8) * S(ny, 0.15, 0.5)
    r["forearm"] = S(fore, 0.4, 0.8)
    r["abs"] = S(trunk, 0.3, 0.6) * S(-ny, 0.4, 0.7) * S(0.09 - ax, 0, 0.03) * S(z, hip_z + 0.02, hip_z + 0.06) * S(chest_lo - z, 0, 0.04)
    r["obliques"] = S(trunk, 0.3, 0.6) * S(out, 0.3, 0.7) * S(z, hip_z + 0.05, hip_z + 0.1) * S(chest_lo - z, 0, 0.04)
    hipish = np.maximum(thigh, W("pelvis"))
    r["gluteal"] = S(hipish, 0.3, 0.6) * S(ny, 0.15, 0.5) * S(z, hip_z - 0.13, hip_z - 0.07) * S(hip_z + 0.11 - z, 0, 0.04) * S(ax, 0.01, 0.04)
    leg = S(thigh, 0.4, 0.8) * S(z, knee_z + 0.04, knee_z + 0.10)
    r["quadriceps"] = leg * S(-ny, 0.05, 0.45) * S(hip_z - 0.03 - z, 0, 0.06)
    r["hamstring"] = leg * S(ny, 0.05, 0.45) * S(hip_z - 0.08 - z, 0, 0.06)
    r["adductor"] = S(thigh, 0.4, 0.8) * S(-out, 0.3, 0.7) * S(z, knee_z + 0.1, knee_z + 0.18) * S(hip_z - 0.04 - z, 0, 0.05)
    r["abductors"] = S(hipish, 0.3, 0.6) * S(out, 0.4, 0.8) * S(z, hip_z - 0.1, hip_z - 0.05) * S(hip_z + 0.1 - z, 0, 0.04)
    r["calves"] = S(calf, 0.4, 0.8) * S(ny, 0.1, 0.45) * S(z, J["foot_l"].z + 0.08, J["foot_l"].z + 0.14)
    # Soft edges.
    edges = np.array([e.vertices[:] for e in me.edges])
    for k, m in r.items():
        for _ in range(3):
            acc = np.zeros(n)
            cnt = np.zeros(n)
            np.add.at(acc, edges[:, 0], m[edges[:, 1]])
            np.add.at(acc, edges[:, 1], m[edges[:, 0]])
            np.add.at(cnt, edges[:, 0], 1)
            np.add.at(cnt, edges[:, 1], 1)
            m = 0.5 * m + 0.5 * acc / np.maximum(cnt, 1)
        g = body.vertex_groups.new(name=f"muscle.{k}")
        for i in np.nonzero(m > 0.01)[0]:
            g.add([int(i)], float(m[i]), "REPLACE")
    return r


# ---------------------------------------------------------------------------------------------------------------------

def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    name, meshy_path, template_path, out = args[:4]
    rigged = has_rig(meshy_path)
    T = load_template(template_path)
    if rigged:
        mesh, mj, mw, img = load_meshy(meshy_path)
    else:
        mesh, mj, mw, img = load_rodin(meshy_path, name, int(args[4]) if len(args) > 4 and args[4].isdigit() else None)
    co = world_co(mesh)
    J, shift = fit_joints(co, mj, {n: w for n, w in mw.items() if n != "_skin"}, T)
    mesh.data.transform(Matrix.Translation(shift))
    co = world_co(mesh)
    hand_maps = {}
    for s in ("l", "r"):
        tb = T["bones"]
        tw = tb[f"hand_{s}"][0].translation
        ttip_m, tlen = tb[f"middle_03_{s}"]
        ttip = ttip_m.translation + ttip_m.to_3x3().col[1].normalized() * tlen
        A, err, roll = fit_hand(T["hands"][s], tw, ttip, J[f"_handpts_{s}"] + np.array(shift), J[f"hand_{s}"],
                                J[f"handtip_{s}"])
        hand_maps[s] = A
        print(f"HAND {s}: fit error {err * 1000:.1f} mm, roll {roll}")
    for k in [k for k in J if k.startswith("_")]:
        del J[k]
    for k, v in sorted(J.items()):
        print("JOINT", k, tuple(round(c, 3) for c in v))
    rig = build_rig(name, T, J, hand_maps)

    # Classes per face, from the texture.
    cols = face_colours(mesh, img)
    cls = classify(mesh, cols, J, name)
    nb = neighbours(mesh.data)
    cls = clean(cls, nb)
    counts = {c: int((cls == c).sum()) for c in CLASSES}
    print("CLASSES", counts)
    if not rigged and "keeplight" not in args:
        delight(mesh, cls, cols)

    # Weights on the whole fused mesh, then split.
    mesh.name = f"{name}.body"
    mesh.data.materials.clear()
    for o in bpy.context.selected_objects:
        o.select_set(False)
    mesh.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    weigh(mesh, rig, mw.pop("_skin") if "_skin" in mw else mw)
    fill_unweighted(mesh, rig)
    hair_on_head(mesh, cls)
    limit_and_normalise(mesh, rig)

    # Materials, one per class.
    pal = {**COMMON, **PALETTE[name]}
    pal["brows"] = pal["hair"]
    mats = {}
    for c in CLASSES:
        m = bpy.data.materials.new(c)
        m.use_nodes = True
        bsdf = m.node_tree.nodes["Principled BSDF"]
        rgb = srgb_to_lin(hexrgb(pal[c]))
        bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        m.diffuse_color = (*rgb, 1)
        mats[c] = m

    split(mesh, rig, cls, mats, name)
    body = bpy.data.objects[f"{name}.body"]
    repose_a(rig, T)
    muscle_groups(body, rig, J)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.users_collection and not o.name.startswith(name + "."):
            bpy.data.objects.remove(o)
    for im in list(bpy.data.images):
        bpy.data.images.remove(im)
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print("SAVED", out)


MESHY_TO_OURS = {"Hips": "pelvis", "Spine02": "spine_01", "Spine01": "spine_02", "Spine": "spine_03", "neck": "neck_01",
                 "Head": "head", "head_end": "head", "headfront": "head"}
for _s, (_pre, _) in SIDES.items():
    MESHY_TO_OURS.update({_pre + "Shoulder": f"clavicle_{_s}", _pre + "Arm": f"upperarm_{_s}",
                          _pre + "ForeArm": f"lowerarm_{_s}", _pre + "Hand": f"hand_{_s}", _pre + "UpLeg": f"thigh_{_s}",
                          _pre + "Leg": f"calf_{_s}", _pre + "Foot": f"foot_{_s}", _pre + "ToeBase": f"ball_{_s}"})


def seg_dist(p, a, b):
    ab = b - a
    t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)


def weigh(mesh, rig, mw):
    """Meshy's skin weights under our bone names. Its hand weight is shared out over our hand and finger bones by
    distance to each bone (inverse fourth power, nearest two)."""
    n = len(mesh.data.vertices)
    co = world_co(mesh)
    ours = {}
    for theirs, w in mw.items():
        nm = MESHY_TO_OURS.get(theirs)
        if nm is None:
            print("WARN unmapped Meshy group", theirs)
            continue
        ours[nm] = ours.get(nm, np.zeros(n)) + w
    for s in ("l", "r"):
        wh = ours.pop(f"hand_{s}", np.zeros(n))
        idx = np.nonzero(wh > 0)[0]
        names = [b.name for b in rig.data.bones if b.name.startswith(HAND_BONES) and b.name.endswith("_" + s)]
        segs = [(np.array(rig.matrix_world @ rig.data.bones[b].head_local),
                 np.array(rig.matrix_world @ rig.data.bones[b].tail_local)) for b in names]
        D = np.stack([seg_dist(co[idx], a, b) for a, b in segs], axis=1)
        inv = 1.0 / (D + 0.002) ** 4
        top2 = np.argsort(-inv, axis=1)[:, :2]
        keep = np.zeros_like(inv)
        rows = np.arange(len(idx))[:, None]
        keep[rows, top2] = inv[rows, top2]
        keep /= keep.sum(axis=1, keepdims=True)
        for k, b in enumerate(names):
            w = np.zeros(n)
            w[idx] = keep[:, k] * wh[idx]
            ours[b] = ours.get(b, np.zeros(n)) + w
    mesh.parent = rig
    mod = mesh.modifiers.new("rig", "ARMATURE")
    mod.object = rig
    for b in rig.data.bones:
        g = mesh.vertex_groups.new(name=b.name)
        w = ours.get(b.name)
        if w is None:
            continue
        for i in np.nonzero(w > 1e-4)[0]:
            g.add([int(i)], float(w[i]), "REPLACE")


def fill_unweighted(o, rig):
    """Heat weighting can leave islands with no weights: give them their nearest weighted vertex's weights."""
    me = o.data
    bones = set(rig.data.bones.keys())
    names = {g.index: g.name for g in o.vertex_groups}
    has = np.array([any(g.weight > 0 and names[g.group] in bones for g in v.groups) for v in me.vertices])
    print("UNWEIGHTED after heat", int((~has).sum()))
    if has.all() or not has.any():
        return
    co = world_co(o)
    idx = np.nonzero(has)[0]
    kd = kdtree(co[idx])
    for i in np.nonzero(~has)[0]:
        _, j, _ = kd.find(co[i])
        src = me.vertices[int(idx[j])]
        for g in src.groups:
            o.vertex_groups[g.group].add([int(i)], g.weight, "REPLACE")


def hair_on_head(o, cls):
    me = o.data
    hv = set()
    for p in me.polygons:
        if cls[p.index] == "hair":
            hv.update(p.vertices)
    head = o.vertex_groups.get("head")
    for g in o.vertex_groups:
        if g != head:
            g.remove(list(hv))
    head.add(list(hv), 1.0, "REPLACE")


def limit_and_normalise(o, rig):
    bpy.context.view_layer.objects.active = o
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    o.select_set(True)
    bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
    bpy.ops.object.vertex_group_limit_total(group_select_mode="BONE_DEFORM", limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="BONE_DEFORM", lock_active=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def split(mesh, rig, cls, mats, name):
    """Copy the weighted mesh into one object per part. The body keeps every face (skin under the rest, pushed in)."""
    me = mesh.data
    parts = {}
    for i, c in enumerate(cls):
        parts.setdefault(OBJECT_OF[c], []).append(i)
    for part, faces in parts.items():
        if part == "body":
            continue
        o = mesh.copy()
        o.data = me.copy()
        o.name = f"{name}.{part}"
        bpy.context.scene.collection.objects.link(o)
        keep = set(faces)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context="FACES")
        bm.to_mesh(o.data)
        bm.free()
        o.data.materials.clear()
        classes = sorted({cls[i] for i in faces}, key=CLASSES.index)
        for c in classes:
            o.data.materials.append(mats[c])
        # Material index per remaining face: faces keep their order after deleting the others.
        order = sorted(faces)
        o.data.polygons.foreach_set("material_index", [classes.index(cls[i]) for i in order])
        o.data.update()
    # The body: skin, eyes, brows; every other face is skin pushed in under the part.
    body_cls = ["skin", "eye_white", "iris", "brows"]
    me.materials.clear()
    for c in body_cls:
        me.materials.append(mats[c])
    me.polygons.foreach_set("material_index", [body_cls.index(c) if c in body_cls else 0 for c in cls])
    exposed = set()
    for p in me.polygons:
        if cls[p.index] in body_cls:
            exposed.update(p.vertices)
    me.update()
    for v in me.vertices:
        if v.index not in exposed:
            v.co -= v.normal * INSET
    me.update()
    # No skin under hair or shoes (nothing is tinted there, and thin strands would show it through).
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    drop = [f for f in bm.faces if OBJECT_OF[cls[f.index]] in ("hair", "shoes")]
    bmesh.ops.delete(bm, geom=drop, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(me)
    bm.free()


def repose_a(rig, T):
    """Swing each whole arm about the shoulder (the elbow bend kept) so the upper arm points out to the side, slightly
    forward as the template's, A_POSE_DEG below horizontal; make that the rest pose of the rig and every mesh. Meshy's
    arms can come out twisted forwards or back, and at any angle."""
    bpy.context.view_layer.objects.active = rig
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    for s in ("l", "r"):
        bpy.context.view_layer.update()
        pb = rig.pose.bones[f"upperarm_{s}"]
        cur = (pb.tail - pb.head).normalized()
        tdir = T["bones"][f"upperarm_{s}"][0].to_3x3().col[1].normalized()
        horiz = Vector((tdir.x, tdir.y, 0)).normalized()
        a = math.radians(A_POSE_DEG)
        want = horiz * math.cos(a) - Vector((0, 0, 1)) * math.sin(a)
        q = cur.rotation_difference(want)
        M = pb.matrix.copy()
        head = M.translation.copy()
        M = q.to_matrix().to_4x4() @ M
        M.translation = head
        pb.matrix = M
        bpy.context.view_layer.update()
        d = pb.tail - pb.head
        print(f"ARM {s}: swung {math.degrees(q.angle):.0f} deg; upper arm now "
              f"{math.degrees(math.atan2(-d.z, math.hypot(d.x, d.y))):.1f} deg below horizontal")
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    for o in [o for o in bpy.data.objects if o.type == "MESH" and o.parent == rig]:
        ev = o.evaluated_get(dg)
        m2 = bpy.data.meshes.new_from_object(ev)
        co = np.empty(len(m2.vertices) * 3)
        m2.vertices.foreach_get("co", co)
        o.data.vertices.foreach_set("co", co)
        o.data.update()
        bpy.data.meshes.remove(m2)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode="OBJECT")


if __name__ == "__main__":
    main()
