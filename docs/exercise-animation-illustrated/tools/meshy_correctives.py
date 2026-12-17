# Corrective shapes for the armpits and lats of a Meshy character, fitted to the reference sheet's T-pose and arms-up
# panels. Called by meshy_rig.py (after the twist and scapula bones are in).
#
# Meshy models the body in an A-pose with a web of skin and cloth from the upper arm to the side of the trunk. Raise
# the arm and the web spreads into a wing. The fix works in the frontal plane, round each shoulder joint: along every
# ray from the joint between the arm and straight down, the body's outline is compared with the reference's, and the
# skin and top along that ray are drawn towards the joint by the ratio (fully at the outline, not at all near the
# joint). Three uses of it:
#   - the rest shape: the T-pose's ratios, by each ray's place between the arm and straight down, at REST_FIX of
#     their strength (there is no A-pose panel; the top of the pull-up is close to the rest pose);
#   - a T-pose shape key and an arms-up shape key per side (<pose>_<side> on the body and the top), each fitted in
#     its pose and stored as rest-space offsets (through each vertex's skinning, inverted), driven by the arm's
#     elevation: nothing at rest, the T key full at the T-pose and gone again overhead, the arms-up key from the
#     T-pose to overhead.
import math
import os

import bpy
import numpy as np

import meshy_fit

REST_FIX = 1.0
REST_SHARE = 0.5
SECTOR_START = 14.0  # degrees below the arm's own line where the web starts
CORE = (0.2, 0.8)  # share of the way to the outline: no pull inside the first, full pull beyond the second
ROUNDS = {"tpose": 4, "up": 4}
LIMIT = (0.3, 1.0)  # only ever draws the web in
BEYOND = (1.25, 1.6)  # no pull on what lies this far past the outline along a ray (the hips, past the waist)
PARTS = ("body", "top")
STEP = 2.0  # degrees between rays


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def joint_px(rig, s, view, ppm, origin):
    L = meshy_fit.landmarks(rig, view, ppm, origin)
    return np.array(L[f"upperarm_{s}"]), (L["thigh_l"][1] + L["thigh_r"][1]) / 2


def rays(mask, jp, centre_col, theta, ppm):
    """Distance (m) from the joint to where each ray leaves the silhouette. Rays at SECTOR_START .. theta degrees
    below the arm's line, in the picture's plane."""
    alphas = np.arange(SECTOR_START, theta + 0.01, STEP)
    out = np.full(len(alphas), np.nan)
    o = 1.0 if jp[1] > centre_col else -1.0
    r0, c0 = jp
    if not (0 <= int(r0) < mask.shape[0] and 0 <= int(c0) < mask.shape[1]) or not mask[int(r0), int(c0)]:
        return alphas, out
    for i, a in enumerate(alphas):
        e = math.radians(theta - a)
        dc, dr = o * math.sin(e), math.cos(e)
        for k in range(1, int(0.7 * ppm)):
            r, c = int(round(r0 + dr * k)), int(round(c0 + dc * k))
            if r < 0 or c < 0 or r >= mask.shape[0] or c >= mask.shape[1] or not mask[r, c]:
                out[i] = k / ppm
                break
    return alphas, out


def profiles(rig, body, pose_name, theta, tris):
    """Per ray: the model's outline distance and the reference's over the model's (median of both sides, front and
    back)."""
    panels = os.path.join(meshy_fit.ROOT, "reference", "panels", body)
    rm, ratio = [], []
    alphas = None
    for view in ("front", "back"):
        ref = meshy_fit.load_mask(os.path.join(panels, f"{pose_name}-{view}.mask.png"))
        m, ppm, origin, canvas, q = meshy_fit.align(ref, tris, view)
        for s in "lr":
            jp, cc = joint_px(rig, s, view, ppm, origin)
            alphas, a = rays(m, jp, cc, theta, ppm)
            _, b = rays(canvas, jp, cc, theta, ppm)
            rm.append(a)
            ratio.append(b / a)
    rm = np.nanmedian(np.array(rm), axis=0)
    ratio = np.nanmedian(np.array(ratio), axis=0)
    ratio = np.where(np.isnan(ratio), 1.0, ratio)
    k = np.ones(5) / 5
    pad = np.concatenate([[ratio[0]] * 2, ratio, [ratio[-1]] * 2])
    ratio = np.clip(np.convolve(pad, k, mode="valid"), *LIMIT)
    return alphas, rm, ratio


