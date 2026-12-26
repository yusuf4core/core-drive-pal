"""How the figures hold a bar or handle (redesign, December 2026). Runs inside Blender.

The bar lies across the base of the fingers, against the palm. Each finger goes round it segment by segment, each
segment laid against the bar at its own flesh's thickness (measured on the body's own hand, not guessed), and the
thumb goes round the other way beside the index finger. Worked out once in the hand's own frame (x along the
knuckles, y towards the fingers, z out of the palm: figure_body.square_hands), so the hand is the same in every frame
and in every exercise that uses a handle of that thickness.

measure(rig, body)   hand sizes from the rest mesh, kept on the rig as custom properties (figure_body.py)
install(p, rig)      the pilot's grip sizes and grip_fingers replaced by these, for a figure body (meshy_textured.py)
"""
import json
import math

import numpy as np
from mathutils import Matrix, Vector

FINGERS = ("index", "middle", "ring", "pinky")
PRESS = 0.86          # flesh gives a little against steel: the share of its thickness that is left
CAPS = (92.0, 108.0, 78.0)   # a finger's joints bend at most this far (knuckle, middle, tip)
BACK = 0.19           # the bar sits this share of the palm's length behind the knuckles: in the crease of the palm
DIAGONAL = 18.0        # degrees the bar may cross the palm on the diagonal (a coached grip runs this way)
STEP = 0.08            # the diagonals it is solved for (metres along the hand per metre of bar)
SPLAY = 0.12          # share of the fingers' rest splay kept


def measure(rig, o):
    out = {}
    names = {g.index: g.name for g in o.vertex_groups}
    own = [max(v.groups, key=lambda g: g.weight, default=None) for v in o.data.vertices]
    own = [names[g.group] if g else "" for g in own]
    co = [v.co.copy() for v in o.data.vertices]
    b = rig.data.bones
    for s in "lr":
        I = b[f"hand_{s}"].matrix_local.inverted()
        P = np.array([(I @ c)[:] for c, n in zip(co, own) if n.endswith(f"_{s}") and n.split("_")[0] in ("hand",) + FINGERS])
        k = np.mean([(I @ b[f"{f}_01_{s}"].head_local).y for f in ("index", "middle", "ring")])
        mid = (I @ b[f"middle_01_{s}"].head_local).y
        pad = P[(np.abs(P[:, 1] - (k - BACK * mid)) < 0.10 * mid) & (np.abs(P[:, 0]) < 0.24 * mid)]
        out[s] = {"along": float(k - BACK * mid), "palm": float(np.percentile(pad[:, 2], 92))}
        for f in FINGERS + ("thumb",):
            for i in (1, 2, 3):
                B = b[f"{f}_0{i}_{s}"]
                Q = np.array([(I @ c)[:] for c, n in zip(co, own) if n == B.name])
                h, t = np.array(I @ B.head_local), np.array(I @ B.tail_local)
                d = (t - h) / np.linalg.norm(t - h)
                u = (Q - h) @ d / np.linalg.norm(t - h)
                r = (Q - h) - ((Q - h) @ d)[:, None] * d
                m = (u > 0.25) & (u < 0.8)
                r = r[m] if m.sum() > 5 else r
                palm = np.array([0, 0, 1.0]) - d * d[2]
                palm /= np.linalg.norm(palm)
                a = r @ palm
                out[s][f"{f}{i}"] = float(np.percentile(a, 96)) if f != "thumb" else float(np.percentile(np.linalg.norm(r, axis=1), 55))
                out[s][f"{f}{i}_back"] = float(-np.percentile(a, 4))
    rig["figure_hands"] = json.dumps(out)
    return out


def _dir(deg):
    """In the hand's frame: 0 straight along the fingers, 90 out of the palm."""
    a = math.radians(deg)
    return Vector((0, math.cos(a), math.sin(a)))


