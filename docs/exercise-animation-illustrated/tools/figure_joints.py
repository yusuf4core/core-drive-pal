"""Corrective shapes for the figures' elbows, knees, hips and raised shoulders (redesign, December 2026). Runs inside Blender, called by
figure_body.py once the rig is final.

The armature preserves volume (dual quaternions), which keeps a limb round, but in a deep bend the two halves of the
limb still pass through one another on the inside of the joint. Real flesh meets there and spreads. For a set of bends
each joint is posed on its own; skin that has crossed the plane halfway between the two halves is put back on it,
pushed a little out to the sides, and the change is smoothed into the skin around it. Stored as rest-shape keys
(through each point's own skinning, inverted) and driven by the joint's bend, so they work in every exercise.
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

# joint: (upper bone or None for the trunk, lower bone, far end of the lower bone, bends in degrees, reach in metres)
JOINTS = {
    "elbow": ("upperarm", "lowerarm", "hand", (60, 90, 115, 140, 150), 0.17),
    "knee": ("thigh", "calf", "foot", (50, 80, 95, 110, 130), 0.24),
    "hip": (None, "thigh", "calf", (55, 80, 105, 125), 0.24),
}
START = 20.0      # degrees: no change up to here
GAPS = {"elbow": 0.0008, "knee": 0.0008, "hip": 0.006}   # metres each half keeps from the plane where they meet
SPREAD = 0.10     # how far flesh pressed against the plane moves out sideways, as a share of how deep it was
KEEP = 0.92       # share of its resting volume a joint gets back
MOST_OUT = 0.007  # metres the skin round a crease may come out in one step
SOFT = 14         # smoothing passes on the change


def _ev(o):
    dg = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    co = np.empty(len(m.vertices) * 3)
    m.vertices.foreach_get("co", co)
    mw = np.array(e.matrix_world)
    e.to_mesh_clear()
    return co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]


def cone(P, c):
    a, b, d = P[:, 0] - c, P[:, 1] - c, P[:, 2] - c
    return float(np.einsum("ij,ij->i", a, np.cross(b, d)).sum() / 6)


def weights(o, rig):
    names = {g.index: g.name for g in o.vertex_groups}
    bones = {b.name for b in rig.data.bones if b.use_deform}
    return [[(names[g.group], g.weight) for g in v.groups if names[g.group] in bones and g.weight > 1e-4]
            for v in o.data.vertices]


def turn(W, rig, ix):
    """Each point's own rotation from rest to pose, blended the way the armature blends it."""
    q = {pb.name: (pb.matrix @ pb.bone.matrix_local.inverted()).to_quaternion() for pb in rig.pose.bones}
    out = np.empty((len(ix), 3, 3))
    for k, i in enumerate(ix):
        ws = W[i]
        if not ws:
            out[k] = np.eye(3)
            continue
        lead = q[max(ws, key=lambda a: a[1])[0]]
        acc = np.zeros(4)
        for n, w in ws:
            r = q[n]
            acc += w * np.array(r[:]) * (1 if r.dot(lead) >= 0 else -1)
        out[k] = np.array(Quaternion(acc / np.linalg.norm(acc)).to_matrix())
    return out


def flex(rig, joint, s, deg):
    """The lower bone turned from rest until the bend between the two halves is `deg` (0 is a straight limb)."""
    up, low, end, _, _ = JOINTS[joint]
    b = rig.data.bones
    c = b[f"{low}_{s}"].head_local
    v = (b[f"{end}_{s}"].head_local - c).normalized()
    if up:
        u = (c - b[f"{up}_{s}"].head_local).normalized()
    else:
        u = Vector((0, 0, -1))
    # The hinge: sideways for the hip and knee; for the elbow square to the arm at rest, folding to the front.
    axis = Vector((1, 0, 0))
    if joint == "elbow":
        axis = u.cross(v) if u.angle(v) > math.radians(3) else u.cross(Vector((0, -1, 0)))
        axis.normalize()
    want = {"knee": 1, "hip": -1, "elbow": 1}[joint]
    if joint == "knee" and (Matrix.Rotation(0.2, 3, axis) @ u).y < u.y:
        want = -1
    if joint == "hip" and (Matrix.Rotation(-0.2, 3, axis) @ u).y > u.y:
        want = 1
    now = math.degrees(u.angle(v)) if joint == "elbow" else 0.0
    R = Matrix.Rotation(math.radians((deg - now) * want), 4, axis)
    pb = rig.pose.bones[f"{low}_{s}"]
    pb.rotation_mode = "QUATERNION"
    pb.matrix = Matrix.Translation(c) @ R @ Matrix.Translation(-c) @ b[pb.name].matrix_local
    bpy.context.view_layer.update()
    return c, u, (R.to_3x3() @ v).normalized()