def posed(rig, o):
    """Posed world positions of a mesh's vertices (same order as the mesh; modifiers after the armature are off)."""
    dg = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    n = len(me.vertices)
    co = np.empty(n * 3)
    me.vertices.foreach_get("co", co)
    e.to_mesh_clear()
    return co.reshape(n, 3)


def skin_linear(rig, o):
    """Each vertex's 3 x 3 skinning matrix in the current pose (the weighted sum of its bones' moves from rest)."""
    names = {g.index: g.name for g in o.vertex_groups}
    M = {b.name: np.array(rig.pose.bones[b.name].matrix @ b.matrix_local.inverted())[:3, :3] for b in rig.data.bones}
    n = len(o.data.vertices)
    L = np.zeros((n, 3, 3))
    tot = np.zeros(n)
    for v in o.data.vertices:
        for g in v.groups:
            nm = names.get(g.group)
            if nm in M and g.weight > 0:
                L[v.index] += g.weight * M[nm]
                tot[v.index] += g.weight
    L[tot > 0] /= tot[tot > 0, None, None]
    L[tot == 0] = np.eye(3)
    return L


def pull(co, joints, theta, alphas, rm, ratio, strength=1.0):
    """Posed-space offsets drawing the web towards each shoulder joint."""
    d = np.zeros_like(co)
    for s, sx in (("l", 1.0), ("r", -1.0)):
        J = joints[s]
        side = co[:, 0] * sx > 0
        rx, rz = (co[:, 0] - J[0]) * sx, co[:, 2] - J[2]
        r = np.hypot(rx, rz)
        elev = np.degrees(np.arctan2(rx, -rz))  # 0 straight down, 90 straight out
        a = theta - elev
        inside = side & (a > alphas[0] - 6) & (a < theta + 4) & (r > 1e-4)
        ai = np.clip(a, alphas[0], alphas[-1])
        k = np.interp(ai, alphas, ratio)
        reach = np.interp(ai, alphas, np.where(np.isnan(rm), 0.3, rm))
        edge = smooth((a - (alphas[0] - 6)) / 8) * smooth((theta + 4 - a) / 20)
        far = 1 - smooth((r / reach - BEYOND[0]) / (BEYOND[1] - BEYOND[0]))
        h = smooth((r / reach - CORE[0]) / (CORE[1] - CORE[0])) * edge * far * strength
        scale = np.where(inside, (k - 1) * h, 0.0)
        d[:, 0] += scale * (co[:, 0] - J[0])
        d[:, 2] += scale * rz
    return d


def relax(o, d, rounds=4):
    me = o.data
    e = np.empty(len(me.edges) * 2, dtype=np.int32)
    me.edges.foreach_get("vertices", e)
    e = e.reshape(-1, 2)
    for _ in range(rounds):
        acc, cnt = d.copy(), np.ones(len(d))
        np.add.at(acc, e[:, 0], d[e[:, 1]])
        np.add.at(acc, e[:, 1], d[e[:, 0]])
        np.add.at(cnt, e[:, 0], 1)
        np.add.at(cnt, e[:, 1], 1)
        d = acc / cnt[:, None]
    return d


def trunk_and_upper_arm(rig, o):
    """How much of the pull each vertex takes: all of it on the trunk, the shoulder and the armpit, easing to none on the arm
    itself by two thirds of the way down the upper arm (the arm keeps its thickness), and none on the hips, legs,
    head, forearms or hands."""
    names = {g.index: g.name for g in o.vertex_groups}
    f = np.zeros(len(o.data.vertices))
    for v in o.data.vertices:
        best, bw, mid, far = "", 0.0, 0.0, 0.0
        for g in v.groups:
            nm = names.get(g.group, "")
            if nm not in rig.data.bones:
                continue
            if g.weight > bw:
                best, bw = nm, g.weight
            if nm.startswith("upperarm_twist_02"):
                mid += g.weight
            elif nm.startswith(("upperarm_l", "upperarm_r", "lowerarm")):
                far += g.weight
        if best.startswith(("spine_", "clavicle_", "scapula_", "upperarm_")):
            f[v.index] = min(1.0, max(0.0, 1 - 0.75 * mid - 1.5 * far))
    return f


def joints_now(rig):
    return {s: np.array(rig.pose.bones[f"upperarm_{s}"].head) for s in "lr"}


