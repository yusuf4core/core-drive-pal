# Compares a Meshy character with its reference sheet, pose by pose, and reshapes it to match. Run inside Blender
# on a character file (after tools/meshy_reference.py has cropped the panels):
#
#   overlay  blender -b <character .blend> -P tools/meshy_fit.py -- overlay <body> <out dir> [norhythm]
#            Poses the character as each panel (rest, T-pose, arms up; front, side, back), overlays the silhouettes
#            and writes <out dir>/<pose>-<view>.png and metrics.json. Orange: reference only. Blue: model only.
#   reshape  blender -b <character .blend> -P tools/meshy_fit.py -- reshape <body> <out .blend> [plain] [key=value ...]
#            Scales body parts through the rig (shoulder width, waist, limb thickness, head, hands), then sets the
#            height. See RESHAPE for the keys.
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, HERE)

HEIGHT = {"male": 1.80, "female": 1.68}  # floor to the top of the hair, as the sheets' height arrows
VIEWS = {"front": ((1, 0, 0), (0, 0, 1)), "back": ((-1, 0, 0), (0, 0, 1)), "side": ((0, 1, 0), (0, 0, 1))}
REF_ONLY, MODEL_ONLY, BOTH, PAGE = (0xF0, 0x8A, 0x24), (0x24, 0x78, 0xF0), (0xC9, 0xC9, 0xCE), (0xFF, 0xFF, 0xFF)


def args():
    return sys.argv[sys.argv.index("--") + 1:]


def load_mask(path):
    import OpenImageIO as oiio
    i = oiio.ImageInput.open(path)
    px = i.read_image(format=oiio.UINT8)
    i.close()
    return px[..., 0] > 127


def save_rgb(path, px):
    import OpenImageIO as oiio
    o = oiio.ImageOutput.create(path)
    o.open(path, oiio.ImageSpec(px.shape[1], px.shape[0], 3, oiio.UINT8))
    o.write_image(np.ascontiguousarray(px.astype(np.uint8)))
    o.close()


# ---------------------------------------------------------------------------------------------------------------------
# The character, posed.

def character_meshes(rig):
    return [o for o in bpy.data.objects if o.type == "MESH" and o.parent == rig]


def triangles(rig):
    """World-space triangles of the posed character, (n, 3, 3)."""
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in character_meshes(rig):
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        me.calc_loop_triangles()
        n = len(me.vertices)
        co = np.empty(n * 3)
        me.vertices.foreach_get("co", co)
        mw = np.array(e.matrix_world)
        co = co.reshape(n, 3) @ mw[:3, :3].T + mw[:3, 3]
        t = np.empty(len(me.loop_triangles) * 3, dtype=np.int32)
        me.loop_triangles.foreach_get("vertices", t)
        out.append(co[t.reshape(-1, 3)])
        e.to_mesh_clear()
    return np.concatenate(out)


def make_poser(rig, rhythm=True):
    import illustrated
    import meshy_solver
    P = illustrated.pilot3d.Poser(rig)
    meshy_solver.USE_RHYTHM = rhythm
    return P


