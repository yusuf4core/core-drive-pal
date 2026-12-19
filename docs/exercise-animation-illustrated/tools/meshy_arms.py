"""Even and lengthen the arms of a finished body (round 5 to round 6). Run inside Blender:

    Blender -b characters/meshy/male.r5.blend -P tools/meshy_arms.py -- male characters/meshy/male.r6.blend

1. Even: as tools/meshy_legs.py does for the legs, every arm joint (collarbone, shoulder blade, upper arm and its twist
   bones, forearm and its twist bones, hand and fingers) goes to the mean of the left one and the mirrored right one.
   The mesh is not touched; joints move a few millimetres inside it. On the Meshy bodies the right shoulder joint sat
   6 to 9 mm higher than the left, so with both hands on one bar one elbow bent several degrees more.

2. Lengthen: the arm segments are stretched so that, hanging at the sides, the elbow, wrist and fingertip sit at the
   standard landmark heights (elbow 0.630 H, wrist 0.485 H, fingertip 0.377 H; Drillis and Contini 1966, as tabulated
   by Winter, Biomechanics and Motor Control of Human Movement). The reference sheets draw the arms short (fingertips
   near 0.45 H, the hem of the shorts), as illustrations often do; the bodies followed the sheets. A segment is
   stretched along its own axis: a point weighted to it moves by its fraction along the bone times the added length,
   and everything further down the arm moves with the end. The hand is scaled about the wrist. The same move is made to
   the base mesh and to every shape key, so weights, the hand swap and the corrective shapes all keep working.

The joint heights are measured on the body as it is (the shoulder joint from the rig), so the shoulders do not move.
"""
import math
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

LANDMARK = {"elbow": 0.630, "wrist": 0.485, "tip": 0.377}
HEIGHT = {"male": 1.80, "female": 1.68}
FINGERS = ("thumb_", "index_", "middle_", "ring_", "pinky_")


def mirror(v):
    return Vector((-v.x, v.y, v.z))


def arm_bones(rig, side):
    """Every bone below the collarbone on one side (the collarbone included)."""
    root = rig.data.bones[f"clavicle_{side}"]
    out = [root.name] + [b.name for b in root.children_recursive]
    for b in rig.data.bones:   # the shoulder blade and anything else parented to the spine but named for this arm
        if b.name.startswith("scapula_") and b.name.endswith(f"_{side}") and b.name not in out:
            out.append(b.name)
    return out


def even(rig, report=print):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    moved = 0.0
    pairs = [(n, n[:-2] + "_r") for n in arm_bones(rig, "l")]
    pairs = [(a, b) for a, b in pairs if b in eb]
    old = {b.name: b.matrix.copy() for b in eb}
    target = {}
    for ln, rn in pairs:
        l, r = eb[ln], eb[rn]
        target[ln] = ((l.head + mirror(r.head)) / 2, (l.tail + mirror(r.tail)) / 2, l.z_axis.copy(), mirror(r.z_axis))
    for ln, rn in pairs:
        head, tail, zl, zr = target[ln]
        l, r = eb[ln], eb[rn]
        sign = -1.0 if zl.dot(zr) < 0 else 1.0
        z = (zl + sign * zr).normalized()
        moved = max(moved, (l.head - head).length, (l.tail - tail).length, (r.head - mirror(head)).length,
                    (r.tail - mirror(tail)).length)
        l.head, l.tail = head, tail
        r.head, r.tail = mirror(head), mirror(tail)
        l.align_roll(z)
        r.align_roll(sign * mirror(z))
    new = {b.name: b.matrix.copy() for b in eb}
    bpy.ops.object.mode_set(mode="OBJECT")
    follow(rig, {n: new[n] @ old[n].inverted() for n in new
                 if max(abs(x) for row in (new[n] - old[n]) for x in row) > 1e-6}, report)
    report(f"ARMS evened: {len(pairs)} bone pairs, largest joint move {moved * 1000:.1f} mm")
    return moved