def key_values(rig, body, value):
    """Set every corrective key by hand (drivers come last)."""
    for part in PARTS:
        o = bpy.data.objects.get(f"{body}.{part}")
        if o is not None and o.data.shape_keys:
            for kb in o.data.shape_keys.key_blocks[1:]:
                kb.value = value.get(kb.name.rsplit("_", 1)[0], 0.0)


def elevation_reading(rig, s):
    """What the drivers read: the elbow's distance from the elev_ref point, as an angle (degrees)."""
    pb = rig.pose.bones
    d = (pb[f"lowerarm_{s}"].head - pb[f"elev_ref_{s}"].head).length
    L = (rig.data.bones[f"lowerarm_{s}"].head_local - rig.data.bones[f"upperarm_{s}"].head_local).length
    return math.degrees(2 * math.asin(min(1.0, d / (2 * L)))), L


def build(body, rig):
    objs = [bpy.data.objects[f"{body}.{p}"] for p in PARTS if bpy.data.objects.get(f"{body}.{p}")]
    P = meshy_fit.make_poser(rig, True)
    ankle = abs(P.rest["foot_l"].translation.x)
    fitted = {}
    # The poses that match the panels (arm angle by overlap, as the overlays do).
    for name in ("tpose", "up"):
        ref = meshy_fit.load_mask(os.path.join(meshy_fit.ROOT, "reference", "panels", body, f"{name}-front.mask.png"))
        best = (-1, None)
        for arm in np.arange(*meshy_fit.POSES[name]["arm"]):
            meshy_fit.pose(P, rig, float(arm), ankle)
            q = meshy_fit.align(ref, meshy_fit.triangles(rig), "front", scales=np.arange(0.94, 1.07, 0.02))[4]
            if q > best[0]:
                best = (q, float(arm))
        fitted[name] = best[1]
    print("RIG corrective poses", fitted)
    # 1. The rest shape, from the T-pose's ratios.
    theta = fitted["tpose"]
    meshy_fit.pose(P, rig, theta, ankle)
    alphas, rm, ratio = profiles(rig, body, "tpose", theta, meshy_fit.triangles(rig))
    print("RIG T-pose web, reference over model, from the arm to straight down:", np.round(ratio[::4], 2))
    P.reset()
    P.apply()
    bpy.context.view_layer.update()
    rest_theta = math.degrees(math.acos(-(P.rest["lowerarm_l"].translation - P.rest["upperarm_l"].translation).normalized().z))
    tris = meshy_fit.triangles(rig)
    u0, u1, v0, v1 = meshy_fit.extent(tris, "front")
    ppm = 500.0
    shape = (int((v1 - v0) * ppm) + 40, int((u1 - u0) * ppm) + 40)
    origin = (shape[0] - 20 + v0 * ppm, 20 - u0 * ppm)
    mask = meshy_fit.raster(tris, "front", ppm, origin, shape)
    rest_rm = []
    for s in "lr":
        jp, cc = joint_px(rig, s, "front", ppm, origin)
        ra, r = rays(mask, jp, cc, rest_theta, ppm)
        rest_rm.append(r)
    rest_rm = np.nanmedian(np.array(rest_rm), axis=0)
    # The T-pose ratio for the ray at the same share of the way from the arm to straight down.
    share = (ra - SECTOR_START) / max(rest_theta - SECTOR_START, 1e-6)
    rest_ratio = np.interp(share, (alphas - SECTOR_START) / (theta - SECTOR_START), ratio)
    J = joints_now(rig)
    for o in objs:
        ok = trunk_and_upper_arm(rig, o)
        co = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])
        d = pull(co, J, rest_theta, ra, rest_rm, rest_ratio, REST_FIX)
        d *= ok[:, None]
        d = relax(o, d)
        o.data.vertices.foreach_set("co", (co + d).ravel())
        o.data.update()
        print(f"RIG rest web {o.name}: {int((np.linalg.norm(d, axis=1) > 0.002).sum())} vertices moved, "
              f"most {np.linalg.norm(d, axis=1).max() * 100:.1f} cm")
    # 2. The pose keys.
    for o in objs:
        if not o.data.shape_keys:
            o.shape_key_add(name="Basis")
        for name in ("tpose", "up"):
            for s in "lr":
                o.shape_key_add(name=f"{name}_{s}").value = 0.0
    knots = {}
    for name in ("tpose", "up"):
        theta = fitted[name]
        value = {name: 0.0}
        key_values(rig, body, {})
        for rnd in range(ROUNDS[name]):
            key_values(rig, body, {name: 1.0})
            meshy_fit.pose(P, rig, theta, ankle)
            alphas, rm, ratio = profiles(rig, body, name, theta, meshy_fit.triangles(rig))
            print(f"RIG {name} round {rnd + 1}: web, reference over model:", np.round(ratio[::6], 2))
            J = joints_now(rig)
            for o in objs:
                ok = trunk_and_upper_arm(rig, o)
                co = posed(rig, o)
                d = pull(co, J, theta, alphas, rm, ratio)
                d *= ok[:, None]
                d = relax(o, d)
                L = skin_linear(rig, o)
                dr = np.einsum("nij,nj->ni", np.linalg.inv(L), d)
                kb = o.data.shape_keys.key_blocks
                base = np.empty(len(co) * 3)
                kb["Basis"].data.foreach_get("co", base)
                for s, sx in (("l", 1), ("r", -1)):
                    k = kb[f"{name}_{s}"]
                    cur = np.empty(len(co) * 3)
                    k.data.foreach_get("co", cur)
                    cur = cur.reshape(-1, 3)
                    side = (base.reshape(-1, 3)[:, 0] * sx > 0)
                    cur[side] += dr[side]
                    k.data.foreach_set("co", cur.ravel())
                o.data.update()
        key_values(rig, body, {name: 1.0})
        meshy_fit.pose(P, rig, theta, ankle)
        knots[name] = elevation_reading(rig, "l")[0]
    # 3. The web is as wrong with the arm at rest or lower (the top of the pull-up) as at the T-pose, and no panel
    #    shows it there. Carry REST_SHARE of the T-pose key into the rest shape; the keys give that much back, so
    #    the T-pose and arms-up shapes stay exactly as fitted.
    for o in objs:
        kb = o.data.shape_keys.key_blocks
        n = len(o.data.vertices)
        get = lambda k: np.array([c for d in kb[k].data for c in d.co]).reshape(n, 3)
        basis = get("Basis")
        for s in "lr":
            dT, dU = get(f"tpose_{s}") - basis, get(f"up_{s}") - basis
            carried = REST_SHARE * dT
            basis = basis + carried
            for k in kb[1:]:
                co = get(k.name) + carried
                if k.name == f"tpose_{s}":
                    co -= carried
                elif k.name == f"up_{s}":
                    co -= carried
                k.data.foreach_set("co", co.ravel())
            # (every key moved with the basis; this side's two then lose what the basis gained)
        kb["Basis"].data.foreach_set("co", basis.ravel())
        o.data.vertices.foreach_set("co", basis.ravel())
        o.data.update()
    P.reset()
    P.apply()
    bpy.context.view_layer.update()
    e0, L = elevation_reading(rig, "l")
    eT, eU = knots["tpose"], knots["up"]
    print(f"RIG driver readings: rest {e0:.1f}, T-pose {eT:.1f}, arms up {eU:.1f} degrees")
    key_values(rig, body, {})
    for o in objs:
        for s in "lr":
            L = (rig.data.bones[f"lowerarm_{s}"].head_local - rig.data.bones[f"upperarm_{s}"].head_local).length
            e = f"degrees(2*asin(min(1,d/{2 * L:.5f})))"
            for name, expr in (("tpose", f"max(0,min(({e}-{e0:.2f})/{eT - e0:.2f},({eU:.2f}-{e})/{eU - eT:.2f}))"),
                               ("up", f"clamp(({e}-{eT:.2f})/{eU - eT:.2f},0,1)")):
                fc = o.data.shape_keys.key_blocks[f"{name}_{s}"].driver_add("value")
                dr = fc.driver
                dr.type = "SCRIPTED"
                v = dr.variables.new()
                v.name = "d"
                v.type = "LOC_DIFF"
                v.targets[0].id, v.targets[0].bone_target = rig, f"lowerarm_{s}"
                v.targets[1].id, v.targets[1].bone_target = rig, f"elev_ref_{s}"
                for t in v.targets:
                    t.transform_space = "WORLD_SPACE"
                dr.expression = expr
    rig["corrective_knots"] = [e0, eT, eU]