def reset(rig):
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()


def swing(rig, name):
    x, z = rig.pose.bones[name].rotation_quaternion[1], rig.pose.bones[name].rotation_quaternion[3]
    return math.degrees(math.acos(max(-1, min(1, 1 - 2 * (x * x + z * z)))))


def relax(rig, o):
    """A corrective smooth on the skin round the shoulders and hips: it evens out skin that stretches
    on one side of a joint and bunches on the other, and leaves the resting shape alone."""
    g = o.vertex_groups.new(name="relax_joints")
    P = np.array([v.co[:] for v in o.data.vertices])
    w = np.zeros(len(P))
    for bone, r in (("upperarm", 0.19), ("thigh", 0.22)):
        for s in "lr":
            d = np.linalg.norm(P - np.array(rig.data.bones[f"{bone}_{s}"].head_local[:]), axis=1)
            w = np.maximum(w, np.clip((r - d) / (0.35 * r), 0, 1))
    for s in "lr":        # less in the fold at the front of the hip, where it drew thigh and stomach into each other
        d = np.linalg.norm(P - np.array(rig.data.bones[f"thigh_{s}"].head_local[:]) - np.array([0, -0.09, 0]), axis=1)
        w *= 1 - 0.7 * np.clip((0.13 - d) / 0.05, 0, 1)
    hands = {b.name for b in rig.data.bones if b.name.startswith(("hand", "thumb", "index", "middle", "ring", "pinky"))}
    names = {q.index: q.name for q in o.vertex_groups}
    for v in o.data.vertices:
        if w[v.index] > 0 and not any(names[q.group] in hands and q.weight > 0.05 for q in v.groups):
            g.add([v.index], float(w[v.index]), "REPLACE")
    m = o.modifiers.new("relax", "CORRECTIVE_SMOOTH")
    m.vertex_group = g.name
    m.factor, m.iterations, m.smooth_type, m.rest_source = 0.5, 10, "LENGTH_WEIGHTED", "ORCO"


def clean_weights(rig, o, groin=0.16, armpit=0.10, passes=300, power=1.0):
    """Even out who moves the skin in the groin and the armpits. As shipped, points a centimetre apart there follow
    different bones, so a deep squat or a raised arm pulled that patch to six times its size."""
    bones = [b.name for b in rig.data.bones if b.use_deform]
    col = {n: k for k, n in enumerate(bones)}
    names = {g.index: g.name for g in o.vertex_groups}
    n = len(o.data.vertices)
    W = np.zeros((n, len(bones)))
    for v in o.data.vertices:
        for g in v.groups:
            if names[g.group] in col:
                W[v.index, col[names[g.group]]] = g.weight
    P = np.array([v.co[:] for v in o.data.vertices])
    E = np.array([e.vertices[:] for e in o.data.edges])
    take = np.zeros(n)
    hip = np.array(rig.data.bones["thigh_l"].head_local[:])
    d = np.sqrt((P[:, 0] / 1.0) ** 2 + ((P[:, 1] - hip[1]) / 2.0) ** 2 + (P[:, 2] - (hip[2] - 0.085)) ** 2)
    take = np.maximum(take, np.clip((groin - d) / (0.41 * groin), 0, 1))
    for s in "lr":
        c = np.array(rig.data.bones[f"upperarm_{s}"].head_local[:]) + np.array([0, 0.01, -0.065])
        take = np.maximum(take, np.clip((armpit - np.linalg.norm(P - c, axis=1)) / (0.41 * armpit), 0, 1))
    # Close neighbours count for more, so the change is even over the distance, not over the number of edges: counted
    # by edges, the small triangles at the midline took nearly all of the stretch.
    near = 1.0 / np.maximum(np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1), 1e-4) ** power
    deg = np.zeros(n)
    np.add.at(deg, E[:, 0], near)
    np.add.at(deg, E[:, 1], near)
    for _ in range(passes):
        S_ = np.zeros_like(W)
        np.add.at(S_, E[:, 0], near[:, None] * W[E[:, 1]])
        np.add.at(S_, E[:, 1], near[:, None] * W[E[:, 0]])
        W = W * (1 - 0.6 * take[:, None]) + 0.6 * take[:, None] * S_ / np.maximum(deg, 1e-9)[:, None]
    for i in np.nonzero(take > 0)[0]:
        w = W[i] / W[i].sum()
        for k, b in enumerate(bones):
            g = o.vertex_groups.get(b)
            if w[k] > 1e-3:
                (g or o.vertex_groups.new(name=b)).add([int(i)], float(w[k]), "REPLACE")
            elif g:
                g.remove([int(i)])