def pose(P, rig, arm_deg, ankle_x, rhythm=True, forward=0.0):
    """Arms straight, `arm_deg` up from hanging in the frontal plane (swung `forward` degrees to the front); legs
    straight with the ankles at +-ankle_x; feet as at rest."""
    import meshy_solver
    P.reset()
    for s, sx in (("l", 1), ("r", -1)):
        hip = P.head(f"thigh_{s}")
        l1 = (P.rest[f"calf_{s}"].translation - P.rest[f"thigh_{s}"].translation).length
        l2 = (P.rest[f"foot_{s}"].translation - P.rest[f"calf_{s}"].translation).length
        dx = sx * ankle_x - hip.x
        rest_d = P.rest[f"foot_{s}"].translation - P.rest[f"thigh_{s}"].translation
        d = Vector((dx, rest_d.y, -math.sqrt(max((l1 + l2) ** 2 - dx * dx - rest_d.y ** 2, 1e-6)))).normalized()
        P.aim(f"thigh_{s}", hip + d * l1)
        P.aim(f"calf_{s}", hip + d * (l1 + l2))
        P.set(f"foot_{s}", P.rest[f"foot_{s}"].to_3x3())
        if rhythm:
            meshy_solver.set_clavicle(P, s, arm_deg)
        sh = P.head(f"upperarm_{s}")
        a, f = math.radians(arm_deg), math.radians(forward)
        d = Vector((sx * math.sin(a) * math.cos(f), -math.sin(a) * math.sin(f), -math.cos(a)))
        u = (P.rest[f"lowerarm_{s}"].translation - P.rest[f"upperarm_{s}"].translation).length
        P.aim(f"upperarm_{s}", sh + d * u)
        P.aim(f"lowerarm_{s}", sh + d * (u + 1.0))
    P.apply()
    bpy.context.view_layer.update()


# ---------------------------------------------------------------------------------------------------------------------
# Silhouettes.

def bary(n=8):
    w = [(i / n, j / n, 1 - i / n - j / n) for i in range(n + 1) for j in range(n + 1 - i)]
    return np.array(w)


BARY = bary()


def raster(tris, view, ppm, origin, shape):
    """Silhouette of the triangles seen along a view: pixel (row, col) = (origin row - v * ppm, origin col + u * ppm)."""
    right, up = (np.array(a, dtype=float) for a in VIEWS[view])
    u = tris @ right
    v = tris @ up
    pu = (u @ BARY.T).ravel()
    pv = (v @ BARY.T).ravel()
    col = np.round(origin[1] + pu * ppm).astype(int)
    row = np.round(origin[0] - pv * ppm).astype(int)
    ok = (col >= 0) & (col < shape[1]) & (row >= 0) & (row < shape[0])
    m = np.zeros(shape, dtype=bool)
    m[row[ok], col[ok]] = True
    # Close pinholes between samples.
    d = m.copy()
    d[1:] |= m[:-1]
    d[:-1] |= m[1:]
    d[:, 1:] |= m[:, :-1]
    d[:, :-1] |= m[:, 1:]
    e = d.copy()
    e[1:] &= d[:-1]
    e[:-1] &= d[1:]
    e[:, 1:] &= d[:, :-1]
    e[:, :-1] &= d[:, 1:]
    return e | m


def extent(tris, view):
    right, up = (np.array(a, dtype=float) for a in VIEWS[view])
    u, v = tris @ right, tris @ up
    return u.min(), u.max(), v.min(), v.max()


def iou(a, b):
    return (a & b).sum() / max((a | b).sum(), 1)


def align(ref, tris, view, scales=None, centre=None):
    """Place the model on the reference: feet on the same line, the best scale and sideways shift by overlap.
    Returns (model mask on the reference's canvas, pixels per metre, origin, overlap)."""
    pad = 40
    canvas = np.zeros((ref.shape[0] + 2 * pad, ref.shape[1] + 2 * pad), dtype=bool)
    canvas[pad:-pad, pad:-pad] = ref
    u0, u1, v0, v1 = extent(tris, view)
    ppm0 = ref.shape[0] / (v1 - v0)
    floor = pad + ref.shape[0] - 1
    cols = np.nonzero(canvas.any(0))[0]
    mid = (cols[0] + cols[-1]) / 2
    best = None
    for s in (scales if scales is not None else np.arange(0.93, 1.075, 0.01)):
        ppm = ppm0 * s
        for dx in range(-14, 15, 2):
            origin = (floor + v0 * ppm, mid - (u0 + u1) / 2 * ppm + dx)
            m = raster(tris, view, ppm, origin, canvas.shape)
            q = iou(canvas, m)
            if best is None or q > best[4]:
                best = (m, ppm, origin, canvas, q)
    return best