def solve(rest, sizes, sx, cy, cz, r, slope=0.0, near=None):
    """The 15 finger bones in the hand's frame, for a bar along x through (cy, cz). rest: bone -> (matrix in the
    hand's frame, length); sx: which way along x the little finger is; slope: how much the bar runs towards the
    fingers (+y) per metre along x, when it crosses the palm a little on the diagonal."""
    cy0 = cy
    out, info = {}, {}
    x_axis = Vector((1, 0, 0))
    for f in FINGERS:
        head = rest[f"{f}_01"][0].translation.copy()
        across = (rest[f"{f}_03"][0] @ Vector((0, rest[f"{f}_03"][1], 0))) - head
        lean = math.atan2(across.x, across.y) * SPLAY
        turn = Matrix.Rotation(-lean, 3, "Z")
        cy = cy0 + slope * head.x
        at, total = head, 0.0
        for i in (1, 2, 3):
            m, ln = rest[f"{f}_0{i}"]
            R = r + PRESS * sizes[f"{f}{i}"]
            dy, dz = cy - at.y, cz - at.z
            d = math.hypot(dy, dz)
            face = math.degrees(math.atan2(dz, dy))
            while face < total - 30.0:   # past the top of the bar the angle goes on up, it does not wrap to minus
                face += 360.0
            want = face - (math.degrees(math.asin(R / d)) if d > R else 90.0)
            total += max(0.0, min(CAPS[i - 1], want - total))
            straight = m.to_3x3().col[1].rotation_difference(Vector((0, 1, 0))).to_matrix() @ m.to_3x3()
            rot = turn @ Matrix.Rotation(math.radians(total), 3, x_axis) @ straight
            out[f"{f}_0{i}"] = Matrix.Translation(at) @ rot.to_4x4()
            at = at + turn @ _dir(total) * ln
        info[f] = total
    # Thumb: its ball turns in under the bar, then it goes round from the palm's side, beside the index finger.
    idx = out["index_01"].translation.x
    m1, l1 = rest["thumb_01"]
    base = m1.translation.copy()
    Rt = r + PRESS * sizes["thumb2"]
    lane = idx - sx * (sizes["index2_back"] + sizes["thumb3"] + 0.002)     # beside the index finger, not under it
    rest_mcp = base + m1.to_3x3().col[1] * l1
    cy = cy0 + slope * lane
    l2, l3 = rest["thumb_02"][1], rest["thumb_03"][1]
    R2, R3 = Rt, r + PRESS * sizes["thumb3"]
    # Every sensible thumb: where its ball sits (az, el), how the two joints beyond it bend round the bar (t2, t3).
    az, el, t2, t3 = (v.ravel() for v in np.meshgrid(np.radians(np.linspace(-30, 45, 11)), np.radians(np.linspace(-20, 45, 9)),
                                                     np.radians(np.linspace(20, 150, 27)), np.radians(np.linspace(0, 85, 18)),
                                                     indexing="ij"))
    v = np.array(rest_mcp - base)
    y1, y2 = -el * sx, az * sx
    vx, vz = v[0] * np.cos(y1) + v[2] * np.sin(y1), -v[0] * np.sin(y1) + v[2] * np.cos(y1)
    M = np.stack([base.x + vx * np.cos(y2) - v[1] * np.sin(y2), base.y + vx * np.sin(y2) + v[1] * np.cos(y2), base.z + vz], 1)

    def along(ang, ln, dx):
        """A step of length ln round the bar: 0 straight out of the palm, 90 towards the fingers, leaning dx sideways."""
        f = np.sqrt(np.maximum(ln * ln - dx * dx, 1e-9))
        return np.stack([dx, f * np.sin(ang - math.pi / 2), f * np.cos(ang - math.pi / 2)], 1)

    lean2 = np.clip(lane - M[:, 0], -0.5 * l2, 0.5 * l2)
    I_ = M + along(t2, l2, lean2)
    E_ = I_ + along(t2 + t3, l3, np.clip(lane + sx * 0.004 - I_[:, 0], -0.4 * l3, 0.4 * l3))

    def gap(Q, R):
        return np.hypot(Q[:, 1] - (cy0 + slope * Q[:, 0]), Q[:, 2] - cz) - R

    cost = 0.10 * ((M - np.array(rest_mcp)) ** 2).sum(1)
    for f in (0.0, 0.25, 0.5, 0.75):
        cost += 12 * np.minimum(gap(M + (I_ - M) * f, R2), 0) ** 2
    for f in (0.0, 0.35, 0.7, 1.0):
        g_ = gap(I_ + (E_ - I_) * f, R3)
        cost += 12 * np.minimum(g_, 0) ** 2 + (1.0 if f > 0 else 0.3) * np.maximum(g_, 0) ** 2
    cost += 0.4 * (I_[:, 0] - lane) ** 2
    if near is not None:     # stay with the thumb solved for the bar lying square: one way round, no jumps
        cost += 0.002 * ((t2 - near[0]) ** 2 + (t3 - near[1]) ** 2 + (az - near[2]) ** 2 + (el - near[3]) ** 2)
    b_ = int(np.argmin(cost))
    info["pick"] = (t2[b_], t3[b_], az[b_], el[b_])
    mcp, ip, tip = (Vector(q[b_]) for q in (M, I_, E_))
    chain, ends = [base, mcp, ip], [mcp, ip, tip]
    a3 = math.degrees(t2[b_] + t3[b_])
    # The nail ends up facing away from the bar: the last bone's flesh side (its z at rest faces the fingers).
    for i in (1, 2, 3):
        m = rest[f"thumb_0{i}"][0]
        d = (ends[i - 1] - chain[i - 1]).normalized()
        rot = m.to_3x3().col[1].rotation_difference(d).to_matrix() @ m.to_3x3()
        out[f"thumb_0{i}"] = Matrix.Translation(chain[i - 1]) @ rot.to_4x4()
    # Pad to the bar: turn the thumb about its own length until its flesh side looks at the bar's axis.
    pad0 = rest["thumb_pad"]
    for i, k in ((2, 0.75), (3, 1.0)):
        M = out[f"thumb_0{i}"]
        y = M.to_3x3().col[1]
        pad = (M.to_3x3() @ pad0[i])
        c = M.translation + y * rest[f"thumb_0{i}"][1] * 0.6
        want = Vector((0, cy - c.y, cz - c.z))
        pad, want = (pad - y * pad.dot(y)).normalized(), (want - y * want.dot(y)).normalized()
        ang = math.atan2(y.dot(pad.cross(want)), pad.dot(want)) * k
        out[f"thumb_0{i}"] = Matrix.Translation(M.translation) @ (Matrix.Rotation(ang, 3, y) @ M.to_3x3()).to_4x4()
    info["thumb"] = a3
    return out, info