# Arms overhead, as the solver poses them (each bone's own turn from rest; the right side is the left's mirror).
RAISED = {
    "raised_138": {"clavicle": (0.9765, 0.0119, -0.0061, 0.2151), "upperarm": (0.4686, 0.5996, -0.631, 0.1506),
                   "upperarm_twist_01": (0.5962, 0, 0.8028, 0), "upperarm_twist_02": (0.8934, 0, 0.4493, 0),
                   "scapula": (0.945, 0.1252, 0, 0.3022)},
    "raised_170": {"clavicle": (0.9592, 0.04, 0, 0.2799), "upperarm": (0.4298, 0.6008, -0.5335, 0.4119),
                   "upperarm_twist_01": (0.6274, 0, 0.7787, 0), "upperarm_twist_02": (0.902, 0, 0.4316, 0),
                   "scapula": (0.9179, 0.0306, 0, 0.3956)},
}
RAISED_FROM = 95.0                 # degrees the arm is up before anything changes
RAISED_REACH = 0.22                # metres round the shoulder joint
RAISED_VOLUME, RAISED_GROWTH = 1.08, 2.5   # how far the skin is evened out: the joint's cone, and its most stretched skin


def raised(rig, o, W):
    """The shoulder with the arm overhead. The collarbone's lift and the arm's turn blow the skin round the joint up
    to one and a half times its volume and pull the armpit out thin; the skin is evened out in the raised pose until
    the shoulder has its own size back, and kept as shapes driven by how far the arm is up."""
    rest = np.array([v.co[:] for v in o.data.vertices])
    E = np.array([e.vertices[:] for e in o.data.edges])
    tri = np.array([t.vertices[:] for t in o.data.loop_triangles])
    k = 1 / np.maximum(np.linalg.norm(rest[E[:, 0]] - rest[E[:, 1]], axis=1), 1e-4)
    n = len(rest)
    tot = np.bincount(E[:, 0], k, n) + np.bincount(E[:, 1], k, n)

    def even(Q, m):
        A = np.stack([np.bincount(E[:, 0], k * Q[E[:, 1], a], n) + np.bincount(E[:, 1], k * Q[E[:, 0], a], n)
                      for a in range(3)], 1) / tot[:, None]
        return Q + 0.5 * m[:, None] * (A - Q)

    def area(P):
        return np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1)
    trunk = ("spine_01", "spine_02", "spine_03", "pelvis")
    for s in "lr":
        c0 = np.array(rig.data.bones[f"upperarm_{s}"].head_local[:])
        dist = np.linalg.norm(rest - c0, axis=1)
        arm = np.array(rig.data.bones[f"lowerarm_{s}"].head_local[:]) - c0
        along = (rest - c0) @ arm / (arm @ arm)
        # Round the shoulder only: evening out the arm further down made it thin above the elbow.
        m = np.clip((RAISED_REACH - dist) / 0.07, 0, 1) * np.clip((0.52 - along) / 0.2, 0, 1)
        own = np.array([sum(w for b, w in ws if b in trunk or (b.endswith(f"_{s}") and b.startswith(
            ("clavicle", "scapula", "upperarm")))) for ws in W])
        near = (dist < 0.13) & (own > 0.5)
        T = tri[near[tri].all(1)]
        ix = np.nonzero(m > 0)[0]
        keys, at = [], []
        for name, pose in RAISED.items():
            reset(rig)
            for b, q in pose.items():
                pb = rig.pose.bones[f"{b}_{s}"]
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = q if s == "l" else (q[0], q[1], -q[2], -q[3])
            bpy.context.view_layer.update()
            c = np.array(rig.pose.bones[f"upperarm_{s}"].head[:])
            P = _ev(o)
            Q, a0, v0 = P.copy(), area(rest[T]), cone(rest[T], c0)
            first = (cone(P[T], c) / v0, np.percentile(area(P[T]) / a0, 99))
            for turns in range(40):
                v, g = cone(Q[T], c) / v0, np.percentile(area(Q[T]) / a0, 99)
                if v < 0.95 or (v <= RAISED_VOLUME and g <= RAISED_GROWTH):
                    break
                Q = even(Q, m)
            key = o.shape_key_add(name=f"{name}_{s}", from_mix=False)
            key.value = 1.0
            R = turn(W, rig, ix)
            co = rest.copy()
            for _ in range(5):      # the smoothing after the armature gives some of it back: look and go on
                co[ix] += np.einsum("kji,kj->ki", R, (Q - _ev(o))[ix])
                key.data.foreach_set("co", co.ravel())
                o.data.update()
            Z = _ev(o)
            print("RAISED", key.name, "volume %.2f stretch %.2f" % first, "->", "%.2f %.2f" % (
                cone(Z[T], c) / v0, np.percentile(area(Z[T]) / a0, 99)), "left over %.1f mm" % (
                np.linalg.norm(Z - Q, axis=1).max() * 1000))
            key.value = 0.0
            keys.append(key)
            pb = rig.pose.bones
            at.append((pb[f"lowerarm_{s}"].head - pb[f"elev_ref_{s}"].head).length)
        reset(rig)
        L = (rig.data.bones[f"lowerarm_{s}"].head_local - rig.data.bones[f"upperarm_{s}"].head_local).length
        stops = [2 * L * math.sin(math.radians(RAISED_FROM / 2))] + at
        print("RAISED stops", s, [round(x, 3) for x in stops])
        for i, key in enumerate(keys):
            dr = key.driver_add("value").driver
            dr.type = "SCRIPTED"
            v = dr.variables.new()
            v.name, v.type = "d", "LOC_DIFF"
            for t, b in zip(v.targets, (f"lowerarm_{s}", f"elev_ref_{s}")):
                t.id, t.bone_target, t.transform_space = rig, b, "WORLD_SPACE"
            up = f"(d-{stops[i]:.4f})/{stops[i + 1] - stops[i]:.4f}"
            dr.expression = (f"max(0,min(1,{up}))" if i + 2 == len(stops) else
                             f"max(0,min({up},({stops[i + 2]:.4f}-d)/{stops[i + 2] - stops[i + 1]:.4f}))")