def overlay(canvas, model):
    out = np.empty(canvas.shape + (3,), dtype=np.uint8)
    out[:] = PAGE
    out[canvas & ~model] = REF_ONLY
    out[model & ~canvas] = MODEL_ONLY
    out[canvas & model] = BOTH
    return out


# ---------------------------------------------------------------------------------------------------------------------
# Widths read off a silhouette at the model's landmarks.

def runs(line):
    """(start, end) of each filled run in a boolean row or column."""
    d = np.diff(np.concatenate([[0], line.astype(np.int8), [0]]))
    return list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))


def run_at(line, i):
    for a, b in runs(line):
        if a <= i < b:
            return b - a
    return 0


def widest(line):
    r = runs(line)
    return max((b - a for a, b in r), default=0)


def landmarks(rig, view, ppm, origin):
    right, up = (np.array(a, dtype=float) for a in VIEWS[view])
    out = {}
    for pb in rig.pose.bones:
        p = np.array((rig.matrix_world @ pb.head)[:])
        out[pb.name] = (origin[0] - p @ up * ppm, origin[1] + p @ right * ppm)
    return out


def front_metrics(mask, L, ppm, pose_name):
    """Widths in cm from a front or back silhouette. L: landmark name -> (row, col)."""
    cm = lambda px: round(px / ppm * 100, 1)
    r = lambda name: int(round(L[name][0]))
    cx = int(round((L["thigh_l"][1] + L["thigh_r"][1]) / 2))
    row = lambda y: mask[int(np.clip(y, 0, mask.shape[0] - 1))]
    out = {}
    sh, hip, knee, ankle = r("upperarm_l"), r("thigh_l"), r("calf_l"), r("foot_l")
    neck, head = r("neck_01"), r("head")
    top = np.nonzero(mask.any(1))[0][0]
    if pose_name == "rest":
        out["shoulder span"] = cm(max(run_at(row(y), cx) for y in range(sh - int(0.02 * ppm), sh + int(0.08 * ppm))))
    if pose_name in ("tpose", "up"):
        # Arms out of the way: the trunk on its own.
        y_arm = sh + int(0.14 * ppm)
        out["chest under the arms"] = cm(run_at(row(y_arm), cx))
        span = range(sh + int(0.20 * ppm), hip - int(0.04 * ppm))
        w = [run_at(row(y), cx) for y in span]
        out["waist"] = cm(min(w))
        out["hips"] = cm(max(run_at(row(y), cx) for y in range(hip - int(0.06 * ppm), hip + int(0.10 * ppm))))
    if pose_name == "up":
        out["lats at the armpit"] = cm(run_at(row(sh + int(0.07 * ppm)), cx))
        out["lats, mid"] = cm(run_at(row(sh + int(0.21 * ppm)), cx))
    for name, y in (("thigh, upper", hip + int(0.42 * (knee - hip))), ("knee", knee),
                    ("calf", knee + int(0.33 * (ankle - knee))), ("ankle", ankle - int(0.04 * ppm))):
        rr = [b - a for a, b in runs(row(y))]
        if len(rr) >= 2:
            out[name] = cm(np.mean(sorted(rr)[-2:]))
    out["head width"] = cm(max(run_at(row(y), cx) for y in range(top, head + int(0.02 * ppm))))
    out["neck width"] = cm(min(run_at(row(y), cx) for y in range(head - int(0.02 * ppm), neck + 1)))
    out["top of head to shoulder joint"] = cm(sh - top)
    if pose_name == "tpose":
        for name, bone, nxt in (("upper arm", "upperarm_l", "lowerarm_l"), ("forearm", "lowerarm_l", "hand_l")):
            vals = []
            for side in ("_l", "_r"):
                b, n2 = bone.replace("_l", side), nxt.replace("_l", side)
                x = int(round((L[b][1] + L[n2][1]) / 2))
                y = int(round((L[b][0] + L[n2][0]) / 2))
                if 0 <= x < mask.shape[1]:
                    vals.append(widest(mask[max(y - int(0.12 * ppm), 0):y + int(0.12 * ppm), x]))
            if vals:
                out[name + " thickness"] = cm(np.mean(vals))
        cols = np.nonzero(mask.any(0))[0]
        out["fingertip span"] = cm(cols[-1] - cols[0])
        out["wrist to fingertip"] = cm(np.mean([abs(cols[-1] - L["hand_l"][1]), abs(L["hand_r"][1] - cols[0])]))
    return out