def install(p, rig):
    sizes = json.loads(rig["figure_hands"])
    along = (sizes["l"]["along"] + sizes["r"]["along"]) / 2
    palm = (sizes["l"]["palm"] + sizes["r"]["palm"]) / 2
    p.GRIP_ALONG = along
    p.GRIP_OUT = palm * PRESS + 0.014
    p.grip_out = lambda r: palm * PRESS + r
    p.HANDLE_OUT_EXTRA = 0.0
    p.FINGER_R = 0.010
    cache, picks = {}, {}

    def grip_fingers(P, side, bar_yz, bar_r):
        hand = P.matrix(f"hand_{side}")
        I = P.rest[f"hand_{side}"].inverted()
        inv = hand.inverted()
        c, ax = inv @ Vector((hand.translation.x, *bar_yz)), inv.to_3x3() @ Vector((1, 0, 0))
        slope = ax.y / ax.x if abs(ax.x) > 0.3 else 0.0
        c = c - ax * (c.x / ax.x) if abs(ax.x) > 0.3 else c      # the bar's centre in the middle of the hand
        slope = max(-0.45, min(0.45, slope))
        # Solved for set diagonals and blended between them, so the fingers move smoothly as the hand turns.
        lo = math.floor(slope / STEP)
        t = slope / STEP - lo
        a, b = at(P, side, c, bar_r, lo), at(P, side, c, bar_r, lo + 1)
        for n, m in a.items():
            q = m.to_quaternion().slerp(b[n].to_quaternion(), t)
            P.pose[f"{n}_{side}"] = hand @ (Matrix.Translation(m.translation.lerp(b[n].translation, t)) @ q.to_matrix().to_4x4())

    def at(P, side, c, bar_r, i):
        I = P.rest[f"hand_{side}"].inverted()
        slope = i * STEP
        key = (side, round(c.y, 3), round(c.z, 3), round(bar_r, 4), i)
        if key not in cache:
            rest = {f"{f}_0{i}": (I @ P.rest[f"{f}_0{i}_{side}"], P.length[f"{f}_0{i}_{side}"])
                    for f in FINGERS + ("thumb",) for i in (1, 2, 3)}
            sx = 1 if rest["pinky_01"][0].translation.x > 0 else -1
            # The thumb's flesh side at rest looks across the palm to the little finger's base.
            aim = rest["ring_01"][0].translation
            rest["thumb_pad"] = {i: rest[f"thumb_0{i}"][0].to_3x3().inverted() @ (aim - rest[f"thumb_0{i}"][0].translation)
                                 for i in (2, 3)}
            near = None
            if i:
                at(P, side, c, bar_r, 0)
                near = picks[key[:4]]
            cache[key], info = solve(rest, sizes[side], sx, round(c.y, 3), round(c.z, 3), bar_r, slope, near)
            pick = info.pop("pick")
            if not i:
                picks[key[:4]] = pick
                print("GRIP", side, "bar (%.1f, %.1f) cm in the hand, r %.1f:" % (c.y * 100, c.z * 100, bar_r * 100),
                  " ".join(f"{k} {v:.0f}" for k, v in info.items()))
        return cache[key]

    p.grip_fingers = grip_fingers
    # The fingers round a handle that lies square across the palm, in the hand's frame (library.held_fingers): taken
    # from a bar held at an angle they carried its diagonal, and the man's little finger went a centimetre into it.
    p.held_square = lambda P, side, r: {f"{n}_{side}": m.copy() for n, m in at(
        P, side, Vector((0, p.GRIP_ALONG, p.grip_out(r))), r, 0).items()}
    p.palm_plane = palm * PRESS

    def held_flat(P, side, in_=62.0, lift=0.0, round_=None):
        """The hand laid flat against a surface, in the hand's own frame: each segment of each finger is turned until its
        own flesh lies on it. The thumb lies on it too, pointing `in_` degrees across from the fingers' line.
        lift: the surface this far out from the palm's flesh, for a thick palm that holds the fingers off it.
        round_: the surface is the side of an upright cylinder this thick (radius), its axis along the fingers."""
        I = P.rest[f"hand_{side}"].inverted()
        z, out = palm * PRESS + lift, {}
        sx = 1 if (I @ P.rest[f"pinky_01_{side}"].translation).x > 0 else -1
        for f in FINGERS + ("thumb",):
            at_ = (I @ P.rest[f"{f}_01_{side}"]).translation.copy()
            if f == "thumb":
                head = Vector((-sx * math.sin(math.radians(in_)), math.cos(math.radians(in_)), 0))
            else:
                tip = I @ P.rest[f"{f}_03_{side}"].translation
                head = Vector(((tip.x - at_.x) * 0.1, tip.y - at_.y, 0)).normalized()
            for i in (1, 2, 3):
                m, ln = I @ P.rest[f"{f}_0{i}_{side}"], P.length[f"{f}_0{i}_{side}"]
                fl = PRESS * sizes[side][f"{f}{i}"]
                want = z - fl
                if round_:
                    x = min(abs(at_.x + head.x * ln), 0.85 * (round_ + fl))
                    want = z + round_ - math.sqrt((round_ + fl) ** 2 - x * x)
                up = max(-0.8 if round_ else -0.5, min(0.8 if round_ else 0.6, (want - at_.z) / ln))
                d = head * math.sqrt(1 - up * up) + Vector((0, 0, up))
                rot = m.to_3x3().col[1].rotation_difference(d).to_matrix() @ m.to_3x3()
                out[f"{f}_0{i}_{side}"] = Matrix.Translation(at_) @ rot.to_4x4()
                at_ = at_ + d * ln
        return out

    p.held_flat = held_flat
    square = p.hand_on_bar

    def hand_on_bar(P, side, grip, palm_hint, elbow_pole, bar_r, iters=4, hand_dir=None):
        """The pilot's grip, then the hand turned on the bar towards the line of the forearm, so the bar crosses the
        palm a little on the diagonal and the wrist stays straight (held square, the wrist took all of the angle)."""
        wrist = square(P, side, grip, palm_hint, elbow_pole, bar_r, iters=iters, hand_dir=hand_dir)
        m = P.matrix(f"hand_{side}").to_3x3()
        h0, pn = m.col[1].copy(), m.col[2].copy()
        across = h0.cross(pn)
        yaw = 0.0
        for _ in range(6):
            fore = (P.head(f"hand_{side}") - P.head(f"lowerarm_{side}")).normalized()
            want = math.degrees(math.atan2(fore.dot(across), fore.dot(h0)))
            new = max(-DIAGONAL, min(DIAGONAL, want))
            if abs(new - yaw) < 0.05:
                break
            yaw += (new - yaw) * 0.7
            a = math.radians(yaw)
            h = h0 * math.cos(a) + across * math.sin(a)
            wrist = Vector(grip) - h * p.GRIP_ALONG - pn * p.grip_out(bar_r)
            p.arm_ik(P, side, wrist, elbow_pole)
            P.set(f"hand_{side}", Matrix((h.cross(pn), h, pn)).transposed())
            grip_fingers(P, side, (grip.y, grip.z), bar_r)
        return wrist

    p.hand_on_bar = hand_on_bar
    print("GRIP figure: bar %.1f cm along the hand, %.1f cm out of the palm bone" % (along * 100, p.GRIP_OUT * 100))