def add(rig, o):
    clean_weights(rig, o)
    relax(rig, o)
    W = weights(o, rig)
    n = len(o.data.vertices)
    rest = np.array([v.co[:] for v in o.data.vertices])
    o.data.calc_loop_triangles()
    tris = np.array([t.vertices[:] for t in o.data.loop_triangles])
    nb = [[] for _ in range(n)]
    for e in o.data.edges:
        a, b = e.vertices
        nb[a].append(b)
        nb[b].append(a)
    if o.data.shape_keys is None:
        o.shape_key_add(name="Basis")
    report = {}
    for joint, (up, low, end, bends, reach) in JOINTS.items():
        GAP = GAPS[joint]
        for s in "lr":
            c0 = np.array(rig.data.bones[f"{low}_{s}"].head_local[:])
            lowset = (low,) if joint != "elbow" else ("lowerarm",)
            if joint == "elbow":
                part = ("upperarm", "lowerarm")
            elif joint == "knee":
                part = ("thigh", "calf")
            else:
                part = ("thigh", "pelvis", "spine")
            mine = np.array([sum(w for b, w in ws if b.startswith(part) and (b.endswith(f"_{s}") or b in (
                "pelvis", "spine_01", "spine_02", "spine_03"))) > 0.6 for ws in W])
            lowness = np.array([sum(w for b, w in ws if b.startswith(lowset) and b.endswith(f"_{s}")) for ws in W])
            near = mine & (np.linalg.norm(rest - c0, axis=1) < reach)
            if joint == "hip":
                sx = 1 if s == "l" else -1
                near &= rest[:, 0] * sx > -0.005
            ix = np.nonzero(near)[0]
            where = {int(i): k for k, i in enumerate(ix)}
            patch = tris[near[tris].all(1)]
            links = [[where[j] for j in nb[i] if j in where] for i in ix]
            keys, at = [], []
            for deg in bends:
                reset(rig)
                c, u, v = flex(rig, joint, s, deg)
                C = np.array(c[:])
                k = o.shape_key_add(name=f"{joint}_{s}_{deg}", from_mix=False)
                P = _ev(o)[ix]
                back = -np.array(u[:])          # from the joint back up the upper half
                v = np.array(v[:])
                inner = back + v
                inner /= np.linalg.norm(inner)   # into the bend
                nrm = v - back
                nrm /= np.linalg.norm(nrm)       # from the upper half to the lower one
                side = np.cross(inner, nrm)
                q = P - C
                h, d, w = q @ inner, q @ nrm, q @ side
                lower = lowness[ix] > 0.5
                wrong = np.where(lower, GAP - d, d + GAP)
                ease = np.clip((h - 0.004) / 0.016, 0, 1)     # the outside of the joint is left alone
                deep = np.clip(wrong, 0, None) * ease
                # Only skin that starts on its own half's side of the joint (the groin hangs below the hip joint but
                # moves with the pelvis: it is not flesh the thigh folds onto).
                v0 = np.array((rig.data.bones[f"{end}_{s}"].head_local - rig.data.bones[f"{low}_{s}"].head_local).normalized()[:])
                split = v0 + np.array(u[:])
                start = (rest[ix] - c0) @ (split / np.linalg.norm(split))
                deep = np.where(np.where(lower, start > 0, start < 0), deep, 0.0)
                move = np.where(lower, deep, -deep)[:, None] * nrm + (SPREAD * deep * np.sign(w) * np.clip(np.abs(w) / 0.03, 0, 1))[:, None] * side
                hard = deep > 0
                m = move.copy()
                for _ in range(SOFT):            # ease the change out into the skin around it
                    avg = np.array([m[l].mean(0) if l else m[k] for k, l in enumerate(links)])
                    m = np.where(hard[:, None], move, 0.5 * m + 0.5 * avg)
                rim = np.linalg.norm(rest[ix] - c0, axis=1) / reach
                m *= np.clip((1.0 - rim) / 0.12, 0, 1)[:, None]
                R = turn(W, rig, ix)
                off = np.einsum("kji,kj->ki", R, m)
                co = rest.copy()
                co[ix] += off
                k.data.foreach_set("co", co.ravel())
                # The smoothing softens the change: a second and third look put back what it took.
                k.value = 1.0
                for _ in range(2):
                    o.data.update()
                    q2 = _ev(o)[ix] - C
                    d2, h2 = q2 @ nrm, q2 @ inner
                    left = np.clip(np.where(lower, GAP - d2, d2 + GAP), 0, None) * np.clip((h2 - 0.004) / 0.016, 0, 1)
                    left = np.where(np.where(lower, start > 0, start < 0), left, 0.0)
                    co[ix] += np.einsum("kji,kj->ki", R, np.where(lower, left, -left)[:, None] * nrm)
                    k.data.foreach_set("co", co.ravel())
                # What the fold displaced comes out around it, as pressed flesh does, until the joint has its volume back.
                T = patch
                v0c = cone(rest[T], c0)
                for _ in range(3):
                    o.data.update()
                    A = _ev(o)
                    short = KEEP * v0c - cone(A[T], C)
                    if short <= 0:
                        break
                    N = np.zeros((n, 3))
                    fn = np.cross(A[T[:, 1]] - A[T[:, 0]], A[T[:, 2]] - A[T[:, 0]]) / 2
                    for j_ in range(3):
                        np.add.at(N, T[:, j_], fn / 3)
                    ar = np.linalg.norm(N[ix], axis=1)
                    nn = N[ix] / np.maximum(ar, 1e-12)[:, None]
                    qq = A[ix] - C
                    hh, dd = qq @ inner, np.abs(qq @ nrm)
                    # Beside and beyond the crease, not in it, and nothing on the bony outside of the joint.
                    take = np.clip((hh + 0.01) / 0.02, 0, 1) * np.clip((dd - 0.004) / 0.012, 0, 1) * np.clip((1.0 - rim) / 0.35, 0, 1)
                    for _s in range(6):
                        take = np.array([0.5 * take[k_] + 0.5 * take[l].mean() if l else take[k_] for k_, l in enumerate(links)])
                    room = float((take * ar).sum())
                    if room < 1e-6:
                        break
                    out_ = min(short / room, MOST_OUT) * take
                    # never back through the plane
                    mv = nn * out_[:, None]
                    into = np.where(lower, -(mv @ nrm), mv @ nrm)
                    space = np.where(lower, qq @ nrm, -(qq @ nrm)) - GAP
                    cut = np.clip(into - np.maximum(space, 0), 0, None) * (hh > 0)
                    mv += np.where(lower, cut, -cut)[:, None] * nrm
                    co[ix] += np.einsum("kji,kj->ki", R, mv)
                    k.data.foreach_set("co", co.ravel())
                k.value = 0.0
                keys.append(k)
                at.append(swing(rig, f"{low}_{s}"))
                report[k.name] = (int(hard.sum()), round(float(deep.max()) * 100, 1))
            reset(rig)
            # Hats: each shape full at its own bend, easing to the next one's.
            sw0 = at[0] * START / bends[0] if joint != "elbow" else max(0.0, at[0] - (bends[0] - START))
            stops = [sw0] + at
            for i, k in enumerate(keys):
                a, m_, b_ = stops[i], stops[i + 1], stops[i + 2] if i + 2 < len(stops) else None
                fc = k.driver_add("value")
                dr = fc.driver
                dr.type = "SCRIPTED"
                for nm, ch in (("x", "ROT_X"), ("z", "ROT_Z")):
                    vr = dr.variables.new()
                    vr.name = nm
                    vr.type = "TRANSFORMS"
                    t = vr.targets[0]
                    t.id = rig
                    t.bone_target = f"{low}_{s}"
                    t.transform_type = ch
                    t.transform_space = "LOCAL_SPACE"
                    t.rotation_mode = "QUATERNION"
                t = "degrees(acos(max(-1,1-2*(x*x+z*z))))"
                upx = f"({t}-{a:.2f})/{m_ - a:.2f}"
                dr.expression = f"max(0,min(1,{upx}))" if b_ is None else f"max(0,min({upx},({b_:.2f}-{t})/{b_ - m_:.2f}))"
            if joint == "hip":     # only when the thigh comes forward: the sign of its turn about the hinge
                flex(rig, joint, s, 90)
                xq = rig.pose.bones[f"{low}_{s}"].rotation_quaternion
                sg = 1 if xq[1] * (1 if xq[0] >= 0 else -1) > 0 else -1
                reset(rig)
                for k in keys:
                    dr = next(d for d in o.data.shape_keys.animation_data.drivers if f'"{k.name}"' in d.data_path).driver
                    dr.expression = f"({dr.expression}) if x*{sg}>0 else 0"
    print("JOINTS", report)
    raised(rig, o, W)