def side_metrics(mask, L, ppm):
    cm = lambda px: round(px / ppm * 100, 1)
    r = lambda name: int(round(L[name][0]))
    sh, hip = r("upperarm_l"), r("thigh_l")
    out = {}
    out["chest depth"] = cm(max(widest(mask[y]) for y in range(sh + int(0.08 * ppm), sh + int(0.2 * ppm))))
    out["waist depth"] = cm(min(widest(mask[y]) for y in range(sh + int(0.24 * ppm), hip - int(0.04 * ppm))))
    out["hip depth"] = cm(max(widest(mask[y]) for y in range(hip - int(0.08 * ppm), hip + int(0.10 * ppm))))
    return out


# ---------------------------------------------------------------------------------------------------------------------
# Girths on the mesh itself (the male sheet lists them).

def girths(rig, body):
    """The rest mesh measured as the male sheet lists it, cm: between the shoulder joints, across the shoulders'
    outer skin, and the chest, waist and hip girths of the skin (under the clothes, arms left out). A girth is the
    cross-section's convex outline, as a tape lies."""
    names = {g.index: g.name for g in body.vertex_groups}
    pts = []
    arm_bones = ("upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky")
    for v in body.data.vertices:
        arm = tot = 0.0
        for g in v.groups:
            nm = names.get(g.group, "")
            if nm in rig.data.bones:
                tot += g.weight
                # The scapula helper holds the skin shared between the trunk and the arm: half of it counts as arm.
                arm += g.weight * (1.0 if nm.startswith(arm_bones) else 0.5 if nm.startswith("scapula") else 0.0)
        if tot and arm / tot < 0.25:
            pts.append((body.matrix_world @ v.co)[:])
    pts = np.array(pts)
    h = lambda n: rig.matrix_world @ rig.data.bones[n].head_local
    sh, hip = h("upperarm_l"), h("thigh_l")

    def hull_len(p):
        p = p[np.lexsort((p[:, 1], p[:, 0]))]
        cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
        lo, up = [], []
        for q in p:
            while len(lo) >= 2 and cross(lo[-2], lo[-1], q) <= 0:
                lo.pop()
            lo.append(q)
        for q in p[::-1]:
            while len(up) >= 2 and cross(up[-2], up[-1], q) <= 0:
                up.pop()
            up.append(q)
        hull = np.array(lo[:-1] + up[:-1])
        return float(np.linalg.norm(hull - np.roll(hull, 1, 0), axis=1).sum())

    def level(z):
        return pts[np.abs(pts[:, 2] - z) < 0.006][:, :2]

    def girth(z):
        s = level(z)
        return hull_len(s) * 100 if len(s) > 8 else 0.0

    zs = lambda a, b: np.arange(a, b, 0.01)
    # Chest: where the trunk is deepest between the armpits and the bottom of the ribs.
    chest_z = max(zs(sh.z - 0.24, sh.z - 0.12), key=lambda z: np.ptp(level(z)[:, 1]) if len(level(z)) > 8 else 0)
    every = np.array([(o.matrix_world @ v.co)[:] for o in character_meshes(rig) for v in o.data.vertices])
    at_sh = every[np.abs(every[:, 2] - (sh.z - 0.03)) < 0.03]
    out = {
        "between shoulder joints": (h("upperarm_l").x - h("upperarm_r").x) * 100,
        "across the shoulders": float(np.ptp(at_sh[:, 0]) * 100),
        "chest": girth(chest_z),
        "waist": min(girth(z) for z in zs(hip.z + 0.08, sh.z - 0.26)),
        "hips": max(girth(z) for z in zs(hip.z - 0.10, hip.z + 0.08)),
        "height": float(every[:, 2].max() - every[:, 2].min()) * 100,
        "head height": float(every[:, 2].max() - h("head").z + 0.03) * 100,
    }
    return {k: round(v, 1) for k, v in out.items()}