def follow(rig, moves, report=print):
    """Carry the skin with its bones: each vertex moves by its weighted blend of the moved bones' changes (armature
    space), so the mesh stays where its bones now are. Without this the evened hand bones sat up to 1 cm off the
    hand mesh, and the man's right thumb closed into every handle."""
    if not moves:
        return
    T = {n: np.array(m) for n, m in moves.items()}
    arm_w = np.array(rig.matrix_world)
    arm_inv = np.linalg.inv(arm_w)
    for o in bpy.data.objects:
        if o.type != "MESH" or not any(m.type == "ARMATURE" and m.object == rig for m in o.modifiers):
            continue
        n = len(o.data.vertices)
        mw = np.array(o.matrix_world)
        to_arm = arm_inv @ mw
        back = np.linalg.inv(to_arm)
        names = {g.index: g.name for g in o.vertex_groups}
        idx, rows = [], []
        for v in o.data.vertices:
            gs = [(names.get(g.group), g.weight) for g in v.groups]
            gs = [(nm, w) for nm, w in gs if nm in rig.data.bones and w > 0]
            tot = sum(w for _, w in gs)
            if tot <= 0 or not any(nm in T for nm, _ in gs):
                continue
            M = np.zeros((4, 4))
            for nm, w in gs:
                M += (w / tot) * T.get(nm, np.eye(4))
            idx.append(v.index)
            rows.append(back @ M @ to_arm)
        if not idx:
            continue
        idx = np.array(idx)
        R = np.array(rows)

        def apply(flat):
            co = flat.reshape(-1, 3)
            h = np.concatenate([co[idx], np.ones((len(idx), 1))], 1)
            co[idx] = np.einsum("nij,nj->ni", R, h)[:, :3]
            return co.ravel()

        co = np.empty(n * 3)
        o.data.vertices.foreach_get("co", co)
        before = co.copy()
        o.data.vertices.foreach_set("co", apply(co))
        if o.data.shape_keys:
            for kb in o.data.shape_keys.key_blocks:
                kc = np.empty(n * 3)
                kb.data.foreach_get("co", kc)
                kb.data.foreach_set("co", apply(kc))
        o.data.update()
        report(f"ARMS skin {o.name}: {len(idx)} vertices follow, largest move "
               f"{np.abs(co - before).reshape(-1, 3).max() * 1000:.1f} mm")


def segments(rig, s):
    mw = rig.matrix_world
    B = rig.data.bones
    sh = mw @ B[f"upperarm_{s}"].head_local
    el = mw @ B[f"lowerarm_{s}"].head_local
    wr = mw @ B[f"hand_{s}"].head_local
    tip_bone = max((b for b in B if b.name.startswith("middle_") and b.name.endswith(f"_{s}")),
                   key=lambda b: (b.tail_local - B[f"hand_{s}"].head_local).length)
    tip = mw @ tip_bone.tail_local
    return sh, el, wr, tip


def plan(rig, body, report=print):
    """Added length for upper arm, forearm and hand (m), from where the joints hang below the shoulder joint."""
    H = HEIGHT[body]
    sh, el, wr, tip = segments(rig, "l")
    upper, fore, hand = (el - sh).length, (wr - el).length, (tip - wr).length
    want_upper = sh.z - LANDMARK["elbow"] * H
    want_fore = LANDMARK["elbow"] * H - LANDMARK["wrist"] * H
    want_hand = LANDMARK["wrist"] * H - LANDMARK["tip"] * H
    add = [max(0.0, want_upper - upper), max(0.0, want_fore - fore), max(0.0, want_hand - hand)]
    report("ARMS %s: shoulder joint %.3f m (%.3f H); upper %.3f -> %.3f, forearm %.3f -> %.3f, hand %.3f -> %.3f; "
           "hanging fingertip %.3f m -> %.3f m (%.3f H)" % (
               body, sh.z, sh.z / H, upper, upper + add[0], fore, fore + add[1], hand, hand + add[2],
               sh.z - upper - fore - hand, sh.z - upper - fore - hand - sum(add),
               (sh.z - upper - fore - hand - sum(add)) / H))
    return add, (upper, fore, hand)