# ---------------------------------------------------------------------------------------------------------------------

POSES = {"rest": dict(arm=(8, 34, 2), fixed=None), "tpose": dict(arm=(84, 96, 3), fixed=None),
         "up": dict(arm=(158, 180, 3), fixed=None)}


def run_overlay(body, out, rhythm=True):
    os.makedirs(out, exist_ok=True)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    skin = bpy.data.objects[f"{body}.body"]
    P = make_poser(rig, rhythm)
    rest_ankle = abs(P.rest["foot_l"].translation.x)
    metrics = {"girths": girths(rig, skin)}
    print("FIT girths", body, metrics["girths"])
    panels = os.path.join(ROOT, "reference", "panels", body)
    for name, spec in POSES.items():
        ref = load_mask(os.path.join(panels, f"{name}-front.mask.png"))
        # Match the pose to the panel: arm angle, then stance width, by overlap from the front.
        best = (-1, None, None)
        for arm in np.arange(*spec["arm"]):
            pose(P, rig, float(arm), rest_ankle, rhythm)
            q = align(ref, triangles(rig), "front", scales=np.arange(0.94, 1.07, 0.02))[4]
            if q > best[0]:
                best = (q, float(arm), rest_ankle)
        arm = best[1]
        for k in np.arange(0.5, 1.25, 0.1):
            pose(P, rig, arm, rest_ankle * k, rhythm)
            q = align(ref, triangles(rig), "front", scales=np.arange(0.94, 1.07, 0.02))[4]
            if q > best[0]:
                best = (q, arm, rest_ankle * k)
        _, arm, ankle = best
        pose(P, rig, arm, ankle, rhythm)
        tris = triangles(rig)
        metrics[name] = {"arm_deg": arm, "ankle_x_cm": round(ankle * 100, 1)}
        for view in ("front", "side", "back"):
            ref = load_mask(os.path.join(panels, f"{name}-{view}.mask.png"))
            m, ppm, origin, canvas, q = align(ref, tris, view)
            save_rgb(os.path.join(out, f"{name}-{view}.png"), overlay(canvas, m))
            L = landmarks(rig, view, ppm, origin)
            if view == "side":
                mm, rr = side_metrics(m, L, ppm), side_metrics(canvas, L, ppm)
            else:
                mm, rr = front_metrics(m, L, ppm, name), front_metrics(canvas, L, ppm, name)
            metrics[name][view] = {"overlap": round(float(q), 3), "model": mm, "reference": rr}
            print(f"FIT {body} {name}-{view}: overlap {q:.3f}, arm {arm:.0f}, ankle {ankle * 100:.0f} cm")
            for k in mm:
                if k in rr and rr[k]:
                    print(f"FIT    {k:32s} model {mm[k]:6.1f}  reference {rr[k]:6.1f}  ({(mm[k] / rr[k] - 1) * 100:+.0f}%)")
    with open(os.path.join(out, "metrics.json"), "w") as f:
        json.dump(metrics, f, indent=1)


def main():
    a = args()
    if a[0] == "overlay":
        run_overlay(a[1], a[2], rhythm="norhythm" not in a[3:])
    elif a[0] == "reshape":
        import meshy_reshape
        meshy_reshape.run(a[1], a[2], a[3:])


if __name__ == "__main__":
    main()