def displacer(rig, s, add, lengths):
    """f(points, bone) -> displacement for points that follow `bone`, for one side."""
    mw = rig.matrix_world
    B = rig.data.bones
    sh, el, wr, _ = [np.array(v) for v in segments(rig, s)]
    u_up = (el - sh) / np.linalg.norm(el - sh)
    u_fo = (wr - el) / np.linalg.norm(wr - el)
    d_up = u_up * add[0]
    d_fo = u_fo * add[1]
    k_hand = (lengths[2] + add[2]) / lengths[2]

    def stretch(P, a, u, L, extra):
        t = np.clip((P - a) @ u / L, 0.0, 1.0)
        return np.outer(t, u * extra)

    def f(P, name):
        if name.startswith("upperarm"):
            return stretch(P, sh, u_up, lengths[0], add[0])
        if name.startswith("lowerarm"):
            return d_up + stretch(P, el, u_fo, lengths[1], add[1])
        if name.startswith("hand_") or name.startswith(FINGERS):
            return d_up + d_fo + (P - wr) * (k_hand - 1.0)
        return np.zeros_like(P)

    return f


def lengthen(rig, body, report=print):
    add, lengths = plan(rig, body, report)
    if sum(add) < 1e-4:
        report("ARMS long enough: nothing to do")
        return add
    fs = {s: displacer(rig, s, add, lengths) for s in "lr"}

    def side_of(name):
        return "l" if name.endswith("_l") else "r" if name.endswith("_r") else None

    # The meshes first (the bones are still where the weights were made).
    for o in bpy.data.objects:
        if o.type != "MESH" or not any(m.type == "ARMATURE" and m.object == rig for m in o.modifiers):
            continue
        n = len(o.data.vertices)
        co = np.empty(n * 3)
        o.data.vertices.foreach_get("co", co)
        mw = np.array(o.matrix_world)
        inv = np.linalg.inv(mw)
        Pw = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
        names = {g.index: g.name for g in o.vertex_groups}
        W = {}
        for v in o.data.vertices:
            tot = sum(g.weight for g in v.groups if g.group in names and names[g.group] in rig.data.bones)
            if tot <= 0:
                continue
            for g in v.groups:
                nm = names.get(g.group)
                if nm in rig.data.bones and side_of(nm) and g.weight > 0:
                    W.setdefault(nm, ([], []))
                    W[nm][0].append(v.index)
                    W[nm][1].append(g.weight / tot)
        D = np.zeros_like(Pw)
        for nm, (idx, w) in W.items():
            idx = np.array(idx)
            D[idx] += fs[side_of(nm)](Pw[idx], nm) * np.array(w)[:, None]
        Dl = D @ inv[:3, :3].T   # into the object's own space
        if not np.any(Dl):
            continue
        o.data.vertices.foreach_set("co", (co.reshape(-1, 3) + Dl).ravel())
        if o.data.shape_keys:
            for kb in o.data.shape_keys.key_blocks:
                kc = np.empty(n * 3)
                kb.data.foreach_get("co", kc)
                kb.data.foreach_set("co", (kc.reshape(-1, 3) + Dl).ravel())
        o.data.update()
        report(f"ARMS mesh {o.name}: largest move {np.abs(D).max() * 1000:.0f} mm")
    # Then the bones.
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    imw = rig.matrix_world.inverted()
    mw = rig.matrix_world
    moves = {}
    for b in rig.data.edit_bones:
        s = side_of(b.name)
        if not s:
            continue
        hw, tw = np.array(mw @ b.head), np.array(mw @ b.tail)
        dh = fs[s](hw[None], b.name)[0]
        dt = fs[s](tw[None], b.name)[0]
        moves[b.name] = (Vector(hw + dh), Vector(tw + dt), b.z_axis.copy())
    for name, (h, t, z) in moves.items():
        b = rig.data.edit_bones[name]
        b.use_connect = b.use_connect   # keep
        b.head, b.tail = imw @ h, imw @ t
        b.align_roll(z)
    bpy.ops.object.mode_set(mode="OBJECT")
    for s in "lr":
        sh, el, wr, tip = segments(rig, s)
        report("ARMS %s after: upper %.3f, forearm %.3f, hand %.3f; shoulder to wrist %.3f" % (
            s, (el - sh).length, (wr - el).length, (tip - wr).length, (wr - sh).length))
    return add


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    body, out = a[0], a[1]
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            o.data.pose_position = "REST"
    even(rig)
    lengthen(rig, body)
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            o.data.pose_position = "POSE"
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print("ARMS saved", out)


if __name__ == "__main__":
    main()
