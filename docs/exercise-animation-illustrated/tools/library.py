# Exercises beyond the 3D pilot's three (back squat, Romanian deadlift, pull-up), for the Meshy characters: timing,
# pose solvers, simple equipment, cameras and per-frame measures. Form comes from specs/<exercise>.md.
#
#   blender -b --factory-startup -P tools/meshy_textured.py -- build <body> <exercise> <character .blend>
#
# builds any exercise in EXERCISES here (the pilot's three still go through its own build_clip). Each solver is a
# function of progress u, 0 to 1 between the clip's two end positions, eased in time by the Timeline, so no part
# moves at constant speed or stops dead. Every frame is solved on its own: frame N equals frame 0 and the loop closes.
#
# World axes as in the pilot: x to the body's left, y backwards (the body faces -y), z up. Metres.
import json
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

import framing
import illustrated
import meshy_solver as ms
import contact
import pass_through

p = illustrated.pilot3d
D = math.radians
R2D = math.degrees
FPS = p.FPS
KIT = {"steel": illustrated.COMMON["steel"], "plate": illustrated.COMMON["plate"], "frame": illustrated.COMMON["frame"],
       "pad": "#7D8494", "mat": "#9AA0AC"}
# The hanging bar's height above the hands' reach from the shoulders at rest: the feet hang clearly above the base
# (Yusuf, December 2026; it was 0.18, which left the toes near the base once the shoulders rose into the hang).
HANG_CLEAR = 0.30


# ---------------------------------------------------------------------------------------------------------------------
# Timing

def smoother(t):
    """Zero speed and zero acceleration at both ends (minimum jerk): how a controlled rep starts and stops."""
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)


def smoothstep(x, a, b):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


class Timeline:
    """steps: (phase name, seconds, kind, progress at its end). Progress starts where the last step ends."""

    def __init__(self, steps):
        self.phases, self.seg = [], []
        t, u = 0.0, steps[-1][3]
        for name, sec, kind, to in steps:
            self.phases.append((name, round(t, 4), round(t + sec, 4), kind))
            self.seg.append((t, t + sec, u, to))
            t, u = t + sec, to
        self.frames = round(t * FPS)
        self.seconds = t

    def u(self, frame):
        t = (frame % self.frames) / FPS
        for t0, t1, a, b in self.seg:
            if t0 - 1e-9 <= t <= t1 + 1e-9:
                return a + (b - a) * smoother((t - t0) / (t1 - t0))
        return self.seg[-1][3]

    def phase(self, frame):
        t = (frame % self.frames) / FPS
        for (name, t0, t1, kind) in self.phases:
            if t0 - 1e-9 <= t <= t1 + 1e-9:
                return name, (t - t0) / (t1 - t0)
        return self.phases[-1][0], 1.0


# ---------------------------------------------------------------------------------------------------------------------
# Shared pieces

class Ctx:
    def __init__(self, body):
        self.name = body
        self.female = body == "female"
        self.B = p.Body(body)
        self.P = p.Poser(self.B.rig)
        self.parts = p.tag_vertices(self.B)
        self.props = {}
        self.ank_z = self.B.ankle.z - self.B.sole_z
        self.reach = self.B.upper + self.B.fore
        self.figure = bool(self.B.rig.get("figure_hands"))   # a muscle-map figure (tools/figure_body.py)
        # The legs are not a mirror pair: each foot's own joint heights, for exercises where a few millimetres show.
        self.ankle_z = {s: self.P.rest[f"foot_{s}"].translation.z - self.B.sole_z for s in "lr"}
        self.ball_z = {s: self.P.rest[f"ball_{s}"].translation.z - self.B.sole_z for s in "lr"}


def eval_points(c):
    """World positions of every vertex as posed now, with its body part and the mesh it belongs to."""
    dg = bpy.context.evaluated_depsgraph_get()
    pts, cats, kinds = [], [], []
    for o in c.B.meshes:
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        n = len(m.vertices)
        co = np.empty(n * 3)
        m.vertices.foreach_get("co", co)
        co = co.reshape(n, 3)
        vid = np.empty(n, dtype=np.int32)
        m.attributes["vid"].data.foreach_get("value", vid)
        mw = np.array(e.matrix_world)
        pts.append(co @ mw[:3, :3].T + mw[:3, 3])
        cats.append(c.parts[o.name][vid])
        kinds.append(np.full(n, o.name.split(".")[-1], dtype=object))
        e.to_mesh_clear()
    return np.concatenate(pts), np.concatenate(cats), np.concatenate(kinds)


def points(c):
    """The same, for the pose held in the Poser (applied without keying)."""
    c.P.apply()
    bpy.context.view_layer.update()
    return eval_points(c)


def settle(c, pose):
    """Solve one pose with the shoulder rhythm: the clavicles follow each arm's elevation from the pass before."""
    ms.RHYTHM["l"] = ms.RHYTHM["r"] = None
    for _ in range(ms.RHYTHM_PASSES):
        pose()
        for s in "lr":
            ms.RHYTHM[s] = ms.arm_elevation(c.P, s)
    return pose()


def shoulders(P):
    return (P.head("upperarm_l") + P.head("upperarm_r")) / 2


def legs_standing(c, al, ar, toe_out):
    for side, ank in (("l", al), ("r", ar)):
        p.leg_ik(c.P, side, ank, None, track=toe_out)
        p.place_foot(c.P, c.B, side, ank, toe_out)


def legs_tracked(c, al, ar, toe_out, blend=None):
    """legs_standing for legs that bend from straight: the knees move smoothly onto the line of the feet
    (meshy_solver, 12) instead of jumping there. blend: see meshy_solver.TRACK_BLEND, for wide stances."""
    was, ms.TRACK_NEAREST = ms.TRACK_NEAREST, True
    ms.TRACK_BLEND = blend
    try:
        legs_standing(c, al, ar, toe_out)
    finally:
        ms.TRACK_NEAREST, ms.TRACK_BLEND = was, None


def straight_reach(c, inner_deg):
    """Shoulder to wrist with the elbow at this inside angle."""
    l1, l2 = c.B.upper, c.B.fore
    return math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(D(inner_deg)))


def lerp(a, b, t):
    return a + (b - a) * t


def depress_shoulders(P, deg, back=0.4):
    """Draw the shoulder blades down (and a little back) after the trunk is posed: the collarbones sit `deg` degrees
    below their rest line. This replaces the lift the shoulder rhythm gave them (0 holds them at rest). A negative
    `deg` lifts them; `back` 0 keeps that lift straight up."""
    rot = ms.trunk_rot(P)
    for s, sx in (("l", 1), ("r", -1)):
        m = P.follow(f"clavicle_{s}")
        down = Matrix.Rotation(math.radians(sx * deg), 3, rot @ Vector((0, 1, 0)))
        turn = Matrix.Rotation(math.radians(-sx * deg * back), 3, rot @ Vector((0, 0, 1)))
        P.set(f"clavicle_{s}", turn @ down @ m.to_3x3())


def elbow_flex(P, s):
    return 180.0 - p.angle3(P.head(f"upperarm_{s}"), P.head(f"lowerarm_{s}"), P.head(f"hand_{s}"))


def lockout(c, at, bent, far, flex, span=0.008):
    """Where two arms on one bar are both `flex` degrees short of straight. at(v, tilt) poses the body with the bar at
    v, between `bent` (arms bent) and `far` (out of reach), and one hand `tilt` metres off the other (a body's
    shoulders are not a mirror pair, so a level bar would leave one arm straighter). Returns (v, tilt)."""
    P = c.P
    tilt, v = 0.0, bent

    def short(x):
        settle(c, lambda: at(x, tilt))
        return min(elbow_flex(P, "l"), elbow_flex(P, "r")) - flex

    def uneven(t):
        settle(c, lambda: at(v, t))
        return elbow_flex(P, "l") - elbow_flex(P, "r")

    for i in range(4):
        v = p.bisect(short, bent, far, iters=14) if short(bent) > 0 and short(far) < 0 else bent
        if i < 3 and uneven(-span) * uneven(span) < 0:
            tilt = p.bisect(uneven, -span, span, iters=14)
    return v, tilt


def bar_hands(c, b, grip_x, tilt, bar_r, palm_hint, pole):
    """Both hands closed on a bar along x at b. pole: the elbows' direction, for the left arm."""
    for side, sx in (("l", 1), ("r", -1)):
        g = Vector((sx * grip_x, b.y, b.z + sx * tilt))
        p.hand_on_bar(c.P, side, g, palm_hint=palm_hint, elbow_pole=(sx * pole[0], pole[1], pole[2]), bar_r=bar_r)


def bar_matrix(b, grip_x, tilt):
    return Matrix.Translation(b) @ Matrix.Rotation(-math.atan2(tilt, grip_x), 4, "Y")


def slim_barbell(bar, r=0.15, thick=0.5):
    """The pilot's barbell with smaller, thinner plates, so they do not hide the hands, chest or head (third-pass
    review, 22 December 2026: bench press, skullcrusher, overhead press, barbell row). r: plate radius (was 0.225);
    thick: plate thickness as a share of the 6 cm plates, each moved in to stay against its collar."""
    bar.plate_r = r
    root = p.make_barbell(bar)
    for o in root.children:
        if o.name.startswith("plate"):
            o.scale.z = thick
            sx = 1 if o.location.x > 0 else -1
            o.location.x -= sx * 0.03 * (1 - thick)
    return root


def body_like(kinds):
    return np.isin(kinds, ["body", "top", "shorts", "hands"])


# ---------------------------------------------------------------------------------------------------------------------
# Equipment: plain shapes in the kit colours, like the pilot's bar and rack.

def tag(o, kind):
    o["kit"] = kind
    return o


def box(name, size, loc, kind):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    return tag(o, kind)


def cyl(name, r, length, loc, axis, kind, verts=32):
    return tag(p.cylinder(name, r, length, loc, axis=axis, verts=verts), kind)


def make_bench(y0, y1, top, width=0.30, thick=0.07, x=0.0):
    """A flat bench along y: the pad from y0 to y1 with its top at `top`, on a beam and two feet, centred on x."""
    yc, ln = (y0 + y1) / 2, y1 - y0
    box("bench_pad", (width, ln, thick), (x, yc, top - thick / 2), "pad")
    box("bench_beam", (0.06, ln - 0.16, 0.05), (x, yc, top - thick - 0.025), "frame")
    for i, y in enumerate((y0 + 0.14, y1 - 0.14)):
        box(f"bench_post{i}", (0.06, 0.06, top - thick - 0.03), (x, y, (top - thick - 0.03) / 2 + 0.03), "frame")
        box(f"bench_foot{i}", (0.46, 0.07, 0.03), (x, y, 0.015), "frame")


def flatten_onto(c, plane_z, cat="head", bone="head", meshes=("hair", "body"), name="on_pad", within=None, rounds=1,
                 normal=(0, 0, 1)):
    """A shape key that lifts whatever part of `cat` lies below a pad's surface up onto it, for the pose held now:
    hair (a ponytail) under a head that is lying down, or the buttocks pressed flat on a bench. `bone` is the bone
    those points mostly follow (its turn takes the lift back to the rest pose); for points that follow it only in
    part, more `rounds` close what is left. `within(points)` limits it to the pad's footprint. The pad's surface is
    the plane at `plane_z` along `normal` (straight up for a flat bench). Returns how many vertices it moved."""
    nrm = np.array(normal, dtype=float)
    P, B = c.P, c.B
    P.apply()
    moved = set()
    made = {}
    for _ in range(rounds):
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        posed = B.rig.matrix_world @ B.rig.pose.bones[bone].matrix @ B.rig.data.bones[bone].matrix_local.inverted()
        back = posed.to_3x3().inverted()
        for o in B.meshes:
            if o.name.split(".")[-1] not in meshes:
                continue
            e = o.evaluated_get(dg)
            m = e.to_mesh()
            n = len(m.vertices)
            co = np.empty(n * 3)
            m.vertices.foreach_get("co", co)
            vid = np.empty(n, dtype=np.int32)
            m.attributes["vid"].data.foreach_get("value", vid)
            mw = np.array(e.matrix_world)
            w = co.reshape(n, 3) @ mw[:3, :3].T + mw[:3, 3]
            e.to_mesh_clear()
            hgt = w @ nrm
            pick = (c.parts[o.name][vid] == cat) & (hgt < plane_z - (0.0 if o.name not in made else 0.0005))
            if within is not None:
                pick &= within(w)
            sel = np.nonzero(pick)[0]
            if not len(sel):
                continue
            if o.name not in made:
                if o.data.shape_keys is None:
                    o.shape_key_add(name="Basis")
                made[o.name] = o.shape_key_add(name=name, from_mix=False)
                made[o.name].value = 1.0
            key = made[o.name]
            for i in sel:
                v = int(vid[i])
                key.data[v].co = key.data[v].co + back @ (Vector(normal) * float(plane_z - hgt[i]))
                moved.add((o.name, v))
            o.data.update()
    return len(moved)


def set_shape(c, name, value, frame=None):
    """Sets a shape key of that name on every body mesh that has one, and keys it if a frame is given."""
    for o in c.B.meshes:
        keys = o.data.shape_keys
        if keys and name in keys.key_blocks:
            keys.key_blocks[name].value = value
            if frame is not None:
                keys.key_blocks[name].keyframe_insert("value", frame=frame)


def kit_materials():
    """Flat kit colours for everything tagged here (the pilot's bar and rack get theirs by name)."""
    mats = {}
    for o in bpy.data.objects:
        k = o.get("kit") if o.type == "MESH" else None
        if k:
            if k not in mats:
                mats[k] = illustrated.toon(k, KIT[k])
            illustrated.assign(o, [mats[k]])


# ---------------------------------------------------------------------------------------------------------------------
# Bench press

BENCH_RETRACT = -12.0


# Grip 1.8 times the shoulder joints (was 1.595): "about 1.5 to 2 times the real shoulder breadth (acromion to
# acromion), not the rig's joint spacing" (coach review, 21 December 2026, page 4). Taking the acromion breadth as
# 1.1 times the joint spacing, that is 1.65 to 2.2 joint widths; 1.8 is about 1.6 shoulder breadths. Touch 0.23 (was
# 0.178): "no fixed touch distance", the bar to the lower sternum, where the chest is highest.
def figure_occiput(c):
    """The furthest-back point of a figure's own hair, in the head's frame: what touches a pad or the floor."""
    P = c.P
    o = next(o for o in c.B.meshes if o.name.endswith(".body"))
    z = P.rest["head"].translation.z + 0.03
    return P.rest["head"].inverted() @ (max((v.co for v in o.data.vertices if v.co.z > z), key=lambda q: q.y) - Vector((0, 0.004, 0)))


def make_bench_press(c, grip=1.8, touch=0.20,   # decision 1: was 1.58 and 0.13 (elbow 39 to 42, spec 70); then 1.595, 0.178
                      pole=(0.9, -0.6, -1), dumbbells=None, skull=False, lock=5.0,
                     pullover=False, fly=False, retract=0.0):
    """dumbbells: (grip at the top, grip at the bottom) as multiples of the shoulder joints' width, for a dumbbell in
    each hand instead of the bar. The hands come together a little as they rise.
    skull: the lying triceps extension. From the same lockout the elbows bend and the bar comes down towards the
    forehead, the upper arms staying close to upright.
    lock: degrees short of straight at the lockout.
    pullover: the same body on the same bench, then bench_pullover's arms and dumbbell."""
    P, B = c.P, c.B
    if pullover:
        hand_frames(c)  # from the meshes at rest, before anything is posed
    bar = p.Barbell(c.female)
    bar.plate_r = 0.15   # slim_barbell's plates (third-pass review, 22 December 2026)
    if skull:
        # Smaller plates, 30 cm across (were the 45 cm ones): "lighter, smaller plates" (coach review, 21 December 2026,
        # page 67).
        bar.plate_r = 0.15
    if dumbbells:
        bar.r = 0.015
        head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    # The pad is 27 cm wide: on a 30 cm one the upper arms ran 1 to 2 cm into its edges at the bottom of the
    # close-grip press.
    H, padw = 0.43, 0.27
    PAD_PAST = 0.06  # the pad ends this far past the hip joints, towards the knees: the thighs hang off its end
    toe_out, half = 15.0, B.hip.x * 2.6
    grip_x = B.shoulder.x * (dumbbells[0] if dumbbells else grip)
    wide_x = B.shoulder.x * (dumbbells[1] if dumbbells else grip)
    TOUCH = touch  # the bar touches this far from the shoulder joints, towards the feet
    st = {"lean": -90.0, "hz": 1.0, "neck": 0.0, "tilt": 0.0, "arch": 0.07}
    # The back of the skull under its hair, as a point in the head's frame: where a head this size rests on a pad.
    # (The woman's ponytail hangs further back than that; it is flattened onto the pad below.)
    occiput = P.rest["head"].inverted() @ (P.rest["head"].translation + Vector((0, 0.0633, 0.0444)) * B.height)
    if c.figure:
        # The figure's own hair, at its furthest back: what touches the pad.
        hc_ = next(o for o in B.meshes if o.name.endswith(".body"))
        hz_ = P.rest["head"].translation.z + 0.03
        occiput = P.rest["head"].inverted() @ (max((v.co for v in hc_.data.vertices if v.co.z > hz_), key=lambda q: q.y) - Vector((0, 0.004, 0)))

    def trunk():
        P.reset()
        # Chest up: a little of the lean is taken in the upper back, which leaves the natural arch over the pad.
        p.trunk_pose(P, B, Vector((0, 0, st["hz"])), st["lean"], neck=st["neck"], spine_share=(0.0, st["arch"], st["arch"]))
        if retract:
            # Shoulders set (coach review, 21 December 2026, page 4: wrists over the elbows with the elbows 70 to 105
            # at the bottom). A negative `retract` turns the collarbones the other way from depress_shoulders' "down":
            # with the body lying, that brings the shoulder joints up to the bar's level, so the upper arms are less
            # steep at the touch. +12 closed the elbows (47 to 55); -12 opened them to 65 to 70+.
            depress_shoulders(P, retract, back=1.6)
        hip = P.head("thigh_l")
        # Knees at a right angle, feet flat and wider than the hips.
        d2 = B.thigh ** 2 + B.shank ** 2 - (half - hip.x) ** 2 - (hip.z - c.ank_z) ** 2
        ay = hip.y - math.sqrt(max(d2, 0.04))
        for side, sx in (("l", 1), ("r", -1)):
            ank = Vector((sx * half, ay, c.ank_z))
            p.leg_ik(P, side, ank, None, track=toe_out)
            p.place_foot(P, B, side, ank, toe_out)

    def lows():
        pts, cats, kinds = points(c)
        on = (np.abs(pts[:, 0]) < padw / 2 - 0.01) & np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        up = on & (cats == "trunk") & (pts[:, 1] > hy + 0.28)
        gl = on & (cats == "trunk") & (pts[:, 1] < hy + 0.10)
        hd = (np.abs(pts[:, 0]) < padw / 2) & (cats == "head") & (kinds == "body")
        return pts, float(pts[up, 2].min()), float(pts[gl, 2].min()), float(pts[hd, 2].min()), gl, hd

    # Upper back and glutes both on the pad (the lower back keeps its arch), then the head.
    def tilt(lean):
        st["lean"] = lean
        trunk()
        _, zu, zg, _, _, _ = lows()
        return zu - zg

    def nod(neck):
        st["neck"] = neck
        trunk()
        return (P.matrix("head") @ occiput).z - (H + 0.004)

    # As much arch as leaves the back of the head on the pad (on its hair) with the neck in line, or extended.
    # From 0.12 (decision 1, 19 December 2026; was from 0.07): a higher chest opens the elbow at the touch.
    for arch in (0.12, 0.10, 0.085, 0.07, 0.05, 0.03, 0.015, 0.0):
        st["arch"], st["hz"], st["neck"] = arch, H + 0.11, 0.0
        for _ in range(2):
            st["lean"] = p.bisect(tilt, -102.0, -80.0, iters=10)
            trunk()
            pts, zu, zg, zh, gl, hd = lows()
            st["hz"] -= min(zu, zg) - H + 0.006
        if c.figure and abs(zu - zg) > 0.01:
            continue      # no lean rests both the shoulders and the hips with this much arch: try less
        if nod(0.0) >= 0:
            break
    if nod(-35.0) * nod(30.0) < 0:
        st["neck"] = p.bisect(nod, -35.0, 30.0, iters=12)
    else:
        st["neck"] = min((abs(nod(n)), n) for n in range(-35, 31, 5))[1]
    trunk()
    flat = flatten_onto(c, H + 0.002)
    trunk()
    # The buttocks press flat on the pad, as flesh does. (They are the top of the legs here, 2 to 3 cm lower than the
    # trunk the body is rested by, and stood that far inside the pad.)
    pad_y0 = P.head("thigh_l").y - PAD_PAST - 0.005
    seat = flatten_onto(c, H + 0.001, cat="leg", bone="pelvis", meshes=("body", "shorts"), name="on_pad_hips",
                        within=lambda w: (np.abs(w[:, 0]) < padw / 2 + 0.03) & (w[:, 1] > pad_y0 - 0.03), rounds=4)
    print("BENCH pad: %d points of the head and hair, %d of the buttocks pressed flat" % (flat, seat))
    trunk()
    pts, zu, zg, zh, gl, hd = lows()
    allp, allc, _ = eval_points(c)
    pad_y1 = float(allp[allc == "head", 1].max()) + 0.05
    if pullover:
        # The pad ends 6 cm past where the back of the head rests on it, leaving room behind the head for the
        # dumbbell to come down.
        pad_y1 = (P.matrix("head") @ occiput).y + 0.06
    make_bench(pad_y0, pad_y1, H, padw)
    if dumbbells:
        for sd in "lr":
            c.props[f"db_{sd}"], reach_in = make_dumbbell(f"db_{sd}", bar.r, c.female)
    elif not (pullover or fly):
        c.props["barbell"] = slim_barbell(bar)
    print("BENCH lean %.1f arch %.2f neck %.1f back %.1f hips %.1f cm over the pad, hair flattened at %d points" % (
        st["lean"], st["arch"], st["neck"], (zu - H) * 100, (zg - H) * 100, flat))

    def rest_back(poses):
        """The flesh of the back rests on the pad's surface instead of sinking in, at each of these poses."""
        n = 0
        for i, q in enumerate(poses):
            settle(c, q)
            n += flatten_onto(c, H, cat="trunk", bone="spine_03", meshes=("body",), name=f"on_pad_back{i or ''}",
                              within=lambda w: (np.abs(w[:, 0]) < padw / 2 + 0.03) & (w[:, 1] > pad_y0 - 0.03), rounds=4)
        print("BENCH back: %d points rest on the pad" % n)

    if pullover:
        return bench_pullover(c, trunk, H, padw, rest_back)
    if fly:
        return bench_fly(c, trunk, H, padw, rest_back)

    # The palms face the feet under a bar held over the chest. In the triceps extension they stay square to the
    # forearms, so they turn to face the ceiling as the forearms come down (st["k"]: how far down, 0 to 1).
    st["k"] = 0.0

    def arms(b, gx=None):
        hint = (0, -1, 0.15)
        if skull and "th1" in st:
            th = lerp(st["th0"], st["th1"], st["k"])
            hint = (0, -math.cos(th), math.sin(th) + 0.15)
        bar_hands(c, b, gx or grip_x, st["tilt"], bar.r, hint, pole)

    def db_at(b, gx):
        return {f"db_{sd}": Matrix.Translation((sx * gx, b.y, b.z + sx * st["tilt"])) for sd, sx in (("l", 1), ("r", -1))}

    # Lockout: over the shoulder joints, elbows a few degrees short of straight.
    go = p.grip_out(bar.r)
    d = straight_reach(c, 172.0)

    def top_bar():
        sh = shoulders(P)
        dx = grip_x - P.head("upperarm_l").x
        return Vector((0, sh.y, sh.z + math.sqrt(d * d - dx * dx - go * go) + p.GRIP_ALONG))

    def at_top(z=None, tilt=None):
        if tilt is not None:
            st["tilt"] = tilt
        trunk()
        b = top_bar()
        if z is not None:
            b.z = z
        arms(b)
        return b

    top = settle(c, at_top)
    zt, st["tilt"] = lockout(c, at_top, top.z - 0.05, top.z + 0.015, lock)
    top = settle(c, lambda: at_top(zt))
    y_bot = shoulders(P).y - TOUCH
    bot = Vector((0, y_bot, top.z - 0.30))
    if skull:
        # The bar swings about the elbows, which stay over the shoulders: from the side, the elbow joint sits `a` from
        # the shoulder joint and the bar `R` from the elbow. The upper arms tip 10 degrees towards the head as the
        # bar comes down, and the forearms fold until the bar is 2.5 cm off the head or the elbows reach 118 degrees.
        S0 = shoulders(P)
        E0 = (P.head("lowerarm_l") + P.head("lowerarm_r")) / 2
        a, al0 = math.hypot(E0.y - S0.y, E0.z - S0.z), math.atan2(E0.y - S0.y, E0.z - S0.z)
        R, th0 = math.hypot(top.y - E0.y, top.z - E0.z), math.atan2(top.y - E0.y, top.z - E0.z)
        AL1 = D(10.0)

        def bar_at(k, th1):
            # Towards the head it is measured from the shoulder joints as they are now, and its height from where
            # they were at the lockout: exactly how the lockout itself was solved. The shoulder rhythm shifts the
            # joints a few millimetres as it settles, and nearly straight arms are at their limit within that.
            al, th, sh = lerp(al0, AL1, k), lerp(th0, th1, k), shoulders(P)
            return Vector((0, sh.y + a * math.sin(al) + R * math.sin(th), S0.z + a * math.cos(al) + R * math.cos(th)))

        st["th0"] = th0

        def head_gap(th):
            st["th1"], st["k"] = th, 1.0

            def go():
                trunk()
                b = bar_at(1.0, th)
                arms(b)
                return b
            b = settle(c, go)
            pts, cats, kinds = points(c)
            hd = (cats == "head") & (np.abs(pts[:, 0]) < grip_x - 0.05)
            return float(np.hypot(pts[hd, 1] - b.y, pts[hd, 2] - b.z).min()) - bar.r

        th1, step = th0, D(2.0)
        for _ in range(90):
            gap = head_gap(th1 + step)
            if gap < 0.025 or elbow_flex(P, "l") > 118.0:
                if step < D(0.3):
                    break
                step /= 2
                continue
            th1 += step
        gap = head_gap(th1)
        bot = bar_at(1.0, th1)
        st["f1"] = min(elbow_flex(P, "l"), elbow_flex(P, "r"))
        st["k"] = 0.0
        settle(c, lambda: at_top(zt))
        st["f0"] = min(elbow_flex(P, "l"), elbow_flex(P, "r"))

        def skull_bar(k):
            """The bar on that swing, at the distance from the elbows that bends them evenly from the lockout to the
            bottom. (Arms 5 degrees short of straight have half a millimetre of reach to spare: on the drawn arc
            alone, one arm ran out of it for a few frames and then caught up in a jump.)"""
            al, th, sh = lerp(al0, AL1, k), lerp(th0, th1, k), shoulders(P)
            ey, ez = sh.y + a * math.sin(al), S0.z + a * math.cos(al)
            want = lerp(st["f0"], st["f1"], k)
            at = lambda r: Vector((0, ey + r * math.sin(th), ez + r * math.cos(th)))

            def short(r):
                trunk()
                arms(at(r))
                return min(elbow_flex(P, "l"), elbow_flex(P, "r")) - want

            lo, hi = R - 0.03, R + 0.01
            r = p.bisect(short, lo, hi, iters=16) if short(lo) > 0 and short(hi) < 0 else R
            trunk()
            return at(r)
        print("SKULL upper arm %.3f at %.1f to %.1f degrees, bar %.3f from the elbows at %.1f to %.1f degrees, elbows %.0f, "
              "bar %.1f cm off the head" % (a, R2D(al0), R2D(AL1), R, R2D(th0), R2D(st["th1"]), st["f1"], gap * 100))
    for _ in range(0 if skull else 3):
        def at_bot():
            trunk()
            arms(bot, wide_x)
        settle(c, at_bot)
        pts, cats, kinds = points(c)
        chest = (np.abs(pts[:, 0]) < 0.12) & (np.abs(pts[:, 1] - y_bot) < 0.03) & np.isin(kinds, ["body", "top"]) & (cats == "trunk")
        was = bot.z
        bot.z = float(pts[chest, 2].max()) + bar.r + 0.012
        if dumbbells:
            # The handles come down level with the chest, as a bar would, unless a dumbbell's head meets the chest or
            # shoulder first: it stops 1 cm off. (Stopping only when the heads touch took the hands 9 cm below the
            # chest on the man, the elbows far under the bench.)
            gap = min(dumbbell_gaps(m, pts, cats, bar.r, head_r, head_l, reach_in)[1] for m in db_at(Vector((0, y_bot, was)), wide_x).values())
            bot.z = max(bot.z, was + 0.010 - gap)
    print("BENCH bar top %.3f bottom %.3f tilt %.4f" % (top.z, bot.z, st["tilt"]))
    if c.figure:
        # The shoulder blades drop a little towards the pad as the arms reach the lockout: that flesh rests on the
        # pad's surface instead of sinking in.
        settle(c, lambda: at_top(zt))
        n = flatten_onto(c, H, cat="trunk", bone="spine_03", meshes=("body",), name="on_pad_back",
                         within=lambda w: (np.abs(w[:, 0]) < padw / 2 + 0.03) & (w[:, 1] > pad_y0 - 0.03), rounds=4)
        # And again as the bar touches the chest, when the shoulder blades sit differently.
        def low_():
            trunk()
            arms(bot)
        settle(c, low_)
        n += flatten_onto(c, H, cat="trunk", bone="spine_03", meshes=("body",), name="on_pad_back2",
                          within=lambda w: (np.abs(w[:, 0]) < padw / 2 + 0.03) & (w[:, 1] > pad_y0 - 0.03), rounds=3)
        print("BENCH back: %d points rest on the pad" % n)

    def pose(u, f=None):
        trunk()
        b = Vector((0, lerp(top.y, bot.y, math.sin(u * math.pi / 2)), lerp(top.z, bot.z, u)))
        if skull:
            st["k"] = u
            b = skull_bar(u)
        if dumbbells:
            gx = lerp(grip_x, wide_x, smoothstep(u, 0.0, 1.0))
            arms(b, gx)
            return {"bar": b, "grip": [Vector((gx, b.y, b.z)), Vector((-gx, b.y, b.z))], "props": db_at(b, gx),
                    "pad_top": H, "pad_half": padw / 2, "tilt": st["tilt"]}
        arms(b)
        return {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))],
                "props": {"barbell": bar_matrix(b, grip_x, st["tilt"])}, "pad_top": H, "pad_half": padw / 2, "tilt": st["tilt"]}

    def extra(info, pts, cats, kinds):
        on = (np.abs(pts[:, 0]) < padw / 2 - 0.01) & np.isin(kinds, ["body", "top", "shorts"])
        hy = (B.rig.matrix_world @ B.rig.pose.bones["thigh_l"].head).y
        up = on & (cats == "trunk") & (pts[:, 1] > hy + 0.28)
        g = on & (cats == "trunk") & (pts[:, 1] < hy + 0.10)
        h = (cats == "head") & (pts[:, 1] > (B.rig.matrix_world @ B.rig.pose.bones["head"].head).y)
        out = {"bench_back_cm": (pts[up, 2].min() - H) * 100, "bench_hips_cm": (pts[g, 2].min() - H) * 100,
               "bench_head_cm": (pts[h, 2].min() - H) * 100}
        if skull:
            bb = info["bar"]
            hd = (cats == "head") & (np.abs(pts[:, 0]) < grip_x - 0.05)
            out["bar_head_cm"] = (float(np.hypot(pts[hd, 1] - bb.y, pts[hd, 2] - bb.z).min()) - bar.r) * 100
        if dumbbells:
            both = [dumbbell_gaps(m, pts, cats, bar.r, head_r, head_l, reach_in) for m in info["props"].values()]
            bb = info["bar"]
            chest = (np.abs(pts[:, 0]) < 0.12) & (np.abs(pts[:, 1] - bb.y) < 0.03) & np.isin(kinds, ["body", "top"]) & (cats == "trunk")
            out.update({"hand_db_cm": min(a for a, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                        "handle_chest_cm": (bb.z - bar.r - float(pts[chest, 2].max())) * 100})
        return out

    return pose, extra, bar.r


# ---------------------------------------------------------------------------------------------------------------------
# Overhead press (standing, barbell)

def rigid_points(c, bones, kinds=("body",)):
    """Rest points of the meshes in `kinds` mostly weighted to `bones`, and a function giving them as posed (rigidly)."""
    P, B = c.P, c.B
    pts = p.dominant_bone_points(type("X", (), {"meshes": [o for o in B.meshes if o.name.split(".")[-1] in kinds]})(), bones)
    inv = {n: np.array(P.rest[n].inverted()) for n in pts}

    def posed():
        out = []
        for n, q in pts.items():
            m = np.array(P.matrix(n)) @ inv[n]
            out.append(q @ m[:3, :3].T + m[:3, 3])
        return np.concatenate(out)

    return posed


def make_overhead_press(c):
    P, B = c.P, c.B
    bar = p.Barbell(c.female)
    bar.plate_r = 0.15   # slim_barbell's plates (third-pass review, 22 December 2026)
    toe_out, half = 10.0, B.hip.x * 1.45
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = p.midfoot_y(B, 0.0)
    # Hands just outside the shoulders (ACE, NSCA): 1.55 times the shoulder joints' width. At 1.22 the rack folded
    # the elbows to 18 degrees (the spec: 35 to 75); 1.55 times the joints is about 1.15 times shoulder width.
    grip_x = B.shoulder.x * ((1.75 if c.female else 1.55) if c.figure else 1.55)
    go = p.grip_out(bar.r)
    st = {"ankle": 3.0, "lean0": -4.0 if c.figure else -5.5, "tilt": 0.0, "dz": 0.03}
    face = rigid_points(c, ["head", "neck_01"], kinds=("body", "hair"))
    d = straight_reach(c, 173.0)
    chin = lambda: (P.matrix("head") @ B.chin_local)

    BACK0 = 0.5 if c.female else 0.0   # her chin a little back in the rack too: the bar sits closer under it
    PASS = -9.0  # the lean back while the bar passes the face

    def body(u, back):
        """u: 0 in the rack position, 1 at lockout. back: 0 to 1, the head drawn back for the bar to pass."""
        P.reset()
        # In the rack her weight sits a touch further forward and his further back: bar and body stay over the midfoot.
        fwd = (0.6 if c.female else -0.6) * (1 - smoothstep(u, 0.0, 0.5)) if c.figure else 0.0
        hc = p.sagittal_hip(B, al, 1.5, st["ankle"] + fwd, toe_out)
        lean = lerp(lerp(st["lean0"], PASS, smoothstep(u, 0.0, 0.15)), -0.5, smoothstep(u, 0.5, 0.95))
        p.trunk_pose(P, B, hc, lean, neck=-9.0 * back, head=-5.0 * back)
        legs_standing(c, al, ar, toe_out)

    def arms(b):
        bar_hands(c, b, grip_x, st["tilt"], bar.r, (0, -1, 0.1), (0.55, -0.8 if c.female else -0.89, -1) if c.figure else (0.55, -0.6, -1))

    # Lockout over the shoulder joints, 3 cm behind the midfoot: lean the whole body from the ankles until it is.
    def over(ankle):
        st["ankle"] = ankle
        body(1.0, 0.0)
        return shoulders(P).y - (mid_y + 0.03)

    st["ankle"] = p.bisect(over, -3.0, 10.0, iters=12)

    def top_bar():
        sh = shoulders(P)
        dx = grip_x - P.head("upperarm_l").x
        return Vector((0, sh.y - go * 0.5, sh.z + math.sqrt(d * d - dx * dx - go * go) + p.GRIP_ALONG))

    def at_top(z=None, tilt=None):
        if tilt is not None:
            st["tilt"] = tilt
        body(1.0, 0.0)
        b = top_bar()
        if z is not None:
            b.z = z
        arms(b)
        return b

    top = settle(c, at_top)
    zt, st["tilt"] = lockout(c, at_top, top.z - 0.05, top.z + 0.015, 4.5)
    top = settle(c, lambda: at_top(zt))
    # Rack position: the bar on the collarbones under the chin, at the height where it sits furthest back.
    rack = Vector((0, mid_y - 0.03, 0))

    def at_rack():
        body(0.0, BACK0)
        rack.z = shoulders(P).z + st["dz"]
        arms(rack)

    def seat_bar():
        for _ in range(3):
            settle(c, at_rack)
            pts, cats, kinds = points(c)
            front = (np.abs(pts[:, 0]) < grip_x - 0.07) & (np.abs(pts[:, 2] - rack.z) < bar.r + 0.012) & np.isin(kinds, ["body", "top"]) \
                & np.isin(cats, ["trunk", "head"])
            rack.y = float(pts[front, 1].min()) - bar.r - 0.006
        return rack.y

    best = max((seat_bar(), dz) for dz in (0.03, 0.045, 0.06, 0.075, 0.09, 0.105) if not st.update(dz=dz))
    st["dz"] = best[1]
    # Lean back from the hips, as far as it takes to bring the bar within 5.5 cm of the midfoot (9 degrees at most).
    for _ in range(4):
        fwd = mid_y - seat_bar() - 0.055
        if fwd < 0.002:
            break
        st["lean0"] = max(-9.0, st["lean0"] - R2D(fwd / (B.shoulder_centre.z - B.hip_centre.z)))
    seat_bar()
    settle(c, at_rack)
    print("OHP rack %.3f %.3f (shoulders +%.3f, lean %.1f) top %.3f %.3f midfoot %.3f ankle %.1f tilt %.4f" % (
        rack.y, rack.z, st["dz"], st["lean0"], top.y, top.z, mid_y, st["ankle"], st["tilt"]))

    # The bar's line, and the head's move back while the bar passes the face. Tabulated over u, then smoothed.
    N = 60
    us = [i / N for i in range(N + 1)]
    line = [Vector((0, lerp(rack.y, top.y, smoothstep(u, 0.25, 0.95)), lerp(rack.z, top.z, u))) for u in us]
    backs = [lerp(BACK0, 1.0, smoothstep(u, 0.0, 0.10)) * (1 - smoothstep(u, 0.5, 0.85)) for u in us]
    ys = []
    for u, b, back in zip(us, line, backs):
        body(u, back)
        f = face()
        # 2.4 cm clear of the face all the way past it (contact check: at least 2; was 1.2, third-pass review).
        R_ = bar.r + 0.024 + (0.010 * smoothstep(u, 0.0, 0.08) if c.figure else 0.0)   # smoothing the line gives a little of it back
        near = f[np.abs(f[:, 2] - b.z) < R_]
        y = b.y if not len(near) else min(b.y, float((near[:, 1] - np.sqrt(R_ ** 2 - (near[:, 2] - b.z) ** 2)).min()))
        ys.append(y)
    for _ in range(2):
        ys = [min(ys[i], sum(ys[max(0, min(N, k))] for k in range(i - 2, i + 3)) / 5) for i in range(N + 1)]
    ys[0], ys[N] = min(ys[0], rack.y), top.y
    print("OHP bar at most %.1f cm in front of the midfoot, %.1f behind" % ((mid_y - min(ys)) * 100, (max(ys) - mid_y) * 100))

    def table(vals, u):
        x = max(0.0, min(1.0, u)) * N
        i = min(int(x), N - 1)
        return lerp(vals[i], vals[i + 1], x - i)

    def pose(u, f=None):
        body(u, table(backs, u))
        b = Vector((0, table(ys, u), lerp(rack.z, top.z, u)))
        arms(b)
        return {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))], "midfoot_y": mid_y,
                "props": {"barbell": bar_matrix(b, grip_x, st["tilt"])}, "tilt": st["tilt"]}

    def extra(info, pts, cats, kinds):
        b = info["bar"]
        hd = (cats == "head") & (np.abs(pts[:, 0]) < grip_x - 0.07)
        gap = float(np.hypot(pts[hd, 1] - b.y, pts[hd, 2] - b.z).min() - bar.r) * 100
        return {"bar_head_cm": gap}

    c.props["barbell"] = slim_barbell(bar)
    return pose, extra, bar.r


# ---------------------------------------------------------------------------------------------------------------------
# Bent-over row (barbell)

def make_barbell_row(c):
    P, B = c.P, c.B
    bar = p.Barbell(c.female)
    bar.plate_r = 0.15   # slim_barbell's plates (third-pass review, 22 December 2026)
    toe_out, half = 8.0, B.hip.x * 1.3
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = p.midfoot_y(B, 0.0)
    grip_x = B.shoulder.x * (1.5 if c.figure and c.female else 1.3)      # her far hand stood behind her hip
    # Knees bent with the shins a little forward (the re-researched spec: shins 3 to 20 degrees forward, hips 85 to
    # 130), trunk about 60 degrees over, and the bar pulled to the upper abdomen.
    LEAN, KNEE, TOUCH = 63.0, 33.0, 0.45
    CLEAR = 0.015
    BAR_FWD = 0.055  # the hanging bar, in front of the midfoot
    d = straight_reach(c, 174.0)
    st = {"tilt": 0.0, "ankle": 7.0}

    def body():
        P.reset()
        hc = p.sagittal_hip(B, al, KNEE, st["ankle"], toe_out)
        p.trunk_pose(P, B, hc, LEAN, neck=-0.3 * LEAN, head=-0.1 * LEAN)
        legs_standing(c, al, ar, toe_out)

    def arms(b):
        bar_hands(c, b, grip_x, st["tilt"], bar.r, (0, 1, 0.2), (0.5, 1, 0.45))

    go = p.grip_out(bar.r)

    def hang_bar():
        sh = shoulders(P)
        dx = grip_x - P.head("upperarm_l").x
        wy = mid_y - BAR_FWD - go  # the wrist sits in front of the bar: the palm faces back
        return Vector((0, mid_y - BAR_FWD, sh.z - math.sqrt(d * d - dx * dx - (wy - sh.y) ** 2) - p.GRIP_ALONG))

    def at_hang(z=None, tilt=None):
        if tilt is not None:
            st["tilt"] = tilt
        body()
        b = hang_bar()
        if z is not None:
            b.z = z
        arms(b)
        return b

    # The top: the bar against the upper abdomen, 56% of the way from the hips to the shoulders. The shins tip back
    # until that point is no more than 4.5 cm in front of the midfoot.
    def find_top():
        body()
        hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
        sc = shoulders(P)
        along = (sc - hc).normalized()
        out = Vector((0, along.z, -along.y))  # the front of the trunk
        if out.z > 0:
            out = -out
        stn = hc + (sc - hc) * TOUCH
        high = stn + out * 0.20
        for _ in range(3):
            def at_high():
                body()
                arms(high)
            settle(c, at_high)
            pts, cats, kinds = points(c)
            rel = pts - np.array(stn)
            s = rel @ np.array(along)
            near = (np.abs(pts[:, 0]) < grip_x - 0.07) & (np.abs(s) < 0.03) & np.isin(kinds, ["body", "top"]) & (cats == "trunk")
            depth = float((rel[near] @ np.array(out)).max())
            high = stn + out * (depth + bar.r + 0.012)
        return high

    high = find_top()
    for _ in range(4):
        over = mid_y - high.y - 0.045
        if over <= 0.001 or st["ankle"] <= 4.0:
            break
        st["ankle"] = max(4.0, st["ankle"] - R2D(over / B.shank))
        high = find_top()
    low = settle(c, at_hang)
    zl, st["tilt"] = lockout(c, at_hang, low.z + 0.05, low.z - 0.015, 6.0)
    low = settle(c, lambda: at_hang(zl))
    print("ROW low %.3f %.3f high %.3f %.3f midfoot %.3f shins %.1f tilt %.4f" % (low.y, low.z, high.y, high.z, mid_y, st["ankle"], st["tilt"]))

    def pose(u, f=None):
        body()
        b = low.lerp(high, u)
        b.y -= CLEAR * math.sin(math.pi * u)   # a shallow bow round the thighs (it grazed them: page 26)
        arms(b)
        return {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))], "midfoot_y": mid_y,
                "props": {"barbell": bar_matrix(b, grip_x, st["tilt"])}, "tilt": st["tilt"]}

    c.props["barbell"] = slim_barbell(bar)
    return pose, None, bar.r


# ---------------------------------------------------------------------------------------------------------------------
# Hands and feet on the floor, and relaxed hands

def hand_frames(c):
    """Per side, in the hand bone's frame: the palm's normal (the wrist and the four knuckles lie in the palm's
    plane), the way the fingers point, and how far the palm's skin lies from the wrist joint along that normal."""
    B, P = c.B, c.P
    c.palm = {}
    for side in "lr":
        hm = P.rest[f"hand_{side}"]
        inv = hm.inverted()
        k = {f: inv @ P.rest[f"{f}_01_{side}"].translation for f in p.FINGERS}
        along = (sum(k.values(), Vector()) / 4).normalized()
        n = (k["pinky"] - k["index"]).normalized().cross(along).normalized()
        if n.z < 0:
            n = -n
        along = (along - n * along.dot(n)).normalized()
        q = p.dominant_bone_points(B, [f"hand_{side}"]).get(f"hand_{side}")
        loc = (q - np.array(hm.translation)) @ np.array(hm.to_3x3())
        c.palm[side] = (n, along, float(np.percentile(loc @ np.array(n), 97)))
    print("SET palm normal %s depth %.3f %.3f" % (tuple(round(v, 2) for v in c.palm["l"][0]), c.palm["l"][2], c.palm["r"][2]))


def snug_belt(c, q, mid, hc, pel, zc, n=36, half_h=0.024, thick=0.007, gap=0.001):
    """dip_belt for the muscle-map figures. q: the waist's points from its middle, in the pelvis's frame."""
    P = c.P
    ang = np.arctan2(q[:, 0], -q[:, 1])
    rad = np.hypot(q[:, 0], q[:, 1])
    corner = []
    for k in range(n):
        a = 2 * math.pi * k / n
        off = np.abs((ang - a + math.pi) % (2 * math.pi) - math.pi)
        corner.append((float(rad[off < 1.2 * math.pi / n].max()) + gap + thick / 2) * np.array([math.sin(a), -math.cos(a)]) + mid)
    local, front, inv = {}, {}, P.matrix("pelvis").inverted()
    for k in range(n):
        a, b = corner[k], corner[(k + 1) % n]
        m2, d = (a + b) / 2, b - a
        L = float(np.linalg.norm(d))
        d = d / L
        c.props[f"belt_{k}"] = box(f"belt_{k}", (1, 1, 1), (0, 0, 0), "pad")
        R = Matrix(((d[0], -d[1], 0), (d[1], d[0], 0), (0, 0, 1)))
        local[f"belt_{k}"] = inv @ (Matrix.Translation(hc + pel @ Vector((float(m2[0]), float(m2[1]), zc))) @ (pel @ R).to_4x4()
                                    @ Matrix.Diagonal((L + 0.002, thick, 2 * half_h, 1)))
        out = np.array([d[1], -d[0]]) * thick
        front[k] = inv @ (hc + pel @ Vector((float(m2[0] + out[0]), float(m2[1] + out[1]), zc - half_h)))
    return local, {"l": front[3], "r": front[n - 4]}


def flat_hand(c, side, yaw_out=8.0, floor=0.0, diamond=False):
    """The hand flat on the floor where the arm has put the wrist: palm down, fingers straight, forward and turned
    out a little, each fingertip resting on the floor."""
    P = c.P
    sx = 1 if side == "l" else -1
    n, along, _ = c.palm[side]
    fwd = Vector((sx * math.sin(D(yaw_out)), -math.cos(D(yaw_out)), 0))
    down = Vector((0, 0, -1))
    local = Matrix((along.cross(n), along, n)).transposed()
    world = Matrix((fwd.cross(down), fwd, down)).transposed()
    P.set(f"hand_{side}", world @ local.transposed())
    wrist = P.head(f"hand_{side}")
    for f in p.FINGERS + ["thumb"]:
        bones = [f"{f}_0{i}_{side}" for i in (1, 2, 3)]
        for b in bones:
            P.pose.pop(b, None)
        h = P.head(bones[0])
        out = Vector((h.x - wrist.x, h.y - wrist.y, 0)).normalized()
        d = (fwd * 0.6 + out * 0.4) if f != "thumb" else (fwd * 0.55 + Vector((-sx, 0, 0)) * 0.6)
        if diamond:      # fingers together, the thumb straight in to meet the other one: the four make the diamond
            d = (fwd * 0.9 + out * 0.1) if f != "thumb" else Vector((-sx, 0.10, 0))
        d.normalize()
        ln = sum(P.length[b] for b in bones)
        dz = h.z - floor - (0.012 if f == "thumb" else p.FINGER_R)
        dz = max(-0.5 * ln, min(0.8 * ln, dz))
        aim = d * math.sqrt(ln * ln - dz * dz) + Vector((0, 0, -dz))
        for b in bones:
            P.pose.pop(b, None)
            P.aim(b, P.follow(b).translation + aim)


def curl_fingers(P, side, degs=(18, 24, 16), thumb=8):
    """A relaxed, slightly closed hand."""
    palm = P.matrix(f"hand_{side}").to_3x3().col[2]
    for f in p.FINGERS:
        bones = [f"{f}_0{i}_{side}" for i in (1, 2, 3)]
        axis = P.follow(bones[0]).to_3x3().col[1].cross(palm).normalized()
        for b, deg in zip(bones, degs):
            P.set(b, Matrix.Rotation(D(deg), 3, axis) @ P.follow(b).to_3x3())
    for i in (1, 2, 3):
        P.local(f"thumb_0{i}_{side}", Matrix.Rotation(D(thumb), 3, "X"))


def foot_offset(c, side, pitch=0.0):
    """Ankle joint to the ball of the foot, for a foot pointing straight ahead with its heel raised `pitch` degrees."""
    P = c.P
    sx = 1 if side == "l" else -1
    rz = p.rot_z(sx * -ms.rest_yaw(P, side))
    return p.rot_x(pitch) @ rz @ (P.rest[f"ball_{side}"].translation - P.rest[f"foot_{side}"].translation)


def toe_stance(c, side, ball, pitch):
    """The foot on its toes: the ball joint at `ball`, the toes flat on the floor pointing straight ahead, the heel
    raised by `pitch` degrees (0 is the foot flat). Returns the ankle."""
    P = c.P
    sx = 1 if side == "l" else -1
    rz = p.rot_z(sx * -ms.rest_yaw(P, side))
    r = p.rot_x(pitch) @ rz @ P.rest[f"foot_{side}"].to_3x3()
    # Set directly: Poser.set would cache the leg above the foot at its rest pose, before the leg is solved.
    ankle = Vector(ball) - foot_offset(c, side, pitch)
    P.pose[f"foot_{side}"] = Matrix.Translation(ankle) @ r.to_4x4()
    if getattr(c, "laces", False):      # lying with the feet pointed: the toes in line with the foot, its top on the floor
        P.pose[f"ball_{side}"] = P.pose[f"foot_{side}"] @ P.rest[f"foot_{side}"].inverted() @ P.rest[f"ball_{side}"]
        return ankle
    P.pose[f"ball_{side}"] = Matrix.Translation(Vector(ball)) @ (rz @ P.rest[f"ball_{side}"].to_3x3()).to_4x4()
    return ankle


def ball_height(c):
    return c.B.ball.z - c.B.sole_z


def straight_leg(c, inner=177.0):
    t, s = c.B.thigh, c.B.shank
    return math.sqrt(t * t + s * s - 2 * t * s * math.cos(D(inner)))


def leg_len(P, s, inner):
    """Hip to ankle on this side's own bones (the legs are not a mirror pair), the knee at this inside angle."""
    l1 = (P.rest[f"calf_{s}"].translation - P.rest[f"thigh_{s}"].translation).length
    l2 = (P.rest[f"foot_{s}"].translation - P.rest[f"calf_{s}"].translation).length
    return math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(D(inner)))


def even_toes(c, half, pitch, theta=8.0):
    """Both feet on their toes for a prone body: (ball joints, heel pitches). The right foot's pitch and place are
    set so that its ankle is level with the left one and both legs are equally straight."""
    P = c.P
    balls = {"l": Vector((half, 0, c.ball_z["l"])), "r": Vector((-half, 0, c.ball_z["r"]))}
    az = balls["l"].z - foot_offset(c, "l", pitch).z
    pr = p.bisect(lambda q: balls["r"].z - foot_offset(c, "r", q).z - az, pitch - 20.0, pitch + 20.0, iters=20)
    pitches = {"l": pitch, "r": pr}
    prone(c, theta, balls, pitches)
    hip, a = P.head("thigh_r"), P.head("foot_r")
    d2 = leg_len(P, "r", 178.5) ** 2 - (a.x - hip.x) ** 2 - (a.z - hip.z) ** 2
    balls["r"].y += hip.y + math.sqrt(d2) - a.y
    return balls, pitches


def prone(c, theta, balls, pitch, neck=-8.0, lean=None):
    """Face down on the toes, the legs raised `theta` degrees from the floor and the trunk in line with them (or
    leaning `lean` from upright)."""
    P, B = c.P, c.B
    P.reset()
    ank = {s: toe_stance(c, s, balls[s], pitch[s]) for s in "lr"}
    a = ank["l"]
    L = leg_len(P, "l", 178.5)
    dx = abs(ank["l"].x) - B.hip.x
    Ls = math.sqrt(max(L * L - dx * dx, 0.01))
    hc = Vector((0, a.y - math.cos(D(theta)) * Ls, a.z + math.sin(D(theta)) * Ls))
    # A braced trunk: the woman's figure stands with a deeper curve in the lower back, which face down read as sagging.
    brace = (0.05, 0.05, 0.0) if c.figure and c.female else (0.0, 0.0, 0.0)
    p.trunk_pose(P, B, hc, 90.0 - theta if lean is None else lean, neck=neck, head=neck * 0.4, spine_share=brace)
    for s in "lr":
        p.leg_ik(P, s, ank[s], Vector((0, -0.2, -1)))
    return ank


def make_mat(y0, y1, width):
    box("mat", (width, y1 - y0, 0.008), (0, (y0 + y1) / 2, -0.0045), "mat")


# ---------------------------------------------------------------------------------------------------------------------
# Push-up

def make_push_up(c, hands=1.38, hand_h=0.0, foot_h=0.0, yaw=8.0, pole=(0.75, 0.7, 0.3), back=0.01, diamond=False,
                 beside=None, gap=0.05, draw=0.0, off=0.05, neck=0.0):
    """hands: hand width as a multiple of the shoulder joints' width. hand_h, foot_h: the height of a box under the
    hands (incline push-up) or under the toes (decline push-up). yaw: how far the fingers turn out. back: how far
    towards the feet the wrists sit from the shoulder joints at the top. diamond: hands together under the chest,
    as close as leaves the fingertips just apart. beside: how far towards the feet the wrists sit from the shoulder
    joints at the bottom, which then sets where they are at the top (on a box the shoulders travel along the body
    as they come down, forwards over a box under the hands and backwards from a box under the feet). draw: how
    far (degrees) the shoulder blades have drawn together at the bottom."""
    P, B = c.P, c.B
    hand_frames(c)
    plain = hand_h == 0.0 and foot_h == 0.0 and not diamond
    hand_x = B.shoulder.x * hands
    balls, PITCH = even_toes(c, B.hip.x * 1.1, 50.0 if c.figure else 62.0)   # the figures' shoes looked like clubs stood on end
    for s in "lr":
        balls[s].z += foot_h
    wz = {s: c.palm[s][2] - 0.001 + hand_h for s in "lr"}
    d_top = straight_reach(c, 172.0)
    st = {"theta": 15.0, "wy": 0.0, "shift": 0.0, "hand_x": hand_x, "back": back, "yaw": yaw}
    lo, hi = (-8.0, 45.0) if plain else (-50.0, 65.0)

    def lowest(pts, mask):
        return float(pts[mask, 2].min()) if mask.any() else 9.0

    def body_at(z):
        k = draw * smoothstep(top_z() - z, 0.0, 0.32) if draw else 0.0

        def lie(theta):
            prone(c, theta, balls, PITCH, **({"neck": neck} if neck else {}))
            if k:
                depress_shoulders(P, -k, back=1.6)

        def f(theta):
            lie(theta)
            return shoulders(P).z - z
        st["theta"] = p.bisect(f, lo, hi, iters=18)
        lie(st["theta"])

    def arms():
        for side, sx in (("l", 1), ("r", -1)):
            # The hand that evens the elbows out moves sideways, or along the body when the hands are together
            # (there, sideways changes the reach too little).
            w = Vector((sx * st["hand_x"] + (0.0 if diamond else st["shift"]),
                        st["wy"] + (sx * st["shift"] if diamond else 0.0), wz[side]))
            p.arm_ik(P, side, w, Vector((sx * pole[0], pole[1], pole[2])))
            flat_hand(c, side, yaw_out=st["yaw"], floor=hand_h, diamond=diamond and bool(c.figure))

    def at_top(z, shift):
        st["shift"] = shift
        body_at(z)
        st["wy"] = shoulders(P).y + st["back"]
        arms()

    def top_z():
        dx = st["hand_x"] - B.shoulder.x
        return wz["l"] + math.sqrt(d_top * d_top - dx * dx - (0.0 if plain else st["back"] ** 2))

    if diamond and c.figure:
        # A figure's hands meet: turned in until the first finger and the thumb reach equally far, then brought
        # together until both pairs of tips touch at the middle line. The space between them is the diamond.
        def tip(f_):
            return (P.matrix(f"{f_}_03_l") @ Vector((0, P.length[f"{f_}_03_l"], 0))).x
        st["hand_x"] = 0.15
        for _ in range(4):
            def reach(a):
                st["yaw"] = a
                at_top(top_z(), 0.0)
                return tip("index") - tip("thumb")
            p.bisect(reach, -75.0, -5.0, iters=14)
            st["hand_x"] -= min(tip("index"), tip("thumb")) - 0.0060
        at_top(top_z(), 0.0)
        print("DIAMOND yaw %.1f tips x %.4f %.4f" % (st["yaw"], tip("index"), tip("thumb")))
    elif diamond:
        # Hands as close as leaves the fingers of one hand 1.5 cm from the middle line (3 cm between the hands).
        for i in range(40):
            st["hand_x"] = 0.04 + 0.005 * i
            at_top(top_z(), 0.0)
            tips = []
            for fg in p.FINGERS + ["thumb"]:
                for j in (1, 2, 3):
                    m = P.matrix(f"{fg}_0{j}_l")
                    tips += [m.translation.x, (m @ Vector((0, P.length[f"{fg}_0{j}_l"], 0))).x]
            if min(tips) >= 0.015:
                break

    # Top: arms a few degrees short of straight, hands under the shoulders. One hand sits a little further out than
    # the other, so both elbows are alike (the shoulders are not a mirror pair).
    z0 = top_z()
    foot_y = balls["l"].y - 0.12

    def at(z):
        def go():
            body_at(z)
            st["wy"] = wy
            arms()
        return go

    # Bottom: the chest 5 cm off the floor (or off the box the hands are on, for what is over the box), and the head
    # 3 cm off it if the head would get there first.
    def chest(z):
        settle(c, at(z))
        pts, cats, kinds = points(c)
        if plain:
            return float(pts[(cats == "trunk") & body_like(kinds), 2].min()) - gap
        over = pts[:, 1] < wy + 0.04 if hand_h else np.ones(len(pts), bool)
        return min(lowest(pts, (cats == "trunk") & body_like(kinds) & over) - hand_h - off,
                   lowest(pts, (cats == "head") & over) - hand_h - (off - 0.02))

    rounds = 3 if beside is None else 5
    for rnd in range(rounds):
        z0 = z0 if beside is None else top_z()
        z_top, st["shift"] = lockout(c, at_top, z0 - 0.03, z0 + 0.02, 5.0, span=0.03)
        settle(c, lambda: at_top(z_top, st["shift"]))
        wy = st["wy"]
        z_bot = p.bisect(chest, hand_h + 0.10, z_top, iters=9)
        if rnd == rounds - 1:
            break
        if beside is not None:
            settle(c, at(z_bot))
            st["back"] += beside - (wy - shoulders(P).y)
        # The wrists as high as puts the lowest point of each hand on the floor, at the top and at the bottom.
        low = {"l": 1.0, "r": 1.0}
        for z in (z_top, z_bot):
            settle(c, at(z))
            pts, cats, kinds = points(c)
            for side, sx in (("l", 1), ("r", -1)):
                low[side] = min(low[side], float(pts[(cats == "hand") & (pts[:, 0] * sx > 0), 2].min()))
        for side in "lr":
            wz[side] -= low[side] - hand_h + 0.002
    print("PUSH shoulder top %.3f bottom %.3f hands y %.3f x %.3f shift %.4f, body %.0f degrees at the top" % (
        z_top, z_bot, wy, st["hand_x"], st["shift"], st["theta"]))

    def pose(u, f=None):
        at(lerp(z_top, z_bot, u))()
        return {"hands": 1.0}

    make_mat(-1.75 * B.height / 1.8, 0.35, 0.62)
    if plain:
        return pose, None, 0.014
    # A plain box under the hands, its near edge just behind the heels of the hands, or under the toes.
    if hand_h:
        box("box_top", (0.86, 0.42, 0.03), (0, wy + 0.04 - 0.21, hand_h - 0.015), "pad")
        box("box", (0.82, 0.38, hand_h - 0.03), (0, wy + 0.04 - 0.21, (hand_h - 0.03) / 2), "frame")
    if foot_h:
        box("box_top", (0.62, 0.38, 0.03), (0, foot_y + 0.19, foot_h - 0.015), "pad")
        box("box", (0.58, 0.34, foot_h - 0.03), (0, foot_y + 0.19, (foot_h - 0.03) / 2), "frame")

    def extra(info, pts, cats, kinds):
        over = pts[:, 1] < wy + 0.04 if hand_h else np.ones(len(pts), bool)
        hx = pts[cats == "hand", 0]
        return {"hands_gap_cm": (float(hx[hx > 0].min()) - float(hx[hx < 0].max())) * 100,
                "hand_surface_cm": (float(pts[cats == "hand", 2].min()) - hand_h) * 100,
                "foot_surface_cm": (float(pts[cats == "foot", 2].min()) - foot_h) * 100,
                "chest_gap_cm": (lowest(pts, (cats == "trunk") & body_like(kinds) & over) - hand_h) * 100,
                "head_gap_cm": (lowest(pts, (cats == "head") & over) - hand_h) * 100,
                "leg_box_cm": (lowest(pts, (cats == "leg") & (pts[:, 1] > foot_y)) - foot_h) * 100}

    return pose, extra, 0.014


# Decision 1 (19 December 2026): keep the spec's elbow ranges and re-place for the longer arms. Each value near its
# frame-check limit: hands 1.58 of 1.6 wide, chest 7.5 of 8 cm off, hands 11 of 12 cm towards the feet.
# Attempt 2: hands 7.5 cm towards the feet (11 cut the start shoulder to 57 to 59, spec 60), chest 7.9 cm off.
# Attempt 3: 9.5 cm (7.5 left the elbow at 58 to 62).
PU_REPLACE = {"hands": 1.58, "gap": 0.079, "beside": 0.095}


def make_incline_push_up(c):
    return make_push_up(c, hand_h=0.3048, **PU_REPLACE)


def make_decline_push_up(c):
    return make_push_up(c, foot_h=(0.30 if c.female else 0.21) if c.figure else 0.6096, off=(0.124 if c.female else 0.139) if c.figure else 0.05, neck=(-19.0 if c.female else -18.8) if c.figure else 0.0, **{**PU_REPLACE, **({"beside": 0.040} if c.figure else {})})   # a figure: a bench-height box (was 61 cm), the head clear (26 December 2026 notes)


def make_diamond_push_up(c):
    return make_push_up(c, yaw=-29.0 if c.figure else -42.0, off=0.079 if c.figure else 0.05, pole=(0.8, 0.8, 0.3), back=0.10 * c.B.height / 1.8, diamond=True)


# ---------------------------------------------------------------------------------------------------------------------
# Forearm plank

def make_plank(c):
    P, B = c.P, c.B
    hand_frames(c)
    balls, PITCH = even_toes(c, B.hip.x * 1.1, 50.0 if c.figure else 62.0)
    st = {"eh": 0.045, "theta": 8.0, "wh": c.palm["l"][2] + 0.002}

    def body(rise):
        """rise: degrees the legs lift at the hips with a breath in; the shoulders stay over the elbows."""
        z = st["eh"] + B.upper * 0.995

        def f(theta):
            prone(c, theta, balls, PITCH)
            return shoulders(P).z - z
        if not rise:
            st["theta"] = p.bisect(f, -8.0, 40.0, iters=18)
            prone(c, st["theta"], balls, PITCH)
            return

        def g(lean):
            prone(c, st["theta"] + rise, balls, PITCH, lean=lean)
            return shoulders(P).z - z
        mid = 90.0 - st["theta"]
        prone(c, st["theta"] + rise, balls, PITCH, lean=p.bisect(g, mid - 1.0, mid + 8.0, iters=18))

    def arms(fixed):
        for side, sx in (("l", 1), ("r", -1)):
            sh = P.head(f"upperarm_{side}")
            e = fixed[side] if fixed else Vector((sh.x + sx * 0.01, sh.y, st["eh"]))
            wh = st["wh"]
            w = Vector((e.x - sx * 0.03, e.y - math.sqrt(B.fore ** 2 - (st["eh"] - wh) ** 2 - 0.03 ** 2), wh))
            p.aim_child(P, f"upperarm_{side}", f"lowerarm_{side}", e)
            p.aim_child(P, f"lowerarm_{side}", f"hand_{side}", w)
            flat_hand(c, side, yaw_out=-4.0)

    def at(rise, fixed=None):
        def go():
            body(rise)
            arms(fixed)
        return go

    # The elbow joint sits as high as the forearm is thick: lower the arm until the forearm lies on the floor.
    # The wrist end is the same: the heel of the hand rests on the floor, the palm arches a little over it.
    for _ in range(8):
        settle(c, at(0.0))
        pts, cats, kinds = points(c)
        fa = pts[cats == "forearm"]
        mid = P.head("lowerarm_l").y - B.fore / 2
        st["eh"] -= 0.7 * (float(fa[fa[:, 1] > mid, 2].min()) + 0.002)
        st["wh"] = max(c.palm["l"][2] - 0.001, st["wh"] - 0.7 * (float(fa[fa[:, 1] <= mid, 2].min()) + 0.002))
    if c.figure:     # the ball of the thumb is the lowest part of a figure's flat hand
        settle(c, at(0.0))
        pts, cats, kinds = points(c)
        st["wh"] += max(0.0, -0.003 - float(pts[cats == "hand", 2].min()))
    settle(c, at(0.0))
    fixed = {s: P.head(f"lowerarm_{s}").copy() for s in "lr"}
    theta0 = st["theta"]
    LEVEL = (2.4 if c.female else 1.6) if c.figure else 0.0    # the hips up a touch: they read as low (26 December 2026 notes)
    print("PLANK elbow height %.3f wrist %.3f theta %.1f" % (st["eh"], st["wh"], st["theta"]))

    def pose(u, f=None):
        st["theta"] = theta0
        at(LEVEL + 0.45 * u, fixed)()
        return {"hands": 1.0}

    make_mat(-(1.88 if c.figure else 1.6) * B.height / 1.8, 0.35, 0.62)
    return pose, None, 0.014


# ---------------------------------------------------------------------------------------------------------------------
# Forward lunge (bodyweight): step out, lower, push back to standing. The left leg leads.

def window(t, a, b):
    return smoother((t - a) / (b - a))


LUNGE_STEPS = [("step", 0.8, "step", 0.0), ("descent", 1.0, "eccentric", 1.0), ("bottom", 0.2, "hold", 1.0),
               ("ascent", 0.78, "concentric", 0.0), ("return", 0.77, "step", 0.0), ("stand", 0.45, "hold", 0.0)]


def make_forward_lunge(c):
    P, B = c.P, c.B
    fx = B.hip.x * 1.2
    # The bottom, from the form spec: front shin 29 degrees forward, front knee bent 122, trunk 6 degrees forward,
    # back heel raised 60 degrees, back thigh 10 degrees behind upright. The step length follows from the body.
    # Deeper with the longer legs (19 December 2026): at 108 and 18 the back knee stopped 11 to 13 cm off the floor
    # (check 1 to 10). Comfort 2015: front knee 117 +/- 6, ankle 25 +/- 4.
    KNEE, ANKLE, LEAN, PITCH, REAR_THIGH = 114.0, 21.0, 6.0, 60.0, 5.0
    a0 = Vector((fx, 0, c.ankle_z["l"]))
    r0 = Vector((-fx, 0, c.ankle_z["r"]))
    rear_ball = r0 + foot_offset(c, "r")
    L = {s: leg_len(P, s, 178.5) for s in "lr"}
    SWING = leg_len(P, "l", 150.0)  # the stepping leg keeps its knee bent in the air
    H0 = p.sagittal_hip(B, Vector((0, 0, c.ank_z)), 3.0, 1.5, 0.0)
    # Standing: both knees at least 3 degrees short of locked.
    H0.z = min(c.ankle_z[s] + math.sqrt(leg_len(P, s, 177.0) ** 2 - (fx - abs(P.rest[f"thigh_{s}"].translation.x)) ** 2 - H0.y ** 2)
               for s in "lr")
    rel = p.sagittal_hip(B, Vector((0, 0, 0)), KNEE, ANKLE, 0.0)  # hip joint from the front ankle at the bottom
    z2 = a0.z + rel.z
    off = foot_offset(c, "r", PITCH)
    knee_z = z2 - B.thigh * math.cos(D(REAR_THIGH))
    run = math.sqrt(max(B.shank ** 2 - (rear_ball.z - off.z - knee_z) ** 2, 0.01))
    y2 = rear_ball.y - off.y - run - B.thigh * math.sin(D(REAR_THIGH))
    a1 = Vector((fx, y2 - rel.y, a0.z))

    def rear_ankle(pitch):
        return rear_ball - foot_offset(c, "r", pitch)

    def solve(hc, front, pitch, lean, front_pitch=0.0, air=0.0):
        """air: 0 with the front foot on the floor, 1 in mid-step."""
        P.reset()
        p.trunk_pose(P, B, hc, lean, neck=-0.4 * lean, head=-0.2 * lean)
        hip_r, hip_l = P.head("thigh_r"), P.head("thigh_l")
        # The back heel lifts as far as the leg needs to reach.
        g = lambda q: (rear_ankle(q) - hip_r).length - L["r"]
        if g(pitch) > 0:
            q = next((x for x in range(int(pitch) + 1, 86) if g(x) <= 0), None)
            pitch = p.bisect(g, max(pitch, q - 1.0), q, iters=10) if q is not None else min(range(0, 86, 5), key=g)
        ra = toe_stance(c, "r", rear_ball, pitch)
        p.leg_ik(P, "r", ra, Vector((0, -1, -0.25)))
        # The swinging foot stays in reach of its hip.
        v = Vector(front) - hip_l
        far = lerp(L["l"], SWING, air)
        if v.length > far:
            front = hip_l + v * (far / v.length)
        p.leg_ik(P, "l", front, Vector((0, -1, 0.1)))
        r = p.rot_z(-ms.rest_yaw(P, "l")) @ P.rest["foot_l"].to_3x3()
        P.set("foot_l", p.rot_x(front_pitch) @ r, head=front)
        hang_arms(c)
        return pitch

    def reach_z(y, ankle, s):
        """The highest a hip joint can be at y and still reach this ankle."""
        d2 = (L["r"] if s == "r" else SWING) ** 2 - (y - ankle.y) ** 2 - (abs(ankle.x) - B.hip.x) ** 2
        return ankle.z + math.sqrt(d2) if d2 > 0 else 0.0

    frames = Timeline(LUNGE_STEPS).frames

    def path(f):
        t = (f % frames) / FPS
        s = window(t, 0.0, 0.8) - window(t, 2.78, 3.55)   # the front foot's travel
        h = window(t, 0.0, 1.3) - window(t, 2.43, 3.55)   # the hips' travel forward
        d = window(t, 0.2, 1.8) - window(t, 2.0, 3.38)    # depth
        y, z = lerp(H0.y, y2, h), lerp(H0.z, z2, d)
        rear = max(reach_z(y, rear_ankle(q), "r") for q in (0.0, 15.0, 30.0, 45.0, 60.0, 75.0)) - z
        front = reach_z(y, a1, "l") - z if s > 0.9999 else 9.0
        return s, h, d, y, z, min(rear, front)

    worst = min(path(f)[5] for f in range(frames))
    solve(Vector((0, y2, z2)), a1, PITCH, LEAN)
    print("LUNGE step %.2f m, bottom hip %.3f %.3f (standing %.3f), reach to spare %.1f cm" % (
        a0.y - a1.y, y2, z2, H0.z, worst * 100))

    def pose(u, f=0):
        s, h, d, y, z, spare = path(f)
        z += min(0.0, spare)  # never out of reach of a planted foot (none of the timing above needs it)
        moving = 0.0 < s < 1.0
        lift = 0.06 * math.sin(math.pi * s) ** 1.2 if moving else 0.0
        front = a0.lerp(a1, s) + Vector((0, 0, lift))
        pitch = solve(Vector((0, y, z)), front, PITCH * smoothstep(h, 0.15, 0.9), lerp(1.0, LEAN, max(h, d)),
                      front_pitch=-10.0 * math.sin(math.pi * s) if moving else 0.0,
                      air=smoothstep(s, 0.0, 0.12) * (1 - smoothstep(s, 0.88, 1.0)))
        return {"swing": s, "depth": d, "rear_pitch": pitch}

    def extra(info, pts, cats, kinds):
        k = B.rig.matrix_world @ B.rig.pose.bones["calf_r"].head
        near = (cats == "leg") & (pts[:, 0] < 0) & (np.linalg.norm(pts - np.array(k), axis=1) < 0.09)
        return {"rear_knee_cm": float(pts[near, 2].min()) * 100 if near.any() else 99.0}

    return pose, extra, 0.014


def hand_body_gap(pts, cats):
    """The least distance in metres from either hand to the legs or trunk (hands hanging by the sides)."""
    out = 9.0
    for sgn in (1, -1):
        h = pts[(cats == "hand") & (pts[:, 0] * sgn > 0)]
        if not len(h):
            continue
        lo, hi = h.min(0) - 0.05, h.max(0) + 0.05
        b = pts[np.isin(cats, ["leg", "trunk"]) & np.all((pts >= lo) & (pts <= hi), axis=1)]
        if len(b):
            d = np.sqrt(((h[::2, None, :] - b[None, ::2, :]) ** 2).sum(-1)).min()
            out = min(out, float(d))
    return out


def hang_arms(c, out=0.055, bend=0.975):
    """Arms hanging by the sides under gravity, hands relaxed."""
    P, B = c.P, c.B
    for side, sx in (("l", 1), ("r", -1)):
        sh = P.head(f"upperarm_{side}")
        w = sh + Vector((sx * out, -0.035, -c.reach * bend))
        p.arm_ik(P, side, w, Vector((sx * 0.3, 1, 0)))
        curl_fingers(P, side)


# ---------------------------------------------------------------------------------------------------------------------
# Dumbbell curl (standing, both arms, palms forward)

def make_dumbbell(name, r, female, head=None):
    head_r, head_l, handle = (0.050, 0.045, 0.125) if female else (0.058, 0.05, 0.135)
    if head:
        head_r, head_l = head
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    parts = [cyl(f"{name}_handle", r, handle + 0.02, (0, 0, 0), "X", "steel")]
    for sx in (1, -1):
        parts.append(cyl(f"{name}_head{sx}", head_r, head_l, (sx * (handle / 2 + head_l / 2), 0, 0), "X", "plate"))
    for o in parts:
        o.parent = root
    return root, handle / 2 + head_l


def dumbbell_gaps(M, pts, cats, r, head_r, head_l, half_len):
    """(hand to handle, body to the heads) in metres, for a dumbbell placed by matrix M with its handle along its x."""
    q = (pts - np.array(M.translation)) @ np.array(M.to_3x3())
    ax, rad = np.abs(q[:, 0]), np.hypot(q[:, 1], q[:, 2])
    hs = (cats == "hand") & (ax < 0.05)
    hand = float(rad[hs].min() - r) if hs.any() else 0.99
    other = cats != "hand"
    side = other & (ax > half_len - head_l) & (ax < half_len)
    end = other & (ax >= half_len) & (rad < head_r)
    gaps = [0.99]
    if side.any():
        gaps.append(float(rad[side].min() - head_r))
    if end.any():
        gaps.append(float(ax[end].min() - half_len))
    return hand, min(gaps)


def make_dumbbell_curl(c, neutral=False, alternate=False):
    """alternate: one arm at a time (coach review, 21 December 2026, page 35): u from 0 to 1 is the right arm curling
    while the left hangs, 0 to -1 the left arm while the right hangs."""
    P, B = c.P, c.B
    toe_out, half = 8.0, B.hip.x * 1.35
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    r = 0.015
    for s in "lr":
        c.props[f"db_{s}"], reach_in = make_dumbbell(f"db_{s}", r, c.female)
    go = p.grip_out(r)
    BOTTOM, TOP, FWD = 8.0, 138.0, 9.0
    if c.female:
        # Her arms could not reach the 8 degree bottom (the rig's bones are longer than B.upper and B.fore), so the
        # elbow sat locked and snapped to 8 degrees on the first frame of the curl: an 11 mm joint jump (full rebuild,
        # 22 December 2026). 11 degrees is within reach and keeps the measured bottom under 15 (the check).
        BOTTOM = 11.0
    st = {"grip_x": B.shoulder.x + 0.03, "top": TOP}
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)

    def body():
        P.reset()
        hc = p.sagittal_hip(B, al, 2.0, 2.5, toe_out)
        p.trunk_pose(P, B, hc, 0.0, neck=0.0)
        legs_standing(c, al, ar, toe_out)

    def arms(u):
        out = {}
        uu = u
        for side, sx in (("l", 1), ("r", -1)):
            if alternate:
                u = max(uu, 0.0) if side == "r" else max(-uu, 0.0)
            elif uu < 0:
                u = -uu
            flex = lerp(BOTTOM, st["top"], u)
            fwd = FWD * smoothstep(u, 0.35, 1.0)
            sh = P.head(f"upperarm_{side}")
            lat = (st["grip_x"] - abs(sh.x)) / c.reach
            du = p.rot_x(-fwd) @ Vector((sx * lat, 0, -math.sqrt(1 - lat * lat)))
            e = sh + du * B.upper
            df = p.rot_x(-flex) @ du
            w = e + df * B.fore
            hd = Vector((0, df.y, df.z)).normalized()
            pn = p.rot_x(-flex - fwd) @ Vector((0, -1, 0))
            g = w + (df if c.figure else hd) * p.GRIP_ALONG + pn * go   # a figure's hand follows the forearm's line
            wr = p.hand_on_bar(P, side, g, palm_hint=pn, elbow_pole=e - (sh + w) / 2, bar_r=r)
            m = Matrix.Translation(g)
            if neutral:
                # Hammer grip: the same hold, turned a quarter turn about the hand's own line so the palms face each
                # other and the handle points fore and aft.
                wr = P.head(f"hand_{side}")
                axis = P.matrix(f"hand_{side}").to_3x3().col[1]
                turn = Matrix.Translation(wr) @ Matrix.Rotation(sx * math.pi / 2, 4, axis) @ Matrix.Translation(-wr)
                P.pose[f"hand_{side}"] = turn @ P.matrix(f"hand_{side}")
                for n in list(P.pose):
                    if n.endswith(f"_{side}") and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                        P.pose[n] = turn @ P.pose[n]
                m = turn @ m
            out[side] = figure_handle(c, side, r, m) if neutral else m
        return out

    def gaps():
        pts, cats, kinds = points(c)
        return min(dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] for m in (g["l"], g["r"]))

    # The dumbbells hang just outside the thighs.
    body()
    g = arms(0.0)
    if neutral:
        # Handles fore and aft: the hands as near the body as leaves the heads 1.5 cm clear of the legs all the way
        # past them, and the curl as high as leaves them 1.5 cm clear of the shoulders and chest.
        st["grip_x"] = B.shoulder.x - 0.02
        for _ in range(40):
            tight = 1.0
            for u in (0.0, 0.07, 0.14, 0.21, 0.28, 0.35):
                body()
                g = arms(u)
                tight = min(tight, gaps())
            if tight >= 0.015:
                break
            st["grip_x"] += 0.005
        for _ in range(8):
            def top():
                body()
                return arms(1.0)
            g = settle(c, top)
            if gaps() >= 0.015:
                break
            st["top"] -= 3.0
        print("HAMMER wrist x %.3f (shoulder %.3f), top %.0f" % (st["grip_x"], B.shoulder.x, st["top"]))
    else:
        pts, cats, kinds = points(c)
        hz = P.head("hand_l").z
        legs = np.isin(cats, ["leg", "trunk"]) & (np.abs(pts[:, 2] - hz + 0.05) < 0.12)
        # The dumbbells' inner ends 0.6 cm outside the thighs: the arms then hang within 15 degrees of the trunk.
        st["grip_x"] = max(B.shoulder.x + 0.02, float(np.abs(pts[legs, 0]).max()) + reach_in + 0.006 - ((0.028 if c.female else 0.014) if c.figure else 0.0))
        print("CURL grip x %.3f (shoulder %.3f)" % (st["grip_x"], B.shoulder.x))
    # The hands close on the handles once and stay closed: the fingers as wrapped at the bottom, for every frame.
    body()
    arms(0.0)
    held = {n: P.matrix(f"hand_{n[-1]}").inverted() @ m for n, m in P.pose.items()
            if n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}

    def pose(u, f=None):
        body()
        g = arms(u)
        for n, m in held.items():
            P.pose[n] = P.matrix(f"hand_{n[-1]}") @ m
        gl, gr = g["l"].translation, g["r"].translation
        return {"bar": Vector((0, gl.y, gl.z)), "grip": [gl, gr], "props": {"db_l": g["l"], "db_r": g["r"]}}

    def extra(info, pts, cats, kinds):
        if neutral:
            both = [dumbbell_gaps(info["props"][f"db_{s}"], pts, cats, r, head_r, head_l, reach_in) for s in "lr"]
            pb, mw = B.rig.pose.bones, B.rig.matrix_world.to_3x3()
            palm = max(math.degrees((mw @ pb[f"hand_{s}"].matrix.to_3x3().col[2]).angle(Vector((-sx, 0, 0))))
                       for s, sx in (("l", 1), ("r", -1)))
            return {"hand_db_cm": min(h for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                    "palm_in_deg": palm}
        hand, body_gap = [], []
        for side, sx in (("l", 1), ("r", -1)):
            g = info["grip"][0 if side == "l" else 1]
            dyz = np.hypot(pts[:, 1] - g.y, pts[:, 2] - g.z)
            hs = (cats == "hand") & (pts[:, 0] * sx > 0) & (np.abs(pts[:, 0] - g.x) < 0.05)
            hand.append(float(dyz[hs].min() - r) * 100)
            ends = (np.abs(pts[:, 0] - g.x) > reach_in - 0.05) & (np.abs(pts[:, 0] - g.x) < reach_in) & (cats != "hand")
            body_gap.append(float(dyz[ends].min() - head_r) * 100 if ends.any() else 99.0)
        return {"hand_db_cm": min(hand), "db_body_cm": min(body_gap)}

    return pose, extra, r


def make_dumbbell_row(c):
    """Dumbbell bent-over row: a hip hinge held still with a dumbbell in each hand, palms facing each other. The arms
    hang straight under the shoulders; the elbows travel back close to the ribs until the upper arms are about 40
    degrees past the line of the trunk, and the dumbbells finish beside the lower ribs, forearms near plumb."""
    P, B = c.P, c.B
    toe_out, half = 8.0, B.hip.x * 1.3
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    r = 0.015
    for s in "lr":
        c.props[f"db_{s}"], reach_in = make_dumbbell(f"db_{s}", r, c.female)
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    go = p.grip_out(r)
    # The hinge: trunk 62 degrees from upright (72 closed the hip to 72, spec 80 to 135; the frame check wants 60 to
    # 80), knees soft, shins a little back so the hips sit behind the feet.
    LEAN, KNEE, ANKLE = 62.0, 30.0, -6.0
    # The top: upper arm ARM degrees from the line down the trunk, OUT degrees of that turned out from straight behind
    # the back (so the forearm clears the ribs), forearm TILT degrees forward of plumb, which is about square to the
    # trunk: with the forearm plumb the dumbbell ends beside the hip, not the ribs.
    ARM, OUT, TILT = (34.8, 11.0, 27.5) if c.figure and not c.female else (34.0, 15.0, 28.0)   # TILT 28 (was 13) brings the dumbbells back up to the ribs. ARM 33: inside the spec's 0 to 35 and the frame check's 30 to 45
    d = straight_reach(c, 174.0)
    upper = {s: (P.rest[f"lowerarm_{s}"].translation - P.rest[f"upperarm_{s}"].translation).length for s in "lr"}
    fore = {s: (P.rest[f"hand_{s}"].translation - P.rest[f"lowerarm_{s}"].translation).length for s in "lr"}
    st = {"x": B.shoulder.x - 0.02, "wide": 0.0, "arm": ARM, "drop": {"l": 0.0, "r": 0.0}}

    def body():
        P.reset()
        hc = p.sagittal_hip(B, al, KNEE, ANKLE, toe_out)
        p.trunk_pose(P, B, hc, LEAN, neck=-0.3 * LEAN, head=-0.1 * LEAN)
        legs_standing(c, al, ar, toe_out)

    def ends(side, sx):
        """The middle of the handle with the arm hanging straight, and at the top; and where the elbow is at the top."""
        sh = P.head(f"upperarm_{side}")
        dx = st["x"] - abs(sh.x)
        low = sh + Vector((sx * dx, go, -math.sqrt(d * d - dx * dx) - p.GRIP_ALONG - st["drop"][side]))
        hc, sc = (P.head("thigh_l") + P.head("thigh_r")) / 2, shoulders(P)
        down = (hc - sc).normalized()                       # along the trunk, towards the hips
        dorsal = Vector((0, -down.z, down.y)).normalized()  # square to the trunk, out through the back
        a, o = D(st["arm"]), D(OUT)
        elbow = sh + upper[side] * (math.cos(a) * down + math.sin(a) * (math.cos(o) * dorsal + math.sin(o) * Vector((sx, 0, 0))))
        wrist = elbow + fore[side] * Vector((0, -math.sin(D(TILT)), -math.cos(D(TILT))))
        high = wrist + Vector((sx * st["wide"], go, -p.GRIP_ALONG))
        return low, high, (elbow - sh).normalized()

    def arms(u):
        out = {}
        for side, sx in (("l", 1), ("r", -1)):
            low, high, pole = ends(side, sx)
            g = low.lerp(high, u)
            p.hand_on_bar(P, side, g, palm_hint=(0, 1, 0.2), elbow_pole=tuple(pole), bar_r=r)
            # Neutral grip, as the hammer curl: the same hold turned a quarter turn about the hand's own line, so the
            # palms face each other and the handle lies fore and aft. (The other way round from the curl: these palms
            # start facing back, the curl's facing forward.)
            wr = P.head(f"hand_{side}")
            axis = P.matrix(f"hand_{side}").to_3x3().col[1]
            turn = Matrix.Translation(wr) @ Matrix.Rotation(-sx * math.pi / 2, 4, axis) @ Matrix.Translation(-wr)
            P.pose[f"hand_{side}"] = turn @ P.matrix(f"hand_{side}")
            for n in list(P.pose):
                if n.endswith(f"_{side}") and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                    P.pose[n] = turn @ P.pose[n]
            out[side] = figure_handle(c, side, r, turn @ Matrix.Translation(g))
        return out

    def at(u):
        body()
        return arms(u)

    def gap(u):
        g = settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        return min(dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] for m in (g["l"], g["r"]))

    def arm_to_trunk(side):
        down = (P.head("thigh_l") + P.head("thigh_r")) / 2 - shoulders(P)
        return math.degrees((P.head(f"lowerarm_{side}") - P.head(f"upperarm_{side}")).angle(down))

    def fit_arm():
        # The shoulder rhythm moves the shoulder joints as the arms come up: ask for the angle that measures ARM.
        for _ in range(4):
            settle(c, lambda: at(1.0))
            st["arm"] += ARM - (arm_to_trunk("l") + arm_to_trunk("r")) / 2

    fit_arm()
    # The hands as near the body as leaves the dumbbells 2 cm clear of the legs and the trunk all the way up.
    for _ in range(40):
        if min(gap(u) for u in (0.0, 0.2, 0.4, 0.6, 0.8, 0.9, 1.0)) >= 0.02:
            break
        st["x"] += 0.005
        st["wide"] += 0.005
    fit_arm()
    # The bottom: each arm hangs 6 degrees short of straight. Not straighter: an arm asked to reach past its length
    # snaps straight in one frame (the first render did, and the flicker check caught it).
    for sd in "lr":
        def short(drop, sd=sd):
            st["drop"][sd] = drop
            settle(c, lambda: at(0.0))
            return 6.0 - elbow_flex(P, sd)
        st["drop"][sd] = p.bisect(short, -0.03, 0.03, iters=14)
    settle(c, lambda: at(1.0))
    print("DBROW top: upper arm %.1f, %.1f deg from the trunk, elbows %.0f, %.0f, elbow x %.3f (shoulder %.3f), wide %.3f, "
          "gap %.1f cm" % (arm_to_trunk("l"), arm_to_trunk("r"), elbow_flex(P, "l"), elbow_flex(P, "r"),
                           abs(P.head("lowerarm_l").x), abs(P.head("upperarm_l").x), st["wide"], gap(1.0) * 100))
    settle(c, lambda: at(0.0))
    print("DBROW bottom: wrist x %.3f, elbows %.1f, %.1f, shoulders %.1f cm in front of the ankles, gap %.1f cm" % (
        st["x"], elbow_flex(P, "l"), elbow_flex(P, "r"), -shoulders(P).y * 100, gap(0.0) * 100))
    at(0.0)
    held = {n: P.matrix(f"hand_{n[-1]}").inverted() @ m for n, m in P.pose.items()
            if n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}

    def pose(u, f=None):
        g = at(u)
        for n, m in held.items():
            P.pose[n] = P.matrix(f"hand_{n[-1]}") @ m
        gl, gr = g["l"].translation, g["r"].translation
        return {"bar": Vector((0, gl.y, gl.z)), "grip": [gl, gr], "props": {"db_l": g["l"], "db_r": g["r"]}}

    def extra(info, pts, cats, kinds):
        both = [dumbbell_gaps(info["props"][f"db_{s}"], pts, cats, r, head_r, head_l, reach_in) for s in "lr"]
        leg = np.isin(cats, ["leg", "foot"])
        legs = [dumbbell_gaps(info["props"][f"db_{s}"], pts[leg], cats[leg], r, head_r, head_l, reach_in)[1] for s in "lr"]
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        m3 = mw.to_3x3()
        palm = max(math.degrees((m3 @ pb[f"hand_{s}"].matrix.to_3x3().col[2]).angle(Vector((-sx, 0, 0))))
                   for s, sx in (("l", 1), ("r", -1)))
        hip = (mw @ pb["thigh_l"].head + mw @ pb["thigh_r"].head) / 2
        sho = (mw @ pb["upperarm_l"].head + mw @ pb["upperarm_r"].head) / 2
        mid = (info["props"]["db_l"].translation + info["props"]["db_r"].translation) / 2
        return {"hand_db_cm": min(h for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "db_leg_cm": min(legs) * 100, "db_along": (mid - hip).dot(sho - hip) / (sho - hip).length_squared,
                "palm_in_deg": palm}

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Dumbbell Romanian deadlift

def make_dumbbell_rdl(c):
    """Dumbbell Romanian deadlift, as NASM describes it: feet hip-width, a dumbbell in each hand at the sides, palms
    facing in. The hips go back and the trunk hinges with a flat back, knees soft, then the hips come forward to stand,
    just short of fully upright. As in the barbell clip the weights stay over the feet and go down beside the legs,
    on straight arms that slope back from the shoulders. The handles stop a little above mid-shin, or where the trunk
    reaches LEAN_MAX, whichever comes first."""
    P, B = c.P, c.B
    toe_out, half = 8.0, B.hip.x
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    r = 0.015
    for s in "lr":
        c.props[f"db_{s}"], reach_in = make_dumbbell(f"db_{s}", r, c.female)
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    go = p.grip_out(r)
    mid_y = p.midfoot_y(B, 0.0)
    # Standing: knees soft, trunk a few degrees short of upright. Bottom: the knees bend a little more as the hips go
    # back. The shins stay close to upright: tipping them back takes the hips further back, and the hip angle past the
    # 100 degrees the barbell spec allows.
    # Standing tall at the top (the house rule: knees and hips at least 170, trunk within 5 of vertical).
    # K0 9.5 and K1 20 (were 7 and 23): the knee changed 16 degrees through the lift (check: at most 12).
    K0, K1, A0, A1, L0, LEAN_MAX = 9.9 if c.figure and c.female else 9.5, (21.5 if c.female else 21.0) if c.figure else 20.0, 3.0, 1.8 if c.figure and c.female else 3.0, 2.5, (77.6 if c.female else 80.0) if c.figure else 78.0
    FWD = 0.056 if c.figure and c.female else 0.055   # at the bottom the handles' middles are this far in front of the midfoot
    REACH = 0.72  # the handles come down to this share of the shin, up from the ankle joint, if the trunk allows
    FLEX = 3.3 if c.figure and c.female else 6.0    # the arms hang this far short of straight (an arm asked to reach past its length snaps straight)
    d = straight_reach(c, 180.0 - FLEX)
    st = {"x": B.shoulder.x - 0.02, "lean": 70.0, "y0": None}

    def body(u):
        P.reset()
        lean = lerp(L0, st["lean"], u)
        hc = p.sagittal_hip(B, al, lerp(K0, K1, u), lerp(A0, A1, u), toe_out)
        p.trunk_pose(P, B, hc, lean, neck=(-0.225 if c.figure else -0.25) * lean, head=-0.1 * lean)
        if c.figure and c.female:      # her shoulder blades set down and back, as the check on her lean and reach asks
            depress_shoulders(P, 3.0 * u, back=2.0)
        legs_standing(c, al, ar, toe_out)

    def arms(u):
        """The trunk's lean leads and the hands follow: each handle is where the arm, FLEX short of straight, reaches
        down to from the shoulder joint, on a line that starts plumb under the shoulder and eases forward to FWD in
        front of the midfoot. (Leading with the handles' height does not work: from upright, the first centimetres
        down need 30 degrees of lean.)"""
        out = {}
        for side, sx in (("l", 1), ("r", -1)):
            sh = P.head(f"upperarm_{side}")
            dx = st["x"] - abs(sh.x)
            y0 = sh.y + go if st["y0"] is None else st["y0"]
            y = lerp(y0, mid_y - FWD, u)
            dy = y - go - sh.y
            z0 = sh.z - math.sqrt(max(d * d - dx * dx - dy * dy, 1e-6)) - p.GRIP_ALONG

            def hold(z, side=side, sx=sx, y=y):
                p.hand_on_bar(P, side, Vector((sx * st["x"], y, z)), palm_hint=(0, 1, 0.2), elbow_pole=(sx * 0.3, 1.0, 0.0),
                              bar_r=r)
                return elbow_flex(P, side) - FLEX

            # z0 is right for an arm that hangs plumb. On a sloping arm the hand sits a little differently on the handle:
            # the height that leaves the elbow exactly FLEX short of straight is found for each pose.
            z = p.bisect(hold, z0 - 0.05, z0 + 0.05, iters=12) if hold(z0 - 0.05) < 0 < hold(z0 + 0.05) else z0
            hold(z)
            g = Vector((sx * st["x"], y, z))
            # Neutral grip, as the dumbbell row: the hold turned a quarter turn about the hand's own line, so the palms
            # face each other and the handle lies fore and aft.
            wr = P.head(f"hand_{side}")
            axis = P.matrix(f"hand_{side}").to_3x3().col[1]
            turn = Matrix.Translation(wr) @ Matrix.Rotation(-sx * math.pi / 2, 4, axis) @ Matrix.Translation(-wr)
            P.pose[f"hand_{side}"] = turn @ P.matrix(f"hand_{side}")
            for n in list(P.pose):
                if n.endswith(f"_{side}") and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                    P.pose[n] = turn @ P.pose[n]
            out[side] = figure_handle(c, side, r, turn @ Matrix.Translation(g))
        return out

    def at(u):
        body(u)
        return arms(u)

    def handle_over_target(lean):
        st["lean"] = lean
        g = settle(c, lambda: at(1.0))
        ank, knee = P.head("foot_l"), P.head("calf_l")
        return g["l"].translation.z - (ank.z + REACH * (knee.z - ank.z))

    def fit():
        st["y0"] = None
        g = settle(c, lambda: at(0.0))
        st["y0"] = g["l"].translation.y
        if handle_over_target(LEAN_MAX) > 0:
            st["lean"] = LEAN_MAX
        else:
            st["lean"] = p.bisect(handle_over_target, 40.0, LEAN_MAX, iters=14)

    def gap(u):
        g = settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        return min(dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] for m in (g["l"], g["r"]))

    fit()
    # The hands as near the body as leaves the dumbbells 2 cm clear of the legs and the trunk all the way down.
    for _ in range(40):
        if min(gap(u) for u in (0.0, 0.15, 0.3, 0.5, 0.7, 0.85, 1.0)) >= (0.012 if c.figure and c.female else 0.02):
            break
        st["x"] += 0.005
    fit()
    print("DBRDL lean %.1f at the bottom, hands %.3f from the middle (shoulder joints %.3f), gap %.1f cm standing, %.1f cm at "
          "the bottom" % (st["lean"], st["x"], B.shoulder.x, gap(0.0) * 100, gap(1.0) * 100))
    at(0.0)
    held = {n: P.matrix(f"hand_{n[-1]}").inverted() @ m for n, m in P.pose.items()
            if n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}

    def pose(u, f=None):
        g = at(u)
        for n, m in held.items():
            P.pose[n] = P.matrix(f"hand_{n[-1]}") @ m
        gl, gr = g["l"].translation, g["r"].translation
        return {"bar": Vector((0, gl.y, gl.z)), "grip": [gl, gr], "props": {"db_l": g["l"], "db_r": g["r"]},
                "midfoot_y": mid_y}

    def extra(info, pts, cats, kinds):
        both = [dumbbell_gaps(info["props"][f"db_{s}"], pts, cats, r, head_r, head_l, reach_in) for s in "lr"]
        leg = np.isin(cats, ["leg", "foot"])
        legs = [dumbbell_gaps(info["props"][f"db_{s}"], pts[leg], cats[leg], r, head_r, head_l, reach_in)[1] for s in "lr"]
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        m3 = mw.to_3x3()
        palm = max(math.degrees((m3 @ pb[f"hand_{s}"].matrix.to_3x3().col[2]).angle(Vector((-sx, 0, 0))))
                   for s, sx in (("l", 1), ("r", -1)))
        knee = (mw @ pb["calf_l"].head).z
        ank = (mw @ pb["foot_l"].head).z
        hz = info["props"]["db_l"].translation.z
        return {"hand_db_cm": min(h for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "db_leg_cm": min(legs) * 100, "palm_in_deg": palm, "db_knee_cm": (hz - knee) * 100,
                "db_shin_share": (hz - ank) / (knee - ank)}

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Standing calf raise (machine)

def make_calf_raise(c):
    """Standing calf raise on a machine: the balls of the feet on the edge of a block, hip-width, the heels hanging
    free; the shoulders under two pads that ride up and down a column behind; the hands on the handles in front of the
    pads. Knees straight but not locked, body upright. The heels drop below the block (LOW), rise as far as the
    ankles go (HIGH), pause, and come down slowly. Kassiano 2023 trained the full range as 25 degrees either side of
    a right angle at the ankle; standing with straight knees, 20 below is taken as the stretch."""
    P, B = c.P, c.B
    k = B.height / 1.80
    half = B.hip.x
    HB = 0.10                   # the block's height
    EDGE = 0.015                # its edge is this far behind the ball joints, towards the heels
    LOW, HIGH, KNEE = -20.0, 25.0, 4.0
    PAD_R, PAD_L, HANDLE_R = 0.04, 0.20, 0.014
    balls = {s: Vector((sx * half, 0.0, HB + c.ball_z[s])) for s, sx in (("l", 1), ("r", -1))}
    box("block", (half * 2 + 0.34, 0.30, HB), (0, EDGE - 0.15, HB / 2), "frame")
    st = {"yoke": None, "grip": None}

    def body(u):
        pitch = lerp(LOW, HIGH, u)
        P.reset()
        ank = {s: balls[s] - foot_offset(c, s, pitch) for s in "lr"}
        az, ay = (ank["l"].z + ank["r"].z) / 2, (ank["l"].y + ank["r"].y) / 2
        up = min(leg_len(P, s, 180.0 - KNEE) for s in "lr")
        p.trunk_pose(P, B, Vector((0, ay, az + up)), 0.0, neck=0.0)
        for s in "lr":
            a = toe_stance(c, s, balls[s], pitch)
            p.leg_ik(P, s, a, None, track=0.0)
        return pitch

    def carry():
        """Where the yoke is: it rides with the shoulder joints."""
        sh = shoulders(P)
        return Vector((0, sh.y, sh.z))

    def arms():
        org = carry()
        for side, sx in (("l", 1), ("r", -1)):
            g = org + Vector((sx * st["grip"].x, st["grip"].y, st["grip"].z))
            p.hand_on_bar(P, side, g, palm_hint=(0, -1, 0.3), elbow_pole=(sx * 0.35, -0.2, -1.0), bar_r=HANDLE_R)

    def at(u):
        pitch = body(u)
        if st["grip"] is not None:
            arms()
        return pitch

    # The kit, built round the body at the middle of the movement. Each pad lies fore and aft on the top of the
    # shoulder, between the neck and the shoulder joint.
    settle(c, lambda: at(0.5))
    pts, cats, kinds = points(c)
    org = carry()
    sh_x = abs(P.head("upperarm_l").x)
    px = sh_x * 0.62
    on = (cats == "trunk") & (np.abs(np.abs(pts[:, 0]) - px) < 0.02) & (np.abs(pts[:, 1] - org.y) < 0.05)
    pad_z = float(pts[on, 2].max()) + PAD_R + 0.001 - org.z   # the pad's axis, above the shoulder joints
    # The shoulder slopes under a round pad, and with the hands up on the handles the shoulders sit higher than with
    # the arms hanging: with the arms in place, lift the pads until their whole length is 2 mm clear on both sides.
    hy = -(PAD_L / 2 + 0.07)
    for _ in range(5):
        st["grip"] = Vector((px + (0.03 if c.figure and not c.female else 0.045), hy, pad_z - 0.06))
        settle(c, lambda: at(0.5))
        pts, cats, kinds = points(c)
        org = carry()
        under = (cats == "trunk") & (np.abs(pts[:, 1] - org.y) < PAD_L / 2)
        gap = min(float((np.hypot(pts[under, 0] - sx * px, pts[under, 2] - (org.z + pad_z)) - PAD_R).min()) for sx in (1, -1))
        pad_z += 0.002 - gap
    hz = pad_z - 0.06
    beam_y, col_y = 0.34 * k, 0.44 * k
    root = bpy.data.objects.new("yoke", None)
    bpy.context.scene.collection.objects.link(root)
    parts = []
    for sx in (1, -1):
        parts.append(cyl(f"pad{sx}", PAD_R, PAD_L, (sx * px, 0.0, pad_z), "Y", "pad"))
        parts.append(box(f"pad_arm{sx}", (0.03, beam_y - 0.08, 0.04), (sx * px, (beam_y + 0.08) / 2, pad_z + 0.01), "frame"))
        # A handle in front of each pad, on a strut from the pad's front end.
        parts.append(box(f"strut{sx}", (0.022, 0.09, 0.022), (sx * (px + 0.02), -(PAD_L / 2 + 0.03), pad_z - 0.03), "frame"))
        parts.append(cyl(f"handle{sx}", HANDLE_R, 0.15, (sx * (px + 0.045), hy, hz), "X", "steel"))
    parts.append(box("yoke_beam", (px * 2 + 0.08, 0.05, 0.05), (0, beam_y, pad_z + 0.01), "frame"))
    parts.append(box("yoke_stem", (0.05, col_y - beam_y, 0.05), (0, (beam_y + col_y) / 2, pad_z + 0.01), "frame"))
    parts.append(box("carriage", (0.16, 0.14, 0.18), (0, col_y, pad_z + 0.01), "frame"))
    for o in parts:
        o.parent = root
    c.props["yoke"] = root
    st["grip"] = Vector((px + (0.03 if c.figure and not c.female else 0.045), hy, hz))
    top_z = org.z + pad_z + 0.45
    box("column", (0.09, 0.09, top_z), (0, org.y + col_y, top_z / 2), "frame")
    box("base", (0.09, org.y + col_y + 0.30, 0.04), (0, (org.y + col_y - 0.30) / 2, 0.02), "frame")
    box("base_foot", (0.50, 0.07, 0.04), (0, org.y + col_y, 0.02), "frame")
    settle(c, lambda: at(0.5))
    print("CALF block %.2f m, heels %.0f to %.0f degrees, pads %.3f from the middle, %.3f above the shoulder joints" % (
        HB, LOW, HIGH, px, pad_z))

    def pose(u, f=None):
        at(u)
        return {"props": {"yoke": Matrix.Translation(carry())}}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        org = info["props"]["yoke"].translation
        tr = cats == "trunk"
        gaps = []
        for sx in (1, -1):
            sel = tr & (np.abs(pts[:, 1] - org.y) < PAD_L / 2)
            gaps.append(float((np.hypot(pts[sel, 0] - sx * px, pts[sel, 2] - (org.z + pad_z)) - PAD_R).min()))
        hd = cats == "hand"
        hands = []
        for sx in (1, -1):
            sel = hd & (np.abs(pts[:, 0] - sx * st["grip"].x) < 0.06) & (pts[:, 0] * sx > 0)
            hands.append(float((np.hypot(pts[sel, 1] - (org.y + st["grip"].y), pts[sel, 2] - (org.z + st["grip"].z)) - HANDLE_R).min()))
        ankle = []
        for s in "lr":
            a, b, kn = mw @ pb[f"foot_{s}"].head, mw @ pb[f"ball_{s}"].head, mw @ pb[f"calf_{s}"].head
            rest = P.rest[f"ball_{s}"].translation - P.rest[f"foot_{s}"].translation
            now = b - a
            foot = math.degrees(math.atan2(rest.z, -rest.y) - math.atan2(now.z, -now.y))   # heel up is positive
            shin = math.degrees(math.atan2(-(kn.y - a.y), kn.z - a.z))                     # knee forward is positive
            ankle.append(foot + shin)
        feet = np.isin(cats, ["foot"])
        return {"pad_gap_cm": min(gaps) * 100, "hand_handle_cm": min(hands) * 100, "ankle_l_deg": ankle[0],
                "ankle_r_deg": ankle[1], "sole_block_cm": (float(pts[feet, 2].min()) - 0.0) * 100,
                "toe_block_cm": (float(pts[feet & (pts[:, 1] < -0.02), 2].min()) - HB) * 100}

    return pose, extra, HANDLE_R


# ---------------------------------------------------------------------------------------------------------------------
# Barbell hip thrust

def make_bench_across(y0, y1, top, length=1.2, thick=0.08):
    yc, w = (y0 + y1) / 2, y1 - y0
    box("bench_pad", (length, w, thick), (0, yc, top - thick / 2), "pad")
    box("bench_beam", (length - 0.16, 0.06, 0.05), (0, yc, top - thick - 0.025), "frame")
    for i, x in enumerate((-length / 2 + 0.14, length / 2 - 0.14)):
        box(f"bench_post{i}", (0.06, 0.06, top - thick - 0.03), (x, yc, (top - thick - 0.03) / 2 + 0.03), "frame")
        box(f"bench_foot{i}", (0.07, 0.46, 0.03), (x, yc, 0.015), "frame")


def make_hip_thrust(c):
    P, B = c.P, c.B
    bar = p.Barbell(c.female)
    H = 0.40 * B.height / 1.8 + 0.02
    PAD_R = 0.042
    toe_out, half = 10.0, B.hip.x * 2.0
    # TUCK 12 at the top (was 6): the head read as dropped back (21 December review, page 37: chin slightly tucked).
    BOTTOM, SHIN, TUCK = -48.0, -1.0, 28.0 if c.figure else 12.0
    NOD = 0.6 if c.figure else 0.3      # how much more the head tucks on the neck (27 December 2026: a tuck you can see)
    # Shins 1 degree short of upright: knee inside angle at least 60 at the bottom (spec); head and neck stay in line with the spine (Contreras et al. 2011)
    EDGE_Y = 0.0
    grip_x = B.hip.x + 0.24
    # Where the back meets the bench: just under the shoulder blades, in the upper trunk's frame.
    back = p.mesh_world(B.body)
    zc = B.shoulder.z - ((0.14 if c.female else 0.128) if c.figure else 0.15) * B.height / 1.8
    band = back[(np.abs(back[:, 0]) < 0.10) & (np.abs(back[:, 2] - zc) < 0.02)]
    c_local = P.rest["spine_03"].inverted() @ Vector((0, float(band[:, 1].max()), zc))
    kz = c.ank_z + B.shank * math.cos(D(SHIN))  # knee height with the shins upright
    st = {"ay": 0.0, "top": -90.0}

    LEVEL = {"spine_share": (-0.05, -0.05, 0.0)} if c.figure and c.female else {}      # her lower back read as hollow at the top

    def trunk(lean, tuck, shift=Vector((0, 0, 0))):
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, 0)), lean, neck=tuck, **LEVEL)
        cw = P.matrix("spine_03") @ c_local
        P.reset()
        p.trunk_pose(P, B, Vector((0, EDGE_Y + 0.025, H + 0.003)) + shift - cw, lean, neck=tuck, head=tuck * NOD, **LEVEL)

    def pad_gap(pts, cats, kinds):
        """From the side: how far the upper back is from the bench pad (m, negative is inside it), and the way
        out (or in) for the point that is deepest (or nearest)."""
        m = np.isin(kinds, ["body", "top"]) & (cats == "trunk") & (pts[:, 1] > EDGE_Y - 0.06)
        y, z = pts[m, 1], pts[m, 2]
        y0, y1, z0, z1 = EDGE_Y, EDGE_Y + 0.30, H - 0.08, H
        oy = np.where(y < y0, y0 - y, np.where(y > y1, y1 - y, 0.0))
        oz = np.where(z < z0, z0 - z, np.where(z > z1, z1 - z, 0.0))
        out = np.hypot(oy, oz)
        front, top = y - y0, z1 - z
        sd = np.where(out > 0, out, -np.minimum(front, top))
        i = int(np.argmin(sd))
        if out[i] > 0:
            return float(sd[i]), Vector((0, float(oy[i]), float(oz[i])))
        return float(sd[i]), (Vector((0, -float(front[i]), 0)) if front[i] < top[i] else Vector((0, 0, float(top[i]))))

    def run_of(hip):
        return math.sqrt(max(B.thigh ** 2 - (kz - hip.z) ** 2 - (half - hip.x) ** 2, 0.01))

    def legs():
        for side, sx in (("l", 1), ("r", -1)):
            ank = Vector((sx * half, st["ay"], c.ank_z))
            p.leg_ik(P, side, ank, None, track=toe_out)
            p.place_foot(P, B, side, ank, toe_out)

    def arms(b):
        bar_hands(c, b, grip_x, 0.0, bar.r, (0, 0.2, -1), (1, 0.5, 0.4))

    # Top: shoulders, hips and knees in one line (the hips 2 degrees short of locked), shins upright.
    ms.RHYTHM["l"] = ms.RHYTHM["r"] = None

    N = 24
    shifts = [Vector((0, 0, 0)) for _ in range(N + 1)]

    def line(lean):
        trunk(lean, TUCK, shifts[0])
        hip = P.head("thigh_l")
        st["ay"] = hip.y - run_of(hip) + B.shank * math.sin(D(SHIN))
        legs()
        worst = -99.0
        for s in "lr":
            hip, knee, sh = P.head(f"thigh_{s}"), P.head(f"calf_{s}"), P.head(f"upperarm_{s}")
            worst = max(worst, R2D(math.atan2(knee.z - hip.z, hip.y - knee.y)) - R2D(math.atan2(hip.z - sh.z, sh.y - hip.y)))
        return worst - 2.0

    def body(u):
        x = max(0.0, min(1.0, u)) * N
        i = min(int(x), N - 1)
        trunk(lerp(st["top"], BOTTOM, u), lerp(TUCK, 16.0 if c.figure else 6.0, u), shifts[i].lerp(shifts[i + 1], x - i))
        legs()

    # The upper back stays on the pad as the trunk turns over its edge: 2 mm into it, at steps through the movement
    # (at 4 mm her shirt stood just over a centimetre inside the pad at the top).
    # The top position is found again with the body where the pad puts it.
    for rnd in range(3):
        st["top"] = p.bisect(line, -108.0, -75.0, iters=16)
        line(st["top"])
        if rnd == 2:
            break
        raw = [Vector(v) for v in shifts]
        for i in range(N + 1):
            for _ in range(4):
                shifts[i] = raw[i]
                body(i / N)
                sd, way = pad_gap(*points(c))
                raw[i] = raw[i] + way * ((abs(sd) + (0.002 if sd > 0 else -0.002)) / max(way.length, 1e-6))
            shifts[i] = raw[i]
        for _ in range(2):
            shifts = [(shifts[max(i - 1, 0)] + shifts[i] * 2 + shifts[min(i + 1, N)]) / 4 for i in range(N + 1)]
    # The padded bar lies in the crease of the hips: found from the body in the same steps.
    tab = []
    for i in range(N + 1):
        body(i / N)
        pts, cats, kinds = points(c)
        hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
        soft = np.isin(kinds, ["body", "top", "shorts"]) & np.isin(cats, ["trunk", "leg"]) & (np.abs(pts[:, 0]) < 0.2)
        q = pts[soft]
        t_ = shoulders(P) - hc
        k_ = (P.head("calf_l") + P.head("calf_r")) / 2 - hc
        front = P.matrix("pelvis").to_3x3() @ P.rest["pelvis"].to_3x3().inverted() @ Vector((0, -1, 0))
        e = Vector((0, t_.y, t_.z)).normalized() + Vector((0, k_.y, k_.z)).normalized() + front * 0.6
        e = Vector((0, e.y, e.z)).normalized()
        rho = 0.32
        while rho > 0.03:
            n = rho - 0.002
            if float(np.hypot(q[:, 1] - (hc.y + e.y * n), q[:, 2] - (hc.z + e.z * n)).min()) < PAD_R - 0.004:
                break
            rho = n
        tab.append(P.matrix("pelvis").inverted() @ (hc + e * rho))
    for _ in range(2):
        tab = [(tab[max(i - 1, 0)] + tab[i] * 2 + tab[min(i + 1, N)]) / 4 for i in range(N + 1)]

    def bar_at(u):
        x = max(0.0, min(1.0, u)) * N
        i = min(int(x), N - 1)
        b = P.matrix("pelvis") @ tab[i].lerp(tab[i + 1], x - i)
        b.x = 0.0
        return b

    body(0.0)
    b0 = bar_at(0.0)
    print("THRUST bench %.2f top lean %.1f feet y %.3f bar over hips %.3f" % (H, st["top"], st["ay"], b0.z - P.head("thigh_l").z))

    # Hair on the bench: at the top her ponytail hung 4 cm into the pad. A shape key lifts it onto the pad at the top,
    # and each frame takes the share of it that frame needs.
    def hair_depth(u):
        body(u)
        arms(bar_at(u))
        pts, cats, kinds = points(c)
        on = (cats == "head") & (pts[:, 1] > EDGE_Y) & (pts[:, 1] < EDGE_Y + 0.30)
        return max(0.0, H + 0.002 - float(pts[on, 2].min())) if on.any() else 0.0

    hair = [hair_depth(i / 10) for i in range(11)]
    if max(hair) > 0.003:
        deep = max(range(11), key=lambda i: hair[i])
        body(deep / 10)
        arms(bar_at(deep / 10))
        moved = flatten_onto(c, H + 0.002)
        set_shape(c, "on_pad", 0.0)
        print("THRUST hair: %d points lifted onto the pad, %.1f cm at its deepest (u %.1f), %.1f cm at the bottom" % (
            moved, hair[deep] * 100, deep / 10, hair[0] * 100))
        hair = [min(1.0, h / hair[deep]) for h in hair]

    def pose(u, f=None):
        body(u)
        b = bar_at(u)
        arms(b)
        x = max(0.0, min(1.0, u)) * 10
        i = min(int(x), 9)
        return {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))],
                "props": {"barbell": Matrix.Translation(b)}, "bench_top": H,
                "shapes": {"on_pad": lerp(hair[i], hair[i + 1], x - i)}}

    def extra(info, pts, cats, kinds):
        b = info["bar"]
        soft = np.isin(kinds, ["body", "top", "shorts"]) & np.isin(cats, ["trunk", "leg"]) & (np.abs(pts[:, 0]) < 0.2)
        gap = float(np.hypot(pts[soft, 1] - b.y, pts[soft, 2] - b.z).min() - PAD_R) * 100
        return {"bench_back_cm": pad_gap(pts, cats, kinds)[0] * 100, "pad_body_cm": gap}

    make_bench_across(EDGE_Y, EDGE_Y + 0.30, H)
    # Smaller, thinner plates and a three-quarter camera: the padded bar in the hip crease and the hands show.
    root = slim_barbell(bar, r=0.115 if c.figure else 0.15)
    pad = cyl("barpad", PAD_R, 0.42, (0, 0, 0), "X", "pad")
    pad.parent = root
    c.props["barbell"] = root
    return pose, extra, bar.r


# ---------------------------------------------------------------------------------------------------------------------
# Lat pulldown (seated, wide overhand grip, to the collarbones)

def make_lat_pulldown(c):
    P, B = c.P, c.B
    r = 0.014
    toe_out, half = 6.0, B.hip.x * 1.7
    go = p.grip_out(r)
    hip_z = c.ank_z + B.shank + 0.01
    # Round 6 (longer arms): the elbows stop at 130 degrees of bend (inside 50) at the bottom, and at the top the
    # bar is over the shoulder joints, not 5 cm in front (shoulder 155+).
    # ELBOW 138 (was 130): "bottom elbow about 40 to 100" inside (coach review, 21 December 2026, page 22), so the bar
    # can come down to the upper chest.
    UP, DOWN, FOREARM, ELBOW, DEPRESS = -4.0, -14.0, 23.0, 138.0, 7.0   # DOWN -18 changed nothing (bar 1.5 under the chin on the woman)
    # Her elbows may bend 2 degrees further, to 40 inside, the coach's limit (21 December 2026, second pass: a 2.0 grip
    # tripped the grip check).
    ELBOW = (139.6 if c.figure else 140.0) if c.female else ELBOW
    # Her bar stopped at chin height: her shoulders go further down and her chin lifts a little as the bar comes in, so it
    # finishes clearly below the chin (third-pass review, 22 December 2026, page 10).
    DEPRESS, CHIN_UP = (12.0, 6.0 if c.figure else 12.0) if c.female else (DEPRESS, 0.0)
    UNDER_CHIN = 0.06
    if c.figure:      # to the upper chest, leaning back a little with the chest up (Yusuf, December 2026)
        UP, DOWN, DEPRESS, CHIN_UP, UNDER_CHIN = -12.0, -24.5, 25.0, 4.0, 0.16
    CHEST = 0.12 if c.figure else 0.0      # the breastbone lifts to the bar: extension of the upper back
    d = straight_reach(c, 166.0)
    face = rigid_points(c, ["head", "neck_01"], kinds=("body", "hair"))
    st = {"tilt": 0.0, "grip_x": B.shoulder.x * 1.6}

    def body(u):
        P.reset()
        lean = lerp(UP, DOWN, smoothstep(u, 0.0, 1.0))
        up = CHEST * smoothstep(u, 0.0, 0.9)
        p.trunk_pose(P, B, Vector((0, 0, hip_z)), lean, neck=-CHIN_UP * smoothstep(u, 0.0, 0.8), spine_share=(0.0, up, up))  # head in line with the spine
        # Shoulders down and back as the bar comes down: the pull starts from the shoulder blades.
        depress_shoulders(P, DEPRESS * smoothstep(u, 0.0, 0.7))
        hip = P.head("thigh_l")
        ay = hip.y - math.sqrt(max(B.thigh ** 2 - (hip.z - c.ank_z - B.shank) ** 2 - (half - hip.x) ** 2, 0.01))
        for side, sx in (("l", 1), ("r", -1)):
            ank = Vector((sx * half, ay, c.ank_z))
            p.leg_ik(P, side, ank, None, track=toe_out)
            p.place_foot(P, B, side, ank, toe_out)
        return ay

    def arms(b, u):
        # Elbows out to the sides while the arms are long, then as low as the grip allows, which is what keeps the
        # forearms upright under the bar.
        k = smoothstep(u, 0.3, 1.0)
        bar_hands(c, b, st["grip_x"], st["tilt"], r, (0, -1, 0), (lerp(0.7, 0.12, k), 0.0, -1))

    # Bottom: as low as keeps the forearms close to upright under the bar and the elbows short of fully bent, with the
    # bar just clear of the chest (or of the face, if it cannot get under the chin).
    body(1.0)
    sz = shoulders(P).z
    chin_z = (P.matrix("head") @ B.chin_local).z
    pts, cats, kinds = points(c)
    strip = (np.abs(pts[:, 0]) < B.shoulder.x * 1.6 - 0.07) & np.isin(kinds, ["body", "top", "hair"]) & np.isin(cats, ["trunk", "head"])
    ZS = [sz - 0.06 + 0.01 * i for i in range(40)]
    clear = []
    for z in ZS:
        band = strip & (np.abs(pts[:, 2] - z) < r + 0.012)
        clear.append(float(pts[band, 1].min()) - r - (0.004 if c.figure and not c.female else 0.010) if band.any() else None)
    clear = [v if v is not None else min(w for w in clear if w is not None) for v in clear]

    def low_at(z, away=0.0):
        x = max(0.0, min(len(ZS) - 1.001, (z - ZS[0]) / 0.01))
        i = int(x)
        return Vector((0, lerp(clear[i], clear[i + 1], x - i) - away, z))

    def strain(z, away):
        def go():
            body(1.0)
            arms(low_at(z, away), 1.0)
        settle(c, go)
        tilt = max(R2D((P.head(f"hand_{s}") - P.head(f"lowerarm_{s}")).angle(Vector((0, 0, 1)))) for s in "lr")
        return max(tilt - FOREARM, max(elbow_flex(P, s) for s in "lr") - ELBOW)

    def lowest(away):
        """The lowest the bar comes at this grip and distance from the chest, or None if it cannot be held at all."""
        z = sz + 0.30
        if strain(z, away) > 0:
            return None
        while z > sz - 0.05 and strain(z - 0.015, away) <= 0:
            z -= 0.015
        if c.figure:      # nearer the shoulders' own height the arms open out again: look below the first stop too
            for k in range(1, 13):
                if z - k * 0.01 < sz + 0.03:
                    break
                s_ = strain(z - k * 0.01, away)
                if os.environ.get("LIB_DEBUG"):
                    print("PULLDOWN below %.3f away %.3f strain %.1f" % (z - k * 0.01 - sz, away, s_))
                if s_ <= 0:
                    return z - k * 0.01
        lo, hi = z - 0.015, z
        for _ in range(7):
            mid = (lo + hi) / 2
            lo, hi = (lo, mid) if strain(mid, away) <= 0 else (mid, hi)
        return hi

    # Grip: a little wider than the shoulders, and as much wider as it takes for the bar to finish under the chin
    # (these bodies' upper arms are short for their forearms, so a narrow grip stops the bar at the face). The bar
    # stays close to the chest if it can.
    best = None
    for away in (0.0, 0.01, 0.02, 0.028) if c.figure else (0.0, 0.01, 0.02, 0.025):
        for mult in (1.6, 1.7, 1.8, 1.88 if c.figure else 1.9):
            st["grip_x"] = B.shoulder.x * mult
            z = lowest(away)
            if os.environ.get("LIB_DEBUG"):
                print("PULLDOWN try grip %.1f away %.2f: %s" % (mult, away, "no" if z is None else "%.1f cm under the chin" % ((chin_z - z) * 100)))
            if z is not None and (best is None or chin_z - z > best[0] + 0.004):
                best = (chin_z - z, mult, away, z)
            if best and best[0] >= UNDER_CHIN:
                break
        if best and best[0] >= UNDER_CHIN:
            break
    under, mult, away, z = best
    st["grip_x"] = grip_x = B.shoulder.x * mult
    low = low_at(z, away)
    print("PULLDOWN grip %.1f x the shoulder joints (%.2f m), bar %.1f cm under the chin, %.1f cm off the chest" % (
        mult, 2 * grip_x, under * 100, (away + 0.010) * 100))

    def at_top(z=None, tilt=None):
        if tilt is not None:
            st["tilt"] = tilt
        body(0.0)
        sh = shoulders(P)
        dx = grip_x - P.head("upperarm_l").x
        y = sh.y - (0.05 if c.figure else 0.0)     # arms reach a little forward, to the cable
        b = Vector((0, y, sh.z + math.sqrt(d * d - dx * dx - (y + go - sh.y) ** 2) + p.GRIP_ALONG))
        if z is not None:
            b.z = z
        arms(b, 0.0)
        return b

    # Top: arms long, 12 degrees short of straight.
    top = settle(c, at_top)
    zt, st["tilt"] = lockout(c, at_top, top.z - 0.07, top.z + 0.02, 12.0)
    top = settle(c, lambda: at_top(zt))

    def at_low(z):
        body(1.0)
        arms(Vector((0, low.y, z)), 1.0)

    # Seat and thigh pads from the seated body.
    ay = body(0.5)
    pts, cats, kinds = points(c)
    hipy = P.head("thigh_l").y
    under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
    seat = float(pts[under, 2].min()) + 0.006
    pad_y = ay + 0.17
    over = (np.abs(np.abs(pts[:, 0]) - half * 0.8) < 0.08) & (np.abs(pts[:, 1] - pad_y) < 0.04) & (cats == "leg")
    pad_z = float(pts[over, 2].max()) + 0.045
    if c.figure:     # the round pad laid on the thigh itself, pressed in 4 mm: on his thigh's slope it hung clear
        dy = pts[:, 1] - pad_y
        on = (np.abs(np.abs(pts[:, 0]) - half * 0.8) < 0.10) & (np.abs(dy) < 0.044) & (cats == "leg")
        pad_z = float((pts[on, 2] + np.sqrt(0.045 ** 2 - dy[on] ** 2)).max()) - 0.004
    settle(c, lambda: at_low(low.z))
    print("PULLDOWN top %.3f %.3f low %.3f %.3f (shoulders %.3f, chin %.3f, elbows %.0f) seat %.3f tilt %.4f" % (
        top.y, top.z, low.y, low.z, shoulders(P).z, (P.matrix("head") @ B.chin_local).z, elbow_flex(P, "l"), seat, st["tilt"]))

    # The bar's line, kept clear of the face and hair on the way. Tabulated over u, then smoothed.
    N = 60
    ys = []
    for i in range(N + 1):
        u = i / N
        body(u)
        b = top.lerp(low, u)
        f = face()
        near = f[np.abs(f[:, 2] - b.z) < r + 0.02]
        ys.append(b.y if not len(near) else min(b.y, float(near[:, 1].min()) - r - (0.035 if c.figure else 0.02)))
    for _ in range(2):
        ys = [min(ys[i], sum(ys[max(0, min(N, k))] for k in range(i - 2, i + 3)) / 5) for i in range(N + 1)]

    def table(vals, u):
        x = max(0.0, min(1.0, u)) * N
        i = min(int(x), N - 1)
        return lerp(vals[i], vals[i + 1], x - i)

    pulley = Vector((0, top.y, top.z + 0.42))
    if c.figure:     # the seat sits just behind the cable: it hangs upright at the bottom, never leaning away from the lifter
        pulley = Vector((0, low.y - 0.03, top.z + 0.90))

    def pose(u, f=None):
        body(u)
        b = Vector((0, table(ys, u), lerp(top.z, low.z, u)))
        arms(b, u)
        v = pulley - b
        rot = Vector((0, 0, 1)).rotation_difference(v.normalized()).to_matrix().to_4x4()
        cable = Matrix.Translation((b + pulley) / 2) @ rot @ Matrix.Diagonal((1, 1, v.length, 1))
        return {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))],
                "props": {"latbar": bar_matrix(b, grip_x, st["tilt"]), "cable": cable}, "seat_top": seat, "tilt": st["tilt"]}

    def extra(info, pts, cats, kinds):
        b = info["bar"]
        hd = (cats == "head") & (np.abs(pts[:, 0]) < grip_x - 0.07)
        gap = float(np.hypot(pts[hd, 1] - b.y, pts[hd, 2] - b.z).min() - r) * 100
        under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
        return {"bar_head_cm": gap, "seat_cm": (float(pts[under, 2].min()) - seat) * 100}

    # The machine: seat, thigh pads, an upright in front and a beam over the top to the pulley.
    box("seat_pad", (0.36, 0.36, 0.06), (0, hipy - 0.04, seat - 0.03), "pad")
    box("seat_post", (0.07, 0.07, seat - 0.06), (0, hipy - 0.04, (seat - 0.06) / 2), "frame")
    for sx in (1, -1):
        cyl(f"thigh_pad{sx}", 0.045, 0.20, (sx * half * 0.8, pad_y, pad_z), "X", "pad")
    cyl("pad_bar", 0.015, half * 1.6, (0, pad_y, pad_z), "X", "steel")
    post_y = ay - 0.42
    # The thigh pads hang on an arm from the upright, over the knees. (They stood on a post between the knees at
    # first, and his thighs were 1.5 cm into it.)
    box("pad_arm", (0.05, pad_y - post_y, 0.04), (0, (pad_y + post_y) / 2, pad_z + 0.035), "frame")
    box("machine_post", (0.09, 0.09, pulley.z + 0.10), (0, post_y, (pulley.z + 0.10) / 2), "frame")
    box("machine_beam", (0.08, pulley.y - post_y + 0.12, 0.08), (0, (pulley.y + post_y) / 2, pulley.z + 0.08), "frame")
    # A spine between the feet with a cross foot at each end. (The first base was a plate 50 cm wide, and the feet
    # stood 3 cm inside it.)
    box("machine_base", (0.10, hipy - post_y + 0.3, 0.03), (0, (hipy + post_y) / 2, 0.015), "frame")
    for i, y in enumerate((post_y, hipy + 0.13)):
        box(f"machine_foot{i}", (0.5, 0.07, 0.03), (0, y, 0.015), "frame")
    cyl("pulley", 0.045, 0.03, tuple(pulley), "X", "steel")
    root = bpy.data.objects.new("latbar_root", None)
    bpy.context.scene.collection.objects.link(root)
    cyl("latbar", r, 1.24, (0, 0, 0), "X", "steel").parent = root
    c.props["latbar"] = root
    c.props["cable"] = tag(p.cylinder("cable", 0.004, 1.0, (0, 0, 0), axis="Z", verts=8), "plate")
    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Cable kit: an adjustable cable station, rope attachment, and a hand closed on a rope at any angle

def make_cable_station(pulley, height=2.25, mirror=False):
    """A single cable tower facing the body (+y), in the flat kit style: base, two uprights with the weight stack
    between them, and a track in front carrying the pulley at any height. `pulley` is the pulley's axle (it turns
    about x); the cable leaves its front edge towards the body."""
    y = pulley.y - 0.06          # the track's centre line
    back = y - 0.16              # the uprights and stack, behind the track
    box("cable_base", (0.62, 0.50, 0.04), (0, (y + back) / 2 - 0.02, 0.02), "frame")
    for sx in (1, -1):
        box(f"cable_upright{sx}", (0.07, 0.07, height), (sx * 0.19, back, height / 2), "frame")
        cyl(f"cable_guide{sx}", 0.008, 0.66, (sx * 0.07, back, 0.04 + 0.33), "Z", "steel", verts=12)
    box("cable_top", (0.45, 0.09, 0.07), (0, back, height - 0.035), "frame")
    box("cable_stack", (0.26, 0.12, 0.40), (0, back, 0.04 + 0.21), "plate")
    box("cable_track", (0.06, 0.06, height - 0.04), (0, y, height / 2), "frame")
    for i, z in enumerate((0.07, height - 0.06)):
        box(f"cable_bracket{i}", (0.06, 0.16, 0.05), (0, (y + back) / 2, z), "frame")
    box("cable_carriage", (0.11, 0.09, 0.17), (0, y + 0.02, pulley.z), "frame")
    cyl("cable_pulley", 0.045, 0.03, tuple(pulley), "X", "steel")
    if mirror:
        # Behind the body instead (it faces -y): every piece reflected front to back.
        for o in bpy.data.objects:
            if o.name.startswith("cable_") and o.name != "cable":
                o.location.y = -o.location.y


def cable_matrix(a, b):
    """The cable prop (a unit cylinder along z) stretched from a to b."""
    v = b - a
    rot = Vector((0, 0, 1)).rotation_difference(v.normalized()).to_matrix().to_4x4()
    return Matrix.Translation((a + b) / 2) @ rot @ Matrix.Diagonal((1, 1, v.length, 1))


def held_fingers(c, rope_r):
    """The fingers closed on a bar of this radius, in the hand's own frame: the grip of p.hand_on_bar, to be laid on
    a hand at any angle (rope_hand)."""
    P = c.P
    out = {}
    if c.figure:
        return {side: p.held_square(P, side, rope_r) for side in "lr"}
    for side, sx in (("l", 1), ("r", -1)):
        sh = P.head(f"upperarm_{side}")
        p.hand_on_bar(P, side, sh + Vector((sx * 0.05, -0.40, -0.10)), palm_hint=(0, -1, 0.2),
                      elbow_pole=(sx * 0.5, 0.3, -1), bar_r=rope_r)
        inv = P.matrix(f"hand_{side}").inverted()
        out[side] = {n: inv @ m for n, m in P.pose.items() if n.endswith(f"_{side}") and
                     n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}
    return out


def rope_hand(P, side, g, axis, palm_hint, pole, rope_r, held, turn=None):
    """A hand closed on a rope (or any handle) through g along `axis`: the hand lies square across it, the palm
    turned as near `palm_hint` as that allows. The fingers take the grip in `held` (held_fingers). turn (+1 or -1)
    fixes which way round the hand closes, so it cannot flip over between frames when the palm comes square to the
    hint; rope_hand returns the turn it used."""
    a = Vector(axis).normalized()
    go = p.grip_out(rope_r) + getattr(p, "HANDLE_OUT_EXTRA", 0.0)   # per body (meshy_textured): the man's thick palm

    def square(v):
        v = v - a * v.dot(a)
        return v.normalized()

    hdir = square(g - P.head(f"upperarm_{side}"))
    if turn is None:
        turn = 1 if a.cross(hdir).dot(Vector(palm_hint)) >= 0 else -1
    for _ in range(5):
        pn = turn * a.cross(hdir)
        wrist = g - hdir * p.GRIP_ALONG - pn * go
        elbow = p.arm_ik(P, side, wrist, pole)
        hdir = square(wrist - elbow)
    pn = turn * a.cross(hdir)
    wrist = g - hdir * p.GRIP_ALONG - pn * go
    p.arm_ik(P, side, wrist, pole)
    x = hdir.cross(pn)
    P.set(f"hand_{side}", Matrix((x, hdir, pn)).transposed())
    m = P.matrix(f"hand_{side}")
    for n, loc in held.items():
        P.pose[n] = m @ loc
    return turn


# ---------------------------------------------------------------------------------------------------------------------
# Kneeling cable crunch

def make_cable_crunch(c):
    """Kneeling cable crunch, facing a high pulley with the rope. Kneeling tall on a mat, thighs upright, hips over
    the knees, the tops of the feet flat behind. The rope ends are held by the temples, palms facing in. The spine
    curls down, ribs towards the pelvis, the hips staying where they are and the hands staying by the head, then
    uncurls under control. The trunk starts a little forward of upright (Breaking Muscle)."""
    P, B = c.P, c.B
    k = B.height / 1.80
    TOP, SPINE, NECK, HEAD = 8.0, 70.0, -20.0, -12.0
    SHARE = (0.30, 0.35, 0.35)
    if c.figure and c.female:
        SPINE, SHARE = 73.0, (0.28, 0.36, 0.36)     # her curl read as a straight back hinging (independent review, 26 December 2026)
    ROPE_R, GAP = 0.012, ((2.6 if c.figure else 1.82) if c.female else 0.6)
    st = {"hz": B.thigh + 0.06, "beta": 2.0, "pitch": {"l": 160.0, "r": 160.0}, "gx": 0.05}
    l1 = {s: (P.rest[f"calf_{s}"].translation - P.rest[f"thigh_{s}"].translation).length for s in "lr"}
    l2 = {s: (P.rest[f"foot_{s}"].translation - P.rest[f"calf_{s}"].translation).length for s in "lr"}

    def legs():
        for s in "lr":
            hip = P.head(f"thigh_{s}")
            b = D(st["beta"])
            ank = hip + Vector((0, 0, -l1[s])) + l2[s] * Vector((0, math.cos(b), -math.sin(b)))
            p.leg_ik(P, s, ank, Vector((0, -1, 0)))
            sx = 1 if s == "l" else -1
            rz = p.rot_z(sx * -ms.rest_yaw(P, s))
            r = p.rot_x(st["pitch"][s]) @ rz
            P.pose[f"foot_{s}"] = Matrix.Translation(ank) @ (r @ P.rest[f"foot_{s}"].to_3x3()).to_4x4()
            P.pose[f"ball_{s}"] = Matrix.Translation(ank + foot_offset(c, s, st["pitch"][s])) @ \
                (r @ P.rest[f"ball_{s}"].to_3x3()).to_4x4()

    rest_lean = R2D(math.atan2(-(B.shoulder_centre.y - B.hip_centre.y), B.shoulder_centre.z - B.hip_centre.z))

    def body(u):
        # The pelvis keeps the start's lean (the hips do not move); the curl is all in the spine, neck and head. It
        # goes through trunk_pose so the clavicles (set there, from the arms' elevation) ride on the curled spine.
        P.reset()
        total = TOP - rest_lean + SPINE * u
        share = tuple(SPINE * u * f / total for f in SHARE) if abs(total) > 1e-6 else (0.0, 0.0, 0.0)
        p.trunk_pose(P, B, Vector((0, 0, st["hz"])), TOP + SPINE * u, neck=NECK * u, head=HEAD * u, spine_share=share)
        legs()

    # Kneeling: the hips as low as leaves the knees 3 mm into the mat, the shins lying back along it with their
    # fronts just touching it, the feet pointed flat behind.
    def low(cat, near_y, half=0.07, side=None):
        pts, cats, kinds = points(c)
        sel = (cats == cat) & (np.abs(pts[:, 1] - near_y) < half)
        if side:
            sel &= pts[:, 0] * (1 if side == "l" else -1) > 0
        return float(pts[sel, 2].min())

    for _ in range(3):
        def knees(hz):
            st["hz"] = hz
            body(0.0)
            return min(low("leg", P.head(f"calf_{s}").y, 0.06) for s in "lr") + 0.003
        st["hz"] = p.bisect(knees, B.thigh - 0.05, B.thigh + 0.15, iters=14)

        def shins(beta):
            st["beta"] = beta
            body(0.0)
            return min(low("leg", P.head(f"foot_{s}").y - 0.07, 0.05) for s in "lr") - 0.001
        st["beta"] = p.bisect(shins, -10.0, 25.0, iters=12) if shins(-10.0) * shins(25.0) < 0 else st["beta"]
        for s in "lr":
            def foot(pitch):
                st["pitch"][s] = pitch
                body(0.0)
                return low("foot", P.head(f"foot_{s}").y + 0.12, 0.12, side=s) + 0.002
            st["pitch"][s] = p.bisect(foot, 120.0, 200.0, iters=14) if foot(120.0) * foot(200.0) < 0 else st["pitch"][s]

    # Where the hands hold the rope: together in front of the forehead, knuckles almost touching (Breaking Muscle),
    # in the head's own frame, so they go where the head goes.
    body(0.0)
    RH = ROPE_R + 0.003   # the hands close on a slightly thicker rope: a rope gives under the fingers
    held = held_fingers(c, RH)   # a little room: a rope gives under the fingers less than a bar
    body(0.0)
    pts, cats, kinds = points(c)
    face = pts[(cats == "head") & (kinds == "body")]
    zc = float(np.median(face[:, 2]))
    brow = face[np.abs(face[:, 2] - (zc + 0.03)) < 0.015]
    front = float(brow[:, 1].min())
    H0inv = P.matrix("head").inverted()
    st["g_local"] = {}
    # Each hand's rope from the middle: the fists by the temples (the re-researched spec: rope ends by the head,
    # elbows bent 30 to 80), not side by side in front of the forehead.
    HANDS_X = ((0.110 if c.female else 0.112) if c.figure else 0.055 if c.female else 0.075) * k   # hers closer: the rope clears her hair (0.10 put it into it)

    def set_grip():
        for s, sx in (("l", 1), ("r", -1)):
            st["g_local"][s] = H0inv @ Vector((sx * HANDS_X, front - st["gy"], zc + st["gz"]))
        # The grip is taken square to the rope at the start and then held, in the head's frame: the rope bends where
        # it leaves the fist. (A hand that kept turning square to the rope rolled 155 degrees against the forearm.)
        st["hand_local"] = None
        settle(c, lambda: at(0.0))
        H = P.matrix("head").inverted()
        st["hand_local"] = {s: H @ P.matrix(f"hand_{s}") for s in "lr"}
        K, g = rope(0.0)
        st["axis_sign"] = {s: 1 if P.matrix(f"hand_{s}").to_3x3().col[0].dot(K - g[s]) >= 0 else -1 for s in "lr"}

    STRAND = 0.16 * k            # knot to each hand: the hands just under the knot, the ends hanging below
    st["pulley"] = Vector((0, -1.10 * k, 2.05 * k))
    st["gy"], st["gz"] = 0.06, 0.03

    def rope(u):
        """The hands stay in front of the forehead (in the head's frame); the cable pulls the knot of the rope
        straight towards the pulley, so the strands make a short V from the hands up to it."""
        H = P.matrix("head")
        g = {s: H @ st["g_local"][s] for s in "lr"}
        m = (g["l"] + g["r"]) / 2
        w = (g["l"] - g["r"]).length / 2
        K = m + (st["pulley"] + Vector((0, -0.045, 0)) - m).normalized() * math.sqrt(STRAND ** 2 - w * w)
        return K, g

    turns = {}

    def arms(u):
        K, g = rope(u)
        if c.figure:      # the hand in line with the forearm, palm in, thumb towards the head: the rope bends at the fist
            side_ = P.matrix("head").to_3x3() @ P.rest["head"].to_3x3().inverted() @ Vector((1, 0, 0))
            go = p.grip_out(RH)
            for s, sx in (("l", 1), ("r", -1)):
                pole = Vector((sx * 0.3, -0.6, -1))
                hdir = (g[s] - P.head(f"upperarm_{s}")).normalized()
                for _ in range(12):
                    pn = -sx * side_
                    pn = (pn - hdir * pn.dot(hdir)).normalized()
                    wrist = g[s] - hdir * p.GRIP_ALONG - pn * go
                    elbow = p.arm_ik(P, s, wrist, pole)
                    hdir = (hdir + (wrist - elbow).normalized()).normalized()
                P.set(f"hand_{s}", Matrix((hdir.cross(pn), hdir, pn)).transposed())
                hm = P.matrix(f"hand_{s}")
                for n, loc in held[s].items():
                    P.pose[n] = hm @ loc
            return
        for s, sx in (("l", 1), ("r", -1)):
            if st.get("hand_local") is None:
                turns[s] = rope_hand(P, s, g[s], K - g[s], (sx, 0, 0), (sx * 0.3, -0.6, -1), RH, held[s], turns.get(s))
                continue
            m = P.matrix("head") @ st["hand_local"][s]
            p.arm_ik(P, s, m.translation, (sx * 0.3, -0.6, -1))
            P.set(f"hand_{s}", m.to_3x3())
            hm = P.matrix(f"hand_{s}")
            for n, loc in held[s].items():
                P.pose[n] = hm @ loc

    def axis(s):
        """The rope's line through the fist, pointing out of it towards the knot."""
        m = P.matrix(f"hand_{s}") if c.figure else P.matrix("head") @ st["hand_local"][s]
        return m.to_3x3().col[0].normalized() * st["axis_sign"][s]

    def at(u):
        body(u)
        arms(u)

    # The machine: the pulley high and 0.70 m (him) in front of the hips, or further if the head would come within
    # 12 cm of the tower's front at the bottom of the crunch.
    set_grip()
    settle(c, lambda: at(0.0))   # fixes each hand's turn on the rope from the start position
    reach = 9.0
    for u in (0.5, 0.75, 1.0):
        settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        reach = min(reach, float(pts[cats == "head", 1].min()))
    st["pulley"].y = min(st["pulley"].y, reach - 0.12 - 0.11)
    pulley_y = st["pulley"].y

    # The hands as close to the face as leaves the fists GAP mm clear of it, and the rope's ends clear too.
    def clear(gy):
        st["gy"] = gy
        set_grip()
        worst = 9.0
        from mathutils.kdtree import KDTree
        for u in (0.0, 0.25, 0.5, 0.75, 1.0):
            settle(c, lambda: at(u))
            pts, cats, kinds = points(c)
            head = pts[(cats == "head") & np.isin(kinds, ["body", "hair"])]
            t = KDTree(len(head))
            for i, q in enumerate(head):
                t.insert(q, i)
            t.balance()
            hand = pts[cats == "hand"]
            worst = min(worst, min(t.find(Vector(q))[2] for q in hand[::3]))
            K, g = rope(u)
            for side in "lr":
                a = (g[side] - K).normalized()
                for f in (0.02, 0.04, 0.06, 0.08):
                    worst = min(worst, t.find(g[side] + a * f)[2] - 0.021)
        return worst - GAP / 100

    def knot_clear():
        """How near the knot and the strands come to the head and hair over the rep (m)."""
        worst = 9.0
        for u in np.linspace(0.0, 1.0, 9):
            settle(c, lambda: at(u))
            K, g = rope(u)
            pts, cats, kinds = points(c)
            hd = pts[(cats == "head") & np.isin(kinds, ["body", "hair"])]
            worst = min(worst, float(np.linalg.norm(hd - np.array(K), axis=1).min()) - 0.018)
            top = st["pulley"] + Vector((0, -0.045, 0))
            ab = np.array(top - K)
            t = np.clip(((hd - np.array(K)) @ ab) / (ab @ ab), 0, 1)
            worst = min(worst, float(np.linalg.norm(hd - (np.array(K) + np.outer(t, ab)), axis=1).min()) - 0.004)
            for side in "lr":
                ab = np.array((g[side] - K) * 0.6)
                t = np.clip(((hd - np.array(K)) @ ab) / (ab @ ab), 0, 1)
                worst = min(worst, float(np.linalg.norm(hd - (np.array(K) + np.outer(t, ab)), axis=1).min()) - ROPE_R)
        return worst

    # The hands as low on the forehead as lets the cable run clear of the head at the bottom: low hands put the knot
    # into the bowed head.
    # If the hands would have to go higher than 8 cm above the brow line, the stack goes 10 cm further away instead.
    done = False
    for far in (0.0, 0.10, 0.20, 0.30):
        st["pulley"].y = pulley_y - far
        for gz in np.arange(0.0, 0.11, 0.01):
            st["gz"] = float(gz)
            st["gy"] = p.bisect(clear, -0.05, 0.15, iters=11) if clear(-0.05) < 0 < clear(0.15) else 0.06
            set_grip()
            if knot_clear() >= ((0.044 if c.female else 0.034) if c.figure else 0.022):
                done = True
                break
        if done:
            break
    pulley = st["pulley"]
    settle(c, lambda: at(0.0))
    K0, _ = rope(0.0)
    make_cable_station(pulley)
    feet_y = max(P.head("ball_l").y, P.head("ball_r").y) + 0.15
    make_mat(-0.30 * k, feet_y, 0.70)

    # The rope: a strand from the knot to each hand and a little past it, a stopper on each end, a clip at the knot.
    for s in "lr":
        c.props[f"rope_{s}"] = tag(p.cylinder(f"rope_{s}", ROPE_R, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")
        c.props[f"tail_{s}"] = tag(p.cylinder(f"loose_{s}" if c.figure else f"rope_tail_{s}", ROPE_R, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.021, location=(0, 0, 0), segments=16, ring_count=8)
        c.props[f"stop_{s}"] = tag(bpy.context.object, "plate")
        bpy.context.object.name = f"rope_stop_{s}"
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.018, location=(0, 0, 0), segments=16, ring_count=8)
    c.props["clip"] = tag(bpy.context.object, "steel")
    bpy.context.object.name = "rope_clip"
    c.props["cable"] = tag(p.cylinder("cable", 0.004, 1.0, (0, 0, 0), axis="Z", verts=8), "plate")
    print("CRUNCH hips %.3f, shins %.1f degrees, feet %.0f %.0f, hands %.1f cm in front of the brow and %.1f up, "
          "pulley %.2f m up, %.2f m in front of the hips, cable %.0f degrees from upright at the start" % (
              st["hz"], st["beta"], st["pitch"]["l"], st["pitch"]["r"], st["gy"] * 100, st["gz"] * 100 - 3.0, pulley.z,
              -pulley.y,
              math.degrees(math.atan2(K0.y - pulley.y, pulley.z - K0.z))))

    fist_strands(c, ROPE_R)

    def pose(u, f=None):
        at(u)
        K, g = rope(u)
        props = {"cable": cable_matrix(K, pulley + Vector((0, -0.045, 0))), "clip": Matrix.Translation(K)}
        if c.figure:
            ax = {}
            for side in "lr":
                add, g[side], ax[side] = fist_rope(c, side, RH, K, 
                                                    lambda end, a, x=(1 if side == "l" else -1): end + Vector((x * 0.035, 0, -0.03)))
                props.update(add)
            return {"props": props, "knot": K, "g_l": g["l"], "g_r": g["r"], "axis_l": ax["l"], "axis_r": ax["r"]}
        for side in "lr":
            # The loose end leaves the bottom of the fist and hangs straight down.
            start = g[side] - axis(side) * 0.03
            end = start + Vector((0, 0, -0.065))
            props[f"rope_{side}"] = cable_matrix(K, g[side])
            props[f"tail_{side}"] = cable_matrix(g[side], end)
            props[f"stop_{side}"] = Matrix.Translation(end + Vector((0, 0, -0.012)))
        return {"props": props, "knot": K, "g_l": g["l"], "g_r": g["r"], "axis_l": axis("l"), "axis_r": axis("r")}

    def extra(info, pts, cats, kinds):
        K = info["knot"]
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        out = {}
        hands = []
        for s, sx in (("l", 1), ("r", -1)):
            g = info[f"g_{s}"]
            a = info[f"axis_{s}"]
            hs = (cats == "hand") & (pts[:, 0] * sx > 0)
            q = pts[hs] - np.array(g)
            along = q @ np.array(a)
            near = np.abs(along) < 0.05
            perp = np.linalg.norm(q[near] - np.outer(along[near], np.array(a)), axis=1)
            hands.append(float(perp.min() - ROPE_R) * 100)
            out[f"hand_head_{s}_cm"] = (mw @ pb[f"hand_{s}"].head - mw @ pb["head"].head).length * 100
        out["hand_rope_cm"] = min(hands)
        # Cable and rope against the head and face: distance from the head's points to each segment.
        hd = pts[(cats == "head") & np.isin(kinds, ["body", "hair"])]

        def seg_gap(a, b, r):
            ab = np.array(b - a)
            t = np.clip(((hd - np.array(a)) @ ab) / (ab @ ab), 0, 1)
            return float(np.linalg.norm(hd - (np.array(a) + np.outer(t, ab)), axis=1).min() - r)

        top = pulley + Vector((0, -0.045, 0))
        gaps = [seg_gap(K, top, 0.004)]
        for s in "lr":
            g = info[f"g_{s}"]
            gaps.append(seg_gap(K, K + (g - K) * 0.6, ROPE_R))   # the strand, short of the hand
        out["rope_head_cm"] = min(gaps) * 100
        legs_ = cats == "leg"
        out["knee_mat_cm"] = float(pts[legs_ & (np.abs(pts[:, 1] - (mw @ pb["calf_l"].head).y) < 0.08), 2].min()) * 100
        out["foot_mat_cm"] = float(pts[cats == "foot", 2].min()) * 100
        out["elbow_hip_cm"] = (min((mw @ pb[f"lowerarm_{s}"].head).z for s in "lr") -
                               (mw @ pb["thigh_l"].head).z) * 100
        pel = (mw.to_3x3() @ pb["pelvis"].matrix.to_3x3()).col[1]
        out["pelvis_tilt_deg"] = math.degrees(math.atan2(pel.y, pel.z))
        return out

    return pose, extra, ROPE_R


# ---------------------------------------------------------------------------------------------------------------------
# Overhead cable tricep extension (low pulley behind, rope)

def make_overhead_cable_ext(c):
    """Overhead cable tricep extension with the rope on a low pulley, facing away from the stack (ATHLEAN-X, REP
    Fitness). Standing tall, feet hip width, a step in front of the stack so the cable is under tension. The upper
    arms stay up by the head, elbows pointing forward; only the elbows move: from the hands behind the head to the
    arms straight overhead, short of locking. Palms face each other on the rope's ends."""
    P, B = c.P, c.B
    k = B.height / 1.80
    toe_out, half = 8.0, B.hip.x * 1.35
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    # Rope 2.5 cm thick (was 2.4) and the hands wider apart (elbows 3 cm clear of the head, was 1.5): a last try on
    # 19 December 2026 at the man's palm reaching 1.2 cm into the rope's line with the arms near straight overhead.
    ROPE_R = 0.0125
    RH = ROPE_R + (0.0025 if c.figure else 0.003)
    ELBOW_CLEAR = 0.015 if c.female else 0.03   # the woman at 3 cm: elbows 1.8 cm outside the shoulder joints
    # The deepest bend about 115 degrees (elbow inside angle about 65): ACE and the Maeo protocol stop near 90.
    LEAN, TOP_E, MAX_E = 3.0, 8.0, 115.0
    l1, l2 = B.upper, B.fore
    go = p.grip_out(RH)   # the per-body offset moved the man's deepest point neither way (19 December 2026)
    st = {"ex": 0.12 * k, "bot": 120.0, "py": 0.55 * k, "flex": 18.0, "pz": 0.20 * k}
    held = held_fingers(c, RH)

    def body(u=0.0):
        P.reset()
        hc = p.sagittal_hip(B, al, 2.0, 2.5, toe_out)
        p.trunk_pose(P, B, hc, LEAN, neck=0.0)
        legs_standing(c, al, ar, toe_out)

    def frame(side, sx, e):
        """Upper arm, elbow, forearm and wrist for an elbow bend of e degrees."""
        S = P.head(f"upperarm_{side}")
        x = max(-0.9, min(0.9, (sx * st["ex"] - S.x) / l1))
        r = math.sqrt(1 - x * x)
        fl = D(st["flex"])
        dU = Vector((x, -math.sin(fl) * r, math.cos(fl) * r))
        back = Vector((0, math.cos(fl), math.sin(fl)))
        back = (back - dU * back.dot(dU)).normalized()
        E = S + dU * l1
        dF = dU * math.cos(D(e)) + back * math.sin(D(e))
        if c.figure:      # overhead the two fists stay apart: the forearm turns out until they clear each other
            least = 0.062
            if sx * (E.x + dF.x * (l2 + p.GRIP_ALONG)) < least:
                x_ = (sx * least - E.x) / (l2 + p.GRIP_ALONG)
                yz = Vector((0, dF.y, dF.z)).normalized() * math.sqrt(1 - x_ * x_)
                dF = Vector((x_, yz.y, yz.z))
        return E, E + dF * l2, dF, back

    def arms(u):
        e = lerp(TOP_E, st["bot"], u)
        g = {}
        for side, sx in (("l", 1), ("r", -1)):
            E, W, dF, back = frame(side, sx, e)
            p.arm_ik(P, side, W, -back)
            hdir = dF
            pn = Vector((-sx, 0, 0))
            pn = (pn - hdir * pn.dot(hdir)).normalized()
            xax = hdir.cross(pn)
            P.set(f"hand_{side}", Matrix((xax, hdir, pn)).transposed())
            m = P.matrix(f"hand_{side}")
            for n, loc in held[side].items():
                P.pose[n] = m @ loc
            g[side] = P.head(f"hand_{side}") + hdir * p.GRIP_ALONG + pn * go
        return g

    def at(u):
        body(u)
        return arms(u)

    def cable_top():
        return Vector((0, st["py"] - 0.03, st["pz"] + 0.035))

    STRAND = 0.24 * k

    def rope(g):
        m = (g["l"] + g["r"]) / 2
        w = (g["l"] - g["r"]).length / 2
        K = m + (cable_top() - m).normalized() * math.sqrt(max(STRAND ** 2 - w * w, 0.0025))
        return K

    from mathutils.kdtree import KDTree

    def tree(pts):
        t = KDTree(len(pts))
        for i, q in enumerate(pts):
            t.insert(q, i)
        t.balance()
        return t

    def arm_head(u):
        """How near the hands, forearms and upper arms come to the head and hair (m)."""
        settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        t = tree(pts[(cats == "head") & np.isin(kinds, ["body", "hair"])])
        arm = pts[np.isin(cats, ["hand", "forearm", "upperarm"])]
        return min(t.find(Vector(q))[2] for q in arm[::2])

    # Elbows as close to the head as leaves the arms 1.5 cm clear of it with the hands behind the head.
    st["bot"] = 120.0
    st["ex"] = p.bisect(lambda ex: (st.__setitem__("ex", ex), arm_head(1.0))[1] - ELBOW_CLEAR, 0.06 * k, 0.24 * k, iters=12) \
        if (st.__setitem__("ex", 0.24 * k), arm_head(1.0))[1] > ELBOW_CLEAR else 0.24 * k
    # Down as far as the arms stay 1 cm clear of the head, at most 140 degrees of bend.
    def depth(bot):
        st["bot"] = bot
        return arm_head(1.0) - 0.010
    st["bot"] = p.bisect(depth, 90.0, MAX_E, iters=12) if depth(MAX_E) < 0 < depth(90.0) else (MAX_E if depth(MAX_E) >= 0 else 90.0)

    # Which end of each hand's rope axis faces the knot: fixed from the bottom position.
    g1 = settle(c, lambda: at(1.0))
    K1 = rope(g1)
    st["sign"] = {s: 1 if P.matrix(f"hand_{s}").to_3x3().col[0].dot(K1 - g1[s]) >= 0 else -1 for s in "lr"}

    def body_gap():
        """How near the cable and the rope come to the body (hands left out), over the rep (m)."""
        worst = 9.0
        for u in np.linspace(0.0, 1.0, 13):
            g = settle(c, lambda: at(u))
            K = rope(g)
            pts, cats, kinds = points(c)
            sel = (cats != "hand") & (kinds != "eyes")
            b = pts[sel]
            for a, z, r in [(K, cable_top(), 0.004)] + [(K, K + (g[s] - K) * 0.7, ROPE_R) for s in "lr"]:
                ab = np.array(z - a)
                tt = np.clip(((b - np.array(a)) @ ab) / (ab @ ab), 0, 1)
                # The head and hair want 2.3 cm, the back 0.8 (contact check, 22 December 2026: head at least 2 clear).
                dist = np.linalg.norm(b - (np.array(a) + np.outer(tt, ab)), axis=1) - np.where(cats[sel] == "head", 0.015, 0.0)
                worst = min(worst, float(dist.min()) - r)
        return worst

    # The stack as close behind the heels as lets the cable and rope run 8 mm clear of the head and back. If no
    # distance up to 1.3 m does (her hair reaches back), the pulley goes up a notch, to knee height at most, and
    # then the upper arms lean a little further forward, at most 26 degrees from upright.
    found = False
    for flex in (18.0, 22.0, 26.0):
        st["flex"] = flex
        for pz in (0.20, 0.35, 0.50):
            st["pz"] = pz * k
            for py in np.arange(0.45, 1.31, 0.05):
                st["py"] = float(py) * k
                if body_gap() >= 0.008:
                    found = True
                    break
            if found:
                break
        if found:
            break
    pulley = Vector((0, st["py"], st["pz"]))
    make_cable_station(Vector((0, -pulley.y, pulley.z)), mirror=True)
    for s in "lr":
        c.props[f"rope_{s}"] = tag(p.cylinder(f"rope_{s}", ROPE_R, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")
        c.props[f"tail_{s}"] = tag(p.cylinder(f"loose_{s}" if c.figure else f"rope_tail_{s}", ROPE_R, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.021, location=(0, 0, 0), segments=16, ring_count=8)
        c.props[f"stop_{s}"] = tag(bpy.context.object, "plate")
        bpy.context.object.name = f"rope_stop_{s}"
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.024, location=(0, 0, 0), segments=16, ring_count=8)
    c.props["clip"] = tag(bpy.context.object, "steel")
    bpy.context.object.name = "rope_clip"
    c.props["cable"] = tag(p.cylinder("cable", 0.004, 1.0, (0, 0, 0), axis="Z", verts=8), "plate")
    print("OVERHEAD elbows %.1f cm from the middle, upper arms %.0f degrees forward, bend %.0f to %.0f degrees, pulley "
          "%.2f m behind the heels, %.2f m up" % (st["ex"] * 100, st["flex"], TOP_E, st["bot"], pulley.y, pulley.z))

    fist_strands(c, ROPE_R)

    def axis(s):
        return P.matrix(f"hand_{s}").to_3x3().col[0].normalized() * st["sign"][s]

    def pose(u, f=None):
        g = at(u)
        K = rope(g)
        props = {"cable": cable_matrix(K, cable_top()), "clip": Matrix.Translation(K)}
        if c.figure:
            ax = {}
            for s in "lr":
                add, g[s], ax[s] = fist_rope(c, s, RH, K, lambda end, a: end + a * 0.03)
                props.update(add)
            return {"props": props, "knot": K, "g_l": g["l"], "g_r": g["r"], "axis_l": ax["l"], "axis_r": ax["r"]}
        for s in "lr":
            end = g[s] - axis(s) * 0.07
            props[f"rope_{s}"] = cable_matrix(K, g[s])
            props[f"tail_{s}"] = cable_matrix(g[s], end)
            props[f"stop_{s}"] = Matrix.Translation(end - axis(s) * 0.012)
        return {"props": props, "knot": K, "g_l": g["l"], "g_r": g["r"], "axis_l": axis("l"), "axis_r": axis("r")}

    def extra(info, pts, cats, kinds):
        K = info["knot"]
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        out = {}
        hands = []
        for s, sx in (("l", 1), ("r", -1)):
            g, a = info[f"g_{s}"], info[f"axis_{s}"]
            q = pts[(cats == "hand") & (pts[:, 0] * sx > 0)] - np.array(g)
            along = q @ np.array(a)
            near = np.abs(along) < 0.05
            perp = np.linalg.norm(q[near] - np.outer(along[near], np.array(a)), axis=1)
            hands.append(float(perp.min() - ROPE_R) * 100)
        out["hand_rope_cm"] = min(hands)
        b = pts[(cats != "hand") & (kinds != "eyes")]

        def seg_gap(a, z, r):
            ab = np.array(z - a)
            tt = np.clip(((b - np.array(a)) @ ab) / (ab @ ab), 0, 1)
            return float(np.linalg.norm(b - (np.array(a) + np.outer(tt, ab)), axis=1).min() - r)

        gaps = [seg_gap(K, cable_top(), 0.004)] + [seg_gap(K, K + (info[f"g_{s}"] - K) * 0.7, ROPE_R) for s in "lr"]
        out["rope_body_cm"] = min(gaps) * 100
        hd = pts[(cats == "head") & np.isin(kinds, ["body", "hair"])]
        arm = pts[np.isin(cats, ["hand", "forearm", "upperarm"])]
        t = tree(hd)
        out["arm_head_cm"] = min(t.find(Vector(q))[2] for q in arm[::3]) * 100
        head = mw @ pb["head"].head
        out["hands_behind_head_cm"] = min((mw @ pb[f"hand_{s}"].head).y - head.y for s in "lr") * 100
        return out

    return pose, extra, ROPE_R


# ---------------------------------------------------------------------------------------------------------------------
# Rope tricep pushdown (rope, pulley high in front)

def make_rope_pushdown(c):
    """Cable rope tricep pushdown (ACE, Human Kinetics, BarBend). Standing tall facing a high pulley, feet hip width,
    the trunk a few degrees forward from the hips. The upper arms stay at the sides, elbows by the ribs; only the
    elbows move: from the forearms a little above level, the hands by the lower chest, to the arms straight down,
    the hands beside the thighs, short of forcing the lockout. Palms face each other on the rope's ends."""
    P, B = c.P, c.B
    k = B.height / 1.80
    toe_out, half = 8.0, B.hip.x * 1.35
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    ROPE_R = 0.012
    RH = ROPE_R + 0.003
    held = held_fingers(c, RH)
    # Elbow bend from straight: 95 at the top (inside angle 85, forearms just above level), 8 at the bottom (172).
    LEAN, TOP_E, BOT_E, FLEX = 6.0, 95.0, 8.0, 8.0
    l1, l2 = B.upper, B.fore
    go = p.grip_out(RH)
    STRAND = 0.24 * k
    st = {"py": -0.55 * k, "pz": B.height + 0.25 * k, "ex": 0.0}

    def body(u=0.0):
        P.reset()
        hc = p.sagittal_hip(B, al, 2.0, 2.5, toe_out)
        p.trunk_pose(P, B, hc, LEAN, neck=-LEAN)
        legs_standing(c, al, ar, toe_out)

    def frame(side, sx, e):
        """Upper arm hanging by the side (FLEX degrees forward), elbow, forearm and wrist for a bend of e degrees."""
        S = P.head(f"upperarm_{side}")
        x = st["ex"] * sx / l1
        r = math.sqrt(1 - x * x)
        fl = D(FLEX)
        dU = Vector((x, -math.sin(fl) * r, -math.cos(fl) * r))
        fwd = Vector((0, -1, 0))
        fwd = (fwd - dU * fwd.dot(dU)).normalized()
        E = S + dU * l1
        dF = dU * math.cos(D(e)) + fwd * math.sin(D(e))
        return E, E + dF * l2, dF, fwd

    def arms(u):
        e = lerp(TOP_E, BOT_E, u)
        g = {}
        for side, sx in (("l", 1), ("r", -1)):
            E, W, dF, fwd = frame(side, sx, e)
            p.arm_ik(P, side, W, -fwd)
            hdir = dF
            pn = Vector((-sx, 0, 0))
            pn = (pn - hdir * pn.dot(hdir)).normalized()
            xax = hdir.cross(pn)
            P.set(f"hand_{side}", Matrix((xax, hdir, pn)).transposed())
            m = P.matrix(f"hand_{side}")
            for n, loc in held[side].items():
                P.pose[n] = m @ loc
            g[side] = P.head(f"hand_{side}") + hdir * p.GRIP_ALONG + pn * go
        return g

    def at(u):
        body(u)
        return arms(u)

    def cable_top():
        return Vector((0, st["py"] + 0.045, st["pz"] - 0.02))

    def rope(g):
        m = (g["l"] + g["r"]) / 2
        w = (g["l"] - g["r"]).length / 2
        return m + (cable_top() - m).normalized() * math.sqrt(max(STRAND ** 2 - w * w, 0.0025))

    def hand_trunk(u):
        """How near the hands and forearms come to the trunk and thighs (m): the elbows sit just clear of the ribs."""
        settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        trunk = pts[np.isin(cats, ["trunk", "pelvis", "thigh"] + (["leg"] if c.figure else []))]
        arm = pts[np.isin(cats, ["forearm", "hand"])]   # the upper arm rests against the ribs
        from mathutils.kdtree import KDTree
        t = KDTree(len(trunk))
        for i, q in enumerate(trunk):
            t.insert(Vector(q), i)
        t.balance()
        return min(t.find(Vector(q))[2] for q in arm[::3])

    # Elbows as close in as leaves the arms 3 mm clear of the trunk all the way down (the upper arm rests by the
    # ribs; the shoulder joint sits outside them, so the elbow can come in from under it).
    if c.figure:      # from outside inwards: from inside the trunk, an arm deep in it measured as clear
        for ex in np.arange(0.12 * k, -0.06 * k, -0.005):
            st["ex"] = float(ex)
            if min(hand_trunk(u) for u in (0.0, 0.5, 1.0)) < 0.004:
                st["ex"] += 0.005
                break
    for ex in () if c.figure else np.arange(-0.06 * k, 0.10 * k, 0.005):
        st["ex"] = float(ex)
        if min(hand_trunk(u) for u in (0.0, 0.5, 1.0)) >= 0.003:
            break
    # The stack as close in front as lets the cable and rope run 1 cm clear of the face and chest.
    def body_gap():
        worst = 9.0
        for u in np.linspace(0.0, 1.0, 9):
            g = settle(c, lambda: at(u))
            K = rope(g)
            pts, cats, kinds = points(c)
            b = pts[(cats != "hand") & (kinds != "eyes")]
            for a, z, r in [(K, cable_top(), 0.004)] + [(K, K + (g[s] - K) * 0.7, ROPE_R) for s in "lr"]:
                ab = np.array(z - a)
                tt = np.clip(((b - np.array(a)) @ ab) / (ab @ ab), 0, 1)
                worst = min(worst, float(np.linalg.norm(b - (np.array(a) + np.outer(tt, ab)), axis=1).min()) - r)
        return worst
    # From 65 cm in front: nearer, the hands at the start met the tower's track (the first contact sheet).
    for py in np.arange(0.65, 1.21, 0.05):
        st["py"] = -float(py) * k
        if body_gap() >= 0.010:
            break
    g1 = settle(c, lambda: at(1.0))
    K1 = rope(g1)
    st["sign"] = {s: 1 if P.matrix(f"hand_{s}").to_3x3().col[0].dot(K1 - g1[s]) >= 0 else -1 for s in "lr"}
    pulley = Vector((0, st["py"], st["pz"]))
    make_cable_station(pulley)
    for s in "lr":
        c.props[f"rope_{s}"] = tag(p.cylinder(f"rope_{s}", ROPE_R, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")
        c.props[f"tail_{s}"] = tag(p.cylinder(f"loose_{s}" if c.figure else f"rope_tail_{s}", ROPE_R, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.021, location=(0, 0, 0), segments=16, ring_count=8)
        c.props[f"stop_{s}"] = tag(bpy.context.object, "plate")
        bpy.context.object.name = f"rope_stop_{s}"
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.024, location=(0, 0, 0), segments=16, ring_count=8)
    c.props["clip"] = tag(bpy.context.object, "steel")
    bpy.context.object.name = "rope_clip"
    c.props["cable"] = tag(p.cylinder("cable", 0.004, 1.0, (0, 0, 0), axis="Z", verts=8), "plate")
    print("PUSHDOWN elbows %.1f cm out, bend %.0f to %.0f degrees, pulley %.2f m in front, %.2f m up" % (
        st["ex"] * 100, TOP_E, BOT_E, -st["py"], st["pz"]))

    fist_strands(c, ROPE_R)

    def axis(s):
        return P.matrix(f"hand_{s}").to_3x3().col[0].normalized() * st["sign"][s]

    def pose(u, f=None):
        g = at(u)
        K = rope(g)
        props = {"cable": cable_matrix(K, cable_top()), "clip": Matrix.Translation(K)}
        if c.figure:
            ax = {}
            for s in "lr":
                add, g[s], ax[s] = fist_rope(c, s, RH, K, 
                                                 lambda end, a, x=(1 if s == "l" else -1): end + a * 0.005 + Vector((x * 0.022, 0, 0)))
                props.update(add)
            return {"props": props, "knot": K, "g_l": g["l"], "g_r": g["r"], "axis_l": ax["l"], "axis_r": ax["r"]}
        for s in "lr":
            # Short tails below the fists: at the bottom the hands are by the thighs.
            end = g[s] - axis(s) * 0.035
            props[f"rope_{s}"] = cable_matrix(K, g[s])
            props[f"tail_{s}"] = cable_matrix(g[s], end)
            props[f"stop_{s}"] = Matrix.Translation(end - axis(s) * 0.010)
        return {"props": props, "knot": K, "g_l": g["l"], "g_r": g["r"], "axis_l": axis("l"), "axis_r": axis("r")}

    def extra(info, pts, cats, kinds):
        K = info["knot"]
        out = {}
        hands = []
        for s, sx in (("l", 1), ("r", -1)):
            g, a = info[f"g_{s}"], info[f"axis_{s}"]
            q = pts[(cats == "hand") & (pts[:, 0] * sx > 0)] - np.array(g)
            along = q @ np.array(a)
            near = np.abs(along) < 0.05
            perp = np.linalg.norm(q[near] - np.outer(along[near], np.array(a)), axis=1)
            hands.append(float(perp.min() - ROPE_R) * 100)
        out["hand_rope_cm"] = min(hands)
        b = pts[(cats != "hand") & (kinds != "eyes")]

        def seg_gap(a, z, r):
            ab = np.array(z - a)
            tt = np.clip(((b - np.array(a)) @ ab) / (ab @ ab), 0, 1)
            return float(np.linalg.norm(b - (np.array(a) + np.outer(tt, ab)), axis=1).min() - r)

        out["rope_body_cm"] = min([seg_gap(K, cable_top(), 0.004)] +
                                  [seg_gap(K, K + (info[f"g_{s}"] - K) * 0.7, ROPE_R) for s in "lr"]) * 100
        return out

    return pose, extra, ROPE_R


# ---------------------------------------------------------------------------------------------------------------------
# Cable face pull (rope, pulley above the head)

FACE_HZ = 0.03


def make_face_pull(c):
    """Cable face pull with the rope, the pulley a little above the head (ATHLEAN-X). Standing tall and square to
    the stack, feet hip width. From the arms reaching up to the pulley, nearly straight, the rope is pulled towards
    the nose, the ends drawn apart so the hands finish beside the face, above the elbows (the shoulders turned out),
    the elbows out to the sides and a little below the shoulders. Palms face in, thumbs back."""
    P, B = c.P, c.B
    k = B.height / 1.80
    toe_out, half = 8.0, B.hip.x * 1.35
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    ROPE_R = 0.012
    RH = ROPE_R + 0.003
    held = held_fingers(c, RH)
    STRAND = 0.26 * k
    START_BEND = 15.0
    # The re-researched spec: pulley at forehead height, and at the finish the hands apart by the ears, a little in
    # front of the face, the elbows bent about 70 to 100 degrees (not folded tight beside the face).
    st = {"py": -1.20 * k, "pz": B.height - 0.08 * k, "hx": 0.22 * k, "hy": (-0.04 if c.figure else -0.07) * k, "hz": -0.03 * k}

    def body(u=0.0):
        P.reset()
        hc = p.sagittal_hip(B, al, 2.0, 2.5, toe_out)
        p.trunk_pose(P, B, hc, 0.0, neck=0.0)
        legs_standing(c, al, ar, toe_out)

    def cable_top():
        return Vector((0, st["py"] + 0.045, st["pz"] - 0.02))

    body()
    pts, cats, kinds = points(c)
    face = pts[(cats == "head") & (kinds == "body")]
    nose = face[np.argmin(face[:, 1])]
    st["nose"] = Vector(nose)
    # The pulley at eye height, about 3.5 cm above the tip of the nose (third-pass review, 22 December 2026, page 4:
    # "raise anchor around eye height"; it was 8 cm under the top of the head, which read as shoulder height).
    st["pz"] = st["nose"].z + 0.035 * k
    S0 = (P.head("upperarm_l") + P.head("upperarm_r")) / 2
    reach = straight_reach(c, 180.0 - START_BEND) + p.GRIP_ALONG

    def grips(u):
        """Where each hand holds the rope: from the arms reaching to the pulley to beside the face."""
        d = (cable_top() - S0).normalized()
        out = {}
        for s, sx in (("l", 1), ("r", -1)):
            S = P.head(f"upperarm_{s}")
            a = S0 + d * reach + Vector((sx * 0.05, 0, 0))
            a = S + (a - S).normalized() * reach
            b = Vector((sx * st["hx"], st["nose"].y + st["hy"], st["nose"].z + st["hz"]))
            t = smoothstep(u, 0.0, 1.0)
            q = a.lerp(b, t)
            # The ends come apart late in the pull, as the hands pass the chin.
            q.x = sx * lerp(0.05, st["hx"], smoothstep(u, 0.35, 1.0))
            out[s] = q
        return out

    def rope(g):
        m = (g["l"] + g["r"]) / 2
        w = (g["l"] - g["r"]).length / 2
        return m + (cable_top() - m).normalized() * math.sqrt(max(STRAND ** 2 - w * w, 0.0025))

    go = p.grip_out(RH)

    def arms(u):
        """The hand in line with the forearm, palm in: the rope bends where it leaves the fist. (A hand kept square
        to the rope flipped over mid-pull, where the rope runs along the forearm.)"""
        g = grips(u)
        for s, sx in (("l", 1), ("r", -1)):
            pole = Vector((sx * 0.8, 0.35, -1.1))
            hdir = (g[s] - P.head(f"upperarm_{s}")).normalized()
            for _ in range(4):
                pn = Vector((-sx, 0, 0))
                pn = (pn - hdir * pn.dot(hdir)).normalized()
                wrist = g[s] - hdir * p.GRIP_ALONG - pn * go
                elbow = p.arm_ik(P, s, wrist, pole)
                hdir = (wrist - elbow).normalized()
            pn = Vector((-sx, 0, 0))
            pn = (pn - hdir * pn.dot(hdir)).normalized()
            wrist = g[s] - hdir * p.GRIP_ALONG - pn * go
            p.arm_ik(P, s, wrist, pole)
            P.set(f"hand_{s}", Matrix((hdir.cross(pn), hdir, pn)).transposed())
            m = P.matrix(f"hand_{s}")
            for n, loc in held[s].items():
                P.pose[n] = m @ loc
        return g

    def at(u):
        body(u)
        return arms(u)

    from mathutils.kdtree import KDTree

    def tree(q):
        t = KDTree(len(q))
        for i, v in enumerate(q):
            t.insert(v, i)
        t.balance()
        return t

    def rope_gap(us=(0.0, 0.25, 0.5, 0.7, 0.85, 1.0)):
        worst = 9.0
        for u in us:
            g = settle(c, lambda: at(u))
            K = rope(g)
            pts, cats, kinds = points(c)
            b = pts[(cats != "hand") & (kinds != "eyes")]
            for a, z, r in [(K, cable_top(), 0.004)] + [(K, K + (g[s] - K) * 0.7, ROPE_R) for s in "lr"]:
                ab = np.array(z - a)
                tt = np.clip(((b - np.array(a)) @ ab) / (ab @ ab), 0, 1)
                worst = min(worst, float(np.linalg.norm(b - (np.array(a) + np.outer(tt, ab)), axis=1).min()) - r)
        return worst

    def hand_head():
        settle(c, lambda: at(1.0))
        pts, cats, kinds = points(c)
        t = tree(pts[(cats == "head") & np.isin(kinds, ["body", "hair"])])
        return min(t.find(Vector(q))[2] for q in pts[np.isin(cats, ["hand", "forearm"])][::2])

    # The hands finish beside the face at the height of the nose, as far forward of the ears as lets the rope's
    # strands run clear of the face (the rope comes to the nose, not into it), and 1.5 cm clear of the head.
    # Coach review, 21 December 2026 (page 9): hands beside the temples or ears, elbows out near shoulder level, elbow
    # about 70 to 110 inside, a longer split rope (the hand spread is a warning now). The hands finish at temple
    # height and go out until the elbows open to FACE_ELBOW inside, as far forward of the ears as keeps the rope clear.
    FACE_ELBOW = 56.0 if c.figure and not c.female else 72.0
    # Hands beside the temples, 5 cm above the nose tip (third-pass review, 22 December 2026, page 4: "both hands
    # beside temples/ears"); was FACE_HZ + 1.5 cm, which read as cheek height.
    st["hz"] = float(os.environ.get("FACE_HZ_CM", "5")) / 100 * k
    STRAND = 0.60 * k

    def elbow_in():
        settle(c, lambda: at(1.0))
        return 180.0 - max(elbow_flex(P, "l"), elbow_flex(P, "r"))

    # From beside the ears forward: the first place where the hands, at most 26 cm out each side (temple width, the
    # hands 22 to 52 cm apart), clear the head by 1.5 cm with the elbows open to FACE_ELBOW and the rope's strands 2 cm
    # clear of the face (third-pass review, 22 December 2026: the contact checks' head clearance).
    found = False
    for hy in np.arange(0.10, -0.21, -0.02):
        st["hy"] = float(hy)
        st["hx"] = 0.14 * k
        while (hand_head() < 0.015 or elbow_in() < FACE_ELBOW) and st["hx"] < (0.36 if c.figure else 0.26) * k:
            st["hx"] += 0.01
        if hand_head() >= 0.015 and elbow_in() >= FACE_ELBOW and rope_gap((0.85, 1.0)) >= 0.02:
            found = True
            break
    print("FACEPULL search", "found" if found else "NOT FOUND", "elbow %.0f" % elbow_in())
    gap = rope_gap()
    print("FACEPULL hands end %.1f cm out, %.1f cm behind the nose, pulley %.2f m up, %.2f m in front, rope gap %.1f cm" % (
        st["hx"] * 100, st["hy"] * 100, st["pz"], -st["py"], gap * 100))

    make_cable_station(Vector((0, st["py"], st["pz"])))
    for s in "lr":
        c.props[f"rope_{s}"] = tag(p.cylinder(f"rope_{s}", ROPE_R, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")
        c.props[f"tail_{s}"] = tag(p.cylinder(f"loose_{s}" if c.figure else f"rope_tail_{s}", ROPE_R, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.021, location=(0, 0, 0), segments=16, ring_count=8)
        c.props[f"stop_{s}"] = tag(bpy.context.object, "plate")
        bpy.context.object.name = f"rope_stop_{s}"
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.024, location=(0, 0, 0), segments=16, ring_count=8)
    c.props["clip"] = tag(bpy.context.object, "steel")
    bpy.context.object.name = "rope_clip"
    c.props["cable"] = tag(p.cylinder("cable", 0.004, 1.0, (0, 0, 0), axis="Z", verts=8), "plate")

    fist_strands(c, ROPE_R)

    def axis(s, g, K):
        a = P.matrix(f"hand_{s}").to_3x3().col[0].normalized()
        return a if a.dot(K - g[s]) >= 0 else -a

    def pose(u, f=None):
        g = at(u)
        K = rope(g)
        props = {"cable": cable_matrix(K, cable_top()), "clip": Matrix.Translation(K)}
        ax = {s: axis(s, g, K) for s in "lr"}
        if c.figure:
            for s in "lr":
                add, g[s], ax[s] = fist_rope(c, s, RH, K, lambda end, a: end + a * 0.01 + Vector((0, 0, -0.05)))
                props.update(add)
            return {"props": props, "knot": K, "g_l": g["l"], "g_r": g["r"], "axis_l": ax["l"], "axis_r": ax["r"]}
        for s in "lr":
            # The loose end leaves the fist and hangs straight down.
            end = g[s] - ax[s] * 0.025 + Vector((0, 0, -0.05))
            props[f"rope_{s}"] = cable_matrix(K, g[s])
            props[f"tail_{s}"] = cable_matrix(g[s] - ax[s] * 0.02, end)
            props[f"stop_{s}"] = Matrix.Translation(end + Vector((0, 0, -0.012)))
        return {"props": props, "knot": K, "g_l": g["l"], "g_r": g["r"], "axis_l": ax["l"], "axis_r": ax["r"]}

    def extra(info, pts, cats, kinds):
        K = info["knot"]
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        out = {}
        hands = []
        for s, sx in (("l", 1), ("r", -1)):
            g, a = info[f"g_{s}"], info[f"axis_{s}"]
            q = pts[(cats == "hand") & (pts[:, 0] * sx > 0)] - np.array(g)
            along = q @ np.array(a)
            near = np.abs(along) < 0.05
            perp = np.linalg.norm(q[near] - np.outer(along[near], np.array(a)), axis=1)
            hands.append(float(perp.min() - ROPE_R) * 100)
        out["hand_rope_cm"] = min(hands)
        b = pts[(cats != "hand") & (kinds != "eyes")]

        def seg_gap(a, z, r):
            ab = np.array(z - a)
            tt = np.clip(((b - np.array(a)) @ ab) / (ab @ ab), 0, 1)
            return float(np.linalg.norm(b - (np.array(a) + np.outer(tt, ab)), axis=1).min() - r)

        gaps = [seg_gap(K, cable_top(), 0.004)] + [seg_gap(K, K + (info[f"g_{s}"] - K) * 0.7, ROPE_R) for s in "lr"]
        out["rope_body_cm"] = min(gaps) * 100
        t = tree(pts[(cats == "head") & np.isin(kinds, ["body", "hair"])])
        out["arm_head_cm"] = min(t.find(Vector(q))[2] for q in pts[np.isin(cats, ["hand", "forearm"])][::3]) * 100
        out["hand_nose_z_cm"] = min((mw @ pb[f"hand_{s}"].head).z for s in "lr") * 100 - st["nose"].z * 100
        out["hand_over_elbow_cm"] = min((mw @ pb[f"hand_{s}"].head).z - (mw @ pb[f"lowerarm_{s}"].head).z for s in "lr") * 100
        out["elbow_shoulder_cm"] = max((mw @ pb[f"lowerarm_{s}"].head).z - (mw @ pb[f"upperarm_{s}"].head).z for s in "lr") * 100
        return out

    return pose, extra, ROPE_R


# ---------------------------------------------------------------------------------------------------------------------
# Machine hack squat

def make_hack_squat(c):
    """Machine hack squat on a sled running on rails at 45 degrees (REP Fitness). Back and head against the back pad,
    shoulders under the shoulder pads, hands on the handles. Feet shoulder width on the foot plate, toes a little out
    (ATHLEAN-X). The sled runs down the rails until the thighs are parallel to the plate (REP Fitness), the knees at
    about a right angle (Healthline), then back up, short of locking the knees (ATHLEAN-X).
    Solved as a squat with the trunk square to the plate, in the sled's own frame, then laid back onto the rails: the
    whole pose turned 45 degrees about the plate."""
    P, B = c.P, c.B
    k = B.height / 1.80
    RAIL = 45.0
    toe_out, half = 10.0, 0.16 * k
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    PX = 0.135 if c.figure and not c.female else 0.12    # his neck is thick: the shoulder pads stand a little wider
    TOP_KNEE = 5.5   # was 10: "top hip about 160 to 180, near-straight knees 165 to 180" (coach review, 21 December 2026, page 33)
    HANDLE_R = 0.016
    HX, HY, HP, HZ = 0.10, 0.12, -0.6, 0.12      # a figure's handles: out, forward and up from the shoulder joint, and the elbows' lean
    GRIP_R = HANDLE_R + 0.002 if c.figure else HANDLE_R + 0.005   # the fists close on a slightly thicker handle: the padded grip gives a little
    held = held_fingers(c, GRIP_R)
    # The machine: the plate's heel edge 25 cm off the floor.
    W = Matrix.Translation((0, 0, 0.25)) @ Matrix.Rotation(D(-RAIL), 4, "X")
    Wi = W.inverted()
    st = {"f": 0.25 * k, "zh": B.hip_centre.z, "top": B.hip_centre.z, "bot": B.hip_centre.z - 0.3, "lean": 0.0}

    def lay_back():
        P.fill()
        for n in list(P.pose):
            P.pose[n] = W @ P.pose[n]

    def handles():
        out = {}
        for s, sx in (("l", 1), ("r", -1)):
            sh = P.head(f"upperarm_{s}")
            out[s] = Vector((sx * (abs(sh.x) + 0.02), sh.y - 0.15, sh.z + 0.03))
            if c.figure:
                out[s] = Vector((sx * (abs(sh.x) + HX), sh.y - HY, sh.z + HZ))
        return out

    turns = {}

    def flat(zh):
        """The pose in the sled's frame (the plate level, the rails upright), hips at height zh."""
        P.reset()
        hc = Vector((0, st["f"], zh))
        p.trunk_pose(P, B, hc, st["lean"], neck=-st["lean"])
        legs_standing(c, al, ar, toe_out)
        g = handles()
        for s, sx in (("l", 1), ("r", -1)):
            turns[s] = rope_hand(P, s, g[s], (0, -1, 0), (-sx, 0, 0), (sx * 0.4, HP if c.figure else 0.3, -1), GRIP_R, held[s], turns.get(s))
        return g

    def thigh_level(zh):
        flat(zh)
        return min(P.head(f"thigh_{s}").z - P.head(f"calf_{s}").z for s in "lr")

    def knee_bend(zh):
        flat(zh)
        return min(180.0 - math.degrees((P.head(f"thigh_{s}") - P.head(f"calf_{s}")).angle(P.head(f"foot_{s}") - P.head(f"calf_{s}")))
                   for s in "lr")

    # The trunk tilted back on the hips as far as brings the upper back onto the pad: the pad touches the most
    # rearward point of the hips and of the back (the glutes stand proud of the back, more on her).
    def back_gap(lean):
        st["lean"] = lean
        flat(B.hip_centre.z)
        pts, cats, kinds = points(c)
        hz = B.hip_centre.z
        tr = (cats == "trunk") & (kinds != "eyes")
        upper = float(pts[tr & (pts[:, 2] > hz + 0.10) & (pts[:, 2] < hz + 0.45), 1].max())
        low = float(pts[np.isin(cats, ["trunk", "leg"]) & (kinds != "eyes") & (pts[:, 2] > hz - 0.15) & (pts[:, 2] < hz + 0.10), 1].max())
        return (low - upper) - 0.01
    st["lean"] = p.bisect(back_gap, -15.0, 0.0, iters=10) if back_gap(-15.0) < 0 < back_gap(0.0) else (
        0.0 if back_gap(0.0) <= 0 else -15.0)
    # Feet in front of the hips: as far as puts the knees at about 100 degrees when the thighs are level.
    hz0 = B.hip_centre.z

    def bend_at_level(f):
        st["f"] = f
        st["bot"] = p.bisect(thigh_level, hz0 - 0.70, hz0 - 0.05, iters=14)
        # 106 for him, 103 for her (21 December 2026, second pass): his top hip was 156 to 157, hers 159.96 (spec 160 to 180). Bending further at
        # the level thighs brings his feet back under the hips, which opens the hip at the top; straighter knees did not
        # (2.5 opened it 1 degree and tripped the knees-not-locked check).
        return knee_bend(st["bot"]) - (103.0 if c.female else 106.0)
    st["f"] = p.bisect(bend_at_level, 0.45 * k, 0.10 * k, iters=12) if bend_at_level(0.45 * k) < 0 < bend_at_level(0.10 * k) else 0.30 * k
    bend_at_level(st["f"])
    bot = st["bot"]
    st["top"] = p.bisect(lambda z: knee_bend(z) - TOP_KNEE, bot, hz0 + 0.05, iters=14)

    def at(u):
        zh = lerp(st["top"], st["bot"], u)
        g = flat(zh)
        lay_back()
        return zh, g

    # The pads, in the sled's frame at the top, from the body's own surface.
    flat(st["top"])
    pts, cats, kinds = points(c)
    trunk = pts[np.isin(cats, ["trunk", "pelvis", "hips"]) | (cats == "head")]
    tr = np.isin(cats, ["trunk"]) & (kinds != "eyes")
    back = float(pts[tr & (pts[:, 2] > st["top"] + 0.10) & (pts[:, 2] < st["top"] + 0.45), 1].max())
    hips_y = float(pts[np.isin(cats, ["trunk", "leg"]) & (kinds != "eyes") & (pts[:, 2] < st["top"] + 0.10) &
                       (pts[:, 2] > st["top"] - 0.15), 1].max())
    pad_y = max(back, hips_y) + 0.004
    sh_top = {}
    for s, sx in (("l", 1), ("r", -1)):
        near = (np.abs(pts[:, 0] - sx * PX * k) < 0.04) & (np.abs(pts[:, 1] - P.head(f"upperarm_{s}").y) < 0.06) & \
            ~np.isin(cats, ["head", "hand", "forearm", "upperarm"])
        sh_top[s] = float(pts[near, 2].max())
    g0 = settle(c, lambda: flat(st["top"])) if c.figure else handles()     # where the hands hold them, not where the shoulders end up
    sled_z0 = st["top"]
    plate_y0, plate_y1 = min(P.head(f"ball_{s}").y for s in "lr") - 0.16, max(P.head(f"foot_{s}").y for s in "lr") + 0.10
    print("HACK feet %.1f cm in front of the hips, hips drop %.1f cm along the rails, back pad %.1f cm behind the hips' centre, "
          "trunk %.1f degrees back on the sled" % (st["f"] * 100, (st["top"] - st["bot"]) * 100, (pad_y - st["f"]) * 100, -st["lean"]))

    # Machine pieces, built in the sled's frame and then laid back: the plate and the rails stay, the sled moves.
    before = set(bpy.data.objects.keys())
    box("hack_plate", (0.62, plate_y1 - plate_y0, 0.04), (0, (plate_y0 + plate_y1) / 2, -0.02), "plate")
    rail_y = pad_y + 0.07 + 0.05
    top_z = sh_top["l"] + 0.30
    # Rails and plate arm end on the floor beam (they ran 10 cm through it: third-pass review, 22 December 2026, page 14).
    foot = -0.25
    while (W @ Vector((0, rail_y + 0.025, foot))).z < 0.05:
        foot += 0.005
    for sx in (1, -1):
        box(f"hack_rail{sx}", (0.05, 0.05, top_z + 0.05 - foot), (sx * 0.16, rail_y, (top_z + 0.05 + foot) / 2), "frame")
    box("hack_spine", (0.36, 0.05, 0.05), (0, rail_y, top_z), "frame")
    arm_y0, arm_y1 = plate_y1 - 0.06, rail_y
    while (W @ Vector((0, arm_y1, -0.09))).z < 0.05 and arm_y1 > arm_y0 + 0.05:
        arm_y1 -= 0.005
    box("hack_plate_arm", (0.08, arm_y1 - arm_y0, 0.05), (0, (arm_y0 + arm_y1) / 2, -0.065), "frame")
    fixed = [bpy.data.objects[n] for n in bpy.data.objects.keys() if n not in before]
    bpy.context.view_layer.update()   # the boxes' scale into their matrices
    for o in fixed:
        o.matrix_world = W @ o.matrix_world
    # Floor frame: from under the plate's front edge to under the top of the rails, and a post up to the rails.
    lo = W @ Vector((0, plate_y0, -0.04))
    hi = W @ Vector((0, rail_y, top_z))
    box("hack_base", (0.70, hi.y - lo.y + 0.30, 0.05), (0, (hi.y + lo.y) / 2, 0.025), "frame")
    box("hack_post", (0.08, 0.08, hi.z - 0.05), (0, hi.y + 0.02, (hi.z + 0.05) / 2), "frame")   # stands on the beam
    foot_post = W @ Vector((0, rail_y, foot))
    if foot_post.z > 0.06:
        box("hack_foot_post", (0.08, 0.08, foot_post.z - 0.05), (0, foot_post.y, (foot_post.z + 0.05) / 2), "frame")
    # The sled: back pad, shoulder pads and handles, made at the top and moved along the rails.
    sled = []
    # Up towards the shoulders, but only as far as the back stays behind the pad's face (within 6 mm): no head rest.
    pad_z1 = st["top"] + 0.45
    while pad_z1 < sh_top["l"] - 0.05:
        sl = tr & (pts[:, 2] > pad_z1) & (pts[:, 2] < pad_z1 + 0.02)
        if sl.any() and float(pts[sl, 1].max()) > pad_y + 0.006:
            break
        pad_z1 += 0.02
    pad_z0 = st["top"] - 0.18
    sled.append(box("hack_back_pad", (0.42, 0.07, pad_z1 - pad_z0), (0, pad_y + 0.035, (pad_z0 + pad_z1) / 2), "pad"))
    sled.append(box("hack_sled", (0.40, 0.05, pad_z1 - pad_z0 + 0.10), (0, pad_y + 0.095, (pad_z0 + pad_z1) / 2), "frame"))
    for s, sx in (("l", 1), ("r", -1)):
        y_sh = P.head(f"upperarm_{s}").y
        sled.append(box(f"hack_shoulder_pad_{s}", (0.10, 0.18, 0.07), (sx * PX * k, (y_sh + pad_y) / 2 - 0.02, sh_top[s] + 0.004 + 0.035), "pad"))
        sled.append(box(f"hack_pad_arm_{s}", (0.04, pad_y - y_sh + 0.10, 0.04), (sx * PX * k, (y_sh + pad_y) / 2 + 0.05, sh_top[s] + 0.09), "frame"))
        h = g0[s]
        sled.append(cyl(f"hack_handle_{s}", HANDLE_R, 0.15 if c.figure else 0.20, (h.x, h.y + (0.01 if c.figure else 0.04), h.z), "Y", "steel"))
        if c.figure:      # an arm from each handle back to the sled, so neither hangs in the air
            sled.append(box(f"hack_handle_arm_{s}", (0.03, pad_y + 0.12 - h.y - 0.07, 0.03), (h.x, (pad_y + 0.12 + h.y + 0.07) / 2, h.z), "frame"))
            sled.append(box(f"hack_handle_bar_{s}", (abs(h.x) + 0.015, 0.04, 0.04), (sx * (abs(h.x) + 0.015) / 2, pad_y + 0.10, h.z), "frame"))
    if c.figure:
        sled.append(box("hack_sled_top", (0.08, 0.04, g0["l"].z - pad_z1 + 0.02), (0, pad_y + 0.10, (g0["l"].z + pad_z1) / 2), "frame"))
    for o in sled:
        c.props[o.name] = o
    bpy.context.view_layer.update()
    rest = {o.name: o.matrix_world.copy() for o in sled}

    def pose(u, f=None):
        zh, g = at(u)
        move = W @ Matrix.Translation((0, 0, zh - sled_z0))
        return {"props": {n: move @ m for n, m in rest.items()}, "zh": zh}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world

        def jf(name, tail=False):
            b = pb[name]
            return Wi @ (mw @ (b.tail if tail else b.head))

        out = {}
        hl, hr = jf("thigh_l"), jf("thigh_r")
        mid = (hl + hr) / 2
        out["hip_line_cm"] = (mid.y - st["f"]) * 100
        out["thigh_level_deg"] = max(math.degrees(math.atan2(jf(f"thigh_{s}").z - jf(f"calf_{s}").z,
                                                             (jf(f"thigh_{s}") - jf(f"calf_{s}")).xy.length)) for s in "lr")
        out["knee_past_toe_cm"] = max((min(jf(f"ball_{s}").y, jf(f"ball_{s}", True).y) - jf(f"calf_{s}").y) for s in "lr") * 100
        out["knee_track_cm"] = min(abs(jf(f"calf_{s}").x) - abs(jf(f"foot_{s}").x) for s in "lr") * 100
        q = np.array([Wi @ Vector(v) for v in pts]) if len(pts) < 0 else (np.c_[pts, np.ones(len(pts))] @ np.array(Wi).T)[:, :3]
        shift = info["zh"] - sled_z0
        body = kinds != "eyes"
        tr = body & np.isin(cats, ["trunk"])
        band = tr & (q[:, 2] > info["zh"] + 0.10) & (q[:, 2] < info["zh"] + 0.45)
        out["back_pad_cm"] = (pad_y - float(q[band, 1].max())) * 100 if band.any() else 99.0
        ft = body & (cats == "foot")
        out["foot_plate_cm"] = float(q[ft, 2].min()) * 100
        heel = ft & (q[:, 1] > np.percentile(q[ft, 1], 85))
        if c.figure:      # by length, not by count of points: her shoe's points crowd round the ankle opening
            heel = ft & (q[:, 1] > q[ft, 1].max() - 0.3 * (q[ft, 1].max() - q[ft, 1].min()))
        out["heel_plate_cm"] = float(q[heel, 2].min()) * 100
        gaps = []
        for s, sx in (("l", 1), ("r", -1)):
            h = np.array(g0[s] + Vector((0, 0, shift)))
            hq = q[(cats == "hand") & (pts[:, 0] * sx > 0)] - h
            near = np.abs(hq[:, 1]) < 0.05
            gaps.append(float(np.linalg.norm(hq[near][:, [0, 2]], axis=1).min() - HANDLE_R) * 100)
        out["hand_handle_cm"] = min(gaps)
        return out

    return pose, extra, HANDLE_R


# ---------------------------------------------------------------------------------------------------------------------
# Seated hip abduction machine

def make_hip_abduction(c):
    """Seated hip abduction machine (PureGym, Gravitus, StrengthLog). Sitting upright, all the way back, back on the
    pad, hands on the handles. Pads on the outside of the knees, feet on the foot rests, the knees together to start.
    The knees are pushed apart as far as is comfortable, held a second, and brought back together slowly. The upper
    body stays still. Each leg turns as one piece about an upright axis through its hip joint, as the machine's arm it
    rests on does."""
    P, B = c.P, c.B
    # Coach review, 21 December 2026 (page 41): padded levers on the outer knees and thighs, feet supported. The
    # pads now run from the knee up the outer thigh and the foot rests are raised plates on posts.
    REST = 0.09                    # the foot rests' tops above the floor
    PAD_BACK, PAD_FRONT = 0.20, 0.05   # the knee pad's reach up the thigh, and forward past the knee
    ank_z = c.ank_z + REST
    hip_z = ank_z + B.shank + 0.01
    toe_out, half = 4.0, B.hip.x * 1.05
    OUT = 33.0 if c.figure else 40.0                     # each leg turned out at the widest, from pointing straight ahead
    HANDLE_R = 0.016
    GRIP_R = HANDLE_R + 0.002
    held = held_fingers(c, GRIP_R)
    st = {"a0": 0.0}

    P.reset()
    p.trunk_pose(P, B, Vector((0, 0, hip_z)), 0.0, neck=0.0)
    hips = {s: P.head(f"thigh_{s}") for s in "lr"}
    ay = hips["l"].y - math.sqrt(max(B.thigh ** 2 - (hips["l"].z - ank_z - B.shank) ** 2 - (half - hips["l"].x) ** 2, 0.01))
    ank0 = {s: Vector((sx * half, ay, ank_z)) for s, sx in (("l", 1), ("r", -1))}

    def turn(s, deg):
        """Turn about the upright axis through this hip joint, outwards for + degrees."""
        sx = 1 if s == "l" else -1
        h = hips[s]
        return Matrix.Translation((h.x, h.y, 0)) @ Matrix.Rotation(D(sx * deg), 4, "Z") @ Matrix.Translation((-h.x, -h.y, 0))

    def handles():
        return {s: Vector((sx * (abs(hips[s].x) + 0.24), hips[s].y + (0.08 if c.figure else 0.02), hip_z + ((-0.02 if c.female else -0.07) if c.figure else 0.02))) for s, sx in (("l", 1), ("r", -1))}

    turns = {}

    def angle(u):
        return lerp(st["a0"], OUT, u)

    def at(u):
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, hip_z)), 0.0, neck=0.0)
        a = angle(u)
        for s in "lr":
            ank = turn(s, a) @ ank0[s]
            p.leg_ik(P, s, ank, None, track=toe_out + a)
            p.place_foot(P, B, s, ank, toe_out + a)
        g = handles()
        for s, sx in (("l", 1), ("r", -1)):
            turns[s] = rope_hand(P, s, g[s], (0, -1, 0), (-sx, 0, 0), (sx * 0.6, 0.5, -0.4), GRIP_R, held[s], turns.get(s))
        return a

    def knee_gap(a0):
        st["a0"] = a0
        settle(c, lambda: at(0.0))
        pts, cats, kinds = points(c)
        lg = (cats == "leg") & (kinds != "eyes") & (pts[:, 2] > hip_z - 0.25)
        if c.figure:      # the knees' half of the thighs: a figure's thighs meet at the top however far apart the knees are
            lg &= pts[:, 1] < hips["l"].y - 0.55 * B.thigh
        lp, rp = pts[lg & (pts[:, 0] > 0)], pts[lg & (pts[:, 0] < 0)]
        from mathutils.kdtree import KDTree
        t = KDTree(len(rp))
        for i, q in enumerate(rp):
            t.insert(q, i)
        t.balance()
        return min(t.find(Vector(q))[2] for q in lp[::2])

    # Knees together to start: turned in until the knees are 2 cm apart, or straight ahead if they already are.
    st["a0"] = p.bisect(lambda a: knee_gap(a) - 0.02, -15.0, 10.0, iters=10) if knee_gap(-15.0) < 0.02 < knee_gap(10.0) else 0.0

    # The machine, from the body at the start.
    seat_top = 9.0
    for u in (1.0, 0.0):
        settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        under = np.isin(cats, ["trunk", "leg"]) & (kinds != "eyes") & (np.abs(pts[:, 1] - hips["l"].y) < 0.10)
        seat_top = min(seat_top, float(pts[under, 2].min()) + 0.004)
    if c.figure:      # the seat gives a little: the underside of the thighs moves 2 cm as they turn out
        seat_top += 0.0038
    # The back pad stops below the hair hanging down the back.
    hair = pts[(cats == "head") & (pts[:, 1] > hips["l"].y)]
    back_top = min(hip_z + 0.57, float(hair[:, 2].min()) - 0.03 if len(hair) else 9.0)
    tr = (cats == "trunk") & (kinds != "eyes") & (pts[:, 2] > hip_z + 0.10) & (pts[:, 2] < hip_z + 0.40)
    pad_y = float(pts[tr, 1].max()) + 0.004
    knee_pad = {}
    for s, sx in (("l", 1), ("r", -1)):
        kn = P.head(f"calf_{s}")
        band = (cats == "leg") & (np.abs(pts[:, 2] - kn.z) < 0.06) & (pts[:, 1] > kn.y - PAD_FRONT) & (pts[:, 1] < kn.y + PAD_BACK) & (pts[:, 0] * sx > 0)
        q = np.c_[pts[band], np.ones(band.sum())] @ np.array(turn(s, st["a0"]).inverted()).T
        knee_pad[s] = (float(np.abs(q[:, 0]).max()) - 0.001, kn.copy())
    print("ABDUCTION knees start %.1f degrees %s, out %.0f degrees, seat %.2f m, hips %.2f m up" % (
        abs(st["a0"]), "in" if st["a0"] < 0 else "out", OUT, seat_top, hip_z))

    box("abd_seat", (0.46, 0.42, 0.08), (0, hips["l"].y + 0.03, seat_top - 0.04), "pad")
    box("abd_seat_post", (0.08, 0.08, seat_top - 0.08), (0, hips["l"].y + 0.05, (seat_top - 0.08) / 2), "frame")
    box("abd_back", (0.34, 0.07, back_top - hip_z - 0.07), (0, pad_y + 0.035, (back_top + hip_z + 0.07) / 2), "pad")
    box("abd_back_post", (0.06, 0.06, hip_z + 0.50), (0, pad_y + 0.10, (hip_z + 0.50) / 2), "frame")
    if c.figure:      # a beam and a cross foot: the solid floor slab was the largest shape in the picture
        box("abd_base", (0.10, 0.90, 0.04), (0, hips["l"].y - 0.10, 0.02), "frame")
        box("abd_foot", (0.50, 0.08, 0.04), (0, pad_y + 0.10, 0.02), "frame")
    else:
        box("abd_base", (0.80, 1.10, 0.04), (0, hips["l"].y - 0.20, 0.02), "frame")
    g0 = handles()
    for s, sx in (("l", 1), ("r", -1)):
        cyl(f"abd_handle_{s}", HANDLE_R, 0.20, (g0[s].x, g0[s].y, g0[s].z), "Y", "steel")
        box(f"abd_handle_post_{s}", (0.04, 0.04, g0[s].z - seat_top + 0.06), (g0[s].x, g0[s].y + 0.10, (g0[s].z + seat_top - 0.06) / 2), "frame")
    # Each leg's arm: the knee pad outside the knee, the foot rest under the foot, the post between them, turned about
    # the hip's upright axis.
    arm_rest = {}
    for s, sx in (("l", 1), ("r", -1)):
        px, kn = knee_pad[s]
        a = ank0[s]
        a_rot = turn(s, st["a0"]).inverted()
        k_local = a_rot @ kn
        made = [box(f"abd_knee_pad_{s}", (0.07, PAD_FRONT + PAD_BACK, 0.17), (sx * (px + 0.035), k_local.y + (PAD_BACK - PAD_FRONT) / 2, k_local.z), "pad"),
                box(f"abd_foot_rest_{s}", (0.15, 0.28, 0.035), (a.x, a.y - 0.03, REST - 0.0175), "pad"),
                box(f"abd_foot_post_{s}", (0.06, 0.06, REST - 0.035), (a.x, a.y - 0.01, (REST - 0.035) / 2), "frame"),
                box(f"abd_arm_{s}", (0.04, 0.04, k_local.z), (sx * (px + 0.09), k_local.y, k_local.z / 2), "frame"),
                box(f"abd_arm_foot_{s}", (abs(px + 0.09 - abs(a.x)) + 0.04, 0.04, 0.04), (sx * (px + 0.09 + abs(a.x)) / 2, a.y - 0.01, 0.02), "frame")]
        for o in made:
            c.props[o.name] = o
    bpy.context.view_layer.update()
    for s in "lr":
        for n in (f"abd_knee_pad_{s}", f"abd_foot_rest_{s}", f"abd_foot_post_{s}", f"abd_arm_{s}", f"abd_arm_foot_{s}"):
            arm_rest[n] = (s, bpy.data.objects[n].matrix_world.copy())

    def pose(u, f=None):
        a = at(u)
        return {"props": {n: turn(s, a) @ m for n, (s, m) in arm_rest.items()}, "a": a}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        a = info["a"]
        out = {}
        ang = []
        for s, sx in (("l", 1), ("r", -1)):
            th = (mw @ pb[f"calf_{s}"].head) - (mw @ pb[f"thigh_{s}"].head)
            ang.append(math.degrees(math.atan2(sx * th.x, -th.y)))
        out["thigh_out_l_deg"], out["thigh_out_r_deg"] = ang
        kl, kr = (mw @ pb["calf_l"].head), (mw @ pb["calf_r"].head)
        out["knee_apart_cm"] = (kl - kr).length * 100
        body = kinds != "eyes"
        under = np.isin(cats, ["trunk", "leg"]) & body & (np.abs(pts[:, 1] - hips["l"].y) < 0.10)
        out["seat_cm"] = (float(pts[under, 2].min()) - seat_top) * 100
        tr = (cats == "trunk") & body & (pts[:, 2] > hip_z + 0.10) & (pts[:, 2] < hip_z + 0.40)
        out["back_pad_cm"] = (pad_y - float(pts[tr, 1].max())) * 100
        pads, feet = [], []
        for s, sx in (("l", 1), ("r", -1)):
            px, kn = knee_pad[s]
            inv = np.array(turn(s, a).inverted())
            lg = (cats == "leg") & body & (pts[:, 0] * sx > 0)
            q = np.c_[pts[lg], np.ones(lg.sum())] @ inv.T
            kl_ = turn(s, st["a0"]).inverted() @ kn
            band = (np.abs(q[:, 2] - kl_.z) < 0.06) & (q[:, 1] > kl_.y - PAD_FRONT) & (q[:, 1] < kl_.y + PAD_BACK)
            pads.append((px - float(np.abs(q[band, 0]).max())) * 100)
            ft = (cats == "foot") & body & (pts[:, 0] * sx > 0)
            feet.append((float(pts[ft, 2].min()) - REST) * 100)
        out["knee_pad_cm"] = max(pads)
        out["foot_rest_cm"] = max(feet)
        gaps = []
        for s, sx in (("l", 1), ("r", -1)):
            h = np.array(g0[s])
            hq = pts[(cats == "hand") & (pts[:, 0] * sx > 0)] - h
            near = np.abs(hq[:, 1]) < 0.05
            gaps.append(float(np.linalg.norm(hq[near][:, [0, 2]], axis=1).min() - HANDLE_R) * 100)
        out["hand_handle_cm"] = min(gaps)
        return out

    return pose, extra, HANDLE_R


# ---------------------------------------------------------------------------------------------------------------------
# Single-arm dumbbell row

def make_single_arm_db_row(c):
    """Single-arm dumbbell row (PureGym, Gravitus): the right knee and right hand on a flat bench, the left foot flat on
    the floor, the trunk hinged close to parallel with a flat back. The dumbbell in the left hand, palm facing in,
    hangs straight under the shoulder; the elbow is pulled back towards the hip, close to the side, forearm upright,
    until it is just past the trunk. One second at the top, two seconds down. Shoulders and hips stay square."""
    P, B = c.P, c.B
    hand_frames(c)
    r = 0.015
    c.props["db_l"], reach_in = make_dumbbell("db_l", r, c.female)
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    go = p.grip_out(r)
    ARM, OUT, TILT = 18.0, 8.0, 0.0     # the top: upper arm from the line down the trunk, turned out, forearm from plumb
    KNEE_L, SUPPORT = 20.0, 10.0        # the standing knee's bend; the bench arm's elbow bend
    toe_out = 10.0
    FWD = 0.055 if c.figure else 0.06
    d = straight_reach(c, 174.0)
    upper = (P.rest["lowerarm_l"].translation - P.rest["upperarm_l"].translation).length
    fore = (P.rest["hand_l"].translation - P.rest["lowerarm_l"].translation).length
    l1 = (P.rest["calf_r"].translation - P.rest["thigh_r"].translation).length
    l2 = (P.rest["foot_r"].translation - P.rest["calf_r"].translation).length
    st = {"lean": 75.0, "hz": c.ank_z + B.thigh + B.shank - 0.05, "beta": 0.0, "bench": 0.40,
          "x": B.shoulder.x - 0.01, "wide": 0.0, "arm": ARM, "drop": 0.0}
    foot_x = B.hip.x * 2.6

    def flex(a, b, cc):
        return math.degrees((P.head(b) - P.head(a)).angle(P.head(cc) - P.head(b)))

    def hand_r():
        sh = P.head("upperarm_r")
        # 2 mm above the pad (was 1 mm into it): the man's thicker palm measured 0.9 cm into the pad, the check allows 0.8.
        return Vector((sh.x + 0.01, sh.y - 0.02, st["bench"] + c.palm["r"][2] + 0.002))

    def body():
        P.reset()
        lean = st["lean"]
        p.trunk_pose(P, B, Vector((0, 0, st["hz"])), lean, neck=(-0.24 if c.figure else -0.25) * lean, head=-0.08 * lean)
        hl = P.head("thigh_l")
        ank = Vector((foot_x, hl.y - 0.10, c.ank_z))
        p.leg_ik(P, "l", ank, None, track=toe_out)
        p.place_foot(P, B, "l", ank, toe_out)
        hr = P.head("thigh_r")
        b = D(st["beta"])
        ank_r = hr + Vector((0, 0, -l1)) + l2 * Vector((0, math.cos(b), -math.sin(b)))
        p.leg_ik(P, "r", ank_r, Vector((0, -1, 0)))
        rz = p.rot_z(-1 * -ms.rest_yaw(P, "r"))
        rr = p.rot_x(150.0) @ rz
        P.pose["foot_r"] = Matrix.Translation(ank_r) @ (rr @ P.rest["foot_r"].to_3x3()).to_4x4()
        P.pose["ball_r"] = Matrix.Translation(ank_r + foot_offset(c, "r", 150.0)) @ (rr @ P.rest["ball_r"].to_3x3()).to_4x4()
        p.arm_ik(P, "r", hand_r(), Vector((-0.4, 1.0, 0.2)))
        flat_hand(c, "r", yaw_out=6.0, floor=st["bench"])

    def low(cat, near_y, half, side):
        pts, cats, kinds = points(c)
        sel = (cats == cat) & (np.abs(pts[:, 1] - near_y) < half) & (pts[:, 0] * (1 if side == "l" else -1) > 0)
        return float(pts[sel, 2].min())

    for _ in range(3):
        def kl(hz):
            st["hz"] = hz
            body()
            return flex("thigh_l", "calf_l", "foot_l") - KNEE_L
        st["hz"] = p.bisect(kl, c.ank_z + 0.5, c.ank_z + B.thigh + B.shank, iters=14)
        settle(c, body)
        st["bench"] = low("leg", P.head("calf_r").y, 0.06, "r") + 0.003

        def shin(beta):
            st["beta"] = beta
            body()
            return low("leg", P.head("foot_r").y - 0.07, 0.05, "r") - st["bench"] - 0.001
        st["beta"] = p.bisect(shin, -15.0, 25.0, iters=12) if shin(-15.0) * shin(25.0) < 0 else st["beta"]

        def lean(a):
            st["lean"] = a
            body()
            return elbow_flex(P, "r") - SUPPORT
        if lean(50.0) * lean(88.0) < 0:
            st["lean"] = p.bisect(lean, 50.0, 88.0, iters=14)
        else:
            st["lean"] = 88.0 if lean(88.0) < 0 else 50.0

    def ends():
        sh = P.head("upperarm_l")
        dx = st["x"] - abs(sh.x)
        # The hanging dumbbell 6 cm ahead of plumb, towards the head: the arm hangs a few degrees forward of the
        # trunk's perpendicular (the spec: upper arm 75 to 100 degrees from the trunk line; 3 cm left the longer arms
        # of round 6 at 73 to 74).
        low_ = sh + Vector((dx, go - FWD, -math.sqrt(max(d * d - dx * dx - FWD ** 2, 0.01)) - p.GRIP_ALONG - st["drop"]))
        hc, sc = (P.head("thigh_l") + P.head("thigh_r")) / 2, shoulders(P)
        down = (hc - sc).normalized()
        dorsal = Vector((0, -down.z, down.y)).normalized()
        a, o = D(st["arm"]), D(OUT)
        elbow = sh + upper * (math.cos(a) * down + math.sin(a) * (math.cos(o) * dorsal + math.sin(o) * Vector((1, 0, 0))))
        wrist = elbow + fore * Vector((0, -math.sin(D(TILT)), -math.cos(D(TILT))))
        high = wrist + Vector((st["wide"], go, -p.GRIP_ALONG))
        return low_, high, (elbow - sh).normalized()

    def arm(u):
        low_, high, pole = ends()
        g = low_.lerp(high, u)
        p.hand_on_bar(P, "l", g, palm_hint=(0, 1, 0.2), elbow_pole=tuple(pole), bar_r=r)
        wr = P.head("hand_l")
        axis = P.matrix("hand_l").to_3x3().col[1]
        turn = Matrix.Translation(wr) @ Matrix.Rotation(-math.pi / 2, 4, axis) @ Matrix.Translation(-wr)
        P.pose["hand_l"] = turn @ P.matrix("hand_l")
        for n in list(P.pose):
            if n.endswith("_l") and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                P.pose[n] = turn @ P.pose[n]
        return figure_handle(c, "l", r, turn @ Matrix.Translation(g))

    def at(u):
        body()
        return arm(u)

    def gap(u):
        g = settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        return dumbbell_gaps(g, pts, cats, r, head_r, head_l, reach_in)[1]

    def arm_to_trunk():
        down = (P.head("thigh_l") + P.head("thigh_r")) / 2 - shoulders(P)
        return math.degrees((P.head("lowerarm_l") - P.head("upperarm_l")).angle(down))

    def fit_arm():
        for _ in range(4):
            settle(c, lambda: at(1.0))
            st["arm"] += ARM - arm_to_trunk()

    fit_arm()
    for _ in range(40):
        if min(gap(u) for u in (0.0, 0.3, 0.6, 0.8, 1.0)) >= 0.02:
            break
        st["x"] += 0.005
        st["wide"] += 0.005
    fit_arm()

    def short(drop):
        st["drop"] = drop
        settle(c, lambda: at(0.0))
        return 6.0 - elbow_flex(P, "l")
    st["drop"] = p.bisect(short, -0.03, 0.03, iters=14)
    settle(c, lambda: at(1.0))
    print("SAROW lean %.1f, hips %.2f m, bench %.2f m, shin %.1f, standing knee %.0f, bench elbow %.0f; top: arm %.1f from "
          "the trunk, elbow %.0f, wide %.3f, gap %.1f cm" % (
              st["lean"], st["hz"], st["bench"], st["beta"], flex("thigh_l", "calf_l", "foot_l"), elbow_flex(P, "r"),
              arm_to_trunk(), elbow_flex(P, "l"), st["wide"], gap(1.0) * 100))
    at(0.0)
    held = {n: P.matrix("hand_l").inverted() @ m for n, m in P.pose.items()
            if n.endswith("_l") and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}

    # The bench, under the right knee and hand.
    settle(c, lambda: at(0.0))
    kn, hr_, ft = P.head("calf_r"), hand_r(), P.head("foot_r")
    x0, x1 = hr_.x - 0.07, max(kn.x + 0.08, -0.01)
    y0, y1 = hr_.y - (0.24 if c.figure else 0.12), ft.y - 0.02     # a figure: the fingers on the pad too
    make_bench(y0, y1, st["bench"], width=x1 - x0, x=(x0 + x1) / 2)

    def pose(u, f=None):
        g = at(u)
        for n, m in held.items():
            P.pose[n] = P.matrix("hand_l") @ m
        return {"props": {"db_l": g}}

    def extra(info, pts, cats, kinds):
        hand, body_ = dumbbell_gaps(info["props"]["db_l"], pts, cats, r, head_r, head_l, reach_in)
        leg = np.isin(cats, ["leg", "foot"])
        legs = dumbbell_gaps(info["props"]["db_l"], pts[leg], cats[leg], r, head_r, head_l, reach_in)[1]
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        m3 = mw.to_3x3()
        palm = math.degrees((m3 @ pb["hand_l"].matrix.to_3x3().col[2]).angle(Vector((-1, 0, 0))))
        J = {n: mw @ pb[n].head for n in ("thigh_l", "thigh_r", "upperarm_l", "upperarm_r", "calf_r")}
        hip = (J["thigh_l"] + J["thigh_r"]) / 2
        sho = (J["upperarm_l"] + J["upperarm_r"]) / 2
        mid = info["props"]["db_l"].translation
        hl = J["thigh_l"] - J["thigh_r"]
        body = kinds != "eyes"
        kb = (cats == "leg") & body & (pts[:, 0] < 0) & (np.abs(pts[:, 1] - J["calf_r"].y) < 0.06)
        hb = (cats == "hand") & body & (pts[:, 0] < 0)
        fl = (cats == "foot") & body & (pts[:, 0] > 0)
        return {"hand_db_cm": hand * 100, "db_body_cm": body_ * 100, "db_leg_cm": legs * 100,
                "db_along": (mid - hip).dot(sho - hip) / (sho - hip).length_squared, "palm_in_deg": palm,
                "hips_roll_deg": math.degrees(math.atan2(abs(hl.z), math.hypot(hl.x, hl.y))),
                "knee_bench_cm": (float(pts[kb, 2].min()) - st["bench"]) * 100,
                "hand_bench_cm": (float(pts[hb, 2].min()) - st["bench"]) * 100,
                "foot_floor_cm": float(pts[fl, 2].min()) * 100}

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Door frame row

def make_door_frame_row(c):
    """Door frame row (BodBot, LoadMuscle): one hand on the side of a door frame at about shoulder height, the feet
    shoulder-width apart in front of it, leaning back until the arm is straight with the body straight from head to
    heels. The body is pulled into the frame by bending the elbow and squeezing the shoulder blade back, held, then
    lowered slowly. No momentum, no shrugging. The other arm hangs by the side."""
    P, B = c.P, c.B
    POST_R = 0.016                 # the frame’s rounded edge, 3.2 cm across
    GRIP_R = POST_R + 0.002
    held = held_fingers(c, GRIP_R)
    LEAN0, TOP_FLEX, KNEE = 28.0, 120.0, 8.0
    toe_out, half = 6.0, B.hip.x * 2.0
    d = straight_reach(c, 174.0)
    t, s_ = B.thigh, B.shank
    leg = math.sqrt(t * t + s_ * s_ + 2 * t * s_ * math.cos(D(KNEE)))
    st = {"phi": LEAN0, "turn": None}
    post = Vector((B.shoulder.x + 0.04, -0.6, 1.3))   # just outside the left shoulder and the left foot

    def body(phi):
        P.reset()
        ph = D(phi)
        up = math.sqrt(max(leg * leg - (half - B.hip.x) ** 2, 0.01))
        hc = Vector((0, up * math.sin(ph), c.ank_z + up * math.cos(ph)))
        p.trunk_pose(P, B, hc, -phi, neck=0.0, head=0.0)
        for s, sx in (("l", 1), ("r", -1)):
            ank = Vector((sx * half, 0, c.ank_z))
            p.leg_ik(P, s, ank, Vector((0, -1, 0)), track=toe_out)
            p.place_foot(P, B, s, ank, toe_out)
        sc = shoulders(P)
        down = (hc - sc).normalized()
        sr = P.head("upperarm_r")
        p.arm_ik(P, "r", sr + down * (d * 0.98) + Vector((-0.05, 0, 0)), Vector((-0.2, 1.0, 0)))
        curl_fingers(P, "r")

    def arm():
        st["turn"] = rope_hand(P, "l", post, (0, 0, 1), (-1, 0, 0), Vector((0.0, 0.6, -1.0)), GRIP_R, held["l"], st["turn"])

    def at(phi):
        body(phi)
        arm()

    # The frame: at the start the arm is 6 degrees short of straight, the hand at about shoulder height.
    body(0.0)
    post.z = P.head("upperarm_l").z - 0.12
    body(LEAN0)
    sh = P.head("upperarm_l")
    reach = d + p.GRIP_ALONG
    post.y = sh.y - math.sqrt(max(reach ** 2 - (post.x - sh.x) ** 2 - (post.z - sh.z) ** 2, 0.01))

    def short(y):
        post.y = y
        settle(c, lambda: at(LEAN0))
        return elbow_flex(P, "l") - 6.0
    if short(post.y - 0.05) * short(post.y + 0.08) < 0:
        post.y = p.bisect(short, post.y - 0.05, post.y + 0.08, iters=14)

    def top(phi):
        settle(c, lambda: at(phi))
        return elbow_flex(P, "l") - TOP_FLEX
    phi1 = p.bisect(top, -3.0, LEAN0, iters=14) if top(-3.0) * top(LEAN0) < 0 else 0.0
    settle(c, lambda: at(phi1))
    print("DOORROW post (%.3f, %.3f, %.3f), lean %.1f to %.1f, elbow %.0f to %.0f" % (
        post.x, post.y, post.z, LEAN0, phi1, 6.0, elbow_flex(P, "l")))

    # A doorway: two upright posts 0.85 m apart and a header, the hand on the left one.
    W, HGT = 0.85, 2.05
    cyl("door_post_l", POST_R, HGT, (post.x, post.y, HGT / 2), "Z", "frame")
    cyl("door_post_r", POST_R, HGT, (post.x - W, post.y, HGT / 2), "Z", "frame")
    box("door_head", (W + 2 * POST_R, 2 * POST_R, 0.06), (post.x - W / 2, post.y, HGT + 0.03), "frame")

    def pose(u, f=None):
        phi = lerp(LEAN0, phi1, u)
        at(phi)
        return {"lean_back": phi}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        J = {n: mw @ pb[n].head for n in ("thigh_l", "thigh_r", "upperarm_l", "upperarm_r", "foot_l", "foot_r")}
        hip = (J["thigh_l"] + J["thigh_r"]) / 2
        sho = (J["upperarm_l"] + J["upperarm_r"]) / 2
        ank = (J["foot_l"] + J["foot_r"]) / 2
        v = sho - ank
        body = kinds != "eyes"
        hd = (cats == "hand") & body & (pts[:, 0] > 0) & (np.abs(pts[:, 2] - post.z) < 0.07)
        hand = float(np.hypot(pts[hd, 0] - post.x, pts[hd, 1] - post.y).min()) - POST_R
        tr = (cats == "trunk") & body
        chest = float(np.hypot(pts[tr, 0] - post.x, pts[tr, 1] - post.y).min()) - POST_R
        hl = J["thigh_l"] - J["thigh_r"]
        return {"body_back_deg": math.degrees(math.atan2(v.y, v.z)),
                "body_line_deg": math.degrees((sho - hip).angle(hip - ank)),
                "hand_frame_cm": hand * 100, "chest_frame_cm": chest * 100,
                "hips_roll_deg": math.degrees(math.atan2(abs(hl.z), math.hypot(hl.x, hl.y)))}

    return pose, extra, POST_R


# ---------------------------------------------------------------------------------------------------------------------
# Pike push-up

def make_pike_push_up(c):
    """Pike push-up (NASM, Coach, PureGym, Hinge Health): an inverted V on the hands and toes, legs straight, back
    straight, head in line, hands a little wider than the shoulders. The elbows bend, tucked back at about 45 degrees,
    and the head comes down towards the floor between the hands until it is just above it; a pause, then the arms
    press back to straight without locking. The trunk keeps its angle: the hips travel forward and down with it."""
    P, B = c.P, c.B
    hand_frames(c)
    # HIP 56 (was 64): "feet closer so the hips stack more over the shoulders, a high inverted V" (coach review,
    # 21 December 2026, page 44).
    # HEAD_GAP 0.057 (was 0.03) and the hips travel forward as the arms bend (OPEN: the trunk tips this many degrees
    # towards upright at the bottom; -9 for her and -7 for him put the head 9 to 12 cm ahead of the hands), so the head stops clear of the floor, the forearms
    # more upright (third-pass review, 22 December 2026, page 15).
    # A figure (26 December 2026 notes: head clear of the mat, forearms more nearly upright, elbows back and out): the
    # hands a little wider, the chin tucked, the hips a little further forward, the head 5.9 cm off the floor.
    HIP, PITCH, TOP_ELBOW, HEAD_GAP = 56.0, 70.0, 5.0, 0.057
    OPEN, NECK, WIDE = (-10.0 if c.female else -9.0), 10.0, 1.25   # NECK: the chin tucks this much by the bottom, so the head stays within reach of the hands
    if c.figure:
        HIP, OPEN, NECK, WIDE, HEAD_GAP = (55.0, -11.5, 24.0, 1.46, 0.085) if c.female else (56.0, -9.5, 20.0, 1.46, 0.085)
    hand_x = B.shoulder.x * WIDE
    hx = {"l": hand_x, "r": hand_x}
    balls, pitch = even_toes(c, B.hip.x * 1.1, PITCH, theta=45.0)
    wz = {s: c.palm[s][2] - 0.001 for s in "lr"}
    d = straight_reach(c, 180.0 - TOP_ELBOW)
    st = {"theta": 50.0, "wy": -0.8}
    pole = ((1.0 if c.female else 1.25) if c.figure else 0.85, 1.0, 0.4)   # elbows out at about 40 degrees: from the side the forearms stand more upright

    def lean_for(theta):
        # The trunk's angle from upright for a hip angle of HIP between the legs and the trunk.
        return 90.0 + (180.0 - HIP - theta)

    LEAN = {"v": lean_for(50.0)}
    LEAN0 = None

    def body(theta):
        prone(c, theta, balls, pitch, neck=NECK * (LEAN0 - LEAN["v"]) / abs(OPEN) if LEAN0 else 0.0, lean=LEAN["v"])

    def arms():
        for side, sx in (("l", 1), ("r", -1)):
            p.arm_ik(P, side, Vector((sx * hx[side], st["wy"], wz[side])), Vector((sx * pole[0], pole[1], pole[2])))
            flat_hand(c, side, yaw_out=8.0, floor=0.0)

    def hip_angle():
        hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
        ank = (P.head("foot_l") + P.head("foot_r")) / 2
        return math.degrees((shoulders(P) - hc).angle(ank - hc))

    def set_lean(theta):
        def f(lean):
            LEAN["v"] = lean
            body(theta)
            return hip_angle() - HIP
        LEAN["v"] = p.bisect(f, 90.0, 179.0, iters=14) if f(90.0) * f(179.0) < 0 else LEAN["v"]

    # The top: the legs at theta from the floor, the trunk HIP degrees from them, the arms straight along the line of
    # the trunk to the floor. theta is the one that puts the hands on the floor. The arms are placed before the
    # shoulders are read: the shoulder blades follow the arms overhead.
    def reach_floor(theta):
        set_lean(theta)
        z = 0.0
        for _ in range(4):
            settle(c, lambda: (body(theta), arms()))
            sh = P.head("upperarm_l")
            hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
            down = (shoulders(P) - hc).normalized()
            along = math.sqrt(max(d * d - (hand_x - abs(sh.x)) ** 2, 0.01))
            w = sh + down * along
            st["wy"], z = w.y, w.z
        return z - wz["l"]
    theta0 = p.bisect(reach_floor, 25.0, 85.0, iters=16)
    reach_floor(theta0)
    # The palms flat on the floor, not into it: the steep forearms carry the heel of the hand lower than on a push-up.
    settle(c, lambda: (body(theta0), arms()))
    pts, cats, kinds = points(c)
    for side, sx in (("l", 1), ("r", -1)):
        hs = (cats == "hand") & (kinds != "eyes") & (pts[:, 0] * sx > 0)
        wz[side] -= float(pts[hs, 2].min()) - 0.001
    theta0 = p.bisect(reach_floor, 25.0, 85.0, iters=16)
    reach_floor(theta0)

    # The right arm is not the left's mirror: its hand goes a little wider or narrower until its elbow matches.
    def right(x):
        hx["r"] = x
        settle(c, lambda: (body(theta0), arms()))
        return elbow_flex(P, "r") - TOP_ELBOW
    if right(hand_x - 0.06) * right(hand_x + 0.08) < 0:
        hx["r"] = p.bisect(right, hand_x - 0.06, hand_x + 0.08, iters=14)
    else:
        hx["r"] = hand_x

    LEAN0 = LEAN["v"]

    def at(theta):
        # The hips open towards the bottom: k is 0 at the top, 1 where the legs reach theta0 - 30.
        k = max(0.0, min(1.0, (theta0 - theta) / 30.0))
        LEAN["v"] = LEAN0 + OPEN * smoother(k)
        body(theta)
        arms()

    def head_gap(theta):
        settle(c, lambda: at(theta))
        pts, cats, kinds = points(c)
        return float(pts[(cats == "head") & (kinds != "eyes"), 2].min()) - HEAD_GAP
    theta1 = p.bisect(head_gap, theta0 - 35.0, theta0, iters=16)
    settle(c, lambda: at(theta0))
    e0 = elbow_flex(P, "l")
    settle(c, lambda: at(theta1))
    print("PIKE legs %.1f to %.1f from the floor, trunk %.1f from upright, hands y %.3f, elbows %.0f to %.0f" % (
        theta0, theta1, LEAN["v"], st["wy"], e0, elbow_flex(P, "l")))
    if not c.figure:     # a figure is drawn from just under floor level, where a mat would hide its hands and toes (review, 26 December 2026)
        make_mat(st["wy"] - 0.25, balls["l"].y + 0.25, 0.9)

    def pose(u, f=None):
        at(lerp(theta0, theta1, u))
        return {}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        J = {n: mw @ pb[n].head for n in ("thigh_l", "thigh_r", "upperarm_l", "upperarm_r", "foot_l", "foot_r")}
        hip = (J["thigh_l"] + J["thigh_r"]) / 2
        sho = (J["upperarm_l"] + J["upperarm_r"]) / 2
        ank = (J["foot_l"] + J["foot_r"]) / 2
        body_ = kinds != "eyes"
        head = (cats == "head") & body_
        hq = pts[head]
        lo = hq[hq[:, 2] < hq[:, 2].min() + 0.02]
        return {"hip_angle_deg": math.degrees((sho - hip).angle(ank - hip)),
                "head_floor_cm": float(hq[:, 2].min()) * 100,
                "head_x_cm": float(np.abs(lo[:, 0].mean())) * 100,
                "head_hands_cm": float(lo[:, 1].mean() - st["wy"]) * 100,
                "hand_floor_cm": float(pts[(cats == "hand") & body_, 2].min()) * 100,
                "foot_floor_cm": float(pts[(cats == "foot") & body_, 2].min()) * 100,
                "low_trunk_cm": float(pts[(cats == "trunk") & body_, 2].min()) * 100}

    return pose, extra, 0.0


# ---------------------------------------------------------------------------------------------------------------------
# Bodyweight single-leg Romanian deadlift

def make_bw_single_leg_rdl(c, db=False):
    """Bodyweight single-leg Romanian deadlift (Peloton, Coach, StrengthLog): standing on the left leg, knee soft,
    the right leg goes back as the hips hinge, back flat, until the trunk and the back leg make one line about
    parallel to the floor. Hips and shoulders stay square to the floor, the back foot flexed, the hands reaching
    down, the eyes on the floor ahead. Back up by driving the hips forward, the right foot down beside the left."""
    P, B = c.P, c.B
    # The woman hinges to 70 (the spec: trunk 60 to 95): at 78 her hips went back so far to balance that the
    # standing shin leaned behind vertical and the hip closed past 75.
    # The woman at 70 (19 December 2026, coach to check): at 78 her hip closed to 71 and the shin tipped 11 back, at 74
    # with knee 27 the hip was 72; at 70 one point is left in each clip (shin -10, upper arm 69).
    LEAN, KNEE0, KNEE1, ARM = ((71.5 if c.figure else 70.0) if c.female else 78.0), 8.0, 20.0, 172.0
    half = B.hip.x
    toe_out = 4.0
    al = Vector((half, 0, c.ank_z))
    ar_floor = Vector((-half, 0, c.ank_z + 0.006))   # resting lightly beside the standing foot
    t, s_ = B.thigh, B.shank
    l1 = (P.rest["calf_r"].translation - P.rest["thigh_r"].translation).length
    l2 = (P.rest["foot_r"].translation - P.rest["calf_r"].translation).length
    d = straight_reach(c, ARM)
    MID = -0.062 if c.figure and c.female and not db else -0.04                      # the balance point: a little in front of the ankle, over the middle of the foot
    st = {"hy": 0.0, "gx": -0.06, "g": None, "fwd": 0.0}
    if db:
        # The dumbbell in the right hand, opposite the standing leg (Legion, Sweat), hanging straight down.
        DB_R = 0.015
        head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
        c.props["db_r"], reach_in = make_dumbbell("db_r", DB_R, c.female)
        go = p.grip_out(DB_R)

    sole = None

    def chord(k):
        return math.sqrt(t * t + s_ * s_ + 2 * t * s_ * math.cos(D(k)))

    def body(u):
        P.reset()
        e = smoothstep(u, 0.0, 1.0)
        lean = LEAN * e
        knee = lerp(KNEE0, KNEE1, e)
        L = leg_len(P, "l", 180.0 - knee)
        # Hip height: the left hip joint at the standing leg's length from the ankle.
        hz = c.ank_z + L
        for _ in range(3):
            P.reset()
            p.trunk_pose(P, B, Vector((0, st["hy"], hz)), lean, neck=(-0.18 if c.figure else -0.2) * lean, head=-0.1 * lean)
            hl = P.head("thigh_l")
            v = hl - al
            hz += math.sqrt(max(L * L - v.x * v.x - v.y * v.y, 0.01)) - v.z
        P.reset()
        p.trunk_pose(P, B, Vector((0, st["hy"], hz)), lean, neck=(-0.18 if c.figure else -0.2) * lean, head=-0.1 * lean)
        p.leg_ik(P, "l", al, None, track=toe_out)
        p.place_foot(P, B, "l", al, toe_out)
        # The back leg: in line with the trunk, straight, once it leaves the floor.
        hr = P.head("thigh_r")
        line = (((P.head("thigh_l") + hr) / 2) - shoulders(P)).normalized()
        b = smoothstep(u, 0.0, 0.35)
        ank_air = hr + line * chord(5.0)
        ank = ar_floor.lerp(ank_air, b)
        ank.z = max(ank.z, ar_floor.z)
        leg_deg = math.degrees(math.atan2(ank.y - hr.y, hr.z - ank.z)) if b > 0 else 0.0
        pitch = max(0.0, leg_deg) * b
        # As the foot tips, the toes go down: lift the ankle so the ball of the foot stays clear of the floor.
        # The 1.2 cm margin fades in over the first 3 degrees of tip (it switched on at 0.5 degrees: a 14 mm knee jump
        # in the woman's clips, full rebuild of 22 December 2026).
        ank.z += max(0.0, c.ball_z["r"] + 0.012 * smoothstep(pitch, 0.0, 3.0) - (ank.z + foot_offset(c, "r", pitch).z))
        if sole is not None and b > 0:     # a figure's shoe reaches past the ball of the foot: its own lowest point clears
            a_ = D(pitch)
            low_ = float((sole[:, 1] * math.sin(a_) + sole[:, 2] * math.cos(a_)).min())
            ank.z = max(ank.z, 0.004 * smoothstep(pitch, 0.0, 6.0) - low_)
        p.leg_ik(P, "r", ank, Vector((0, -1, 0)))
        rz = p.rot_z(-1 * -ms.rest_yaw(P, "r"))
        r = p.rot_x(pitch) @ rz
        P.pose["foot_r"] = Matrix.Translation(ank) @ (r @ P.rest["foot_r"].to_3x3()).to_4x4()
        P.pose["ball_r"] = Matrix.Translation(ank + foot_offset(c, "r", pitch)) @ (r @ P.rest["ball_r"].to_3x3()).to_4x4()
        # The arms hang, reaching down.
        for side, sx in (("l", 1), ("r", -1)):
            sh = P.head(f"upperarm_{side}")
            if db and side == "r":
                # Straight down from the shoulder, palm in (a neutral grip, the handle front to back).
                # Early in the hinge the free thigh swings back under the hand: the arm reaches a little forward to
                # let it by, then hangs straight again.
                dx = st["gx"] - sh.x
                dy = -st["fwd"] * smoothstep(u, 0.0, 0.25) * (1.0 - smoothstep(u, 0.45, 0.85))
                g = sh + Vector((dx, dy + go, -math.sqrt(max(d * d - dx * dx - dy * dy, 0.01)) - p.GRIP_ALONG))
                p.hand_on_bar(P, "r", g, palm_hint=(0, 1, 0.2), elbow_pole=(-0.3, 0.3, -1.0), bar_r=DB_R)
                wr = P.head("hand_r")
                axis = P.matrix("hand_r").to_3x3().col[1]
                turn = Matrix.Translation(wr) @ Matrix.Rotation(math.pi / 2, 4, axis) @ Matrix.Translation(-wr)
                for n in list(P.pose):
                    if n == "hand_r" or (n.endswith("_r") and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))):
                        P.pose[n] = turn @ P.matrix(n) if n == "hand_r" else turn @ P.pose[n]
                st["g"] = figure_handle(c, "r", DB_R, turn @ Matrix.Translation(g))
                continue
            wide = 0.13 if c.figure and (db or c.female) else 0.04      # the free hand passes outside the standing thigh
            p.arm_ik(P, side, sh + Vector((sx * wide, 0, -math.sqrt(d * d - wide * wide) if c.figure else -d)),
                     Vector((sx * 0.3, 1.0, 0)))
            curl_fingers(P, side)

    if c.figure:
        body(0.0)
        q, qc, _ = points(c)
        q = q[(qc == "foot") & (q[:, 0] < 0)]
        sole = q - np.array(P.head("foot_r"))

    def balance(u):
        def f(hy):
            st["hy"] = hy
            settle(c, lambda: body(u))
            pts, cats, kinds = points(c)
            # Hair left out: her ponytail's dense mesh, hanging forward in the hinge, pulled the vertex mean ahead
            # and the hips 37 cm back (shin 23 degrees behind vertical). The hair weighs next to nothing.
            return float(pts[~np.isin(kinds, ["eyes", "hair"]), 1].mean()) - (al.y + MID)
        st["hy"] = p.bisect(f, -0.1, 0.6, iters=12)
        return st["hy"]

    US = [0.0, 0.2, 0.4, 0.6, 0.8, 1.0]
    HY = [balance(u) for u in US]

    def hy_at(u):
        for i in range(len(US) - 1):
            if u <= US[i + 1]:
                return lerp(HY[i], HY[i + 1], (u - US[i]) / (US[i + 1] - US[i]))
        return HY[-1]

    def at(u):
        st["hy"] = hy_at(u)
        body(u)

    if db:
        # The dumbbell as near the standing leg as leaves it 2 cm clear of the legs all the way down.
        def gap(u):
            settle(c, lambda: at(u))
            pts, cats, kinds = points(c)
            leg = np.isin(cats, ["leg", "foot", "trunk"])
            return dumbbell_gaps(st["g"], pts[leg], cats[leg], DB_R, head_r, head_l, reach_in)[1] - (0.004 if c.figure else 0.0)
        US_G = np.linspace(0.0, 1.0, 13)
        st["gx"] = 0.02
        for _ in range(70):
            if gap(0.0) >= 0.02:
                break
            st["gx"] -= 0.005
        for _ in range(30):
            if min(gap(u) for u in US_G) >= 0.02:
                break
            st["fwd"] += 0.01
        print("SLRDL dumbbell %.3f m from the middle, reaching %.2f m forward in the hinge, gap %.1f cm" % (
            st["gx"], st["fwd"], min(gap(u) for u in US_G) * 100))

    settle(c, lambda: at(1.0))
    print("SLRDL hips back %s cm, standing knee %.0f, trunk %.0f" % (
        [round(h * 100, 1) for h in HY], math.degrees((P.head("calf_l") - P.head("thigh_l")).angle(P.head("foot_l") - P.head("calf_l"))), LEAN))

    def pose(u, f=None):
        at(u)
        return {"props": {"db_r": st["g"]}, "g": st["g"].copy()} if db else {}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        out = {}
        if db:
            M = info["g"]
            out["hand_db_cm"] = dumbbell_gaps(M, pts, cats, DB_R, head_r, head_l, reach_in)[0] * 100
            leg = np.isin(cats, ["leg", "foot", "trunk"])
            out["db_body_cm"] = dumbbell_gaps(M, pts[leg], cats[leg], DB_R, head_r, head_l, reach_in)[1] * 100
            out["db_floor_cm"] = (M.translation.z - head_r) * 100
        J = {n: mw @ pb[n].head for n in ("thigh_l", "thigh_r", "upperarm_l", "upperarm_r", "foot_r", "calf_r")}
        hip = (J["thigh_l"] + J["thigh_r"]) / 2
        sho = (J["upperarm_l"] + J["upperarm_r"]) / 2
        leg = J["foot_r"] - J["thigh_r"]
        hl = J["thigh_l"] - J["thigh_r"]
        sl = J["upperarm_l"] - J["upperarm_r"]
        body_ = kinds != "eyes"
        fr = (cats == "foot") & body_ & (pts[:, 0] < 0)
        return {**out, "line_deg": math.degrees((hip - sho).angle(leg)),
                "back_leg_deg": math.degrees(math.atan2(-leg.z, math.hypot(leg.x, leg.y))),
                "hips_roll_deg": math.degrees(math.atan2(abs(hl.z), math.hypot(hl.x, hl.y))),
                "shoulders_roll_deg": math.degrees(math.atan2(abs(sl.z), math.hypot(sl.x, sl.y))),
                # Hair left out of the body's mean point (decided 19 December 2026): the woman's ponytail mesh is dense
                # enough to pull the mean 12 cm ahead when it hangs forward in the hinge.
                "balance_cm": (float(pts[~np.isin(kinds, ["eyes", "hair"]), 1].mean()) - (al.y + MID)) * 100,
                "back_foot_cm": float(pts[fr, 2].min()) * 100}

    return pose, extra, 0.0


def make_single_leg_rdl(c):
    """Single-leg dumbbell Romanian deadlift (Legion, Sweat): as the bodyweight one, with a dumbbell in the hand
    opposite the standing leg, hanging straight down close to the standing leg as the hips hinge."""
    return make_bw_single_leg_rdl(c, db=True)


# ---------------------------------------------------------------------------------------------------------------------
# Single-leg dumbbell calf raise

def make_single_leg_db_calf_raise(c):
    """Single-leg dumbbell calf raise (PureGym, REP Fitness, Life Time, ACE): the ball of the left foot on the edge of
    a step, the heel hanging free; a dumbbell in the left hand, on the working side (REP); the right hand holding an
    upright for balance (REP, Life Time); the right knee bent, the foot lifted behind (ACE). The heel drops below the
    step, rises as high as it goes, pauses, and comes down slowly. Knee straight but not locked, body upright."""
    P, B = c.P, c.B
    half = B.hip.x
    HB = 0.10
    EDGE = 0.015
    LOW, HIGH, KNEE = -20.0, 25.0, 4.0
    r = 0.015
    c.props["db_l"], reach_in = make_dumbbell("db_l", r, c.female)
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    go = p.grip_out(r)
    d = straight_reach(c, 172.0)
    POLE_R = 0.016
    held = held_fingers(c, POLE_R + 0.002)
    ball = Vector((half, 0.0, HB + c.ball_z["l"]))
    l1 = (P.rest["calf_r"].translation - P.rest["thigh_r"].translation).length
    l2 = (P.rest["foot_r"].translation - P.rest["calf_r"].translation).length
    SHIFT = 0.6 * half              # the pelvis over towards the standing foot
    st = {"x": B.shoulder.x + 0.03, "turn": None, "pole": None}

    def body(u):
        pitch = lerp(LOW, HIGH, u)
        P.reset()
        ank = ball - foot_offset(c, "l", pitch)
        up = leg_len(P, "l", 180.0 - KNEE)
        dx = half - (SHIFT + B.hip.x)
        p.trunk_pose(P, B, Vector((SHIFT, ank.y, ank.z + math.sqrt(up * up - dx * dx))), 0.0, neck=0.0)
        a = toe_stance(c, "l", ball, pitch)
        p.leg_ik(P, "l", a, None, track=0.0)
        # The free leg: thigh 10 degrees forward of plumb, knee bent 80, the foot pointed behind.
        hr = P.head("thigh_r")
        kn = hr + l1 * Vector((0, -math.sin(D(10)), -math.cos(D(10))))
        ar = kn + l2 * Vector((0, math.sin(D(70)), -math.cos(D(70))))
        p.leg_ik(P, "r", ar, Vector((0, -1, 0)))
        rz = p.rot_z(-1 * -ms.rest_yaw(P, "r"))
        rr = p.rot_x(40.0) @ rz
        P.pose["foot_r"] = Matrix.Translation(ar) @ (rr @ P.rest["foot_r"].to_3x3()).to_4x4()
        P.pose["ball_r"] = Matrix.Translation(ar + foot_offset(c, "r", 40.0)) @ (rr @ P.rest["ball_r"].to_3x3()).to_4x4()
        return pitch

    def arms():
        sh = P.head("upperarm_l")
        dx = st["x"] - sh.x
        g = sh + Vector((dx, go, -math.sqrt(max(d * d - dx * dx, 0.01)) - p.GRIP_ALONG))
        p.hand_on_bar(P, "l", g, palm_hint=(0, 1, 0.2), elbow_pole=(0.3, 0.3, -1.0), bar_r=r)
        wr = P.head("hand_l")
        axis = P.matrix("hand_l").to_3x3().col[1]
        turn = Matrix.Translation(wr) @ Matrix.Rotation(-math.pi / 2, 4, axis) @ Matrix.Translation(-wr)
        P.pose["hand_l"] = turn @ P.matrix("hand_l")
        for n in list(P.pose):
            if n.endswith("_l") and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                P.pose[n] = turn @ P.pose[n]
        if st["pole"] is not None:
            st["turn"] = rope_hand(P, "r", st["pole"], (0, 0, 1), (1, 0, 0), Vector((-0.5, 0.6, -1.0)), POLE_R + 0.002,
                                   held["r"], st["turn"])
        else:
            p.arm_ik(P, "r", P.head("upperarm_r") + Vector((-0.05, 0, -d)), Vector((-0.3, 1.0, 0)))
        return turn @ Matrix.Translation(g)

    def at(u):
        body(u)
        return arms()

    # The upright: beside the right shoulder at the middle of the movement, a little in front, the elbow bent.
    settle(c, lambda: at(0.5))
    sh = P.head("upperarm_r")
    st["pole"] = Vector((sh.x - 0.44, sh.y - 0.26, sh.z - 0.16)) if c.figure else Vector((sh.x - 0.30, sh.y - 0.12, sh.z - 0.18))

    def gap(u):
        g = settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        leg = np.isin(cats, ["leg", "foot", "trunk"])
        return dumbbell_gaps(g, pts[leg], cats[leg], r, head_r, head_l, reach_in)[1]
    for _ in range(30):
        if min(gap(u) for u in (0.0, 0.5, 1.0)) >= 0.02:
            break
        st["x"] += 0.005
    settle(c, lambda: at(0.5))
    box("step", (0.40, 0.30, HB), (half, EDGE - 0.15, HB / 2), "frame")
    cyl("upright", POLE_R, 2.0, (st["pole"].x, st["pole"].y, 1.0), "Z", "frame")
    box("upright_foot", (0.30, 0.30, 0.02), (st["pole"].x, st["pole"].y, 0.01), "frame")
    print("SLCALF dumbbell out %.3f (shoulder %.3f), upright at (%.2f, %.2f, %.2f)" % (
        st["x"], B.shoulder.x, st["pole"].x, st["pole"].y, st["pole"].z))

    def pose(u, f=None):
        g = at(u)
        return {"props": {"db_l": g}}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        a, b, kn = mw @ pb["foot_l"].head, mw @ pb["ball_l"].head, mw @ pb["calf_l"].head
        rest = P.rest["ball_l"].translation - P.rest["foot_l"].translation
        now = b - a
        foot = math.degrees(math.atan2(rest.z, -rest.y) - math.atan2(now.z, -now.y))
        shin = math.degrees(math.atan2(-(kn.y - a.y), kn.z - a.z))
        body_ = kinds != "eyes"
        fl = (cats == "foot") & body_ & (pts[:, 0] > 0)
        fr = (cats == "foot") & body_ & (pts[:, 0] < 0)
        hand, _ = dumbbell_gaps(info["props"]["db_l"], pts, cats, r, head_r, head_l, reach_in)
        leg = np.isin(cats, ["leg", "foot", "trunk"])
        clear = dumbbell_gaps(info["props"]["db_l"], pts[leg], cats[leg], r, head_r, head_l, reach_in)[1]
        hd = (cats == "hand") & body_ & (pts[:, 0] < 0) & (np.abs(pts[:, 2] - st["pole"].z) < 0.07)
        pole = float(np.hypot(pts[hd, 0] - st["pole"].x, pts[hd, 1] - st["pole"].y).min()) - POLE_R
        return {"ankle_deg": foot + shin, "sole_floor_cm": float(pts[fl, 2].min()) * 100,
                "toe_block_cm": (float(pts[fl & (pts[:, 1] < -0.02), 2].min()) - HB) * 100,
                "free_foot_cm": (float(pts[fr, 2].min()) - HB) * 100,
                "hand_db_cm": hand * 100, "db_body_cm": clear * 100, "hand_upright_cm": pole * 100}

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Table inverted row

def make_table_row(c):
    """Table inverted row (Coach, StrengthLog): lying under a sturdy table, the chest under its edge, hands on the
    edge slightly wider than the shoulders, overhand. Heels on the floor, the body straight from head to heels. Pulled
    up until the chest nearly touches the table, then lowered slowly to straight arms. No chin jab, no hip sag."""
    P, B = c.P, c.B
    TH, THICK, EDGE_R = 0.76, 0.03, 0.016
    KNEE, TOP_GAP, ELBOW0 = 3.0, 0.01, 10.0
    half = B.hip.x * 1.1
    grip_x = B.shoulder.x * 1.2
    gx = {"l": grip_x, "r": grip_x}
    bar = Vector((0, 0.0, TH - EDGE_R))
    L = leg_len(P, "l", 180.0 - KNEE)
    dx = half - B.hip.x
    Ls = math.sqrt(L * L - dx * dx)
    st = {"H": Vector((0, -1.2, 0.0)), "hz": 0.0, "roll": 0.0}

    def body(phi):
        P.reset()
        ph = D(phi)
        H = st["H"]
        pitch = -(90.0 - phi)
        ank = {}
        for s, sx in (("l", 1), ("r", -1)):
            rz = p.rot_z(sx * -ms.rest_yaw(P, s))
            ank[s] = (p.rot_x(pitch) @ rz @ P.rest[f"foot_{s}"].to_3x3(), None)
        # The heel corner, in the foot bone's frame, put on the floor: the ankle sits above and behind it.
        for s, sx in (("l", 1), ("r", -1)):
            r3, _ = ank[s]
            heel = Vector((sx * half, H.y, st["hz"]))
            a = heel - r3 @ Vector(c.heel_local[s])
            ank[s] = (r3, a)
        a = (ank["l"][1] + ank["r"][1]) / 2
        hc = a + Ls * Vector((0, math.cos(ph), math.sin(ph)))
        p.trunk_pose(P, B, hc, -(90.0 - phi), neck=0.0)
        for s in "lr":
            r3, an = ank[s]
            p.leg_ik(P, s, an, Vector((0, 0, 1)))
            P.pose[f"foot_{s}"] = Matrix.Translation(an) @ r3.to_4x4()
            sx = 1 if s == "l" else -1
            rz = p.rot_z(sx * -ms.rest_yaw(P, s))
            P.pose[f"ball_{s}"] = Matrix.Translation(an + foot_offset(c, s, pitch)) @ \
                (p.rot_x(pitch) @ rz @ P.rest[f"ball_{s}"].to_3x3()).to_4x4()
        if st["roll"]:
            # The body turned a little about its own length, through the heels.
            axis = (hc - a).normalized()
            R = Matrix.Translation(a) @ Matrix.Rotation(D(st["roll"]), 4, axis) @ Matrix.Translation(-a)
            for n in list(P.pose):
                P.pose[n] = R @ P.pose[n]

    def arms():
        for side, sx in (("l", 1), ("r", -1)):
            p.hand_on_bar(P, side, Vector((sx * gx[side], bar.y, bar.z)), palm_hint=(0, 1, 0.0),
                          elbow_pole=(sx * 0.6, 0.2, -1.0), bar_r=EDGE_R)

    def at(phi):
        body(phi)
        arms()

    # The heels on the floor: the lowest point of the shoes at the floor.
    settle(c, lambda: at(15.0))
    pts, cats, kinds = points(c)
    st["hz"] -= float(pts[cats == "foot", 2].min()) - 0.001

    # The top: the chest 1 cm under the table. Then the heels go where they put the hands over the lower chest.
    def chest_gap(phi):
        body(phi)
        pts, cats, kinds = points(c)
        return (TH - THICK) - float(pts[(cats == "trunk") & (kinds != "eyes"), 2].max()) - TOP_GAP
    for _ in range(3):
        phi1 = p.bisect(chest_gap, 2.0, 60.0, iters=14)
        body(phi1)
        pts, cats, kinds = points(c)
        tr = pts[(cats == "trunk") & (kinds != "eyes")]
        top = tr[tr[:, 2] > tr[:, 2].max() - 0.01]
        st["H"].y += bar.y - float(top[:, 1].mean())
    # 7 cm further towards the feet (19 December 2026): with the longer arms, the edge over the lower chest left the arms
    # bent 23 at the bottom (check 0 to 12). The spec's start shoulder and end elbow are with the coach.
    st["H"].y += 0.07
    phi1 = p.bisect(chest_gap, 2.0, 60.0, iters=14)

    def straight(phi):
        settle(c, lambda: at(phi))
        return elbow_flex(P, "l") - ELBOW0

    def back_clear(phi):
        body(phi)
        pts, cats, kinds = points(c)
        return float(pts[np.isin(cats, ["trunk", "head"]) & (kinds != "eyes"), 2].min()) - 0.02
    phi_floor = p.bisect(back_clear, -10.0, phi1, iters=14) if back_clear(-10.0) < 0 else -10.0
    phi0 = p.bisect(straight, phi_floor, phi1, iters=14) if straight(phi_floor) < 0 < straight(phi1) else phi_floor

    # The arms are not a mirror pair: the body hangs turned a degree or two towards the one that cannot reach as
    # far, until both elbows bend alike at the bottom.
    def even(roll):
        st["roll"] = roll
        settle(c, lambda: at(phi0))
        return elbow_flex(P, "r") - elbow_flex(P, "l")
    if even(-4.0) * even(4.0) < 0:
        st["roll"] = p.bisect(even, -4.0, 4.0, iters=16)
    else:
        st["roll"] = 0.0
    settle(c, lambda: at(phi0))
    e0 = elbow_flex(P, "l")
    settle(c, lambda: at(phi1))
    print("TABLEROW heels y %.2f, body %.1f to %.1f degrees, roll %.1f, elbows %.0f to %.0f" % (
        st["H"].y, phi0, phi1, st["roll"], e0, elbow_flex(P, "l")))

    # The table reaches back over the legs from the edge in the hands; the head is out past the edge.
    box("table_top", (1.2, 0.8, THICK), (0, bar.y - 0.4 - 0.012, TH - THICK / 2), "pad")
    cyl("table_edge", EDGE_R, 1.2, (0, bar.y, bar.z), "X", "pad")
    for x in (-0.55, 0.55):
        box(f"table_leg_{'l' if x > 0 else 'r'}0", (0.05, 0.05, TH - THICK), (x, bar.y - 0.32, (TH - THICK) / 2), "frame")
        box(f"table_leg_{'l' if x > 0 else 'r'}1", (0.05, 0.05, TH - THICK), (x, bar.y - 0.74, (TH - THICK) / 2), "frame")

    def pose(u, f=None):
        at(lerp(phi0, phi1, u))
        return {"bar": Vector((0, bar.y, bar.z)), "grip": [Vector((gx["l"], bar.y, bar.z)), Vector((-gx["r"], bar.y, bar.z))]}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        J = {n: mw @ pb[n].head for n in ("thigh_l", "thigh_r", "upperarm_l", "upperarm_r", "foot_l", "foot_r")}
        hip = (J["thigh_l"] + J["thigh_r"]) / 2
        sho = (J["upperarm_l"] + J["upperarm_r"]) / 2
        ank = (J["foot_l"] + J["foot_r"]) / 2
        body_ = kinds != "eyes"
        tr = (cats == "trunk") & body_
        return {"body_line_deg": math.degrees((sho - hip).angle(hip - ank)),
                "chest_table_cm": ((TH - THICK) - float(pts[tr, 2].max())) * 100,
                "back_floor_cm": float(pts[np.isin(cats, ["trunk", "head"]) & body_, 2].min()) * 100,
                "heel_floor_cm": float(pts[(cats == "foot") & body_, 2].min()) * 100}

    return pose, extra, EDGE_R


# ---------------------------------------------------------------------------------------------------------------------
# Dumbbell overhead triceps extension

def make_db_overhead_tricep(c):
    """Standing dumbbell overhead triceps extension, a dumbbell in each hand (Coach; StrengthLog standing). Pressed to
    straight arms overhead, the upper arms vertical and still (StrengthLog, WebMD), elbows pointing forward as far as
    the shoulders allow and staying put (Coach), about shoulder width (WebMD). Only the elbows bend, lowering the
    dumbbells behind the head without touching it (WebMD), then pressing back up, not locked. Torso braced and
    still, shoulders down (WebMD)."""
    P, B = c.P, c.B
    k = B.height / 1.80
    toe_out, half = 8.0, B.hip.x * 1.35
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    for s in "lr":
        c.props[f"db_{s}"], reach_in = make_dumbbell(f"db_{s}", r, c.female)
    # The deepest bend about 118 degrees (elbow inside angle about 62): ACE stops at about 90.
    LEAN, TOP_E, MAX_E = 2.0, 8.0, 118.0
    l1, l2 = B.upper, B.fore
    go = p.grip_out(r)
    st = {"ex": 0.14 * k, "bot": 110.0, "flex": 10.0}
    held = held_fingers(c, r)

    def body():
        P.reset()
        hc = p.sagittal_hip(B, al, 2.0, 2.5, toe_out)
        p.trunk_pose(P, B, hc, LEAN, neck=0.0)
        legs_standing(c, al, ar, toe_out)

    def frame(side, sx, e):
        S = P.head(f"upperarm_{side}")
        x = max(-0.9, min(0.9, (sx * st["ex"] - S.x) / l1))
        rr = math.sqrt(1 - x * x)
        fl = D(st["flex"])
        dU = Vector((x, -math.sin(fl) * rr, math.cos(fl) * rr))
        back = Vector((0, math.cos(fl), math.sin(fl)))
        back = (back - dU * back.dot(dU)).normalized()
        E = S + dU * l1
        dF = dU * math.cos(D(e)) + back * math.sin(D(e))
        return E, E + dF * l2, dF, back

    def arms(u):
        e = lerp(TOP_E, st["bot"], u)
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            E, W, dF, back = frame(side, sx, e)
            p.arm_ik(P, side, W, -back)
            hdir = dF
            pn = Vector((-sx, 0, 0))
            pn = (pn - hdir * pn.dot(hdir)).normalized()
            xax = hdir.cross(pn)
            rot = Matrix((xax, hdir, pn)).transposed()
            P.set(f"hand_{side}", rot)
            m = P.matrix(f"hand_{side}")
            for n, loc in held[side].items():
                P.pose[n] = m @ loc
            g = P.head(f"hand_{side}") + hdir * p.GRIP_ALONG + pn * go
            M[side] = Matrix.Translation(g) @ rot.to_4x4()
        return M

    def at(u):
        body()
        return arms(u)

    from mathutils.kdtree import KDTree

    def clear(u):
        """The nearest the arms come to the head, and the dumbbells to the body and to each other (m)."""
        M = settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        sel = kinds != "eyes"
        hd = pts[(cats == "head") & np.isin(kinds, ["body", "hair"])]
        t = KDTree(len(hd))
        for i, q in enumerate(hd):
            t.insert(q, i)
        t.balance()
        arm = pts[np.isin(cats, ["hand", "forearm", "upperarm"])]
        a = min(t.find(Vector(q))[2] for q in arm[::2])
        d = min(dumbbell_gaps(M[s], pts[sel], cats[sel], r, head_r, head_l, reach_in)[1] for s in "lr")
        ends = {s: [M[s] @ Vector((sx * (reach_in - head_l / 2), 0, 0)) for sx in (1, -1)] for s in "lr"}
        bound = math.hypot(head_r, head_l / 2)
        dd = min((x - y).length for x in ends["l"] for y in ends["r"]) - 2 * bound
        return a, d, dd

    def worst(u):
        a, d, dd = clear(u)
        return min(a - 0.015, d - 0.01, dd - 0.005)

    # Elbows about shoulder width (WebMD), the upper arms upright seen from the front, wider only if the arms or
    # dumbbells would touch the head, the body or each other at the top or at a 110 degree bend; then down as far as they all stay clear, at most 135 degrees.
    st["bot"] = 110.0
    body()
    x0 = P.head("upperarm_l").x
    def width(ex):
        st["ex"] = ex
        return min(worst(1.0), worst(0.0))
    if width(x0) < 0 < width(x0 + 0.10):
        st["ex"] = p.bisect(width, x0, x0 + 0.10, iters=12)
    else:
        st["ex"] = x0 if width(x0) >= 0 else x0 + 0.10
    def depth(bot):
        st["bot"] = bot
        return worst(1.0)
    st["bot"] = p.bisect(depth, 90.0, MAX_E, iters=12) if depth(MAX_E) < 0 < depth(90.0) else (MAX_E if depth(MAX_E) >= 0 else 90.0)
    print("OVERTRI elbows %.1f cm from the middle, bend %.0f to %.0f degrees, top clear %s" % (
        st["ex"] * 100, TOP_E, st["bot"], ["%.1f" % (v * 100) for v in clear(0.0)]))

    def pose(u, f=None):
        M = at(u)
        return {"props": {"db_l": M["l"], "db_r": M["r"]}, "M": M}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        M = info["M"]
        sel = kinds != "eyes"
        out = {}
        out["hand_db_cm"] = max(abs(dumbbell_gaps(M[s], pts, cats, r, head_r, head_l, reach_in)[0]) for s in "lr") * 100
        out["db_body_cm"] = min(dumbbell_gaps(M[s], pts[sel], cats[sel], r, head_r, head_l, reach_in)[1] for s in "lr") * 100
        ends = {s: [M[s] @ Vector((sx * (reach_in - head_l / 2), 0, 0)) for sx in (1, -1)] for s in "lr"}
        out["db_db_cm"] = (min((x - y).length for x in ends["l"] for y in ends["r"]) - 2 * math.hypot(head_r, head_l / 2)) * 100
        hd = pts[(cats == "head") & np.isin(kinds, ["body", "hair"])]
        t = KDTree(len(hd))
        for i, q in enumerate(hd):
            t.insert(q, i)
        t.balance()
        arm = pts[np.isin(cats, ["hand", "forearm", "upperarm"])]
        out["arm_head_cm"] = min(t.find(Vector(q))[2] for q in arm[::3]) * 100
        head = mw @ pb["head"].head
        out["hands_behind_head_cm"] = min((mw @ pb[f"hand_{s}"].head).y - head.y for s in "lr") * 100
        return out

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Assisted sissy squat

def make_sissy_squat(c):
    """Assisted sissy squat (BarBend, GORNATION, Onnit): feet about hip width, up on the balls of the feet, one hand
    lightly on a rack upright in front. The knees travel forward and down far past the toes while the hips stay
    straight, so the body leans back in one line from the knees to the head. Lowered slowly, a moment at the bottom,
    back up. The free arm reaches forward for balance (BarBend)."""
    P, B = c.P, c.B
    half = B.hip.x
    K0, K1 = 6.0, (97.0 if c.female else 105.0)   # knee bend, top and bottom (her balance leaves the shin further
    # forward for the same bend: 105 put it at 72 from vertical, past the sources' 70)
    P0, P1 = 18.0, 40.0          # heel raised, top and bottom
    l1 = (P.rest["calf_l"].translation - P.rest["thigh_l"].translation).length
    l2 = (P.rest["foot_l"].translation - P.rest["calf_l"].translation).length
    d = straight_reach(c, 172.0)
    POLE_R = 0.016
    held = held_fingers(c, POLE_R + 0.002)
    balls = {"l": Vector((half, 0.0, c.ball_z["l"])), "r": Vector((-half, 0.0, c.ball_z["r"]))}
    st = {"a": 5.0, "pole": None, "turn": None}

    def body(u):
        e = smoothstep(u, 0.0, 1.0)
        k, pitch, a = lerp(K0, K1, e), lerp(P0, P1, e), st["a"]
        P.reset()
        ank = {}
        for s in "lr":
            ank[s] = balls[s] - foot_offset(c, s, pitch)
        an = (ank["l"] + ank["r"]) / 2
        kn = an + l2 * Vector((0, -math.sin(D(a)), math.cos(D(a))))
        hc = kn + l1 * Vector((0, -math.sin(D(a - k)), math.cos(D(a - k))))
        # Hips straight: the trunk carries on the line of the thighs, leaning back.
        p.trunk_pose(P, B, hc, a - k, neck=0.3 * (k - a), head=0.1 * (k - a))
        for s in "lr":
            toe_stance(c, s, balls[s], pitch)
            p.leg_ik(P, s, ank[s], Vector((0, -1, 0)), track=0.0)
            toe_stance(c, s, balls[s], pitch)
        return k

    def arms(u):
        # The free arm reaches forward, rising as the knees bend (BarBend).
        sh = P.head("upperarm_l")
        lift = lerp(22.0, 85.0, smoothstep(u, 0.0, 0.8))
        dirn = Vector((0.12, -math.sin(D(lift)), -math.cos(D(lift)))).normalized()
        p.arm_ik(P, "l", sh + dirn * d * 0.98, Vector((0.6, 0.0, -1.0)))
        curl_fingers(P, "l")
        if st["pole"] is not None:
            st["turn"] = rope_hand(P, "r", st["pole"], (0, 0, 1), (1, 0, 0), Vector((-1.0, 0.0, -0.6)), POLE_R + 0.002,
                                   held["r"], st["turn"])
        else:
            p.arm_ik(P, "r", P.head("upperarm_r") + Vector((-0.05, -d * 0.7, -d * 0.7)), Vector((-0.3, 0.3, -1.0)))

    def at(u):
        body(u)
        arms(u)

    # Balanced over the balls of the feet: the shins lean forward as far as puts the body's mean point over them.
    def balance(u):
        def f(a):
            st["a"] = a
            settle(c, lambda: at(u))
            pts, cats, kinds = points(c)
            return float(pts[kinds != "eyes", 1].mean()) - balls["l"].y
        e = smoothstep(u, 0.0, 1.0)
        k = lerp(K0, K1, e)
        lo, hi = -10.0, k + 5.0
        return p.bisect(f, lo, hi, iters=14) if f(lo) * f(hi) < 0 else (lo if abs(f(lo)) < abs(f(hi)) else hi)

    US = [0.0, 0.25, 0.5, 0.75, 1.0]
    AS = [balance(u) for u in US]

    def a_at(u):
        for i in range(len(US) - 1):
            if u <= US[i + 1]:
                return lerp(AS[i], AS[i + 1], (u - US[i]) / (US[i + 1] - US[i]))
        return AS[-1]

    # The upright: in front of the right shoulder, the hand on it at shoulder height at the bottom, the arm nearly
    # straight there; at the top the elbow bends.
    st["a"] = a_at(1.0)
    settle(c, lambda: at(1.0))
    shb = P.head("upperarm_r")
    st["a"] = a_at(0.0)
    settle(c, lambda: at(0.0))
    sht = P.head("upperarm_r")
    gz = shb.z + 0.10
    reach = d * 0.92
    gy = shb.y - math.sqrt(max(reach * reach - 0.10 ** 2 - 0.05 ** 2, 0.01))
    st["pole"] = Vector((shb.x - 0.08, gy, gz))

    def pole_reach(u):
        st["a"] = a_at(u)
        settle(c, lambda: at(u))
        return (P.head("hand_r") - st["pole"]).length

    print("SISSY shins %s degrees forward, upright at (%.2f, %.2f, %.2f), top shoulder %.2f m from it" % (
        [round(v, 1) for v in AS], st["pole"].x, st["pole"].y, st["pole"].z, (sht - st["pole"]).length))
    cyl("upright", POLE_R, 2.0, (st["pole"].x, st["pole"].y, 1.0), "Z", "frame")
    box("upright_foot", (0.22, 0.22, 0.02), (st["pole"].x - 0.04, st["pole"].y - 0.04, 0.01), "frame")

    def pose(u, f=None):
        st["a"] = a_at(u)
        at(u)
        return {}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        J = {n: mw @ pb[n].head for n in ("thigh_l", "thigh_r", "calf_l", "calf_r", "upperarm_l", "upperarm_r",
                                           "foot_l", "foot_r", "ball_l", "ball_r")}
        hip = (J["thigh_l"] + J["thigh_r"]) / 2
        sho = (J["upperarm_l"] + J["upperarm_r"]) / 2
        kn = (J["calf_l"] + J["calf_r"]) / 2
        ball = (J["ball_l"] + J["ball_r"]) / 2
        body_ = kinds != "eyes"
        hd = (cats == "hand") & body_ & (pts[:, 0] < 0) & (np.abs(pts[:, 2] - st["pole"].z) < 0.07)
        heel = []
        for s, sx in (("l", 1), ("r", -1)):
            heel.append(float((mw @ (pb[f"foot_{s}"].matrix @ c.heel_local[s])).z) * 100)
        return {"hip_line_deg": math.degrees((sho - hip).angle(hip - kn)),
                "knee_past_toes_cm": (ball.y - kn.y) * 100,
                "heel_up_cm": min(heel),
                "balance_cm": (float(pts[~np.isin(kinds, ["eyes", "hair"]), 1].mean()) - ball.y) * 100,   # hair out, as the RDL
                "hand_upright_cm": (float(np.hypot(pts[hd, 0] - st["pole"].x, pts[hd, 1] - st["pole"].y).min()) - POLE_R) * 100
                if hd.any() else 99.0}

    return pose, extra, 0.0


# ---------------------------------------------------------------------------------------------------------------------
# Dumbbell curtsy lunge

CURTSY_STEPS = [("step", 1.1, "step", 0.3), ("descent", 1.3, "eccentric", 1.0), ("bottom", 0.4, "hold", 1.0),
                ("ascent", 1.0, "concentric", 0.3), ("return", 1.1, "step", 0.0), ("stand", 0.5, "hold", 0.0)]


def make_curtsy_lunge(c, reverse=False, bodyweight=False):
    """Dumbbell curtsy lunge (StrengthLog, BarBend, Sweat): one dumbbell held upright against the chest (BarBend's
    goblet hold). The right foot steps back and across, landing single file behind the left (BarBend), on its ball;
    both knees bend until the front knee is about a right angle (BarBend, Sweat) and the back knee is just off the
    floor (StrengthLog, Sweat), the trunk upright (StrengthLog) and the front knee over the toes. Push up through
    the front foot and step back to the start. u: 0 to 0.3 the step, 0.3 to 1 the depth.
    reverse: the dumbbell reverse lunge (Sweat, Coach, BarBend). A dumbbell in each hand by the sides (Sweat), the
    right foot steps a big step straight back in its own lane (Coach: hip width between the feet), both knees bend to
    about a right angle (Sweat) with the back knee just off the floor (Sweat), the front knee over the ankle (Sweat),
    the trunk upright (Coach, BarBend: a slight lean allowed). Push through the front foot and step back up (Sweat,
    Coach).
    bodyweight (with reverse): the bodyweight reverse lunge, the same legs with the arms hanging free by the sides
    (third-pass review, 22 December 2026, page 16: the old forward-lunge clip stepped the front foot forward)."""
    P, B = c.P, c.B
    fx = B.hip.x * 1.1
    # KNEE_Z is the knee joint's height; the knee's surface sits about 7 cm lower. At 0.24 the frame check measured
    # the back knee 17 to 18 cm off the floor (want 1 to 12).
    KNEE, ANKLE, LEAN, PITCH1, ACROSS, KNEE_Z = 92.0, 24.0, 6.0, 72.0, 1.4, 0.175
    if reverse:
        KNEE, ACROSS, ANKLE, LEAN = 88.0, -1.0, 8.0, 3.0  # the back foot in its own lane; the front shin near upright (Sweat); trunk near upright
    a0 = Vector((fx, 0, c.ankle_z["l"]))
    r0 = Vector((-fx, 0, c.ankle_z["r"]))
    L = {s: leg_len(P, s, 178.5) for s in "lr"}
    H0 = p.sagittal_hip(B, Vector((0, 0, c.ank_z)), 3.0, 1.5, 0.0)
    H0.z = min(c.ankle_z[s] + math.sqrt(leg_len(P, s, 177.0) ** 2 - (fx - abs(P.rest[f"thigh_{s}"].translation.x)) ** 2 - H0.y ** 2)
               for s in "lr")
    st = {"yb": 0.55, "land": 0.5, "H1": None}

    def set_knee(k):
        rel = p.sagittal_hip(B, Vector((0, 0, 0)), k, ANKLE, 0.0)
        st["H1"] = Vector((0, a0.y + rel.y, a0.z + rel.z))

    def rb():
        return Vector((fx * ACROSS, st["yb"], c.ball_z["r"]))

    def hips(d):
        return H0.lerp(st["H1"], smoothstep(d, 0.0, 1.0))

    def back_leg(hip_r, ball, pitch0):
        """The back foot on its ball, the heel as high as the leg needs to reach it."""
        g = lambda q: ((ball - foot_offset(c, "r", q)) - hip_r).length - L["r"]
        pitch = pitch0
        if g(pitch) > 0:
            hi = next((x for x in range(int(pitch) + 1, 86) if g(x) <= 0), 85)
            pitch = p.bisect(g, pitch, float(hi), iters=10) if g(float(hi)) <= 0 else float(hi)
        ra = toe_stance(c, "r", ball, pitch)
        p.leg_ik(P, "r", ra, Vector((0, -1, -0.4)))
        toe_stance(c, "r", ball, pitch)
        return pitch

    def body(u):
        """Returns the back foot's pitch."""
        P.reset()
        s = smoothstep(u, 0.0, 0.3)
        d = st["land"] * s if u <= 0.3 else lerp(st["land"], 1.0, (u - 0.3) / 0.7)
        hc = hips(d)
        p.trunk_pose(P, B, hc, lerp(1.0, LEAN, d), neck=-0.4 * LEAN * d, head=-0.2 * LEAN * d)
        p.leg_ik(P, "l", a0, Vector((0, -1, 0.1)))
        rz = p.rot_z(-ms.rest_yaw(P, "l")) @ P.rest["foot_l"].to_3x3()
        P.set("foot_l", rz, head=a0)
        if s >= 0.999:
            return back_leg(P.head("thigh_r"), rb(), lerp(30.0, PITCH1, smoothstep(d, st["land"], 1.0)))
        # In the air: the ball from beside the left foot to its place behind, lifted on the way, the heel rising.
        ball0 = r0 + foot_offset(c, "r", 0.0)
        ball = ball0.lerp(rb(), s) + Vector((0, 0, 0.06 * math.sin(math.pi * s) ** 2))
        return back_leg(P.head("thigh_r"), ball, 30.0 * smoothstep(s, 0.0, 0.6))

    # How far back the ball lands: where the back knee comes lowest at the bottom. The front knee bends past the
    # right angle only as far as it takes to bring the back knee down to KNEE_Z.
    def knee_height(yb):
        st["yb"] = yb
        body(1.0)
        return P.head("calf_r").z
    for k in np.arange(KNEE, 130.1, 2.0):
        set_knee(float(k))
        best = min((knee_height(float(y)), float(y)) for y in np.arange(0.20, 0.85, 0.025))
        print("CURTSY try knee %.0f: back knee %.3f at %.3f, hip z %.3f, H0 z %.3f" % (k, best[0], best[1], st["H1"].z, H0.z))
        if best[0] <= KNEE_Z:
            break
    st["yb"] = best[1]
    KNEE = float(k)
    # How far down the hips are when it lands: as little as lets the leg reach.
    def reach(dl):
        P.reset()
        p.trunk_pose(P, B, hips(dl), 1.0)
        return (rb() - foot_offset(c, "r", 30.0) - P.head("thigh_r")).length - L["r"]
    st["land"] = p.bisect(reach, 0.0, 1.0, iters=14) if reach(0.0) > 0 else 0.0

    if reverse:
        return reverse_lunge_hold(c, body, st, KNEE, fx, ACROSS, bodyweight=bodyweight)

    # The goblet hold, set on the chest standing tall.
    r = 0.015
    hand_frames(c)
    c.props["db"], reach_in = make_dumbbell("db", r, c.female)
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    body(0.0)
    pts, cats, kinds = points(c)
    cz = shoulders(P).z - reach_in + 0.01
    strip = (np.abs(pts[:, 0]) < head_r) & (np.abs(pts[:, 2] - cz) < reach_in) & (cats == "trunk")
    centre = Vector((0, float(pts[strip, 1].min()) - head_r - 0.012, cz))
    for _ in range(30):
        m = Matrix.Translation(centre - Vector((0, -0.003, 0))) @ Matrix.Rotation(D(-90), 4, "Y")
        q = (pts - np.array(m.translation)) @ np.array(m.to_3x3())
        mid = (np.abs(q[:, 0]) < reach_in - head_l) & (cats == "trunk")
        handle = float(np.hypot(q[mid, 1], q[mid, 2]).min() - r) if mid.any() else 0.99
        if dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] < 0.012 or handle < 0.010:
            break
        centre.y += 0.003
    local = P.matrix("spine_03").inverted() @ Matrix.Translation(centre) @ Matrix.Rotation(D(-90), 4, "Y")
    top_off = Vector((reach_in - head_l / 2, 0, 0))
    WRIST_DOWN = 0.065
    grip = {"out": 0.0, "curl": (22, 42, 30), "thumb": 8}

    def hold():
        m = P.matrix("spine_03") @ local
        top = m @ top_off
        axis = (top - m.translation).normalized()
        for side, sx in (("l", 1), ("r", -1)):
            n, along, depth = c.palm[side]
            nw = Vector((-sx, 0, 0))
            nw = (nw - axis * nw.dot(axis)).normalized()
            wrist = top - nw * (head_r + depth + grip["out"]) - axis * WRIST_DOWN
            p.arm_ik(P, side, wrist, Vector((sx * 0.35, 0.25, -1)))
            lf = Matrix((along.cross(n), along, n)).transposed()
            wf = Matrix((axis.cross(nw), axis, nw)).transposed()
            P.set(f"hand_{side}", wf @ lf.transposed())
            if c.figure:
                hm_ = P.matrix(f"hand_{side}")
                for n_, loc in flat_[side].items():
                    P.pose[n_] = hm_ @ loc
                continue
            curl_fingers(P, side, degs=grip["curl"], thumb=grip["thumb"])
        return m

    def pose(u, f=None):
        pitch = body(u)
        return {"props": {"db": hold()}, "rear_pitch": pitch}

    def extra(info, pts, cats, kinds):
        m = info["props"]["db"]
        q = (pts - np.array(m.translation)) @ np.array(m.to_3x3())
        hq = q[cats == "hand"]
        da = np.abs(hq[:, 0] - top_off.x) - head_l / 2
        dr = np.hypot(hq[:, 1], hq[:, 2]) - head_r
        dist = np.where((da < 0) & (dr < 0), np.maximum(da, dr), np.hypot(np.maximum(da, 0), np.maximum(dr, 0)))
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        k = mw @ pb["calf_r"].head
        near = (cats == "leg") & (np.linalg.norm(pts - np.array(k), axis=1) < 0.09) & (pts[:, 2] < k.z + 0.02)
        hl, hr = mw @ pb["thigh_l"].head, mw @ pb["thigh_r"].head
        return {"hand_db_cm": float(dist.min()) * 100 if len(hq) else 99.0,
                "db_body_cm": dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] * 100,
                "rear_knee_cm": float(pts[near, 2].min()) * 100 if near.any() else 99.0,
                "hips_turn_deg": abs(math.degrees(math.atan2(hl.y - hr.y, hl.x - hr.x)))}

    def bite():
        info = pose(0.0)
        pts, cats, kinds = points(c)
        return extra(info, pts, cats, kinds)["hand_db_cm"]
    for thumb, first, out in [(8, 22, 0.0), (0, 22, 0.0), (-8, 22, 0.0), (-16, 22, 0.0), (-16, 14, 0.0),
                              (-16, 14, 0.004), (-24, 8, 0.004), (-24, 8, 0.008)]:
        grip["thumb"], grip["curl"], grip["out"] = thumb, (first, 42, 30), out
        if bite() >= -0.4:
            break
    body(1.0)
    print("CURTSY back ball %.2f m behind, %.2f m across; lands with the hips %.0f%% down; front knee %.0f, back knee "
          "%.3f m up" % (st["yb"], fx * ACROSS + fx, st["land"] * 100,
                         180.0 - p.angle3(P.head("thigh_l"), P.head("calf_l"), P.head("foot_l")), P.head("calf_r").z))
    return pose, extra, r


def reverse_lunge_hold(c, body, st, KNEE, fx, ACROSS, bodyweight=False):
    """The reverse lunge's dumbbells: one in each hand hanging by the sides (the split squat's hold), moved out from
    the thighs only as far as keeps them 1.5 cm clear through the step and the lunge.
    bodyweight: no dumbbells, the arms hang relaxed by the sides, the hands 1.5 cm clear of the thighs."""
    P, B = c.P, c.B
    if bodyweight:
        return bodyweight_lunge_arms(c, body, st)
    r = 0.015
    for s in "lr":
        c.props[f"db_{s}"], reach_in = make_dumbbell(f"db_{s}", r, c.female)
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    held = held_fingers(c, r)
    st["out"] = 0.05

    def arms():
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            S = P.head(f"upperarm_{side}")
            dn = straight_reach(c, 172.0)
            if c.figure:     # from the shoulder to the wrist itself: straight down plus the way out was past her reach
                dn = math.sqrt(dn * dn - (st["out"] + p.grip_out(r)) ** 2 - 0.02 ** 2)
            g = S + Vector((sx * st["out"], -0.02, -(dn + p.GRIP_ALONG)))
            hold_handle(c, side, sx, g, (0, -1, 0), Vector((sx * 0.3, 1, 0)), r, held[side])
            M[side] = handle_matrix(g, (0, -1, 0))
        return M

    def gap(u):
        body(u)
        M = settle(c, arms)
        pts, cats, kinds = points(c)
        return min(dumbbell_gaps(M[s], pts, cats, r, head_r, head_l, reach_in)[1] for s in "lr")
    for _ in range(12):
        if min(gap(u) for u in (0.0, 0.15, 0.3, 0.65, 1.0)) >= 0.015:
            break
        st["out"] += 0.01

    def pose(u, f=None):
        pitch = body(u)
        M = arms()
        return {"props": {"db_l": M["l"], "db_r": M["r"]}, "M": M, "rear_pitch": pitch}

    def extra(info, pts, cats, kinds):
        M = info["M"]
        sel = kinds != "eyes"
        both = [dumbbell_gaps(M[s], pts[sel], cats[sel], r, head_r, head_l, reach_in) for s in "lr"]
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        k = mw @ pb["calf_r"].head
        near = (cats == "leg") & (np.linalg.norm(pts - np.array(k), axis=1) < 0.09) & (pts[:, 2] < k.z + 0.02)
        hl, hr = mw @ pb["thigh_l"].head, mw @ pb["thigh_r"].head
        dbz = min(float(np.array([(M[s] @ Vector((sx * (reach_in - head_l / 2), 0, 0))).z for sx in (1, -1)]).min())
                  for s in "lr")
        return {"hand_db_cm": max(abs(h) for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "rear_knee_cm": float(pts[near, 2].min()) * 100 if near.any() else 99.0,
                "hips_turn_deg": abs(math.degrees(math.atan2(hl.y - hr.y, hl.x - hr.x))),
                "db_floor_cm": (dbz - head_r) * 100}

    body(1.0)
    print("REVERSE back ball %.2f m behind; lands with the hips %.0f%% down; front knee %.0f, back knee %.3f m up, "
          "dumbbells %.2f out" % (st["yb"], st["land"] * 100,
                                  180.0 - p.angle3(P.head("thigh_l"), P.head("calf_l"), P.head("foot_l")),
                                  P.head("calf_r").z, st["out"]))
    return pose, extra, r


def bodyweight_lunge_arms(c, body, st):
    """The bodyweight reverse lunge's arms: hanging relaxed by the sides, the elbows soft, moved out from the thighs
    only as far as keeps the hands and forearms 1.5 cm clear of the legs and trunk through the step and the lunge."""
    P, B = c.P, c.B
    st["out"] = 0.03
    from mathutils.kdtree import KDTree

    def arms():
        for side, sx in (("l", 1), ("r", -1)):
            S = P.head(f"upperarm_{side}")
            w = S + Vector((sx * st["out"], -0.03, -straight_reach(c, 165.0)))
            p.arm_ik(P, side, w, Vector((sx * 0.3, 1, 0)))
            curl_fingers(P, side)

    def gap_of(pts, cats, kinds):
        sel = kinds != "eyes"
        arm = pts[sel & np.isin(cats, ["hand", "forearm"])]
        rest = pts[sel & np.isin(cats, ["leg", "trunk"])]
        t = KDTree(len(rest))
        for i, q in enumerate(rest):
            t.insert(q, i)
        t.balance()
        return min(t.find(Vector(q))[2] for q in arm[::3])

    def gap(u):
        body(u)
        settle(c, arms)
        return gap_of(*points(c))
    for _ in range(12):
        if min(gap(u) for u in (0.0, 0.15, 0.3, 0.65, 1.0)) >= 0.015:
            break
        st["out"] += 0.01

    def pose(u, f=None):
        pitch = body(u)
        arms()
        return {"rear_pitch": pitch}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        k = mw @ pb["calf_r"].head
        near = (cats == "leg") & (np.linalg.norm(pts - np.array(k), axis=1) < 0.09) & (pts[:, 2] < k.z + 0.02)
        hl, hr = mw @ pb["thigh_l"].head, mw @ pb["thigh_r"].head
        return {"rear_knee_cm": float(pts[near, 2].min()) * 100 if near.any() else 99.0,
                "hips_turn_deg": abs(math.degrees(math.atan2(hl.y - hr.y, hl.x - hr.x))),
                "hands_body_cm": gap_of(pts, cats, kinds) * 100}

    body(1.0)
    print("BW REVERSE back ball %.2f m behind; lands with the hips %.0f%% down; front knee %.0f, back knee %.3f m up, "
          "hands %.2f out" % (st["yb"], st["land"] * 100, 180.0 - p.angle3(P.head("thigh_l"), P.head("calf_l"), P.head("foot_l")),
                              P.head("calf_r").z, st["out"]))
    return pose, extra, 0.015


def hold_handle(c, side, sx, g, ax, pole, r, held, hint=None):
    """A hand closed on a handle of radius r through g along ax, the palm facing in towards the body's middle (a
    neutral grip; `hint` turns the palm towards another direction): rope_hand's grip, iterated until the wrist settles. Near straight arms rope_hand's five passes
    leave the elbow a few millimetres off from frame to frame."""
    P = c.P
    go = p.grip_out(r)
    a_ = Vector(ax).normalized()
    sq = lambda v: (v - a_ * v.dot(a_)).normalized()
    hdir = sq(g - P.head(f"upperarm_{side}"))
    pn = a_.cross(hdir)
    t = 1 if pn.dot(Vector((-sx, 0, 0)) if hint is None else Vector(hint)) >= 0 else -1
    for _ in range(30):
        pn = t * a_.cross(hdir)
        wrist = g - hdir * p.GRIP_ALONG - pn * go
        elbow = p.arm_ik(P, side, wrist, pole)
        new = sq(wrist - elbow)
        done = (new - hdir).length < 1e-6
        hdir = sq(hdir + new)  # halfway: a full step can swing back and forth near straight arms
        if done:
            break
    pn = t * a_.cross(hdir)
    wrist = g - hdir * p.GRIP_ALONG - pn * go
    p.arm_ik(P, side, wrist, pole)
    P.set(f"hand_{side}", Matrix((hdir.cross(pn), hdir, pn)).transposed())
    m = P.matrix(f"hand_{side}")
    for n, loc in held.items():
        P.pose[n] = m @ loc


def figure_handle(c, side, r, m):
    """A figure's handle lies square across the palm wherever the hand has turned to, with the fingers closed on it: the
    same hold in every frame. m: where the caller put the handle (its local x says which way round it lies). Other
    bodies keep m."""
    if not c.figure:
        return m
    P = c.P
    for n, loc in p.held_square(P, side, r).items():
        P.pose[n] = P.matrix(f"hand_{side}") @ loc
    h = P.matrix(f"hand_{side}")
    out = h @ Matrix.Translation((0, p.GRIP_ALONG, p.grip_out(r)))
    if out.to_3x3().col[0].dot(m.to_3x3().col[0]) < 0:
        out = out @ Matrix.Rotation(math.pi, 4, "Y")
    return out


FIST = 0.045      # half the length of rope a figure's fist closes on


def fist_rope(c, side, r, knot, loose):
    """A rope in a figure's fist: a short straight piece square across the palm (what the fingers close on), the strand
    from its near end to the knot and the loose end from the other. It bends where it leaves the fist, as a rope does;
    drawn straight from the knot it cut through the palm. loose(end, a): where the loose end finishes, from the fist's
    end and the way it points. Returns the props' matrices, the grip's centre and its direction towards the knot."""
    m = c.P.matrix(f"hand_{side}")
    g = m @ Vector((0, p.GRIP_ALONG, p.grip_out(r)))
    a = m.to_3x3().col[0].normalized()
    if a.dot(knot - g) < 0:
        a = -a
    near, far = g + a * FIST, g - a * FIST
    end = loose(far, -a)
    stop = Matrix.Translation(end + (end - far).normalized() * 0.010)
    return {f"rope_{side}": cable_matrix(far, near), f"strand_{side}": cable_matrix(knot, near),
            f"tail_{side}": cable_matrix(far, end), f"stop_{side}": stop}, g, a


def fist_strands(c, r):
    """The strands' props for fist_rope (the other bodies' rope is one piece from the knot)."""
    if c.figure:
        for s in "lr":
            c.props[f"strand_{s}"] = tag(p.cylinder(f"strand_{s}", r, 1.0, (0, 0, 0), axis="Z", verts=16), "pad")


# p.cylinder lays its mesh along z and turns the object to the asked axis; a pose matrix replaces that turn. This
# lays a cylinder prop's z along a frame's x (a handle placed by handle_matrix).
Z_TO_X = Matrix.Rotation(math.pi / 2, 4, "Y")


def handle_matrix(g, ax):
    """A dumbbell's frame: its handle (local x) along ax through g."""
    xa = Vector(ax).normalized()
    up = Vector((0, 0, 1)) if abs(xa.z) < 0.9 else Vector((0, -1, 0))   # an upright handle: square to the front
    ya = up.cross(xa).normalized()
    return Matrix.Translation(g) @ Matrix((xa, ya, xa.cross(ya))).transposed().to_4x4()


# ---------------------------------------------------------------------------------------------------------------------
# Dumbbell thruster

THRUSTER_STEPS = [("descent", 1.4, "eccentric", 1.0), ("bottom", 0.15, "hold", 1.0), ("drive", 0.8, "concentric", 0.0),
                  ("press", 0.5, "concentric", 0.0), ("top", 0.3, "hold", 0.0), ("lower", 1.0, "eccentric", 0.0),
                  ("rack", 0.1, "hold", 0.0)]


def make_thruster(c):
    """Dumbbell thruster (Coach, Experience Life, BarBend): a dumbbell in each hand at the shoulders, palms facing
    (Coach), feet about hip to shoulder width, heels down (Experience Life). Squat until the hips are level with or
    below the knees (Coach), chest up (Experience Life), then drive up and, as the legs straighten, press the
    dumbbells straight overhead to straight arms in one movement (Coach, BarBend), over the shoulders and hips
    (Coach). Lower them to the shoulders and flow into the next squat (Experience Life). The squat itself is the
    goblet squat's: the same stance, depth and balance."""
    P, B = c.P, c.B
    toe_out, half = 15.0, B.shoulder.x * 0.85
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = p.midfoot_y(B, 0.0)
    KNEE, ANKLE, FWD, TOP_LEAN, A_TOP, BLEND, LEAN_EXP = 127.0, 33.0, 0.02, 3.0, 6.0, (3.0, 40.0), 1.6
    st = {"k0": 6.0, "lean": 35.0}
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    for s in "lr":
        c.props[f"db_{s}"], reach_in = make_dumbbell(f"db_{s}", r, c.female)
    held = held_fingers(c, r)
    turns = {}

    def body(u, lean):
        hc = p.sagittal_hip(B, al, lerp(st["k0"], KNEE, u), lerp(A_TOP, ANKLE, u), toe_out)
        P.reset()
        p.trunk_pose(P, B, hc, lean, neck=-0.45 * lean, head=-0.1 * lean)
        return shoulders(P).y

    st["lean"] = p.bisect(lambda l: body(1.0, l) - (mid_y - FWD), -10, 70)

    def stand_knee(k):
        st["k0"] = k
        body(0.0, TOP_LEAN)
        legs_tracked(c, al, ar, toe_out, BLEND)
        return max(180.0 - p.angle3(P.head(f"thigh_{sd}"), P.head(f"calf_{sd}"), P.head(f"foot_{sd}")) for sd in "lr") - 4.8
    st["k0"] = p.bisect(stand_knee, 4.0, 30.0, iters=20)

    def legs(u):
        body(u, lerp(TOP_LEAN, st["lean"], 1 - (1 - u) ** LEAN_EXP))
        legs_tracked(c, al, ar, toe_out, BLEND)

    # The rack: each dumbbell's handle in front of its shoulder joint, set in the chest's frame so it rides with the
    # trunk as it leans; moved forward and up until the dumbbells clear the body by 1.2 cm, standing and at the bottom.
    rack = {"y": -0.06, "z": 0.06, "x": 1.0}
    top = {"z": {"l": 0.6, "r": 0.6}, "out": 0.047 if c.figure and c.female else 0.03}

    def g_at(side, sx, a):
        # From where the shoulder joint sits on the chest at rest, not where the shoulder rhythm has put it: a target
        # that follows the rhythm's shoulder keeps moving between its passes, and near straight arms the elbows jump.
        S = P.matrix("spine_03") @ (P.rest["spine_03"].inverted() @ P.rest[f"upperarm_{side}"].translation)
        R = (P.matrix("spine_03").to_3x3() @ P.rest["spine_03"].to_3x3().inverted()).normalized()
        rk = R @ Vector((sx * abs(S.x) * (rack["x"] - 1.0), rack["y"], rack["z"]))
        tp = Vector((sx * top["out"], 0.0, top["z"][side]))
        ax = (R @ Vector((0, -1, 0))).lerp(Vector((0, -1, 0)), a).normalized()
        return S + rk.lerp(tp, a), ax

    def arms(a):
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            g, ax = g_at(side, sx, a)
            pole = Vector((sx * 0.25, -0.35, -1.0)).lerp(Vector((sx * 1.0, 0.2, -0.1)), a)
            hold_handle(c, side, sx, g, ax, pole, r, held[side])
            z = Vector((0, 0, 1))
            xa = ax
            ya = z.cross(xa).normalized()
            M[side] = Matrix.Translation(g) @ Matrix((xa, ya, xa.cross(ya))).transposed().to_4x4()
        return M

    def at(u, a):
        legs(u)
        return arms(a)

    def gap(u, a):
        M = settle(c, lambda: at(u, a))
        pts, cats, kinds = points(c)
        sel = kinds != "eyes"
        return min(dumbbell_gaps(M[s], pts[sel], cats[sel], r, head_r, head_l, reach_in)[1] for s in "lr")

    for _ in range(25):
        if min(gap(0.0, 0.0), gap(1.0, 0.0)) >= 0.012:
            break
        rack["y"] -= 0.006
        rack["z"] += 0.004

    # The top: arms 7 degrees short of straight (any straighter and the elbows jump as they start to bend).
    for sd in "lr":
        def short(z):
            top["z"][sd] = z
            settle(c, lambda: at(0.0, 1.0))
            return elbow_flex(P, sd) - 7.0
        top["z"][sd] = p.bisect(short, 0.40, 0.80, iters=16) if short(0.40) * short(0.80) < 0 else 0.6
    settle(c, lambda: at(0.0, 0.0))
    e_rack = max(elbow_flex(P, "l"), elbow_flex(P, "r"))
    print("THRUSTER bottom lean %.1f; rack %.3f in front, %.3f up, elbows %.0f; top %.3f, %.3f over the shoulder joints" % (
        st["lean"], -rack["y"], rack["z"], e_rack, top["z"]["l"], top["z"]["r"]))

    frames = Timeline(THRUSTER_STEPS).frames

    def timing(f):
        t = (f % frames) / FPS
        u = window(t, 0.0, 1.4) - window(t, 1.55, 2.35)
        a = window(t, 1.95, 2.85) - window(t, 3.15, 4.15)
        return u, a

    def pose(u, f=0):
        uq, a = timing(f)
        M = at(uq, a)
        return {"props": {"db_l": M["l"], "db_r": M["r"]}, "M": M, "press": a, "balance_cm": (mid_y - shoulders(P).y) * 100}

    def extra(info, pts, cats, kinds):
        M = info["M"]
        sel = kinds != "eyes"
        both = [dumbbell_gaps(M[s], pts[sel], cats[sel], r, head_r, head_l, reach_in) for s in "lr"]
        ends = {s: [M[s] @ Vector((sx * (reach_in - head_l / 2), 0, 0)) for sx in (1, -1)] for s in "lr"}
        return {"hand_db_cm": max(abs(h) for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "db_db_cm": (min((x - y).length for x in ends["l"] for y in ends["r"]) - 2 * math.hypot(head_r, head_l / 2)) * 100,
                "balance_cm": info["balance_cm"], "press": info["press"]}

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Dumbbell Bulgarian split squat

SPLIT_STEPS = [("descent", 1.6, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("ascent", 1.2, "concentric", 0.0),
               ("top", 0.5, "hold", 0.0)]


CHAIR_SPLIT_STEPS = [("descent", 2.2, "eccentric", 1.0), ("bottom", 0.8, "hold", 1.0), ("ascent", 1.0, "concentric", 0.0),
                     ("top", 0.4, "hold", 0.0)]


def make_chair(y0, top, depth=0.44, width=0.42, thick=0.04, back=0.42):
    """A plain kitchen chair: the seat from y0 back to y0 + depth with its top at `top`, four legs, and its back rising
    from the far edge, so the seat faces the person in front of it."""
    yc = y0 + depth / 2
    box("chair_seat", (width, depth, thick), (0, yc, top - thick / 2), "pad")
    lz = top - thick
    for k, sx in enumerate((1, -1)):
        for i, y in enumerate((y0 + 0.03, y0 + depth - 0.03)):
            box(f"chair_leg{k}{i}", (0.035, 0.035, lz), (sx * (width / 2 - 0.03), y, lz / 2), "frame")
        box(f"chair_upright{k}", (0.035, 0.035, back), (sx * (width / 2 - 0.03), y0 + depth - 0.03, top + back / 2),
            "frame")
    box("chair_back", (width - 0.02, 0.03, 0.16), (0, y0 + depth - 0.03, top + back - 0.10), "pad")
    box("chair_rail", (width - 0.06, 0.025, 0.04), (0, y0 + depth - 0.03, top + 0.12), "frame")


def make_chair_split_squat(c):
    """Bodyweight rear-foot-elevated split squat, now on a stable bench (coach review, 21 December 2026, page 25;
    the sources describe a chair) (Peloton, Sweat): the top of the back foot on a sturdy
    seat about knee height or lower (both), standing facing away from it (Sweat), the front foot far enough out
    to lower with its heel down (Sweat) and the back shin near level (Peloton). Lower until the back knee hovers just
    off the floor (Peloton), the front thigh about level (Sweat), chest up (both) with a small forward lean (Sweat),
    the front knee in line with the toes (both), then push up through the front foot. Slow down (Peloton: three
    counts down, a pause, one count up)."""
    return make_split_squat(c, chair=True)


SPLIT_TOP_BEHIND = 0.025


def make_split_squat(c, chair=False):
    """Dumbbell Bulgarian split squat (StrengthLog, BarBend): a dumbbell in each hand by the sides. The back foot rests
    on a bench about knee height, top of the foot down (StrengthLog); the front foot about one long step ahead of it,
    the feet about hip width (StrengthLog). Lower straight down until the back knee is just off the floor
    (StrengthLog), the body upright with a slight forward lean (StrengthLog; BarBend allows more), the front knee in
    line with the toes, then push back up through the front leg."""
    P, B = c.P, c.B
    fx = B.hip.x * 1.1
    # KNEE_Z 0.215 leaves the back knee 18 cm off the floor (frame check 1 to 12); lower needs the front knee past 70.
    ANKLE, LEAN0, LEAN1, PITCH, KNEE_Z, TOP_KNEE, STEP = 25.0, 1.0, 14.0, (149.0 if c.female else 151.0) if c.figure else 160.0, 0.172 if c.figure else 0.215, 8.0, 0.31 if c.figure and c.female else 0.29   # see the rule query in stills_blocked.json
    a0 = Vector((fx, 0, c.ankle_z["l"]))
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    if not chair:
        for s in "lr":
            c.props[f"db_{s}"], reach_in = make_dumbbell(f"db_{s}", r, c.female)
        held = held_fingers(c, r)
    L = leg_len(P, "r", 178.0)
    rz = p.rot_z(ms.rest_yaw(P, "r"))  # the right foot's own yaw, as -(-1) * rest_yaw in toe_stance
    st = {"A": Vector((-fx, 0.7, 0.55)), "H1": Vector((0, 0.1, 0.5)), "H0": Vector((0, 0.1, 0.9)), "out": 0.06}

    def set_knee(k):
        rel = p.sagittal_hip(B, Vector((0, 0, 0)), k, ANKLE, 0.0)
        st["H1"] = Vector((0, a0.y + rel.y, a0.z + rel.z))

    def rear_foot():
        A = st["A"]
        rot = p.rot_x(PITCH) @ rz @ P.rest["foot_r"].to_3x3()
        P.pose["foot_r"] = Matrix.Translation(A) @ rot.to_4x4()
        ball = A + p.rot_x(PITCH) @ rz @ (P.rest["ball_r"].translation - P.rest["foot_r"].translation)
        P.pose["ball_r"] = Matrix.Translation(ball) @ (p.rot_x(PITCH) @ rz @ P.rest["ball_r"].to_3x3()).to_4x4()

    def legs(u):
        hc = st["H0"].lerp(st["H1"], u)
        P.reset()
        p.trunk_pose(P, B, hc, lerp(LEAN0, LEAN1, u), neck=-0.4 * lerp(LEAN0, LEAN1, u), head=0.0)
        p.leg_ik(P, "l", a0, Vector((0, -1, 0.1)))
        P.set("foot_l", p.rot_z(-ms.rest_yaw(P, "l")) @ P.rest["foot_l"].to_3x3(), head=a0)
        p.leg_ik(P, "r", st["A"], Vector((0, -1, -0.6)))
        rear_foot()

    def arms():
        if chair:  # no weights: the arms hang by the sides
            hang_arms(c, out=st["out"])
            return None
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            S = P.head(f"upperarm_{side}")
            dn = straight_reach(c, 172.0)
            if c.figure:     # from the shoulder to the wrist itself: straight down plus the way out was past her reach
                dn = math.sqrt(dn * dn - (st["out"] + p.grip_out(r)) ** 2 - 0.02 ** 2)
            g = S + Vector((sx * st["out"], -0.02, -(dn + p.GRIP_ALONG)))
            hold_handle(c, side, sx, g, (0, -1, 0), Vector((sx * 0.3, 1, 0)), r, held[side])
            M[side] = handle_matrix(g, (0, -1, 0))
        return M

    # The back ankle one long step behind the front one (StrengthLog: about one long step in front of the bench), a
    # little below knee height plus the foot's depth (the bench is fitted under the foot). The front knee bends until the back
    # knee is KNEE_Z off the floor.
    st["A"] = Vector((-fx, STEP * B.height, c.ankle_z["r"] + B.shank * 0.82))

    def rear_knee(k):
        set_knee(k)
        legs(1.0)
        return P.head("calf_r").z
    KB = p.bisect(lambda k: rear_knee(k) - KNEE_Z, 80.0, 140.0, iters=20) if rear_knee(140.0) < KNEE_Z else 140.0
    set_knee(KB)
    # The top: the hips back over the back knee, the back shin running nearly level to the bench (its knee bent about
    # a right angle), and as high as leaves the front knee TOP_KNEE degrees bent.
    l2 = (P.rest["foot_r"].translation - P.rest["calf_r"].translation).length
    ytop = SPLIT_TOP_BEHIND * B.height   # hips just behind the front foot: standing tall on the front leg (spec hip 170+)

    def front_knee(z):
        st["H0"] = Vector((0, ytop, z))
        legs(0.0)
        return 180.0 - p.angle3(P.head("thigh_l"), P.head("calf_l"), P.head("foot_l")) - TOP_KNEE
    st["H0"] = Vector((0, ytop, p.bisect(front_knee, st["H1"].z, st["H1"].z + 0.6, iters=16)))

    def gap(u):
        legs(u)
        M = settle(c, arms)
        pts, cats, kinds = points(c)
        if chair:
            return hand_body_gap(pts, cats)
        return min(dumbbell_gaps(M[s], pts, cats, r, head_r, head_l, reach_in)[1] for s in "lr")
    for _ in range(12):
        if min(gap(0.0), gap(0.5), gap(1.0)) >= 0.015:
            break
        st["out"] += 0.01

    # The bench: under the back foot, its pad top just below the lowest point of the foot.
    legs(1.0)
    pts, cats, kinds = points(c)
    foot = pts[(cats == "foot") & (pts[:, 0] < 0) & (pts[:, 1] > st["A"].y - 0.15)]
    top = float(foot[:, 2].min()) - 0.003
    fy = float(foot[:, 1].min())
    # Its front edge just behind the back shin, wherever the shin passes through the pad's depth on the way.
    edge = fy - 0.08
    for u in np.linspace(0.0, 1.0, 11):
        legs(float(u))
        q, qc, _ = points(c)
        band = q[(qc == "leg") & (q[:, 0] < 0) & (q[:, 2] > top - 0.08) & (q[:, 2] < top + 0.005)]
        if len(band):
            edge = max(edge, float(band[:, 1].max()) + 0.012)
    # Both on a stable bench (Yusuf, 21 December 2026, from the coach review page 25: "a stable bench, not a
    # chair"). The bodyweight version was on a kitchen chair.
    make_bench(edge, fy + 0.75, top)
    print("SPLIT front knee %.0f at the bottom, back ankle %.2f m behind, bench top %.3f (front foot %.2f m from it), "
          "hips %.3f to %.3f, dumbbells %.3f out" % (KB, st["A"].y, top, fy - 0.08 - (a0.y + 0.15), st["H0"].z,
                                                     st["H1"].z, st["out"]))

    def pose(u, f=None):
        legs(u)
        M = arms()
        if chair:
            return {"props": {}, "M": None}
        return {"props": {"db_l": M["l"], "db_r": M["r"]}, "M": M}

    def extra(info, pts, cats, kinds):
        M = info["M"]
        sel = kinds != "eyes"
        both = ([dumbbell_gaps(M[s], pts[sel], cats[sel], r, head_r, head_l, reach_in) for s in "lr"] if M
                else [(0.0, hand_body_gap(pts, cats))])
        k = B.rig.matrix_world @ B.rig.pose.bones["calf_r"].head
        near = (cats == "leg") & (np.linalg.norm(pts - np.array(k), axis=1) < 0.09) & (pts[:, 2] < k.z + 0.02)
        foot = pts[(cats == "foot") & (pts[:, 0] < 0) & (pts[:, 1] > fy - 0.02)]
        dbz = min(float(np.array([(M[s] @ Vector((sx * (reach_in - head_l / 2), 0, 0))).z for sx in (1, -1)]).min())
                  for s in "lr") if M else 9.0
        return {"hand_db_cm": max(abs(h) for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "rear_knee_cm": float(pts[near, 2].min()) * 100 if near.any() else 99.0,
                "rear_foot_bench_cm": (float(foot[:, 2].min()) - top) * 100 if len(foot) else 99.0,
                "db_floor_cm": (dbz - head_r) * 100, "bench_top": top, "knee_stand": c.ankle_z["l"] + B.shank}

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Chest-supported dumbbell row

CHEST_ROW_STEPS = [("bottom", 0.3, "hold", 0.0), ("pull", 1.0, "concentric", 1.0), ("top", 0.5, "hold", 1.0),
                   ("lower", 1.6, "eccentric", 0.0)]


def make_chest_supported_row(c):
    """Chest-supported dumbbell row (StrengthLog, BarBend): chest and stomach on a bench set at 45 degrees, toes pressed
    into the floor (BarBend), head neutral looking a little forward (StrengthLog), a dumbbell in each hand, palms
    facing (BarBend), arms hanging straight down. Row the elbows up towards the ceiling, upper arms tucked to the
    body (BarBend), towards the lower ribs (StrengthLog), pause, and lower slowly to straight arms. The chest stays on
    the pad (BarBend)."""
    P, B = c.P, c.B
    INC, NECK, PITCH0, TOP, BOT = 45.0, -10.0, 35.0, 80.0, 4.0
    inc = D(INC)
    t = Vector((0, -math.sin(inc), math.cos(inc)))        # along the pad, up the trunk
    nf = Vector((0, -math.cos(inc), -math.sin(inc)))      # out of the chest, square to the pad
    tn, nn = np.array(t), np.array(nf)
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    for s in "lr":
        c.props[f"db_{s}"], reach_in = make_dumbbell(f"db_{s}", r, c.female)
    held = held_fingers(c, r)
    half = B.hip.x * 1.3
    l1, l2 = B.upper, B.fore
    L = {s: leg_len(P, s, 178.0) for s in "lr"}
    st = {"hz": c.ank_z + B.shank + B.thigh * 0.86, "ox": 0.0, "yb": 0.32}

    def legs():
        for side, sx in (("l", 1), ("r", -1)):
            hip = P.head(f"thigh_{side}")
            ball = Vector((sx * half, st["yb"], c.ball_z[side]))
            g = lambda q: ((ball - foot_offset(c, side, q)) - hip).length - L[side]
            pitch = PITCH0
            if g(pitch) > 0:
                hi = next((x for x in range(int(pitch) + 1, 86) if g(x) <= 0), 85)
                pitch = p.bisect(g, pitch, float(hi), iters=10) if g(float(hi)) <= 0 else float(hi)
            ank = toe_stance(c, side, ball, pitch)
            p.leg_ik(P, side, ank, Vector((0, -1, 0.1)))
            toe_stance(c, side, ball, pitch)

    def body():
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, st["hz"])), INC, neck=NECK, head=0.0)
        legs()

    def arms(u):
        th = D(lerp(BOT, TOP, u))
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            S = P.head(f"upperarm_{side}")
            ox = st["ox"] * (0.3 + 0.7 * smoothstep(u, 0.0, 0.3) if c.figure else 1.0)
            dU = Vector((sx * ox, math.sin(th), -math.cos(th))).normalized()
            # The forearm hangs on from the upper arm at the bottom (a straight arm) and straight down once rowing.
            w = smoothstep(u, 0.0, 0.35)
            dF = (dU * (1 - w) + Vector((0, 0, -1)) * w).normalized()
            g = S + dU * l1 + dF * (l2 + p.GRIP_ALONG)
            hold_handle(c, side, sx, g, (0, -1, 0), Vector((sx * 0.15, 1, 0.2)), r, held[side])
            M[side] = handle_matrix(g, (0, -1, 0))
        return M

    def at(u):
        body()
        return arms(u)

    def arm_gap(u):
        M = settle(c, lambda: at(u))
        pts, cats, kinds = points(c)
        sel = kinds != "eyes"
        arm = pts[np.isin(cats, ["forearm", "hand"])]
        tr = pts[(cats == "trunk")]
        d = np.linalg.norm(arm[::3, None, :] - tr[None, ::4, :], axis=2)
        db = min(dumbbell_gaps(M[s], pts[sel], cats[sel], r, head_r, head_l, reach_in)[1] for s in "lr")
        return min(float(d.min()) - 0.003, db - (0.007 if c.figure else 0.012))
    # Elbows out from the sides only as far as keeps the forearms off the body and the dumbbells 1.2 cm clear of it.
    for _ in range(32 if c.figure else 20):
        if min(arm_gap(k) for k in ((0.1, 0.25, 0.4) if c.figure else ()) + (0.6, 0.8, 0.9, 1.0)) >= 0.0:
            break
        st["ox"] += 0.015

    # The pad: under the chest and stomach, its surface where the chest is deepest (the body sinks 6 mm in), from the
    # hips to just short of where the hanging arms pass through its depth.
    settle(c, lambda: at(0.0))
    pts, cats, kinds = points(c)
    hip_s = float(P.head("thigh_l") @ t)
    sh_s = float(shoulders(P) @ t)
    s = pts @ tn
    q = pts @ nn
    chest = (np.abs(pts[:, 0]) < 0.13) & (cats == "trunk") & np.isin(kinds, ["body", "top", "shorts"]) \
        & (s > hip_s + 0.05) & (s < sh_s)
    Q = float(q[chest].max()) - (0.008 if c.figure else 0.006)
    s_hi = sh_s
    padw = 0.25 if c.figure else 0.27      # a figure's pad is narrow enough to run up between the hanging arms, under the chest
    for u in (0.0, 0.5, 1.0):
        settle(c, lambda: at(u))
        pts2, cats2, _ = points(c)
        arm = pts2[np.isin(cats2, ["forearm", "hand", "upperarm"]) & (np.abs(pts2[:, 0]) < padw / 2 + 0.015)]
        deep = arm[((arm @ nn) > Q - 0.015) & ((arm @ nn) < Q + 0.075)]   # through the pad's depth
        if len(deep):
            s_hi = min(s_hi, float((deep @ tn).min()) - 0.015)
    s_lo = hip_s + 0.01   # from the hips up: any lower and the thighs, which angle down to the feet, run into it
    th_ = 0.06
    mid = t * ((s_lo + s_hi) / 2) + nf * (Q + th_ / 2)
    pad = box("row_pad", (padw, s_hi - s_lo, th_), mid, "pad")
    pad.rotation_euler = (-inc, 0, 0)
    under = t * (s_lo + (s_hi - s_lo) * 0.45) + nf * (Q + th_ + 0.01)
    if c.figure:
        # The frame of a gym's incline bench: a stout post under the pad, a brace to the back, a long base on wide feet.
        low = t * s_lo + nf * (Q + th_ + 0.01)
        y0, y1 = under.y - 0.16, low.y + 0.30
        box("row_post", (0.08, 0.08, under.z - 0.05), (0, under.y, (under.z - 0.05) / 2 + 0.05), "frame")
        a_, b_ = Vector((0, low.y, low.z)), Vector((0, y1 - 0.08, 0.07))
        o = box("row_strut", (0.07, 0.07, (a_ - b_).length), (a_ + b_) / 2, "frame")
        o.rotation_euler = (math.atan2(b_.y - a_.y, a_.z - b_.z), 0, 0)
        for i, y in enumerate((y0, y1)):
            box(f"row_foot{i}", (0.56, 0.08, 0.05), (0, y, 0.025), "frame")
        box("row_beam", (0.08, y1 - y0, 0.06), (0, (y0 + y1) / 2, 0.06), "frame")
    else:
        box("row_post", (0.06, 0.05, under.z - 0.03), (0, under.y, (under.z - 0.03) / 2 + 0.03), "frame")
        low = t * s_lo + nf * (Q + th_ + 0.01)
        box("row_strut", (0.05, 0.05, max(low.z - 0.03, 0.05)), (0, low.y, (low.z - 0.03) / 2 + 0.03), "frame")
        for i, y in enumerate((under.y, low.y)):
            box(f"row_foot{i}", (0.46, 0.07, 0.03), (0, y, 0.015), "frame")
        box("row_beam", (0.06, abs(low.y - under.y) + 0.07, 0.05), (0, (low.y + under.y) / 2, 0.055), "frame")
    print("CHESTROW pad %.0f degrees, %.2f m long, elbows %.3f out, pad ends %.1f cm short of the shoulder joints" % (
        INC, s_hi - s_lo, st["ox"], (sh_s - s_hi) * 100))

    def pose(u, f=None):
        M = at(u)
        return {"props": {"db_l": M["l"], "db_r": M["r"]}, "M": M}

    def extra(info, pts, cats, kinds):
        M = info["M"]
        sel = kinds != "eyes"
        both = [dumbbell_gaps(M[sd], pts[sel], cats[sel], r, head_r, head_l, reach_in) for sd in "lr"]
        s = pts @ tn
        q = pts @ nn
        on = (np.abs(pts[:, 0]) < padw / 2 - 0.02) & (cats == "trunk") & np.isin(kinds, ["body", "top", "shorts"]) \
            & (s > s_lo + 0.05) & (s < s_hi - 0.02)
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        up = [float(((mw @ pb[f"lowerarm_{sd}"].head) - (mw @ pb[f"upperarm_{sd}"].head)) @ -nf) * 100 for sd in "lr"]
        return {"hand_db_cm": max(abs(h) for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "chest_pad_cm": (Q - float(q[on].max())) * 100 if on.any() else 99.0,
                "elbow_above_back_cm": min(up)}

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Standing cable chest fly

FLY_STEPS = [("open", 0.4, "hold", 0.0), ("squeeze", 1.2, "concentric", 1.0), ("together", 0.4, "hold", 1.0),
             ("return", 1.8, "eccentric", 0.0)]


def make_crossover(pulley_z, x0, y0):
    """Two cable towers facing each other across the body (a crossover), each the single tower of make_cable_station
    turned to face the middle, their pulleys at (+-x0, y0, pulley_z). Returns the points where the cables leave the
    pulleys, left then right."""
    out = []
    for sx in (1, -1):
        before = set(bpy.data.objects)
        make_cable_station(Vector((0, 0.0, pulley_z)))
        made = [o for o in bpy.data.objects if o not in before]
        T = Matrix.Translation((sx * x0, y0, 0)) @ Matrix.Rotation(D(90 * sx), 4, "Z")
        for o in made:
            o.matrix_world = T @ o.matrix_world
            o.name = o.name.split(".")[0] + ("_l" if sx > 0 else "_r")
        out.append(Vector((sx * (x0 - 0.045), y0, pulley_z)))
    return out


def make_cable_fly(c):
    """Standing cable chest fly (PureGym, WebMD): pulleys at shoulder height (PureGym), a handle in each hand, a wide
    staggered stance a step out from the machine (PureGym; WebMD: one leg forward), hinged very slightly forward at
    the hips (PureGym; WebMD: trunk upright, no arch). With a soft, unchanging bend in the elbows the arms sweep in an
    arc until the handles meet in front of the chest (both), then open slowly only as far as the hands in line with
    the chest (PureGym)."""
    P, B = c.P, c.B
    # DROP 14 (was 8): the arms met slightly above level, upper arm 96 from the trunk (spec 40 to 90); ACE's decline
    # fly brings the hands together lower.
    LEAN, BEND, DROP, TOE = 3.0, 20.0, 14.0, 8.0   # lean 3 (was 6): room for the front thigh in a longer stagger
    # The hips over the front foot (19 December 2026): the stance centred between the feet sloped the front thigh 22
    # degrees forward, hip 152 against the standing rule's 170. Front foot 1.5 cm ahead, back foot 29 cm behind
    # (4.5 and 25.5 left the front hip at 167 and the ankles 23 to 24 cm apart, want 25).
    k = B.height / 1.8
    # 0 and 34 left the ankles 20 apart: the higher the back heel, the further forward its ankle. Both knees at 170
    # (the standing rule's limit) so the heel rises less.
    half, front, back = B.hip.x * 1.2, 0.03 * k, 0.30 * k   # 2.5 and 34 with lean 2: back hip 168 (coach to check)
    KNEE_FLY = 170.5
    al = Vector((half, -front, c.ankle_z["l"]))
    ar = Vector((-half, back, c.ankle_z["r"]))
    # The front leg sets the height; the back heel rises (on the ball of the foot, toes ahead) until the back leg
    # reaches at the same knee angle. With both feet flat the pelvis sank and the front knee bent to 141.
    hz = c.ankle_z["l"] + math.sqrt(leg_len(P, "l", KNEE_FLY) ** 2 - (half - B.hip.x) ** 2 - front ** 2)
    back_ball = ar + foot_offset(c, "r")
    l1, l2 = B.upper, B.fore
    R_H, LEN_H = 0.015, 0.13
    held = held_fingers(c, R_H)
    st = {"phi0": 0.0, "phi1": 80.0}

    def body():
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, hz)), LEAN, neck=-0.6 * LEAN, head=0.0)
        p.leg_ik(P, "l", al, None, track=TOE)
        p.place_foot(P, B, "l", al, TOE)
        hip, L = P.head("thigh_r"), leg_len(P, "r", KNEE_FLY)
        lo, hi = 0.0, 50.0
        for _ in range(24):   # the heel's rise, in degrees: the ankle comes up towards the hip as it grows
            mid = (lo + hi) / 2
            if (hip - (back_ball - foot_offset(c, "r", mid))).length > L:
                lo = mid
            else:
                hi = mid
        ank = toe_stance(c, "r", back_ball, lo)
        p.leg_ik(P, "r", ank, None, track=0.0)

    def hand_at(side, sx, phi):
        S = P.head(f"upperarm_{side}")
        f, e = D(phi), D(DROP)
        dU = Vector((sx * math.sin(f) * math.cos(e), -math.cos(f) * math.cos(e), -math.sin(e)))
        dF = Matrix.Rotation(D(-sx * BEND), 3, "Z") @ dU
        return S + dU * l1 + dF * (l2 + p.GRIP_ALONG), dU

    def arms(u):
        phi = lerp(st["phi1"], st["phi0"], u)
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            g, dU = hand_at(side, sx, phi)
            pole = Vector((sx * 0.3, 0.6, 1.0))   # elbows up and back, out to the sides
            ax = Vector((0, 0, 1))
            if c.figure:      # a cable's handle turns with the hand: square to the forearm, the wrist straight
                dF = Matrix.Rotation(D(-sx * BEND), 3, "Z") @ dU
                ax = (ax - dF * ax.dot(dF)).normalized()
            hold_handle(c, side, sx, g, ax, pole, R_H, held[side], hint=Vector((-sx * 0.5, -1, 0)))
            M[side] = handle_matrix(g, ax)
        return M

    body()
    # Together: the handles a hand's width apart in front of the chest. Open: the hands in line with the chest.
    st["phi0"] = p.bisect(lambda f: hand_at("l", 1, f)[0].x - 0.045, -40.0, 40.0, iters=20)
    S = P.head("upperarm_l")
    st["phi1"] = p.bisect(lambda f: hand_at("l", 1, f)[0].y - (S.y - 0.02), 30.0, 120.0, iters=20)
    for _ in range(2):
        settle(c, lambda: arms(1.0))
    sh_z = shoulders(P).z
    ends = make_crossover(sh_z, 1.10 if c.figure else 1.25, shoulders(P).y + 0.10)
    for s in "lr":
        c.props[f"handle_{s}"] = tag(p.cylinder(f"handle_{s}", R_H, LEN_H, (0, 0, 0), axis="X", verts=16), "steel")
        c.props[f"cable_{s}"] = tag(p.cylinder(f"cable_{s}", 0.004, 1.0, (0, 0, 0), axis="Z", verts=8), "plate")
    print("FLY arms %.0f to %.0f degrees from straight ahead, elbows %.0f bent, pulleys at %.2f m, %.2f m apart" % (
        st["phi1"], st["phi0"], BEND, sh_z, 2 * 1.25))

    def pose(u, f=None):
        body()
        M = arms(u)
        props = {"handle_l": M["l"] @ Z_TO_X, "handle_r": M["r"] @ Z_TO_X}
        for (side, end) in zip("lr", ends):
            props[f"cable_{side}"] = cable_matrix(end, M[side].translation)
        return {"props": props, "M": M}

    def extra(info, pts, cats, kinds):
        M = info["M"]
        out = []
        for s in "lr":
            q = (pts[cats == "hand"] - np.array(M[s].translation)) @ np.array(M[s].to_3x3())
            near = np.abs(q[:, 0]) < 0.05   # as dumbbell_gaps measures a hand on a handle
            out.append(float((np.hypot(q[near, 1], q[near, 2]) - R_H).min()) if near.any() else 0.99)
        a, b = M["l"].translation, M["r"].translation
        return {"hand_handle_cm": max(out) * 100, "handles_apart_cm": ((a - b).length - 2 * R_H) * 100}

    return pose, extra, R_H


# ---------------------------------------------------------------------------------------------------------------------
# Dumbbell pullover

PULLOVER_STEPS = [("top", 0.4, "hold", 0.0), ("lower", 2.0, "eccentric", 1.0), ("stretch", 0.4, "hold", 1.0),
                  ("pull", 1.4, "concentric", 0.0)]


def bench_pullover(c, trunk, H, padw, rest_back):
    """Dumbbell pullover (StrengthLog, BarBend), from the flat bench press set-up: lying face up, feet planted, one
    dumbbell held at one end in both hands (the goblet squat's hold, palms on the sides of its top end) over the chest
    with the elbows slightly bent. The arms swing back about the shoulders, the bend unchanged, until the upper arms
    are close to in line with the trunk behind the head, then pull back over the chest. The hips stay down."""
    P, B = c.P, c.B
    # Third-pass review, 22 December 2026, page 28 ("show secure two-hand grip, head clearance, controlled overhead
    # range"): both palms flat under the inside of the dumbbell's top end, the handle hanging between them, as ACE and
    # BarBend hold it (the hands used to press on the sides of the end and read as open). Back to 76 degrees (was 85):
    # the arms stop a little above the bench line.
    BEND, A0, A1 = 12.0, 7.0 if c.figure else 4.0, 76.0
    TOE_IN = 20.0                           # the fingers turned in, over each other's tips
    WRIST_BACK, HAND_OUT = 0.070, 0.040     # wrist behind the palm's centre; each palm's centre out from the handle
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    if c.figure:
        # One heavier dumbbell, wide enough for two palms side by side under its end, and the hands laid flat on it.
        head_r, head_l = (0.068, 0.055) if c.female else (0.086, 0.060)
    c.props["db"], reach_in = make_dumbbell("db", r, c.female, head=(head_r, head_l) if c.figure else None)
    if c.figure:
        TOE_IN, WRIST_BACK, HAND_OUT = (32.0 if c.female else 34.0), p.GRIP_ALONG * 0.92, 0.048 if c.female else 0.0575
        flat_ = {sd: p.held_flat(P, sd, lift=0.0 if c.female else 0.003) for sd in "lr"}
    top_off = reach_in - head_l / 2
    grip = {"out": 0.0, "curl": (22, 42, 30), "thumb": 8}
    out0 = (0.002 if c.female else 0.005) if c.figure else 0.0
    st = {"R": 0.6}

    def rest_shoulders():
        # Where the shoulder joints sit on the chest at rest: the rhythm moves them as the arms go overhead, and a
        # target that follows it keeps moving between the arm passes.
        m = P.matrix("spine_03") @ P.rest["spine_03"].inverted()
        return (m @ P.rest["upperarm_l"].translation + m @ P.rest["upperarm_r"].translation) / 2

    def tilt(a):
        """How far the dumbbell leans back from upright, for the arms this far back. It stays close to hanging, the
        wrists giving, so its lower end passes over the face and the crown with a few centimetres to spare (mapped on
        both bodies, 18 December 2026); at the stretch it turns back a little with the arms."""
        if a < 6.0:
            return a * 0.5
        return 3.0 + 17.0 * smoothstep(a, 75.0, 85.0)

    def place(a, R, dx=None):
        """The top end's centre R from the shoulder joints along the arms' line at a degrees from straight up (towards
        the head), and the hands on it. Returns the dumbbell's matrix."""
        trunk()
        S = rest_shoulders()
        arm = Vector((0, math.sin(D(a)), math.cos(D(a))))
        d = Vector((0, math.sin(D(tilt(a))), math.cos(D(tilt(a)))))  # the dumbbell's axis, to its top end
        T = S + arm * R + Vector((st["dx"] if dx is None else dx, 0, 0))
        ahead = Vector((0, d.z, -d.y))     # square to the handle, towards the head
        for side, sx in (("l", 1), ("r", -1)):
            n, along, depth = c.palm[side]
            if c.figure:
                n, along, depth = Vector((0, 0, 1)), Vector((0, 1, 0)), p.palm_plane
            fw = (ahead * math.cos(D(TOE_IN)) + Vector((-sx * math.sin(D(TOE_IN)), 0, 0))).normalized()
            wrist = T - d * (head_l / 2 + depth + grip["out"]) - fw * WRIST_BACK + Vector((sx * HAND_OUT, 0, 0))
            back = Vector((0, -math.cos(D(a)), math.sin(D(a))))
            p.arm_ik(P, side, wrist, Vector((sx * 1.0, 0, 0)) + back * 0.4)
            lf = Matrix((along.cross(n), along, n)).transposed()
            wf = Matrix((fw.cross(d), fw, d)).transposed()
            P.set(f"hand_{side}", wf @ lf.transposed())
            if c.figure:
                hm_ = P.matrix(f"hand_{side}")
                for n_, loc in flat_[side].items():
                    P.pose[n_] = hm_ @ loc
                continue
            curl_fingers(P, side, degs=grip["curl"], thumb=grip["thumb"])
        centre = T - d * top_off
        return Matrix.Translation(centre) @ Matrix.Rotation(D(-tilt(a)), 4, "X") @ Matrix.Rotation(D(-90), 4, "Y")

    st["dx"] = 0.0

    def reach(a):
        """How far out the top end sits for the elbows to keep the same bend at this angle, and how far to the side
        for both elbows to bend alike (the two arms are not quite the same)."""
        R = st.get("R", 0.55)
        for _ in range(3):
            def even(dx):
                place(a, R, dx)
                return elbow_flex(P, "l") - elbow_flex(P, "r")
            st["dx"] = p.bisect(even, -0.06, 0.06, iters=12) if even(-0.06) * even(0.06) < 0 else st["dx"]

            def bend_at(r_):
                place(a, r_)
                return (elbow_flex(P, "l") + elbow_flex(P, "r")) / 2 - BEND
            R = p.bisect(bend_at, 0.35, 0.80, iters=16)
        return R

    st["R"] = reach(0.0)

    def hand_gap(m, pts, cats):
        q = (pts - np.array(m.translation)) @ np.array(m.to_3x3())
        hq = q[cats == "hand"]
        da = np.abs(hq[:, 0] - top_off) - head_l / 2
        dr = np.hypot(hq[:, 1], hq[:, 2]) - head_r
        dist = np.where((da < 0) & (dr < 0), np.maximum(da, dr), np.hypot(np.maximum(da, 0), np.maximum(dr, 0)))
        return float(dist.min()) if len(hq) else 0.99

    # Fingers nearly flat under the end; the hands lowered along the handle until the skin just meets it.
    for thumb, first, out in [(-10, 10, out0 + o_ / 1000) for o_ in range(0, 31, 3)]:
        grip["thumb"], grip["curl"], grip["out"] = thumb, (first, 12, 8), out
        m = place(A0, reach(A0))
        pts, cats, kinds = points(c)
        b = hand_gap(m, pts, cats)
        if b >= -0.004 or c.figure:
            break

    def body_gap(m, pts, cats):
        # The head and trunk: the forearms run along the handle in this hold, and the hands are on the top end.
        keep = np.isin(cats, ["head", "trunk", "leg"]) | (cats == "hand")
        return dumbbell_gaps(m, pts[keep], cats[keep], r, head_r, head_l, reach_in)[1]

    pad = bpy.data.objects["bench_pad"]
    pad_end = pad.location.y + pad.dimensions.y / 2

    def pad_gap(m):
        """The dumbbell's lower end above the pad's top, where it is over the pad (a ring of points round its rim)."""
        ax, c0 = m.to_3x3().col[0], m.translation
        low = []
        for e in (-reach_in, -reach_in + head_l):
            for k in range(16):
                t = 2 * math.pi * k / 16
                q = c0 + ax * e + (m.to_3x3().col[1] * math.cos(t) + m.to_3x3().col[2] * math.sin(t)) * head_r
                if q.y < pad_end and abs(q.x) < pad.dimensions.x / 2:
                    low.append(q.z - H)
        return min(low) if low else 0.99

    def clear(a):
        m = place(a, reach(a))
        pts, cats, kinds = points(c)
        return min(body_gap(m, pts, cats), pad_gap(m))

    # Back as far as the asked angle, stopping before the first angle on the way where the dumbbell would come within
    # 1.3 cm of the head, the hair or the bench.
    a1 = 40.0
    while a1 < A1 and clear(min(a1 + 2.5, A1)) >= 0.013:
        a1 = min(a1 + 2.5, A1)
    st["a1"] = a1
    if c.figure:
        rest_back([lambda a=a: place(a, reach(a)) for a in (A0, (A0 + a1) / 2, a1)])
    print("PULLOVER top end %.3f from the shoulder joints, %.3f to the side, elbows %.0f bent, arms %.0f to %.0f degrees back, "
          "thumbs %d, hands %.3f out" % (st["R"], st["dx"], BEND, A0, a1, grip["thumb"], grip["out"]))

    def pose(u, f=None):
        a = lerp(A0, st["a1"], u)
        m = place(a, reach(a))
        return {"props": {"db": m}, "pad_top": H, "pad_half": padw / 2, "arm_deg": a}

    def extra(info, pts, cats, kinds):
        on = (np.abs(pts[:, 0]) < padw / 2 - 0.01) & np.isin(kinds, ["body", "top", "shorts"])
        hy = (B.rig.matrix_world @ B.rig.pose.bones["thigh_l"].head).y
        up = on & (cats == "trunk") & (pts[:, 1] > hy + 0.28)
        g = on & (cats == "trunk") & (pts[:, 1] < hy + 0.10)
        h = (cats == "head") & (pts[:, 1] > (B.rig.matrix_world @ B.rig.pose.bones["head"].head).y)
        m = info["props"]["db"]
        return {"bench_back_cm": (pts[up, 2].min() - H) * 100, "bench_hips_cm": (pts[g, 2].min() - H) * 100,
                "bench_head_cm": (pts[h, 2].min() - H) * 100, "hand_db_cm": hand_gap(m, pts, cats) * 100,
                "db_body_cm": body_gap(m, pts, cats) * 100, "db_pad_cm": pad_gap(m) * 100}

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Lying leg curl (machine)

LYING_CURL_STEPS = [("bottom", 0.3, "hold", 0.0), ("curl", 1.2, "concentric", 1.0), ("top", 0.4, "hold", 1.0),
                    ("lower", 1.8, "eccentric", 0.0)]


def make_lying_leg_curl(c):
    """Lying leg curl (StrengthLog, BarBend): face down on the machine's pad, the knees just off its end and in line
    with the machine's pivot (StrengthLog), the roller pad on the backs of the lower shins, just above the Achilles
    (BarBend), set so the legs are straight against it (BarBend); hands on the handles (BarBend). Curl the heels up
    until the shins are past a right angle to the thighs (BarBend: at least 90 degrees; StrengthLog: as far as
    possible), the hips pressed into the pad (BarBend), then lower slowly (both)."""
    P, B = c.P, c.B
    H, PADW, THICK = 0.60, 0.30, 0.08
    FLEX1, NECK = 105.0, -10.0
    ROLL_R, ROLL_L = 0.045, 0.40
    R_H = 0.015
    held = held_fingers(c, R_H)
    st = {"lean": 90.0, "hz": 0.8, "flex": 0.0, "out": 0.0}

    def trunk():
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, st["hz"])), st["lean"], neck=NECK, head=NECK * 0.3)

    def legs(flex):
        """Thighs level behind the hips (+y), the knees bent `flex` degrees, the shins swinging up."""
        for side, sx in (("l", 1), ("r", -1)):
            hip = P.head(f"thigh_{side}")
            l1 = (P.rest[f"calf_{side}"].translation - P.rest[f"thigh_{side}"].translation).length
            l2 = (P.rest[f"foot_{side}"].translation - P.rest[f"calf_{side}"].translation).length
            knee = hip + Vector((0, l1, 0))
            f = D(flex)
            ank = knee + Vector((0, math.cos(f), math.sin(f))) * l2
            p.leg_ik(P, side, ank, Vector((0, 0, -1)))

    def body(flex):
        trunk()
        legs(flex)

    def lows():
        pts, cats, kinds = points(c)
        on = (np.abs(pts[:, 0]) < PADW / 2 - 0.01) & np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        ky = P.head("calf_l").y
        chest = on & (cats == "trunk") & (pts[:, 1] < hy - 0.25)
        thigh = on & np.isin(cats, ["leg", "trunk"]) & (pts[:, 1] > hy - 0.25) & (pts[:, 1] < ky - 0.08)  # belly on
        whole = on & np.isin(cats, ["leg", "trunk"]) & (pts[:, 1] < ky - 0.08)
        return float(pts[chest, 2].min()), float(pts[thigh, 2].min()), float(pts[whole, 2].min())

    # Chest and thighs both on the pad: the lean that levels them, then the height that rests them 4 mm in.
    def tilt(lean):
        st["lean"] = lean
        body(0.0)
        zc, zt, _ = lows()
        return zc - zt
    for _ in range(2):
        st["lean"] = p.bisect(tilt, 80.0, 100.0, iters=12)
        body(0.0)
        st["hz"] -= lows()[2] - (H - 0.004)  # the lowest point of the trunk or thighs, wherever it is
    body(0.0)
    sh = shoulders(P)
    knee_y = (P.head("calf_l").y + P.head("calf_r").y) / 2
    knee_z = (P.head("calf_l").z + P.head("calf_r").z) / 2
    pad_y0, pad_y1 = sh.y - 0.06, knee_y - 0.07  # from just past the shoulders to just short of the knees
    box("curl_pad", (PADW, pad_y1 - pad_y0, THICK), (0, (pad_y0 + pad_y1) / 2, H - THICK / 2), "pad")
    box("curl_beam", (0.08, pad_y1 - pad_y0 + 0.10, 0.06), (0, (pad_y0 + pad_y1) / 2 + 0.05, H - THICK - 0.03), "frame")
    for i, y in enumerate((pad_y0 + 0.10, knee_y)):
        top = H - THICK - 0.06 if i == 0 else knee_z - 0.14  # the back post carries the pivots' cross bar
        box(f"curl_post{i}", (0.07, 0.07, top), (0, y, top / 2), "frame")
        box(f"curl_foot{i}", (0.55, 0.07, 0.03), (0, y, 0.015), "frame")
    # The pivot housings beside the knees, on a cross bar under the pad's end.
    PIV_X = PADW / 2 + 0.07
    box("curl_cross", (2 * PIV_X + 0.06, 0.06, 0.06), (0, knee_y, knee_z - 0.11), "frame")
    for sx in (1, -1):
        box(f"curl_upright{sx}", (0.05, 0.06, 0.13), (sx * PIV_X, knee_y, knee_z - 0.05), "frame")
        cyl(f"curl_pivot{sx}", 0.035, 0.03, (sx * PIV_X, knee_y, knee_z), "X", "steel")
    # Handles under the front of the pad, along y.
    for side, sx in (("l", 1), ("r", -1)):
        c.props[f"handle_{side}"] = cyl(f"handle_{side}", R_H, 0.13, (0, 0, 0), "Y", "steel", verts=16)
    hand_at = {}
    for side, sx in (("l", 1), ("r", -1)):
        S = P.head(f"upperarm_{side}")
        hand_at[side] = Vector((sx * (PADW / 2 + 0.05), S.y - (0.11 if c.figure else 0.06), H - THICK - 0.10))
        box(f"curl_handpost{side}", (0.04, 0.04, H - THICK - 0.10 + 0.0), (sx * (PADW / 2 + 0.05), S.y - 0.06 + 0.08,
                                                                          (H - THICK - 0.10) / 2), "frame")
    # The roller: behind the lower shins, an arm from each pivot. Fitted on the straight legs: 4 mm off the skin.
    c.props["roller"] = cyl("roller", ROLL_R, ROLL_L, (0, 0, 0), "X", "pad", verts=32)
    for sx in (1, -1):
        c.props[f"lever{sx}"] = tag(p.cylinder(f"lever{sx}", 0.018, 1.0, (0, 0, 0), axis="Z", verts=12), "frame")
    shank = (P.head("foot_l") - P.head("calf_l")).length
    ALONG = shank * 0.86
    pts, cats, kinds = points(c)
    band = (cats == "leg") & (np.abs(pts[:, 1] - (knee_y + ALONG)) < ROLL_R)
    st["out"] = float(pts[band, 2].max()) - knee_z + ROLL_R + 0.004

    def roller_gap(flex):
        body(flex)
        pts, cats, kinds = points(c)
        rc = roller_at(flex)
        leg = pts[(cats == "leg") & (np.abs(pts[:, 0]) < ROLL_L / 2)]
        return float((np.hypot(leg[:, 1] - rc.y, leg[:, 2] - rc.z) - ROLL_R).min())
    print("LEGCURL lean %.1f, hips %.3f, pad %.2f m (%.3f to %.3f), knees %.3f past its end, roller %.3f along the "
          "shin, %.3f off its line" % (st["lean"], st["hz"], pad_y1 - pad_y0, pad_y0, pad_y1, knee_y - pad_y1, ALONG,
                                       st["out"]))

    def roller_at(flex):
        f = D(flex)
        d, n = Vector((0, math.cos(f), math.sin(f))), Vector((0, -math.sin(f), math.cos(f)))
        return Vector((0, knee_y, knee_z)) + d * ALONG + n * st["out"]

    # Centre the roller's gap to the skin (it changes a little as the shins swing and the calves bunch) on 2 mm.
    gaps = [roller_gap(FLEX1 * k) for k in (0.0, 0.25, 0.5, 0.75, 1.0)]
    st["out"] -= (min(gaps) + max(gaps)) / 2 - 0.002
    print("LEGCURL roller gap %.1f to %.1f cm before centring" % (min(gaps) * 100, max(gaps) * 100))

    def arms():
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            g = hand_at[side]
            hold_handle(c, side, sx, g, (0, 1, 0), Vector((sx * 0.6, -0.3, 0.3)), R_H, held[side])
            M[side] = handle_matrix(g, (0, 1, 0))
        return M

    def pose(u, f=None):
        flex = FLEX1 * u
        body(flex)
        M = arms()
        rc = roller_at(flex)
        props = {"handle_l": M["l"] @ Z_TO_X, "handle_r": M["r"] @ Z_TO_X, "roller": Matrix.Translation(rc) @ Z_TO_X}
        for sx in (1, -1):
            props[f"lever{sx}"] = cable_matrix(Vector((sx * PIV_X, knee_y, knee_z)),
                                               Vector((sx * (ROLL_L / 2 + 0.02), rc.y, rc.z)))
        return {"props": props, "M": M, "roller": rc, "flex_asked": flex}

    def extra(info, pts, cats, kinds):
        on = (np.abs(pts[:, 0]) < PADW / 2 - 0.01) & np.isin(kinds, ["body", "top", "shorts"])
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        hy = (mw @ pb["thigh_l"].head).y
        chest = on & (cats == "trunk") & (pts[:, 1] < hy - 0.25)
        hips = on & np.isin(cats, ["leg", "trunk"]) & (np.abs(pts[:, 1] - hy) < 0.08)
        rc = info["roller"]
        leg = pts[cats == "leg"]
        near = np.abs(leg[:, 0]) < ROLL_L / 2
        d = np.hypot(leg[near, 1] - rc.y, leg[near, 2] - rc.z) - ROLL_R
        kn = [(mw @ pb[f"calf_{s}"].head) for s in "lr"]
        piv = max(math.hypot(k.y - knee_y, k.z - knee_z) for k in kn)
        both = [dumbbell_gaps(info["M"][s], pts, cats, R_H, 0.0, 0.0, 0.065)[0] for s in "lr"]
        return {"chest_pad_cm": (float(pts[chest, 2].min()) - H) * 100, "hips_pad_cm": (float(pts[hips, 2].min()) - H) * 100,
                "roller_leg_cm": float(d.min()) * 100 if len(d) else 99.0, "knee_pivot_cm": piv * 100,
                "hand_handle_cm": max(abs(h) for h in both) * 100}

    return pose, extra, R_H


# ---------------------------------------------------------------------------------------------------------------------
# Pec deck machine fly

PEC_STEPS = [("open", 0.4, "hold", 0.0), ("close", 1.2, "concentric", 1.0), ("squeeze", 0.4, "hold", 1.0),
             ("return", 1.8, "eccentric", 0.0)]


def make_pec_deck(c):
    """Pec deck machine fly (StrengthLog, PureGym, BarBend, Legion): seated, back against the pad (all), the head
    against it too (PureGym), the handles at chest height (StrengthLog, PureGym, Legion; BarBend: about armpit height),
    palms facing (PureGym), shoulder blades back and down (PureGym, Legion). With a slight bend in the elbows that does
    not change (all) the arms sweep in until the handles meet in front of the chest (StrengthLog, PureGym, Legion),
    squeeze briefly (Legion), then open slowly (all) until the upper arms are just behind the body (Legion; PureGym:
    not further back than in line with the shoulders)."""
    P, B = c.P, c.B
    BEND, DROP = 16.0, 10.0
    toe_out, half = 8.0, B.hip.x * 1.6
    hip_z = c.ank_z + B.shank + 0.01
    l1, l2 = B.upper, B.fore
    R_H, LEN_H, DROP_OUT = 0.015, 0.13, 0.14
    held = held_fingers(c, R_H)
    st = {"phi0": 0.0, "phi1": 80.0}

    def body():
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, hip_z)), 0.0, neck=0.0)
        hip = P.head("thigh_l")
        ay = hip.y - math.sqrt(max(B.thigh ** 2 - (hip.z - c.ank_z - B.shank) ** 2 - (half - hip.x) ** 2, 0.01))
        for side, sx in (("l", 1), ("r", -1)):
            ank = Vector((sx * half, ay, c.ank_z))
            p.leg_ik(P, side, ank, None, track=toe_out)
            p.place_foot(P, B, side, ank, toe_out)

    def hand_at(side, sx, phi):
        S = P.head(f"upperarm_{side}")
        f, e = D(phi), D(DROP)
        dU = Vector((sx * math.sin(f) * math.cos(e), -math.cos(f) * math.cos(e), -math.sin(e)))
        dF = Matrix.Rotation(D(-sx * BEND), 3, "Z") @ dU
        return S + dU * l1 + dF * (l2 + p.GRIP_ALONG), dU, S

    def arms(u):
        phi = lerp(st["phi1"], st["phi0"], u)
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            g, dU, S = hand_at(side, sx, phi)
            pole = Vector((sx * 0.3, 0.6, 1.0))
            hold_handle(c, side, sx, g, (0, 0, 1), pole, R_H, held[side], hint=Vector((-sx * 0.5, -1, 0)))
            M[side] = handle_matrix(g, (0, 0, 1))
        return M

    body()
    # Closed: the handles a hand's width apart in front of the chest. Open: the elbows 3 cm behind the shoulder joints.
    st["phi0"] = p.bisect(lambda f: hand_at("l", 1, f)[0].x - 0.045, -40.0, 40.0, iters=20)

    def elbow_back(f):
        _, dU, S = hand_at("l", 1, f)
        return (S + dU * l1).y - S.y - 0.03
    st["phi1"] = p.bisect(elbow_back, 60.0, 140.0, iters=20)
    for _ in range(2):
        settle(c, lambda: arms(1.0))
    body()
    piv = {s: P.head(f"upperarm_{s}").copy() for s in "lr"}  # the levers turn about upright axes through these

    # Seat, back pad and headrest from the seated body.
    pts, cats, kinds = points(c)
    hipy = P.head("thigh_l").y
    under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
    seat = float(pts[under, 2].min()) + 0.006
    sh = shoulders(P)
    behind = (np.abs(pts[:, 0]) < 0.15) & (pts[:, 2] > seat + 0.05) & (pts[:, 2] < sh.z + 0.02) & (cats == "trunk") \
        & np.isin(kinds, ["body", "top", "shorts"])
    back_y = float(pts[behind, 1].max()) - 0.004
    hb = (cats == "head") & (np.abs(pts[:, 0]) < 0.08) & np.isin(kinds, ["body", "hair"])
    head_back = float(pts[hb, 1].max())
    if c.figure:      # the back moves a little as the shoulder blades do: the pad stands in the middle of its travel
        far_ = []
        for u in (0.0, 0.5, 1.0):
            body()
            settle(c, lambda: arms(u))
            q, qc, _ = points(c)
            far_.append(float(q[(np.abs(q[:, 0]) < 0.15) & (qc == "trunk") & (q[:, 2] > seat + 0.05) & (q[:, 2] < sh.z + 0.02), 1].max()))
        back_y = (min(far_) + max(far_)) / 2 - 0.001
    head_top = float(pts[cats == "head", 2].max())
    hz0 = float(pts[hb & (pts[:, 1] > head_back - 0.01), 2].mean())
    front = min(0.26, B.thigh - 0.11)
    box("seat_pad", (0.36, back_y - hipy + front, 0.06), (0, (back_y + hipy - front) / 2, seat - 0.03), "pad")
    back_top = sh.z + 0.02
    box("back_pad", (0.30, 0.06, back_top - seat - 0.02), (0, back_y + 0.03, (back_top + seat + 0.02) / 2), "pad")
    # The headrest stands proud of the back pad to meet the back of the head.
    hr_y = head_back - 0.003
    y1 = max(hr_y + 0.05, back_y + 0.06)
    # Its bottom clears the top of the back and neck behind the head's line, with room for the shoulders to rise.
    tb = (cats == "trunk") & (pts[:, 1] > hr_y - 0.04) & (np.abs(pts[:, 0]) < 0.12)
    hz_lo = max(hz0 - 0.06, (float(pts[tb, 2].max()) if tb.any() else 0.0) + 0.025)
    box("head_pad", (0.20, y1 - hr_y, 0.12), (0, (hr_y + y1) / 2, hz_lo + 0.06), "pad")
    TOP = head_top + 0.12
    POST_Y = back_y + 0.12
    box("pec_post", (0.08, 0.08, TOP + 0.04), (0, POST_Y, (TOP + 0.04) / 2), "frame")
    box("pec_backbar", (0.06, POST_Y - back_y - 0.06, 0.06), (0, (POST_Y + back_y + 0.06) / 2, (back_top + seat) / 2), "frame")
    box("pec_seatpost", (0.06, 0.06, seat - 0.09), (0, hipy - 0.12, (seat - 0.09) / 2 + 0.03), "frame")
    box("pec_beam", (0.06, POST_Y - hipy + 0.12, 0.05), (0, (POST_Y + hipy - 0.12) / 2, 0.055), "frame")
    box("pec_foot", (0.60, 0.08, 0.03), (0, POST_Y, 0.015), "frame")
    box("pec_stack", (0.26, 0.14, 0.70), (0, POST_Y + 0.12, 0.40), "plate")
    span = 2 * abs(piv["l"].x)
    # A figure's: straight over the pivots, which hang from it (half way back to the post, they hung in the air).
    box("pec_cross", (span + 0.10, 0.06, 0.06), (0, piv["l"].y if c.figure else (piv["l"].y + POST_Y) / 2, TOP + 0.07), "frame")
    box("pec_arm", (0.06, POST_Y - piv["l"].y + 0.04, 0.06), (0, (piv["l"].y + POST_Y) / 2, TOP + 0.07), "frame")
    for s in "lr":
        cyl(f"pec_pivot_{s}", 0.04, 0.06, (piv[s].x, piv[s].y, TOP + 0.01), "Z", "steel")
        c.props[f"handle_{s}"] = tag(p.cylinder(f"handle_{s}", R_H, LEN_H, (0, 0, 0), axis="X", verts=16), "steel")
        c.props[f"lever_{s}"] = tag(p.cylinder(f"lever_{s}", 0.02, 1.0, (0, 0, 0), axis="Z", verts=12), "frame")
        c.props[f"drop_{s}"] = tag(p.cylinder(f"drop_{s}", 0.02, 1.0, (0, 0, 0), axis="Z", verts=12), "frame")
        for e in "ab":   # the short arms from the drop to the two ends of the handle
            c.props[f"stub{e}_{s}"] = tag(p.cylinder(f"stub{e}_{s}", 0.011, 1.0, (0, 0, 0), axis="Z", verts=12), "frame")
    print("PEC arms %.0f to %.0f degrees from straight ahead, elbows %.0f bent, seat %.3f, headrest %.3f proud of the "
          "back pad" % (st["phi1"], st["phi0"], BEND, seat, back_y - hr_y))

    def pose(u, f=None):
        body()
        M = arms(u)
        props = {}
        for s in "lr":
            g = M[s].translation
            props[f"handle_{s}"] = M[s] @ Z_TO_X
            # The drop hangs 14 cm outside the handle, not over it: at the squeeze the two drops used to stand in
            # front of the face and hands (21 December review, page 59; third-pass review, page 28).
            sx = 1 if s == "l" else -1
            v = Vector((g.x - piv[s].x, g.y - piv[s].y, 0)).normalized()
            out_ = Vector((-v.y * sx, v.x * sx, 0)) * DROP_OUT
            hi, lo = Vector((g.x, g.y, g.z + LEN_H / 2)), Vector((g.x, g.y, g.z - LEN_H / 2))
            over = Vector((g.x, g.y, TOP)) + out_
            props[f"drop_{s}"] = cable_matrix(lo + out_, over)
            props[f"stuba_{s}"] = cable_matrix(hi, hi + out_)
            props[f"stubb_{s}"] = cable_matrix(lo, lo + out_)
            props[f"lever_{s}"] = cable_matrix(Vector((piv[s].x, piv[s].y, TOP)), over)
        return {"props": props, "M": M}

    def extra(info, pts, cats, kinds):
        M = info["M"]
        out = []
        for s in "lr":
            q = (pts[cats == "hand"] - np.array(M[s].translation)) @ np.array(M[s].to_3x3())
            near = np.abs(q[:, 0]) < 0.05
            out.append(float((np.hypot(q[near, 1], q[near, 2]) - R_H).min()) if near.any() else 0.99)
        a, b = M["l"].translation, M["r"].translation
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        sl, el = mw @ pb["upperarm_l"].head, mw @ pb["lowerarm_l"].head
        sr, er = mw @ pb["upperarm_r"].head, mw @ pb["lowerarm_r"].head
        back = (np.abs(pts[:, 0]) < 0.15) & (cats == "trunk") & (pts[:, 2] > seat + 0.05) & (pts[:, 2] < sh.z + 0.02)
        hd = (cats == "head") & (np.abs(pts[:, 0]) < 0.08)
        return {"hand_handle_cm": max(out) * 100, "handles_apart_cm": ((a - b).length - 2 * R_H) * 100,
                "elbow_behind_cm": max(el.y - sl.y, er.y - sr.y) * 100,
                "hand_below_shoulder_cm": (sl.z - a.z) * 100,
                "back_pad_cm": (back_y - float(pts[back, 1].max())) * 100,
                "head_pad_cm": (hr_y - float(pts[hd, 1].max())) * 100}

    return pose, extra, R_H


# ---------------------------------------------------------------------------------------------------------------------
# Seated leg extension and seated leg curl (one machine)

LEG_EXT_STEPS = [("bottom", 0.3, "hold", 0.0), ("lift", 1.2, "concentric", 1.0), ("top", 0.5, "hold", 1.0),
                 ("lower", 1.8, "eccentric", 0.0)]
SEATED_CURL_STEPS = [("straight", 0.3, "hold", 0.0), ("curl", 1.2, "concentric", 1.0), ("curled", 0.4, "hold", 1.0),
                     ("return", 1.8, "eccentric", 0.0)]


def make_leg_extension(c):
    """Seated leg extension (StrengthLog, BarBend): the knees in line with the machine's pivot (StrengthLog), the back
    pressed against the back pad (both), the pad on the fronts of the lower shins with the knees bent at a right angle
    (BarBend), hands on the handles at the sides (BarBend). Straighten the knees (StrengthLog: completely; BarBend: do
    not lock or snap them), then lower slowly (both). The back does not arch (both)."""
    return seated_leg_machine(c, curl=False)


SEAT_RECLINE = -5.0   # seat back reclined a little (spec trunk -20 to 0)


def make_seated_leg_curl(c):
    """Seated leg curl (StrengthLog, NASM, REP Fitness): the knees in line with the machine's pivot (StrengthLog, REP),
    the back pressed against the back pad (all), the lower pad on the backs of the legs just above the ankles (NASM,
    REP), the thigh pad pressed down on the thighs (REP), hands on the handles (NASM, REP). From the legs almost
    straight (NASM: stop just short of full extension), curl the heels down and back to about a right angle (REP;
    StrengthLog: as far as possible), then return with control (all). The hips stay put (NASM, REP)."""
    return seated_leg_machine(c, curl=True)


def seated_leg_machine(c, curl):
    P, B = c.P, c.B
    K0, K1 = (15.0, 95.0) if curl else (90.0, 5.0)     # knee bend at the start and at the end of the lift
    ROLL_R, ROLL_L, R_H = 0.045, 0.40, 0.015
    held = held_fingers(c, R_H)
    l1, l2 = B.thigh, B.shank
    hip_z = c.ank_z + l2 + 0.12     # the feet hang clear of the floor with the knees at a right angle
    sgn = -1.0 if curl else 1.0     # the roller in front of the shins, or behind them
    st = {"out": 0.1}

    def shin(k):
        f = D(k)
        return Vector((0, -math.cos(f), -math.sin(f))), Vector((0, -math.sin(f), math.cos(f)))

    def body(k):
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, hip_z)), SEAT_RECLINE, neck=-SEAT_RECLINE)
        for side in "lr":
            hip = P.head(f"thigh_{side}")
            knee = hip + Vector((0, -l1, 0))
            d, _ = shin(k)
            p.leg_ik(P, side, knee + d * l2, Vector((0, -0.5, 1)))

    body(90.0)
    knee_y = (P.head("calf_l").y + P.head("calf_r").y) / 2
    knee_z = (P.head("calf_l").z + P.head("calf_r").z) / 2
    kp = Vector((0, knee_y, knee_z))
    hipy = P.head("thigh_l").y
    # Seat and back pad from the seated body, as the seated press: the back pad stops at the shoulders.
    pts, cats, kinds = points(c)
    under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
    seat = float(pts[under, 2].min()) + 0.006
    sh = shoulders(P)
    behind = (np.abs(pts[:, 0]) < 0.15) & (pts[:, 2] > seat + 0.05) & (pts[:, 2] < sh.z + 0.02) & (cats == "trunk") \
        & np.isin(kinds, ["body", "top", "shorts"])
    back_y = float(pts[behind, 1].max()) - 0.004
    front = knee_y + (0.16 if curl else 0.09)      # the seat stops short of the knees: more room for a curled calf
    box("seat_pad", (0.36, back_y - front, 0.07), (0, (back_y + front) / 2, seat - 0.035), "pad")
    back_top = sh.z + 0.02
    box("back_pad", (0.32, 0.07, back_top - seat - 0.02), (0, back_y + 0.035, (back_top + seat + 0.02) / 2), "pad")
    box("lx_backpost", (0.07, 0.06, back_top - 0.10), (0, back_y + 0.10, (back_top - 0.10) / 2 + 0.03), "frame")
    box("lx_seatpost", (0.07, 0.07, seat - 0.10), (0, (front + back_y) / 2, (seat - 0.10) / 2 + 0.03), "frame")
    box("lx_beam", (0.07, back_y + 0.10 - knee_y + 0.04, 0.05), (0, (back_y + 0.10 + knee_y - 0.04) / 2, 0.055), "frame")
    box("lx_foot", (0.60, 0.08, 0.03), (0, back_y + 0.10, 0.015), "frame")
    box("lx_stack", (0.26, 0.14, 0.75), (0, back_y + 0.24, 0.43), "plate")
    PIV_X = 0.36 / 2 + 0.07
    CY = knee_y + (0.32 if curl else 0.16)  # the cross bar under the seat, behind the hanging (or curled) calves
    box("lx_cross", (2 * PIV_X + 0.06, 0.06, 0.06), (0, CY, seat - 0.12), "frame")
    for k, sx in enumerate((1, -1)):
        box(f"lx_side{k}", (0.05, CY - knee_y, 0.05), (sx * PIV_X, (CY + knee_y) / 2, seat - 0.12), "frame")
        box(f"lx_upright{k}", (0.05, 0.06, knee_z - seat + 0.14), (sx * PIV_X, knee_y + 0.03, (knee_z + seat - 0.14) / 2),
            "frame")
        cyl(f"lx_pivot{k}", 0.035, 0.03, (sx * PIV_X, knee_y, knee_z), "X", "steel")
    # Handles at the sides of the seat, along it, by the hips.
    hand_at = {}
    for side, sx in (("l", 1), ("r", -1)):
        c.props[f"handle_{side}"] = cyl(f"handle_{side}", R_H, 0.13, (0, 0, 0), "Y", "steel", verts=16)
        hand_at[side] = Vector((sx * (0.36 / 2 + 0.05), hipy + (0.02 if c.figure else -0.02), seat + 0.02))
        box(f"lx_handpost{side}", (0.03, 0.03, 0.10), (sx * (0.36 / 2 + 0.05), hipy + 0.07, seat - 0.03), "frame")
    if curl:
        # The thigh pad: across the tops of the thighs just behind the knees, on a bar from the uprights.
        tz = float(pts[(cats == "leg") & (np.abs(pts[:, 1] - (knee_y + 0.12)) < 0.04) & (np.abs(pts[:, 0]) < 0.2), 2].max())
        box("thigh_pad", (0.40, 0.10, 0.06), (0, knee_y + 0.12, tz + 0.03 - (0.001 if c.figure else 0.004)), "pad")
        for k, sx in enumerate((1, -1)):
            box(f"thigh_bar{k}", (0.04, 0.04, tz + 0.03 - knee_z + 0.02), (sx * PIV_X, knee_y + 0.12, (tz + knee_z) / 2 + 0.005),
                "frame")
            box(f"thigh_arm{k}", (PIV_X - 0.20 + 0.02, 0.04, 0.04), (sx * (PIV_X + 0.20) / 2, knee_y + 0.12, tz + 0.03),
                "frame")
        st["thigh_top"] = tz
    c.props["roller"] = cyl("roller", ROLL_R, ROLL_L, (0, 0, 0), "X", "pad", verts=32)
    for k in (0, 1):
        c.props[f"lever{k}"] = tag(p.cylinder(f"lever{k}", 0.018, 1.0, (0, 0, 0), axis="Z", verts=12), "frame")
    ALONG = l2 * 0.82

    def roller_at(k):
        d, n = shin(k)
        return kp + d * ALONG + n * (sgn * st["out"])

    def roller_gap(k):
        body(k)
        q, qc, _ = points(c)
        rc = roller_at(k)
        leg = q[(qc == "leg") & (np.abs(q[:, 0]) < ROLL_L / 2)]
        return float((np.hypot(leg[:, 1] - rc.y, leg[:, 2] - rc.z) - ROLL_R).min())

    for _ in range(3):  # centre the gap to the shins over the lift on 2 mm
        gaps = [roller_gap(lerp(K0, K1, t)) for t in (0.0, 0.25, 0.5, 0.75, 1.0)]
        st["out"] -= (min(gaps) + max(gaps)) / 2 - 0.002
    print("LEGMACHINE %s knee %.0f to %.0f, seat %.3f, knees %.3f past its front, roller %.3f along the shin, %.3f off "
          "its line, gaps %.1f to %.1f cm" % ("curl" if curl else "extension", K0, K1, seat, front - knee_y, ALONG,
                                              st["out"], min(gaps) * 100, max(gaps) * 100))

    def arms():
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            hold_handle(c, side, sx, hand_at[side], (0, 1, 0), Vector((sx * 0.8, 0.5, 0.1)), R_H, held[side])
            M[side] = handle_matrix(hand_at[side], (0, 1, 0))
        return M

    def pose(u, f=None):
        k = lerp(K0, K1, u)
        body(k)
        M = arms()
        rc = roller_at(k)
        props = {"handle_l": M["l"] @ Z_TO_X, "handle_r": M["r"] @ Z_TO_X, "roller": Matrix.Translation(rc) @ Z_TO_X}
        for i, sx in enumerate((1, -1)):
            props[f"lever{i}"] = cable_matrix(Vector((sx * PIV_X, knee_y, knee_z)), Vector((sx * (ROLL_L / 2 + 0.02), rc.y, rc.z)))
        return {"props": props, "M": M, "roller": rc}

    def extra(info, pts, cats, kinds):
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        rc = info["roller"]
        leg = pts[(cats == "leg") & (np.abs(pts[:, 0]) < ROLL_L / 2)]
        d = np.hypot(leg[:, 1] - rc.y, leg[:, 2] - rc.z) - ROLL_R
        kn = [(mw @ pb[f"calf_{s}"].head) for s in "lr"]
        piv = max(math.hypot(q.y - knee_y, q.z - knee_z) for q in kn)
        both = [dumbbell_gaps(info["M"][s], pts, cats, R_H, 0.0, 0.0, 0.065)[0] for s in "lr"]
        back = (np.abs(pts[:, 0]) < 0.15) & (cats == "trunk") & (pts[:, 2] > seat + 0.05) & (pts[:, 2] < sh.z + 0.02)
        out = {"roller_leg_cm": float(d.min()) * 100, "knee_pivot_cm": piv * 100,
               "hand_handle_cm": max(abs(h) for h in both) * 100,
               "back_pad_cm": (back_y - float(pts[back, 1].max())) * 100,
               "feet_floor_cm": float(pts[cats == "foot", 2].min()) * 100}
        if curl:
            th = (cats == "leg") & (np.abs(pts[:, 1] - (knee_y + 0.12)) < 0.04) & (np.abs(pts[:, 0]) < 0.2)
            out["thigh_pad_cm"] = (st["thigh_top"] - 0.004 - float(pts[th, 2].max())) * 100
        return out

    return pose, extra, R_H


# ---------------------------------------------------------------------------------------------------------------------
# Dumbbell chest fly (flat bench)

DB_FLY_STEPS = [("top", 0.4, "hold", 0.0), ("lower", 2.0, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0),
                ("raise", 1.3, "concentric", 0.0)]


def make_db_chest_fly(c):
    """Dumbbell chest fly (StrengthLog, PureGym): lying on a flat bench, feet flat on the floor (both), shoulder blades
    squeezed back against the bench (both), a dumbbell in each hand over the chest, palms facing (PureGym). With a
    slight bend in the elbows that does not change (both) the arms open in an arc out to the sides (both) until they
    are almost level with the floor, no lower than the chest (PureGym), then come back together over the chest,
    stopping short of the dumbbells touching (PureGym). Lower slowly (PureGym)."""
    return make_bench_press(c, fly=True)


def bench_fly(c, trunk, H, padw, rest_back):
    P, B = c.P, c.B
    BEND, FEET = 32.0 if c.figure else 24.0, 8.0          # elbow bend; the upper arms angled this far towards the feet
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    for sd in "lr":
        c.props[f"db_{sd}"], reach_in = make_dumbbell(f"db_{sd}", r, c.female)
    held = held_fingers(c, r)
    l1, l2 = B.upper, B.fore
    st = {"f0": 10.0, "f1": 85.0}

    def hand_at(side, sx, f):
        S = P.head(f"upperarm_{side}")
        a, e = D(f), D(FEET)
        dU = Vector((sx * math.sin(a) * math.cos(e), -math.sin(e), math.cos(a) * math.cos(e)))
        dF = Matrix.Rotation(D(sx * BEND), 3, "Y") @ dU     # the forearm bent in towards the middle, up
        return S + dU * l1 + dF * (l2 + p.GRIP_ALONG), dU, S

    def arms(u):
        f = lerp(st["f0"], st["f1"], u)
        M = {}
        for side, sx in (("l", 1), ("r", -1)):
            g, _, _ = hand_at(side, sx, f)
            hold_handle(c, side, sx, g, (0, 1, 0), Vector((sx * 1.0, 0, -0.4)), r, held[side])
            M[side] = handle_matrix(g, (0, 1, 0))
        return M

    trunk()
    # Check the bend points the right way: the forearm should turn in from the upper arm, over the chest.
    g, dU, S = hand_at("l", 1, 60.0)
    if (g - S).x > dU.x * (l1 + l2):
        BEND = -BEND
    # Top: the dumbbells' heads 3 cm apart over the chest. Bottom: the elbows level with the shoulder joints.
    st["f0"] = p.bisect(lambda f: hand_at("l", 1, f)[0].x - (head_r + 0.015), -30.0, 40.0, iters=20)

    def elbow_level(f):
        _, dU, S = hand_at("l", 1, f)
        return dU.z
    st["f1"] = p.bisect(elbow_level, 40.0, 120.0, iters=20)
    for _ in range(2):
        settle(c, lambda: arms(0.0))
    if c.figure:
        def fly_at(u):
            trunk()
            return arms(u)
        rest_back([lambda u=u: fly_at(u) for u in (0.0, 0.5, 1.0)])
    print("DBFLY arms %.0f to %.0f degrees out from straight up, elbows %.0f bent" % (st["f0"], st["f1"], abs(BEND)))

    def pose(u, f=None):
        trunk()
        M = arms(u)
        return {"props": {"db_l": M["l"], "db_r": M["r"]}, "M": M}

    def extra(info, pts, cats, kinds):
        M = info["M"]
        sel = kinds != "eyes"
        both = [dumbbell_gaps(M[s], pts[sel], cats[sel], r, head_r, head_l, reach_in) for s in "lr"]
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        el = [(mw @ pb[f"lowerarm_{s}"].head).z - (mw @ pb[f"upperarm_{s}"].head).z for s in "lr"]
        a, b = M["l"].translation, M["r"].translation
        return {"hand_db_cm": max(abs(h) for h, _ in both) * 100, "db_body_cm": min(g for _, g in both) * 100,
                "elbow_below_shoulder_cm": -min(el) * 100, "db_apart_cm": ((a - b).length - 2 * head_r) * 100}  # side by side, handles parallel

    return pose, extra, r


# ---------------------------------------------------------------------------------------------------------------------
# Cable Pallof press

PALLOF_STEPS = [("chest", 0.4, "hold", 0.0), ("press", 1.0, "concentric", 1.0), ("hold", 1.2, "hold", 1.0),
                ("return", 1.4, "eccentric", 0.0)]


def make_pallof_press(c):
    """Cable Pallof press (StrengthLog, BarBend): a handle on a cable at chest height (both), standing side-on to the
    machine (both), feet hip width (StrengthLog), knees slightly bent (both), chest up (BarBend), the handle in both
    hands at the chest (both). Press it straight out in front until the arms are straight (both), not letting it
    drift towards the machine (BarBend), hold briefly (StrengthLog), and bring it back to the chest under control
    (both). The torso and hips do not turn (both)."""
    P, B = c.P, c.B
    X0, KNEE = 1.0, 9.0           # the tower's pulley this far to the left; knees this far bent (10 measured 169.6)
    R_H, LEN_H, STACK = 0.015, 0.22, 0.010 if c.figure else 0.016   # the hands' centres this far apart on the handle (0.055 left the shoulders 11 to 12 apart, 0.026: 6)
    held = held_fingers(c, R_H)
    PT0, PPX, PPZ = -20.0, 0.9, -0.6      # a figure's: the handle leans in at the chest, the elbows a little out
    half, toe = B.hip.x * 1.05, 6.0
    al, ar = Vector((half, 0, c.ankle_z["l"])), Vector((-half, 0, c.ankle_z["r"]))
    hz = min(c.ankle_z[s] + math.sqrt(leg_len(P, s, 180.0 - KNEE) ** 2 - (half - B.hip.x) ** 2) for s in "lr")
    st = {"g0": Vector((0, -0.3, 1.2)), "g1": Vector((0, -0.6, 1.2)), "T": 0.0}

    def axis(u):
        """The handle's line: upright at the chest, its top leaning forward by the forearms' mean slope once pressed
        out, so it lies square across both palms (upright, it ran 1.3 cm into the lower palm's edge)."""
        t = D(lerp(PT0, st["T"], smoothstep(u, 0.0, 1.0)) if c.figure else st["T"] * smoothstep(u, 0.0, 1.0))
        return Vector((0, -math.sin(t), math.cos(t)))

    def body():
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, hz)), 0.0, neck=0.0)
        depress_shoulders(P, 0.0)   # shoulder blades held back (BarBend): no rhythm carrying them forward
        legs_standing(c, al, ar, toe)

    def arms(u):
        g = st["g0"].lerp(st["g1"], smoothstep(u, 0.0, 1.0))
        a = axis(u)
        for side, sx, dz in (("l", 1, -STACK), ("r", -1, STACK)):   # left hand below, right hand above it
            hold_handle(c, side, sx, g + a * dz, tuple(a), Vector((sx * PPX, 0.2, PPZ)) if c.figure else Vector((sx * 0.6, 0.2, -1.0)), R_H, held[side])
        return g

    body()
    sh = shoulders(P)
    zc = sh.z - 0.12                      # the handle at mid-chest
    pts, cats, kinds = points(c)
    chest = (cats == "trunk") & (np.abs(pts[:, 0]) < 0.08) & (np.abs(pts[:, 2] - zc) < 0.08)
    front = float(pts[chest, 1].min())
    # Pressed: as far out as leaves the elbows 6 degrees short of straight.
    def bend_at(y):
        st["g1"] = Vector((0, y, zc + 0.06))   # 6 cm above mid-chest (2 left the shoulder at 71 to 73, spec 75)
        body()
        arms(1.0)
        return (elbow_flex(P, "l") + elbow_flex(P, "r")) / 2 - 6.0
    st["g1"].y = p.bisect(bend_at, front - 0.9, front - 0.2, iters=18)
    sh1 = shoulders(P)
    st["T"] = math.degrees(math.atan2(sh1.z - st["g1"].z, sh1.y - st["g1"].y))
    st["g1"].y = p.bisect(bend_at, front - 0.9, front - 0.2, iters=18)
    # At the chest: as close as leaves the hands 1.5 cm off it.
    y0 = front - 0.06
    for _ in range(20):
        st["g0"] = Vector((0, y0, zc))
        body()
        arms(0.0)
        q, qc, _ = points(c)
        if hand_body_gap(q, qc) >= 0.015:
            break
        y0 -= 0.01
    if c.figure:
        zc += 0.06       # the pulley level with the pressed-out hands (independent review, 26 December 2026)
    pulley = Vector((X0, (st["g0"].y + st["g1"].y) / 2, zc))
    before = set(bpy.data.objects)
    make_cable_station(Vector((0, 0.0, zc)))
    T = Matrix.Translation((X0, pulley.y, 0)) @ Matrix.Rotation(D(90), 4, "Z")
    for o in [o for o in bpy.data.objects if o not in before]:
        o.matrix_world = T @ o.matrix_world
    exit_pt = Vector((X0 - 0.045, pulley.y, zc))
    c.props["handle"] = tag(p.cylinder("handle", R_H, LEN_H, (0, 0, 0), axis="Z", verts=16), "steel")
    c.props["cable"] = tag(p.cylinder("cable", 0.004, 1.0, (0, 0, 0), axis="Z", verts=8), "plate")
    print("PALLOF handle %.3f to %.3f in front, at %.3f, elbows %.0f at the press, pulley %.2f m to the side" % (
        st["g0"].y, st["g1"].y, zc, 6.0, X0))

    def pose(u, f=None):
        body()
        g = arms(u)
        side_pt = g + Vector((R_H, 0, 0))
        a = axis(u)
        rot = Vector((0, 0, 1)).rotation_difference(a).to_matrix().to_4x4()
        return {"props": {"handle": Matrix.Translation(g) @ rot, "cable": cable_matrix(exit_pt, side_pt)}, "g": g, "a": a}

    def extra(info, pts, cats, kinds):
        g = info["g"]
        h = pts[cats == "hand"]
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        wl, wr = np.array(mw @ pb["hand_l"].head), np.array(mw @ pb["hand_r"].head)
        mine = {"l": np.linalg.norm(h - wl, axis=1) < np.linalg.norm(h - wr, axis=1)}
        mine["r"] = ~mine["l"]
        gaps = {}
        a = np.array(info["a"])
        rel = h - np.array(g)
        along = rel @ a
        radial = np.linalg.norm(rel - np.outer(along, a), axis=1)
        for s_ in "lr":
            q = mine[s_] & (np.abs(along) < LEN_H / 2)
            gaps[s_] = float((radial[q] - R_H).min()) if q.any() else 0.99
        return {"hand_handle_cm": min(gaps.values()) * 100, "hand_handle_l_cm": gaps["l"] * 100,
                "hand_handle_r_cm": gaps["r"] * 100, "handle_x_cm": g.x * 100,
                "hands_body_cm": hand_body_gap(pts, cats) * 100}

    return pose, extra, R_H


# ---------------------------------------------------------------------------------------------------------------------
# Trap bar deadlift

def make_trap_bar(HX, plate_r, hl, hh=0.0):
    """A hexagonal trap bar centred on the origin, its tubes at z = 0 (the plates' centre height): two vertices
    pointing out to the sides, where the sleeves leave; handles fore and aft inside it at x = +-HX, `hl` long, `hh`
    above the tubes (the high handles). Returns the root (an empty: move it to move the bar)."""
    root = bpy.data.objects.new("trapbar", None)
    bpy.context.scene.collection.objects.link(root)
    R = HX + 0.08
    V = [Vector((R * math.cos(D(a)), R * math.sin(D(a)), 0)) for a in (0, 60, 120, 180, 240, 300)]
    parts = []
    for i in range(6):
        a, b = V[i], V[(i + 1) % 6]
        o = tag(p.cylinder(f"trap_tube{i}", 0.016, 1.0, (0, 0, 0), axis="Z", verts=12), "steel")
        o.matrix_world = cable_matrix(a, b)
        parts.append(o)
    for k, sx in enumerate((1, -1)):
        h = tag(p.cylinder(f"trap_handle{k}", 0.015, 1.0, (0, 0, 0), axis="Z", verts=16), "steel")
        h.matrix_world = cable_matrix(Vector((sx * HX, -hl / 2, hh)), Vector((sx * HX, hl / 2, hh)))
        parts.append(h)
        # The angled tubes either side of the handle's ends join it: short struts from the handle's ends to them.
        y_side = (R - HX) * math.tan(D(60))
        for j, sy in enumerate((1, -1)):
            st_ = tag(p.cylinder(f"trap_strut{k}{j}", 0.014, 1.0, (0, 0, 0), axis="Z", verts=10), "steel")
            st_.matrix_world = cable_matrix(Vector((sx * HX, sy * hl / 2, hh)), Vector((sx * HX, sy * y_side, 0)))
            parts.append(st_)
        parts.append(cyl(f"trap_sleeve{k}", 0.025, 0.40, (sx * (R + 0.20), 0, 0), "X", "steel"))
        parts.append(cyl(f"trap_collar{k}", 0.04, 0.03, (sx * (R + 0.03), 0, 0), "X", "steel"))
        parts.append(cyl(f"trap_plate{k}", plate_r, 0.06, (sx * (R + 0.08), 0, 0), "X", "plate", verts=64))
    for o in parts:
        o.parent = root
    return root, R


TRAP_STEPS = [("lift", 1.5, "concentric", 0.0), ("top", 0.5, "hold", 0.0), ("lower", 2.0, "eccentric", 1.0),
              ("floor", 0.5, "hold", 1.0)]


TRAP_HH, TRAP_TRUNK = 0.09, 42.0   # TRUNK was 52 with the low handles


def make_trap_bar_deadlift(c):
    """Trap bar deadlift, low handles (StrengthLog, BarBend): standing inside the bar, feet hip width, toes forward
    (BarBend), the handles in line with the middle of the feet (StrengthLog, BarBend). Hinge down and grip the
    handles, palms facing in, shoulders directly over the handles (BarBend), shoulder blades down and back, back
    straight (both). Push the floor away, hips and shoulders rising together (BarBend), the bar straight up, to
    standing straight, no lean back (both). Lower with control (both) to the floor."""
    P, B = c.P, c.B
    k = B.height / 1.80
    bar = p.Barbell(c.female)
    toe_out, half = 5.0, max(B.hip.x, 0.55 * B.shoulder.x)
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = p.midfoot_y(B, 0.0)
    R_H, HL = 0.015, 0.20
    # High handles (coach review, 21 December 2026, page 26: "high-handle variant for a broad beginner app; show the
    # hexagonal frame and the handle direction clearly"): the handles 9 cm above the tubes.
    HH = TRAP_HH
    held = held_fingers(c, R_H)
    z_floor = bar.plate_r
    go = p.grip_out(R_H)
    rest = lambda n: P.rest[n].translation
    L = {sd: (rest(f"lowerarm_{sd}") - rest(f"upperarm_{sd}")).length + (rest(f"hand_{sd}") - rest(f"lowerarm_{sd}")).length
         for sd in "lr"}
    Lg = {sd: math.hypot(L[sd] * 0.997 + p.GRIP_ALONG, go) for sd in "lr"}   # shoulder to handle, arm all but straight
    K_TOP, A_TOP = 4.0, -2.0   # knee 4 (was 6): the lockout hip at 170 or more
    st = {"HX": 0.27 * k, "lean": 0.0, "dz": 0.0}

    def legs(kn, an, lean):
        hc = p.sagittal_hip(B, al, kn, an, toe_out)
        P.reset()
        # The head a little higher (neck and head were 0.3 and 0.1 of the lean: third-pass review, page 12, "start
        # head appears flexed (particularly woman)").
        p.trunk_pose(P, B, hc, lean, neck=(-0.17 if c.figure else -0.32) * lean, head=(-0.05 if c.figure else -0.2) * lean)
        depress_shoulders(P, (10.0 if c.figure and c.female else 4.0) * smoothstep(lean, 10.0, 50.0))   # shoulder blades down and back (BarBend)
        legs_tracked(c, al, ar, toe_out)

    def handle(side, z):
        """z: the bar's own height (the tubes and plates' centre); the high handles sit HH above it."""
        sx = 1 if side == "l" else -1
        return Vector((sx * st["HX"], mid_y, z + HH + (st["dz"] if side == "r" else 0.0)))

    def short(kn, an, lean, z, side="l"):
        legs(kn, an, lean)
        return (handle(side, z) - P.head(f"upperarm_{side}")).length - Lg[side]

    def arms(z):
        for side, sx in (("l", 1), ("r", -1)):
            hold_handle(c, side, sx, handle(side, z), (0, 1, 0), Vector((sx * 1.0, 0.3, 0.0)), R_H, held[side])

    def solve(kn, an, z):
        """The trunk lean that leaves the arms straight down to the handles."""
        lean = p.bisect(lambda l: short(kn, an, l, z), -8.0, 88.0, iters=22)
        # The arms differ in length by a few millimetres: the bar rolls that much so both are straight (as the
        # deadlift's bar tilts).
        legs(kn, an, lean)
        gap = lambda d: (Vector((-st["HX"], mid_y, z + d)) - P.head("upperarm_r")).length - Lg["r"]
        st["dz"] = p.bisect(gap, -0.012, 0.012, iters=14) if gap(-0.012) * gap(0.012) < 0 else 0.0
        arms(z)
        st["lean"] = lean
        return lean

    # Lockout: standing tall, arms straight to the handles at the sides.
    legs(K_TOP, A_TOP, 1.0)
    z_top = p.bisect(lambda z: short(K_TOP, A_TOP, 1.0, z), 0.4, 1.2, iters=20)

    def widest(z):
        pts, cats, kinds = points(c)
        near = np.isin(cats, ["leg", "trunk"]) & (np.abs(pts[:, 2] - z) < 0.04)
        return float(np.abs(pts[near, 0]).max())

    # Handles: wide enough that the fingers (between handle and thigh) clear the legs at every height.
    A_LO = 20.0      # shins forward at the floor (sources: 10 to 25)
    TRUNK_LO = (46.0 if c.female else 50.0) if c.figure else TRAP_TRUNK  # trunk from upright at the floor (sources: 30 to 55): the knee bend is the one that gives it

    def sh_over(kn):
        solve(kn, A_LO, z_floor)
        return st["lean"] - TRUNK_LO

    def hips_at_knees(kn):
        """Hips 1 cm above the knees. On these bodies, arms straight to low handles at the plates' centre height, the
        shoulders then sit a few cm in front of the handles: directly over them (BarBend) would put the hips 7 cm
        below the knees, hips 4 cm above them puts the shoulders 7 cm in front."""
        solve(kn, A_LO, z_floor)
        return (P.head("calf_l").z - P.head("thigh_l").z) + 0.01

    for _ in range(3):
        K_LO = p.bisect(sh_over, 40.0, 120.0, iters=14) if sh_over(40.0) * sh_over(120.0) < 0 else 90.0
        for h in (0.0, 0.3, 0.6, 1.0):
            kn, an = lerp(K_LO, K_TOP, h), lerp(A_LO, A_TOP, h)
            z = lerp(z_floor, z_top, h)
            settle(c, lambda: solve(kn, an, z))
            st["HX"] = max(st["HX"], widest(z) + go + 0.05)
    K_LO = p.bisect(sh_over, 40.0, 120.0, iters=14) if sh_over(40.0) * sh_over(120.0) < 0 else 90.0
    lean_lo = settle(c, lambda: solve(K_LO, A_LO, z_floor))
    hip_lo = P.head("thigh_l").z
    c.props["trapbar"], Rh = make_trap_bar(st["HX"], bar.plate_r, HL, HH)
    print("TRAPBAR floor: knee %.0f, trunk %.0f from upright, hips %.3f; handles %.3f out (%.0f cm apart), lockout handles "
          "at %.3f; hexagon %.2f across" % (K_LO, lean_lo, hip_lo, st["HX"], st["HX"] * 200, z_top, 2 * Rh))

    def path(h):
        kn, an = lerp(K_LO, K_TOP, h), lerp(A_LO, A_TOP, h)
        z = lerp(z_floor, z_top, h)
        solve(kn, an, z)
        return z

    def pose(u, f=None):
        z = path(1.0 - u)   # u 0 at lockout, 1 on the floor
        dz = st["dz"]
        roll = Matrix.Rotation(math.asin(dz / (2 * st["HX"])), 4, "Y")
        return {"props": {"trapbar": Matrix.Translation((0, mid_y, z + dz / 2)) @ roll}, "z": z, "tilt": dz / 2, "bar": Vector((0, mid_y, z)),
                "grip": [handle("l", z), handle("r", z)]}

    def extra(info, pts, cats, kinds):
        z = info["z"]
        st["dz"] = info["tilt"] * 2
        both = [dumbbell_gaps(handle_matrix(handle(s, z), (0, 1, 0)), pts, cats, R_H, 0.0, 0.0, HL / 2)[0] for s in "lr"]
        sh = (np.array(B.rig.matrix_world @ B.rig.pose.bones["upperarm_l"].head)
              + np.array(B.rig.matrix_world @ B.rig.pose.bones["upperarm_r"].head)) / 2
        return {"hand_handle_cm": max(abs(h) for h in both) * 100, "plates_floor_cm": (z - bar.plate_r) * 100,
                "sh_over_handles_cm": (mid_y - sh[1]) * 100, "handles_y_cm": 0.0}

    return pose, extra, R_H


# ---------------------------------------------------------------------------------------------------------------------
# Seated cable row

def make_v_handle(GX, GL, APEX, r=0.015):
    """A V (triangle) row handle: two upright grips GX either side of its middle, GL long, their ends joined by struts
    to the apex APEX in front where the cable clips on. Returns the root (an empty at the grips' centre, its -y
    towards the apex)."""
    root = bpy.data.objects.new("vhandle", None)
    bpy.context.scene.collection.objects.link(root)
    parts = []
    apex = Vector((0, -APEX, 0))
    for k, sx in enumerate((1, -1)):
        g = tag(p.cylinder(f"vh_grip{k}", r, GL, (0, 0, 0), axis="Z", verts=16), "steel")
        g.matrix_world = Matrix.Translation((sx * GX, 0, 0))
        parts.append(g)
        for j, sz in enumerate((1, -1)):
            s_ = tag(p.cylinder(f"vh_strut{k}{j}", 0.008, 1.0, (0, 0, 0), axis="Z", verts=10), "steel")
            s_.matrix_world = cable_matrix(Vector((sx * GX, 0, sz * GL / 2)), apex)
            parts.append(s_)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.016, location=tuple(apex), segments=16, ring_count=8)
    parts.append(tag(bpy.context.object, "steel"))
    bpy.context.object.name = "vh_clip"
    for o in parts:
        o.parent = root
    return root


SEATED_ROW_STEPS = [("pull", 1.0, "concentric", 1.0), ("squeeze", 0.5, "hold", 1.0), ("return", 1.6, "eccentric", 0.0),
                    ("stretch", 0.4, "hold", 0.0)]


def make_cable_seated_row(c):
    """Seated cable row, V-handle (PureGym, REP Fitness, BarBend): sitting on the bench facing the low pulley, feet
    braced on the foot plate, knees slightly bent (REP), the handle in both hands with a neutral grip. From arms
    extended in front, the torso mainly upright with the shoulders drawn a little forward (PureGym: not forced),
    row the handle to the belly button (PureGym; REP: the abdomen), elbows driving back close to the body (REP),
    shoulder blades squeezed together (both), chest up, no leaning back to move the load (all three). Then extend
    the arms slowly back to the start."""
    P, B = c.P, c.B
    k = B.height / 1.80
    l1, l2 = B.thigh, B.shank
    KNEE, TILT, DROP = 25.0, 70.0, 0.18 * k     # knee bend; foot plate 70 degrees up from the floor; ankles below the hips
    LEAN0, LEAN1 = 8.0, 0.0                    # trunk at the stretch (a little forward) and at the pull
    BLADES0, BLADES1 = 10.0, -6.0              # shoulder blades: drawn forward at the stretch, squeezed back at the pull
    BEND0 = 12.0                               # the more bent elbow at the stretch: extended, not locked (REP)
    GX, GL, APEX, R_H = 0.055, 0.11, 0.13, 0.015
    held = held_fingers(c, R_H)
    hip_z = 0.50 * k
    st = {"g0": Vector(), "g1": Vector(), "pz": 0.0, "py": 0.0, "px": 0.15 if c.figure and not c.female else 0.3}

    def blades(deg):
        rot = ms.trunk_rot(P)
        for s, sx in (("l", 1), ("r", -1)):
            fwd = Matrix.Rotation(math.radians(sx * deg), 3, rot @ Vector((0, 0, 1)))
            P.set(f"clavicle_{s}", fwd @ P.follow(f"clavicle_{s}").to_3x3())

    d_leg = math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * math.cos(D(KNEE)))

    def body(u):
        P.reset()
        t = smoothstep(u, 0.0, 1.0)
        p.trunk_pose(P, B, Vector((0, 0, hip_z)), lerp(LEAN0, LEAN1, t), neck=0.0)
        blades(lerp(BLADES0, BLADES1, t))
        for side in "lr":
            hip = P.head(f"thigh_{side}")
            ank = hip + Vector((0, -math.sqrt(d_leg ** 2 - DROP ** 2), -DROP))
            p.leg_ik(P, side, ank, Vector((0, -0.3, 1.0)))
            P.set(f"foot_{side}", p.rot_x(-TILT) @ P.rest[f"foot_{side}"].to_3x3(), head=ank)

    def grips(g, a):
        return {s: g + Vector((sx * GX, 0, 0)) for s, sx in (("l", 1), ("r", -1))}

    def axis(u):
        return Vector((0, 0, 1))

    def arms(g, u):
        for side, sx in (("l", 1), ("r", -1)):
            hold_handle(c, side, sx, grips(g, None)[side], tuple(axis(u)), Vector((sx * st["px"], 0.6, -1.0)), R_H, held[side])

    def at(u, g):
        body(u)
        arms(g, u)

    # Seat: under the hips, seated upright.
    body(1.0)
    hipy = P.head("thigh_l").y
    pts, cats, kinds = points(c)
    under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
    seat = float(pts[under, 2].min()) + 0.006
    # Navel height and the belly's front at the pull.
    z1 = hip_z + 0.21 * k   # the handle's middle: the fists below it come to the belly button
    belly = pts[(cats == "trunk") & (np.abs(pts[:, 0]) < 0.06) & (np.abs(pts[:, 2] - z1) < 0.03)]
    front = float(belly[:, 1].min())

    def hands_trunk(g):
        settle(c, lambda: at(1.0, g))
        q, qc, _ = points(c)
        h = q[qc == "hand"]
        b = q[qc == "trunk"]
        b = b[np.all((b >= h.min(0) - 0.06) & (b <= h.max(0) + 0.06), axis=1)]
        return float(np.sqrt(((h[::2, None, :] - b[None, ::2, :]) ** 2).sum(-1)).min()) if len(b) else 0.2

    # Pulled in: the handle at the belly, as close as leaves the fists 2 cm off it (the forearms clear the waist).
    y1 = front - 0.03
    while hands_trunk(Vector((0, y1, z1))) < 0.02 and y1 > front - 0.25:
        y1 -= 0.005
    st["g1"] = Vector((0, y1, z1))

    def arms_in():
        """How far (cm) the arms pass into the body at the squeeze: the pass-through check's own measure."""
        settle(c, lambda: at(1.0, st["g1"]))
        P.apply()
        bpy.context.view_layer.update()
        return pass_through.Through(B, c.parts).measure()["arms_cm"]

    # Elbows close to the sides (REP): turned out only as far as keeps the forearms out of the waist (0.3 cm).
    while arms_in() > (0.7 if c.figure else 0.3) and st["px"] < 0.6:
        st["px"] += 0.025
    # Feet, foot plate and pulley: the plate against the soles, the pulley in front of it.
    pts, cats, kinds = points(c)
    shoes = pts[kinds == "shoes"]
    n = Vector((0, -math.sin(D(TILT)), -math.cos(D(TILT))))
    off = float((shoes @ np.array(n)).max())
    sole = shoes[(shoes @ np.array(n)) > off - 0.01].mean(0)
    sole = Vector(sole) + n * (off - Vector(sole).dot(n))
    PT = 0.03
    plate_c = sole + n * (PT / 2 + 0.001)
    # Stretched: along the line from the pulled-in handle towards the pulley, until the elbows open to BEND0.
    st["py"] = plate_c.y - 0.16

    def line(z_p):
        return (Vector((0, st["py"] + 0.045, z_p)) - st["g1"]).normalized()

    def elbows(g):
        settle(c, lambda: at(0.0, g))
        return max(elbow_flex(P, s) for s in "lr") - BEND0

    def stretch_for(z_p):
        dv = line(z_p)
        t = p.bisect(lambda t: elbows(st["g1"] + dv * t), 0.15, 1.10, iters=16)   # 1.10: the longer arms (round 6) reach further
        return st["g1"] + dv * t

    def legs_gap(g0, z_p):
        """Clearance from the handle and hands to the legs over the row, and from the cable."""
        worst = 9.0
        for u in (0.0, 0.3, 0.6, 1.0):
            g = g0.lerp(st["g1"], smoothstep(u, 0.0, 1.0))
            settle(c, lambda: at(u, g))
            q, qc, qk = points(c)
            leg = q[(qc == "leg") & (qk != "shoes")]
            h = q[qc == "hand"]
            near = leg[np.all((leg >= h.min(0) - 0.08) & (leg <= h.max(0) + 0.08), axis=1)]
            if len(near):
                worst = min(worst, float(np.sqrt(((h[::2, None, :] - near[None, ::3, :]) ** 2).sum(-1)).min()))
            a, b = np.array(g + Vector((0, -APEX, 0))), np.array((0, st["py"] + 0.045, z_p))
            ab = b - a
            tt = np.clip(((leg - a) @ ab) / (ab @ ab), 0, 1)
            worst = min(worst, float(np.linalg.norm(leg - (a + np.outer(tt, ab)), axis=1).min()) - 0.004)
        return worst

    # The pulley: from 25 cm above the navel (round 6: from the foot plate, the longer arms reached the stretch with
    # the hands low and the upper arms 40 degrees from the trunk; the spec wants them near level, 70 to 100), higher
    # if the hands, handle and cable need it to run 2 cm clear of the knees and thighs.
    z_p = z1 + 0.25
    while True:
        g0 = stretch_for(z_p)
        gap = legs_gap(g0, z_p)
        if gap >= 0.02 or z_p > z1 + 0.15:
            break
        z_p += 0.02
    st["pz"], st["g0"] = z_p, g0
    print("SEATEDROW elbow pole out %.3f" % st["px"])
    print("SEATEDROW seat %.3f, handle in at %.3f (%.1f cm off the belly front), out %.2f m along the cable to %.3f; "
          "pulley %.3f up, %.2f m in front; legs gap %.1f cm" % (seat, z1, (front - y1) * 100, (g0 - st["g1"]).length,
                                                                g0.z, z_p, -st["py"], gap * 100))

    # Kit: bench, foot plates (one each side, the cable between them), the cable tower and a floor rail to it.
    make_bench(hipy - 0.22, hipy + 0.62, seat, width=0.32)
    for k_, sx in enumerate((1, -1)):
        o = box(f"row_foot{k_}", (0.17, 0.30, PT), (sx * 0.115, plate_c.y, plate_c.z), "pad")
        o.rotation_euler = (-D(TILT), 0, 0)
        o.location = (sx * 0.115, plate_c.y, plate_c.z)
    low = plate_c.z - 0.30 * math.sin(D(TILT)) / 2
    for k_, sx in enumerate((1, -1)):
        box(f"row_post{k_}", (0.05, 0.05, low), (sx * 0.115, plate_c.y - 0.04, low / 2), "frame")
    box("row_bar", (0.28, 0.05, 0.05), (0, plate_c.y - 0.04, low - 0.03), "frame")
    rail_y0, rail_y1 = st["py"] - 0.10, hipy - 0.08
    box("row_rail", (0.08, rail_y1 - rail_y0, 0.04), (0, (rail_y0 + rail_y1) / 2, 0.02), "frame")
    pulley = Vector((0, st["py"], st["pz"]))
    make_cable_station(pulley)
    c.props["vhandle"] = make_v_handle(GX, GL, APEX, R_H)
    c.props["cable"] = tag(p.cylinder("cable", 0.004, 1.0, (0, 0, 0), axis="Z", verts=8), "plate")
    exit_pt = Vector((0, st["py"] + 0.045, st["pz"]))

    def handle_at(u):
        return st["g0"].lerp(st["g1"], smoothstep(u, 0.0, 1.0))

    def pose(u, f=None):
        g = handle_at(u)
        at(u, g)
        return {"props": {"vhandle": Matrix.Translation(g), "cable": cable_matrix(exit_pt, g + Vector((0, -APEX, 0)))},
                "g": g, "sole_n": n, "sole_off": off + 0.0}

    def extra(info, pts, cats, kinds):
        g = info["g"]
        h = pts[cats == "hand"]
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        out = {}
        gaps = []
        for s_, sx in (("l", 1), ("r", -1)):
            q = h[h[:, 0] * sx > 0] - np.array(g + Vector((sx * GX, 0, 0)))
            q = q[np.abs(q[:, 2]) < GL / 2]
            gaps.append(float((np.hypot(q[:, 0], q[:, 1]) - R_H).min()) if len(q) else 0.99)
        out["hand_handle_cm"] = min(gaps) * 100
        tr = pts[cats == "trunk"]
        tr = tr[np.all((tr >= h.min(0) - 0.06) & (tr <= h.max(0) + 0.06), axis=1)]
        out["hands_body_cm"] = (float(np.sqrt(((h[::2, None, :] - tr[None, ::2, :]) ** 2).sum(-1)).min()) if len(tr) else 0.2) * 100
        out["handle_above_hips_cm"] = (g.z - hip_z) * 100
        sh = shoes_now = pts[kinds == "shoes"]
        out["soles_plate_cm"] = (off - float((sh @ np.array(n)).max())) * 100
        under_ = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
        out["seat_gap_cm"] = (float(pts[under_, 2].min()) - seat) * 100
        el = {s_: np.array(mw @ pb[f"lowerarm_{s_}"].head) for s_ in "lr"}
        shj = {s_: np.array(mw @ pb[f"upperarm_{s_}"].head) for s_ in "lr"}
        out["elbow_out_cm"] = max(abs(el[s_][0]) - abs(shj[s_][0]) for s_ in "lr") * 100
        out["elbow_back_cm"] = min(el[s_][1] - shj[s_][1] for s_ in "lr") * 100
        return out

    return pose, extra, R_H


# ---------------------------------------------------------------------------------------------------------------------
# Resistance band: seated row (the band looped round the feet) and pull-apart (Yusuf, 22 December 2026: nothing
# anchored to a door).

BAND_ROW_STEPS = [("stretch", 0.4, "hold", 0.0), ("pull", 1.1, "concentric", 1.0), ("squeeze", 0.6, "hold", 1.0),
                  ("return", 1.8, "eccentric", 0.0)]
PULL_APART_STEPS = [("front", 0.4, "hold", 0.0), ("open", 1.1, "concentric", 1.0), ("squeeze", 0.6, "hold", 1.0),
                    ("return", 1.6, "eccentric", 0.0)]


def strand(name, r=0.006):
    return tag(p.cylinder(name, r, 1.0, (0, 0, 0), axis="Z", verts=12), "plate")


def make_band_row(c):
    """Seated band row (Sweat, Healthline, Illinois Extension): sitting tall on the floor, legs out in front with the knees
    a little bent, a long loop band round the soles of both feet, one end in each fist, palms facing. Pull the fists
    to the lower ribs, elbows close to the sides, shoulder blades together, no leaning back; return under control."""
    P, B = c.P, c.B
    k = B.height / 1.80
    KNEE, TOES, FOOT_X = 18.0, 82.0, 0.075
    LEAN0, LEAN1 = 5.0, 0.0
    BEND0, R_H, GRIP_L = 12.0, 0.010, (0.112 if c.female else 0.122) if c.figure else 0.10     # a figure's loop shows above and below the fist
    held = held_fingers(c, R_H + 0.004)
    l1, l2 = B.thigh, B.shank
    d_leg = math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * math.cos(D(KNEE)))
    st = {"hip_z": 0.10 * k, "ank_z": 0.09 * k, "px": 0.35}
    make_mat(-1.25, 0.45, 0.80)
    # Her two feet differ by a few degrees at rest: both soles stand at the same angle here.
    slope = {}
    for s in "lr":
        v = P.rest[f"foot_{s}"].to_3x3() @ (P.rest[f"foot_{s}"].inverted() @ P.rest[f"ball_{s}"].translation - Vector(c.heel_local[s]))
        slope[s] = math.degrees(math.atan2(v.z, math.hypot(v.x, v.y)))
    pitch = {s: slope[s] - (slope["l"] + slope["r"]) / 2 for s in "lr"}
    print("BANDROW rest foot slopes %.1f %.1f" % (slope["l"], slope["r"]))

    def body(u):
        P.reset()
        t = smoothstep(u, 0.0, 1.0)
        p.trunk_pose(P, B, Vector((0, 0, st["hip_z"])), lerp(LEAN0, LEAN1, t), neck=0.0)
        for side, sx in (("l", 1), ("r", -1)):
            hip = Vector((P.head(f"thigh_{side}").x, 0, st["hip_z"]))
            dz, dx = hip.z - st["ank_z"], sx * FOOT_X - hip.x
            ank = Vector((sx * FOOT_X, P.head(f"thigh_{side}").y - math.sqrt(d_leg ** 2 - dz ** 2 - dx ** 2), st["ank_z"]))
            p.leg_ik(P, side, ank, Vector((0, -0.2, 1.0)))
            P.set(f"foot_{side}", p.rot_x(-TOES + pitch[side]) @ p.rot_z(-sx * ms.rest_yaw(P, side)) @ P.rest[f"foot_{side}"].to_3x3(), head=ank)

    # Seated on the mat: hips and heels lowered until they rest on it.
    for _ in range(6):
        body(1.0)
        pts, cats, kinds = points(c)
        hipy = P.head("thigh_l").y
        seat = np.isin(cats, ["trunk", "leg"]) & (kinds != "eyes") & (np.abs(pts[:, 1] - hipy) < 0.20)
        st["hip_z"] += 0.001 - float(pts[seat, 2].min())
        st["ank_z"] += 0.001 - float(pts[cats == "foot", 2].min())
    body(1.0)
    pts, cats, kinds = points(c)
    soles = pts[(cats == "foot") & (kinds != "eyes")]
    sole_y = float(soles[:, 1].min())
    foot_out = float(np.abs(soles[(soles[:, 1] < sole_y + 0.05), 0]).max())
    toe_top = float(soles[:, 2].max())
    z1 = st["hip_z"] + 0.25 * k
    belly = pts[(cats == "trunk") & (np.abs(pts[:, 0]) < 0.12) & (np.abs(pts[:, 2] - z1) < 0.05)]
    front = float(belly[:, 1].min())
    # The band behind both soles at the arch: two strands of the loop, 3 cm apart.
    ARCH, HALF = (0.36 if c.figure else 0.42) * toe_top, 0.015
    sole = pts[(cats == "foot") & (np.abs(pts[:, 2] - ARCH) < 0.05)]
    wrap_y, wrap_x = float(sole[:, 1].min()) - 0.007, float(np.abs(sole[:, 0]).max()) + 0.010

    # A figure's band lies on the shoes: up the outer edge, round the corner and across both soles, for each strand.
    wrap = {}
    if c.figure:
        for e, dz in (("a", HALF), ("b", -HALF)):
            q = pts[(cats == "foot") & (np.abs(pts[:, 2] - ARCH - dz) < 0.012)][:, :2]
            nr = [np.array([math.cos(D(a)), -math.sin(D(a))]) for a in range(-10, 191, 20)]
            h_ = [float((q @ n_).max()) + 0.0065 for n_ in nr]
            wrap[e] = [np.linalg.solve(np.array([nr[i], nr[i + 1]]), np.array([h_[i], h_[i + 1]])) for i in range(len(nr) - 1)]
        wrap_y = min(float(v[1]) for w_ in wrap.values() for v in w_)

    def grip_axis(g, side):
        S = P.head(f"upperarm_{side}")
        f = Vector((0, g.y - S.y, g.z - S.z)).normalized()
        up = Vector((0, f.z, -f.y)) if f.y < 0 else Vector((0, -f.z, f.y))
        return up if up.z > 0 else -up

    def arms(u, g0, g1):
        t = smoothstep(u, 0.0, 1.0)
        out = {}
        for side, sx in (("l", 1), ("r", -1)):
            g = g0.lerp(g1, t)
            g = Vector((sx * g.x, g.y, g.z))
            a0 = grip_axis(Vector((g0.x, g0.y, g0.z)), side)
            ax = a0.lerp(Vector((0, 0, 1)), t).normalized()
            hold_handle(c, side, sx, g, ax, Vector((sx * st["px"], 0.7, -0.9)), R_H + 0.004, held[side])
            if c.figure:      # the band turns with the fist: square to the forearm, so the wrist stays straight
                for _ in range(3):
                    f_ = (P.head(f"hand_{side}") - P.head(f"lowerarm_{side}")).normalized()
                    ax = (ax - f_ * ax.dot(f_)).normalized()
                    hold_handle(c, side, sx, g, ax, Vector((sx * st["px"], 0.7, -0.9)), R_H + 0.004, held[side])
            out[side] = (g, ax)
        return out

    def at(u, g0, g1):
        body(u)
        return arms(u, g0, g1)

    far = Vector((wrap_x + 0.03, -0.50 * k, st["hip_z"] + 0.26 * k))

    def near_trunk(g1):
        """How near the hands come to the trunk, and how deep the arms pass into the body (m)."""
        settle(c, lambda: at(1.0, far, g1))
        q, qc, _ = points(c)
        h, b = q[qc == "hand"], q[np.isin(qc, ["trunk", "leg"])]
        b = b[np.all((b >= h.min(0) - 0.06) & (b <= h.max(0) + 0.06), axis=1)]
        return float(np.sqrt(((h[::2, None, :] - b[None, ::2, :]) ** 2).sum(-1)).min()) if len(b) else 0.2

    # Pulled in: fists just in front of the lower ribs, a little wider than the waist's middle, 1.5 cm clear.
    y1 = front + 0.05
    x1 = 0.135 * k
    if c.figure:
        st["px"], y1 = 0.15, front - 0.038
    while near_trunk(Vector((x1, y1, z1))) < 0.015 and y1 > front - 0.20:
        y1 -= 0.005
    g1 = Vector((x1, y1, z1))

    def arms_in():
        settle(c, lambda: at(1.0, far, g1))
        P.apply()
        bpy.context.view_layer.update()
        return pass_through.Through(B, c.parts).measure()["arms_cm"]
    while arms_in() > (0.7 if c.figure else 0.3) and st["px"] < 0.8:
        st["px"] += 0.05

    # Stretched: out over the shins until the more bent elbow is BEND0.
    def flex(y):
        settle(c, lambda: at(0.0, Vector((far.x, y, far.z)), g1))
        return max(elbow_flex(P, s) for s in "lr") - BEND0
    y0 = p.bisect(flex, -0.25 * k, -0.85 * k, iters=16)
    g0 = Vector((far.x, y0, far.z))
    print("BANDROW fists from %.2f m out to %.1f cm in front of the belly, elbow pole %.2f, band at %.2f m behind the soles" % (
        -y0, (front - y1) * 100, st["px"], ARCH))
    for s in "lr":
        for e in "ab":
            c.props[f"band_{e}_{s}"] = strand(f"band_{e}_{s}")
        c.props[f"band_grip_{s}"] = strand(f"band_grip_{s}", 0.010)
    around = {}
    for e, w_ in wrap.items():
        z_ = ARCH + (HALF if e == "a" else -HALF)
        for i in range(len(w_) - 1):
            a_, b_ = (Vector((float(v[0]), float(v[1]), z_)) for v in w_[i:i + 2])
            t_ = (b_ - a_).normalized() * 0.002
            c.props[f"band_wrap_{e}{i}"] = strand(f"band_wrap_{e}{i}")
            around[f"band_wrap_{e}{i}"] = cable_matrix(a_ - t_, b_ + t_)
    for e, dz in (("a", HALF), ("b", -HALF)) if not c.figure else ():
        cyl(f"band_sole_{e}", 0.006, 2 * wrap_x, (0, wrap_y, ARCH + dz), "X", "plate", verts=12)

    def pose(u, f=None):
        M = at(u, g0, g1)
        props = {}
        for side, sx in (("l", 1), ("r", -1)):
            g, ax = M[side]
            hi, lo = g + ax * GRIP_L / 2, g - ax * GRIP_L / 2
            props[f"band_grip_{side}"] = cable_matrix(lo, hi)
            end = {e: Vector((sx * wrap_x, wrap_y, ARCH + dz)) if not c.figure else
                   Vector((*(float(v) for v in wrap[e][0 if sx > 0 else -1]), ARCH + dz)) for e, dz in (("a", HALF), ("b", -HALF))}
            props[f"band_a_{side}"] = cable_matrix(hi, end["a"])
            props[f"band_b_{side}"] = cable_matrix(lo, end["b"])
        props.update(around)
        return {"props": props, "M": M}

    def extra(info, pts, cats, kinds):
        out, gaps = {}, []
        for side, sx in (("l", 1), ("r", -1)):
            g, ax = info["M"][side]
            q = pts[(cats == "hand") & (pts[:, 0] * sx > 0)] - np.array(g)
            al = q @ np.array(ax)
            near = np.abs(al) < GRIP_L / 2 - 0.01
            gaps.append(float(np.linalg.norm(q[near] - np.outer(al[near], np.array(ax)), axis=1).min()) - R_H)
        out["hand_band_cm"] = max(abs(v) for v in gaps) * 100
        h, tr = pts[cats == "hand"], pts[cats == "trunk"]
        tr = tr[np.all((tr >= h.min(0) - 0.08) & (tr <= h.max(0) + 0.08), axis=1)]
        out["hands_body_cm"] = (float(np.sqrt(((h[::2, None, :] - tr[None, ::2, :]) ** 2).sum(-1)).min()) if len(tr) else 0.2) * 100
        # The strands to the legs and trunk.
        b = pts[np.isin(cats, ["leg", "trunk", "foot"]) & (kinds != "eyes")]
        worst = 9.0
        for n, m in info["props"].items():
            if n.startswith(("band_a", "band_b")):
                a, z = np.array(m @ Vector((0, 0, -0.5))), np.array(m @ Vector((0, 0, 0.5)))
                ab = z - a
                tt = np.clip(((b - a) @ ab) / (ab @ ab), 0, 1)
                worst = min(worst, float(np.linalg.norm(b - (a + np.outer(tt, ab)), axis=1).min()) - 0.006)
        out["band_body_cm"] = worst * 100
        ft = pts[(cats == "foot") & (np.abs(pts[:, 2] - ARCH) < 0.03)]
        out["band_soles_cm"] = (float(ft[:, 1].min()) - wrap_y - 0.006) * 100
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        el = {s_: mw @ pb[f"lowerarm_{s_}"].head for s_ in "lr"}
        sh_ = {s_: mw @ pb[f"upperarm_{s_}"].head for s_ in "lr"}
        out["elbow_out_cm"] = max(abs(el[s_].x) - abs(sh_[s_].x) for s_ in "lr") * 100
        out["elbow_back_cm"] = min(el[s_].y - sh_[s_].y for s_ in "lr") * 100
        seat_ = np.isin(cats, ["trunk", "leg"]) & (kinds != "eyes") & (np.abs(pts[:, 1] - hipy) < 0.20)
        out["seat_floor_cm"] = float(pts[seat_, 2].min()) * 100
        out["heels_floor_cm"] = float(pts[cats == "foot", 2].min()) * 100
        return out

    return pose, extra, R_H


def make_band_pull_apart(c):
    """Band pull-apart (Muscle and Strength; Fukunaga et al. 2022): standing tall, arms out in front at shoulder height, a light band held in both
    fists, palms down. Keeping the elbows almost straight, open the arms out to the sides until the band meets the
    chest, squeezing the shoulder blades together without shrugging; return slowly with the band still taut."""
    P, B = c.P, c.B
    toe_out, half = 8.0, B.hip.x * 1.35
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    BEND, DROP, R_H, GRIP_L = 17.0 if c.figure else 9.0, 11.5 if c.figure else 6.0, 0.010, 0.10
    l1, l2 = B.upper, B.fore
    held = held_fingers(c, R_H + 0.004)
    st = {"phi0": 0.0, "phi1": 80.0}

    def body(u=0.0):
        P.reset()
        hc = p.sagittal_hip(B, al, 2.0, 2.5, toe_out)
        p.trunk_pose(P, B, hc, 0.0, neck=0.0)
        legs_standing(c, al, ar, toe_out)

    def hand_at(side, sx, phi):
        S = P.head(f"upperarm_{side}")
        f, e = D(phi), D(DROP)
        dU = Vector((sx * math.sin(f) * math.cos(e), -math.cos(f) * math.cos(e), -math.sin(e)))
        dF = Matrix.Rotation(D(-sx * BEND), 3, "Z") @ dU
        g = S + dU * l1 + dF * (l2 - 0.004 + p.GRIP_ALONG) + Vector((0, 0, -p.grip_out(R_H + 0.004)))
        inner = Vector((dF.y * sx, -dF.x * sx, 0)).normalized()     # square to the forearm, on the thumb's side
        return g, inner

    def arms(phi):
        out = {}
        for side, sx in (("l", 1), ("r", -1)):
            g, inner = hand_at(side, sx, phi)
            hold_handle(c, side, sx, g, inner, Vector((sx * 1.0, 0.5, -0.3)), R_H + 0.004, held[side], hint=(0, 0, -1))
            out[side] = (g, inner)
        return out

    def at(phi):
        body()
        return arms(phi)

    body()
    # Start: the fists shoulder width apart. End: the band 6 mm off the chest.
    st["phi0"] = p.bisect(lambda f: hand_at("l", 1, f)[0].x - B.shoulder.x, -30.0, 40.0, iters=20)

    def band_y(M):
        g, inner = M["l"]
        return (g + inner * GRIP_L / 2)

    def off_chest(phi):
        M = settle(c, lambda: at(phi))
        q, qc, _ = points(c)
        e = band_y(M)
        ch = q[(qc == "trunk") & (np.abs(q[:, 2] - e.z) < 0.02)]
        return float(ch[:, 1].min()) - e.y - 0.012
    st["phi1"] = p.bisect(off_chest, 45.0, 100.0, iters=14) if off_chest(100.0) < 0 < off_chest(45.0) else 85.0
    print("PULLAPART arms %.0f to %.0f degrees from straight ahead" % (st["phi0"], st["phi1"]))
    c.props["band"] = strand("band", 0.009)
    for s in "lr":
        c.props[f"band_grip_{s}"] = strand(f"band_grip_{s}", 0.010)

    def pose(u, f=None):
        M = at(lerp(st["phi0"], st["phi1"], u))
        ends = {s: M[s][0] + M[s][1] * GRIP_L / 2 for s in "lr"}
        props = {f"band_grip_{s}": cable_matrix(M[s][0] - M[s][1] * GRIP_L * 0.7, ends[s]) for s in "lr"}
        L = (ends["l"] - ends["r"]).length
        L0 = st.setdefault("L0", L)
        thin = max(0.55, min(1.0, math.sqrt(L0 / L)))       # a stretched band gets thinner
        props["band"] = cable_matrix(ends["r"], ends["l"]) @ Matrix.Diagonal((thin, thin, 1, 1))
        return {"props": props, "M": M, "ends": ends}

    def extra(info, pts, cats, kinds):
        out, gaps = {}, []
        for side, sx in (("l", 1), ("r", -1)):
            g, ax = info["M"][side]
            q = pts[(cats == "hand") & (pts[:, 0] * sx > 0)] - np.array(g)
            a_ = q @ np.array(ax)
            near = np.abs(a_) < GRIP_L / 2 - 0.01
            gaps.append(float(np.linalg.norm(q[near] - np.outer(a_[near], np.array(ax)), axis=1).min()) - R_H)
        out["hand_band_cm"] = max(abs(v) for v in gaps) * 100
        e = info["ends"]
        z = e["l"].z
        ch = pts[(cats == "trunk") & (np.abs(pts[:, 2] - z) < 0.02)]
        out["band_chest_cm"] = (float(ch[:, 1].min()) - e["l"].y) * 100
        out["fists_apart_cm"] = (info["M"]["l"][0] - info["M"]["r"][0]).length * 100
        sh_ = shoulders(P)
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        out["fists_below_shoulder_cm"] = max((mw @ pb[f"upperarm_{s}"].head).z - info["M"][s][0].z for s in "lr") * 100
        return out

    return pose, extra, R_H


# ---------------------------------------------------------------------------------------------------------------------
# Bench dip

BENCH_DIP_STEPS = [("lower", 1.8, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("press", 1.2, "concentric", 0.0),
                   ("top", 0.4, "hold", 0.0)]


def make_bench_dip(c):
    """Bench dip (StrengthLog, NASM, ATHLEAN-X): back to a sturdy bench, hands on its edge about shoulder width
    (StrengthLog; ATHLEAN-X: a little wider than the hips), fingers forward, legs out in front with the heels on the
    floor (StrengthLog, NASM). Lower with control (all three) until the elbows reach about 90 degrees, the upper arms
    about parallel to the floor (NASM, ATHLEAN-X), the elbows pointing straight back, not flared (both), shoulder
    blades down and back, no shrugging (both), the torso upright with little forward lean (NASM). Press back up to
    straight arms without locking the elbows (NASM).

    Bent-knee version (Yusuf, 21 December 2026, from the coach review page 27): feet flat, knees about 80 to 120
    inside, hips close to the bench, elbows to about 90, shoulder extension limited."""
    P, B = c.P, c.B
    k = B.height / 1.80
    hand_frames(c)
    H = 0.45 * k                     # bench top
    E = 0.0                          # the bench's front edge (it lies behind the body, +y)
    TOP_BEND, LOW_BEND = 8.0, 66.0 if c.figure and not c.female else 56.0   # bottom: elbows about 124 inside, the upper arms 45 to 60 behind (was 90 flexion)
    LEAN_TOP, LEAN_LOW = 2.0, 3.0
    PITCH = 0.0                      # feet flat on the floor (bent-knee version; was 30, on the heels)
    KNEE_TOP = 120.0                 # knee inside angle at the top: the feet are placed from it
    hand_x = B.shoulder.x * (1.07 if c.figure and c.female else 1.0)
    wz = {s: H + c.palm[s][2] + 0.008 for s in "lr"}
    st = {"hy": -0.25, "wy": 0.095, "dr": 0.0, "ank_y": -1.0, "ank_z": 0.1}  # wy was 0.11: hands nearer the edge

    def trunk(hz, lean):
        P.reset()
        p.trunk_pose(P, B, Vector((0, st["hy"], hz)), lean, neck=-0.3 * lean, head=0.0)
        depress_shoulders(P, 4.0)    # shoulder blades down and back: no shrug as the arms go back

    def arms():
        for side, sx in (("l", 1), ("r", -1)):
            w = Vector((sx * hand_x, E + st["wy"] + (st["dr"] if side == "r" else 0.0), wz[side]))
            p.arm_ik(P, side, w, Vector((sx * 0.15, 1.0, 0.0)))
            flat_hand(c, side, yaw_out=4.0, floor=H)

    def legs():
        for side, sx in (("l", 1), ("r", -1)):
            ank = Vector((sx * B.hip.x * 1.1, st["ank_y"], st["ank_z"]))
            p.leg_ik(P, side, ank, Vector((0, -0.2, 1.0)))
            P.set(f"foot_{side}", p.rot_x(-PITCH) @ P.rest[f"foot_{side}"].to_3x3(), head=ank)

    def body(hz, lean):
        trunk(hz, lean)
        arms()
        legs()

    def bend_at(hz, lean, side="l"):
        trunk(hz, lean)
        arms()
        return elbow_flex(P, side)

    def solve(bend, lean):
        """Hip height for this elbow bend on the left; the right hand moves a few mm along the bench to match."""
        hz = p.bisect(lambda z: bend_at(z, lean) - bend, H + 0.35, H - 0.45, iters=20)
        f = lambda d: (st.__setitem__("dr", d), bend_at(hz, lean, "r") - bend)[1]
        st["dr"] = p.bisect(f, -0.02, 0.02, iters=14) if f(-0.02) * f(0.02) < 0 else 0.0
        body(hz, lean)
        return hz

    # Feet: the ankle height that rests the heels on the floor, toes up.
    P.reset()
    legs()
    pts, cats, kinds = points(c)
    st["ank_z"] -= float(pts[kinds == "shoes", 2].min()) - 0.001
    # Hips: as close to the bench as leaves the back and buttocks 3 cm in front of its edge at the bottom.
    for _ in range(4):
        settle(c, lambda: solve(LOW_BEND, LEAN_LOW))
        pts, cats, kinds = points(c)
        near = np.isin(cats, ["trunk", "leg"]) & (pts[:, 2] < H + 0.02) & (kinds != "shoes")
        st["hy"] -= float(pts[near, 1].max()) - (E - 0.03)
    hz_low = settle(c, lambda: solve(LOW_BEND, LEAN_LOW))
    hz_top = settle(c, lambda: solve(TOP_BEND, LEAN_TOP))
    # Feet: where the legs, knees bent to KNEE_TOP at the top, reach the floor.
    d = leg_len(P, "l", KNEE_TOP)
    hip_l = P.head("thigh_l")
    st["ank_y"] = hip_l.y - math.sqrt(max(d * d - (hip_l.z - st["ank_z"]) ** 2, 0.01))
    for _ in range(2):   # the shoes bend with the legs: rest the heels on the floor in the pose itself
        settle(c, lambda: solve(TOP_BEND, LEAN_TOP))
        pts, cats, kinds = points(c)
        st["ank_z"] -= float(pts[kinds == "shoes", 2].min()) - 0.002
    print("BENCHDIP hips %.3f to %.3f (bench %.3f), %.3f in front of the edge; heels %.2f in front; wrists %.3f behind"
          % (hz_top, hz_low, H, -st["hy"], -st["ank_y"], st["wy"]))

    box("dip_pad", (1.10, 0.32, 0.07), (0, E + 0.16, H - 0.035), "pad")
    box("dip_beam", (0.90, 0.06, 0.05), (0, E + 0.16, H - 0.095), "frame")
    for i, sx in enumerate((1, -1)):
        box(f"dip_post{i}", (0.06, 0.06, H - 0.12), (sx * 0.42, E + 0.16, (H - 0.12) / 2 + 0.03), "frame")
        box(f"dip_foot{i}", (0.07, 0.40, 0.03), (sx * 0.42, E + 0.16, 0.015), "frame")

    def pose(u, f=None):
        t = smoothstep(u, 0.0, 1.0)
        bend = lerp(TOP_BEND, LOW_BEND, t)
        solve(bend, lerp(LEAN_TOP, LEAN_LOW, t))
        return {}

    def extra(info, pts, cats, kinds):
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        J_ = lambda n: np.array(mw @ pb[n].head)
        out = {}
        ua = []
        for s in "lr":
            sh, el = J_(f"upperarm_{s}"), J_(f"lowerarm_{s}")
            v = el - sh
            ua.append(math.degrees(math.atan2(-v[2], math.hypot(v[0], v[1]))))
        out["upper_arm_below_deg"] = min(ua)
        out["elbow_out_cm"] = max(abs(J_(f"lowerarm_{s}")[0]) - abs(J_(f"upperarm_{s}")[0]) for s in "lr") * 100
        near = np.isin(cats, ["trunk", "leg"]) & (pts[:, 2] < H + 0.02) & (kinds != "shoes")
        out["back_bench_cm"] = (E - float(pts[near, 1].max())) * 100 if near.any() else 99.0
        h = pts[(cats == "hand") & (pts[:, 1] > E)]
        out["hands_pad_cm"] = (float(h[:, 2].min()) - H) * 100 if len(h) else 99.0
        out["heels_floor_cm"] = float(pts[kinds == "shoes", 2].min()) * 100
        out["seat_floor_cm"] = float(pts[np.isin(cats, ["trunk", "leg"]) & (kinds != "shoes"), 2].min()) * 100
        neck = J_("neck_01")
        out["shoulders_below_neck_cm"] = (neck[2] - (J_("upperarm_l")[2] + J_("upperarm_r")[2]) / 2) * 100
        return out

    return pose, extra, 0.0


# ---------------------------------------------------------------------------------------------------------------------
# The exercises: timing (seconds), camera (azimuth from the front, elevation, distance, lens) and where it looks.

# ---------------------------------------------------------------------------------------------------------------------
# Bodyweight squat (arms hanging by the sides, as ACE describes the start)

def make_bodyweight_squat(c, goblet=False):
    """goblet: ACE's goblet squat. Feet under the shoulders, one dumbbell held upright against the chest in both
    hands, elbows down by the ribs, and deeper: the hips finish below the knees."""
    P, B = c.P, c.B
    toe_out, half = (15.0, B.shoulder.x * 0.85) if goblet else (10.0, B.hip.x * 1.5)
    if goblet and c.figure and not c.female:
        toe_out = 27.0     # his knees further out, so his elbows and forearms pass inside them at the bottom
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = p.midfoot_y(B, 0.0)
    # The bottom, from the form spec: thighs 5 degrees above level, shins 30 degrees forward, and the trunk leaning
    # until the shoulders are 2 cm in front of the midfoot (the weight stays over the feet).
    KNEE, ANKLE, FWD, TOP_LEAN = 115.0, 30.0, 0.02, 3.0
    if goblet:
        KNEE, ANKLE = 127.0, 33.0  # thighs 4 degrees past level: the hip joints below the knee joints
        if c.figure and not c.female:
            KNEE = 124.8
    A_TOP = 6.0 if goblet else 4.0  # standing: the lean from the ankles that puts the shoulders over the feet
    BLEND = (3.0, 40.0) if goblet else None
    LEAN_EXP = 1.6 if goblet else 1.35 if c.figure and not c.female else 1.0  # over 1: the trunk leans early, so the shoulders stay over the feet on the way
    st_k = {"k0": 6.0}
    st = {"lean": 35.0, "out0": 0.055, "out": 0.055}

    def body(u, lean):
        # Standing with the knees 6 degrees off straight in the side view: the legs, which run outwards to the feet,
        # then never reach their full length, so the knees do not snap as the squat starts.
        hc = p.sagittal_hip(B, al, lerp(st_k["k0"], KNEE, u), lerp(A_TOP, ANKLE, u), toe_out)
        P.reset()
        p.trunk_pose(P, B, hc, lean, neck=(-0.42 if c.figure and not c.female else -0.45) * lean, head=-0.1 * lean)
        return shoulders(P).y

    st["lean"] = p.bisect(lambda l: body(1.0, l) - (mid_y - FWD), -10, 70)

    if goblet:
        # With the feet this wide the legs run further out to them, and "6 degrees" in the side view leaves both legs at
        # their full length well before the body has finished rising: the knees then lock in one frame. Stand with
        # the more bent knee 4.8 degrees off straight, measured on the leg itself. (The legs differ by a few
        # millimetres, which near straight is several degrees: the other knee still reaches its full length a frame
        # or two early. Evening the legs is an artist's job.)
        # Tried on 17 December 2026: standing with the straighter knee 4 degrees off straight instead, so that neither
        # leg reaches its full length. It stops the early lock, and it fails "Standing tall at the top: knee -5 to 5"
        # on every squat clip (the other knee is then 6 to 10 degrees bent). The rule was kept and this was not.
        def stand_knee(k):
            st_k["k0"] = k
            body(0.0, TOP_LEAN)
            legs_tracked(c, al, ar, toe_out, BLEND)
            return max(180.0 - p.angle3(P.head(f"thigh_{sd}"), P.head(f"calf_{sd}"), P.head(f"foot_{sd}")) for sd in "lr") - 4.8
        st_k["k0"] = p.bisect(stand_knee, 4.0, 30.0, iters=20)
        print("GOBLET standing knee: %.1f in the side view" % st_k["k0"])

    def pose(u, f=None):
        body(u, lerp(TOP_LEAN, st["lean"], 1 - (1 - u) ** LEAN_EXP))
        legs_tracked(c, al, ar, toe_out, BLEND)
        if goblet:
            m = hold()
            return {"balance_cm": (mid_y - shoulders(P).y) * 100, "midfoot_y": mid_y, "props": {"db": m}}
        if c.figure:      # by the sides standing, reaching forward as a counterbalance at the bottom (the form spec's choice)
            a = D(78.0 * smoothstep(u, 0.0, 0.9))
            for side, sx in (("l", 1), ("r", -1)):
                sh = P.head(f"upperarm_{side}")
                w = sh + Vector((sx * st["out0"], -math.sin(a) * c.reach * 0.97 - 0.035 * math.cos(a), -math.cos(a) * c.reach * 0.975))
                p.arm_ik(P, side, w, Vector((sx * 0.5, 1.0 - u, -u)))
                curl_fingers(P, side)
        else:
            hang_arms(c, out=lerp(st["out0"], st["out"], smoothstep(u, 0.0, 0.4)))
        return {"balance_cm": (mid_y - shoulders(P).y) * 100, "midfoot_y": mid_y}

    if goblet:
        r = 0.015
        hand_frames(c)
        c.props["db"], reach_in = make_dumbbell("db", r, c.female)
        head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
        # The dumbbell stands upright against the chest, its top level with the shoulder joints, and stays where it
        # is on the chest as the trunk leans.
        body(0.0, TOP_LEAN)
        legs_tracked(c, al, ar, toe_out, BLEND)
        pts, cats, kinds = points(c)
        cz = shoulders(P).z - reach_in + (0.05 if c.figure and not c.female else 0.01)
        strip = (np.abs(pts[:, 0]) < head_r) & (np.abs(pts[:, 2] - cz) < reach_in) & (cats == "trunk")
        centre = Vector((0, float(pts[strip, 1].min()) - head_r - 0.012, cz))
        # As close as leaves the heads 1.2 cm and the handle 1 cm off the chest (the chest is not flat).
        for _ in range(30):
            m = Matrix.Translation(centre - Vector((0, -0.003, 0))) @ Matrix.Rotation(D(-90), 4, "Y")
            q = (pts - np.array(m.translation)) @ np.array(m.to_3x3())
            mid = (np.abs(q[:, 0]) < reach_in - head_l) & (cats == "trunk")
            handle = float(np.hypot(q[mid, 1], q[mid, 2]).min() - r) if mid.any() else 0.99
            if dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] < 0.012 or handle < 0.010:
                break
            centre.y += 0.003
        local = P.matrix("spine_03").inverted() @ Matrix.Translation(centre) @ Matrix.Rotation(D(-90), 4, "Y")
        top_off = Vector((reach_in - head_l / 2, 0, 0))
        # The heels of the hands under the top end, the fingers up its sides and curling over it.
        WRIST_DOWN = 0.065
        grip = {"out": 0.0, "curl": (22, 42, 30), "thumb": 8}

        def cup():
            """A figure's hold: the palms on the sides of the top end, turned a little to its front so the thumbs clear
            the chest, each finger laid on the round of it (figure_grip.held_flat)."""
            m = P.matrix("spine_03") @ local
            top = m @ top_off
            axis = (top - m.translation).normalized()
            TR_ = Matrix.Identity(3) if c.female else ms.trunk_rot(P)
            back = Vector((0, 1, 0))
            back = (back - axis * back.dot(axis)).normalized()
            side_ = Vector((1, 0, 0))
            for side, sx in (("l", 1), ("r", -1)):
                a = D(CUP_TURN)
                out_ = (side_ * sx * math.cos(a) - back * math.sin(a)).normalized()     # from the dumbbell to the palm
                nw = -out_
                wrist = top + out_ * (head_r + p.palm_plane) - axis * CUP_DOWN
                p.arm_ik(P, side, wrist, TR_ @ Vector((sx * CUP_POLE, CUP_Y, -1)))
                P.set(f"hand_{side}", Matrix((axis.cross(nw), axis, nw)).transposed())
                h = P.matrix(f"hand_{side}")
                for n, loc in cupped[side].items():
                    P.pose[n] = h @ loc
            return m

        CUP_TURN, CUP_DOWN, CUP_POLE = 28.0, 0.107 if c.female else 0.125, 0.12 if c.female else 0.1
        CUP_Y = 0.1 if c.female else 0.3
        cupped = {s_: p.held_flat(P, s_, in_=30.0, round_=head_r) for s_ in "lr"} if c.figure else {}

        def hold():
            if c.figure:
                return cup()
            m = P.matrix("spine_03") @ local
            top = m @ top_off
            axis = (top - m.translation).normalized()
            for side, sx in (("l", 1), ("r", -1)):
                n, along, depth = c.palm[side]
                nw = Vector((-sx, 0, 0))
                nw = (nw - axis * nw.dot(axis)).normalized()
                # Palms on the sides of the top head, fingers up along it.
                wrist = top - nw * (head_r + depth + grip["out"]) - axis * WRIST_DOWN
                p.arm_ik(P, side, wrist, Vector((sx * 0.35, 0.25, -1)))
                lf = Matrix((along.cross(n), along, n)).transposed()
                wf = Matrix((axis.cross(nw), axis, nw)).transposed()
                P.set(f"hand_{side}", wf @ lf.transposed())
                curl_fingers(P, side, degs=grip["curl"], thumb=grip["thumb"])
            return m

        def extra_goblet(info, pts, cats, kinds):
            m = info["props"]["db"]
            q = (pts - np.array(m.translation)) @ np.array(m.to_3x3())
            # Hands to the top end, as a distance to that cylinder (sides and end faces): below 0 is inside it.
            hq = q[cats == "hand"]
            da = np.abs(hq[:, 0] - top_off.x) - head_l / 2
            dr = np.hypot(hq[:, 1], hq[:, 2]) - head_r
            dist = np.where((da < 0) & (dr < 0), np.maximum(da, dr), np.hypot(np.maximum(da, 0), np.maximum(dr, 0)))
            hand = float(dist.min()) if len(hq) else 0.99
            arm = pts[np.isin(cats, ["forearm", "upperarm"])]
            leg = pts[cats == "leg"]
            d = np.linalg.norm(arm[::3, None, :] - leg[None, ::3, :], axis=2)
            ax = (m.to_3x3().col[0]).normalized()
            tr = (shoulders_now() - hips_now()).normalized()
            return {"hand_db_cm": hand * 100, "db_body_cm": dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] * 100,
                    "arms_legs_cm": float(d.min()) * 100,
                    "db_trunk_deg": min(math.degrees(ax.angle(tr)), 180 - math.degrees(ax.angle(tr)))}

        def shoulders_now():
            pb, mw = B.rig.pose.bones, B.rig.matrix_world
            return (mw @ pb["upperarm_l"].head + mw @ pb["upperarm_r"].head) / 2

        def hips_now():
            pb, mw = B.rig.pose.bones, B.rig.matrix_world
            return (mw @ pb["thigh_l"].head + mw @ pb["thigh_r"].head) / 2

        # The thumbs and curled fingers bite into the top end's rim: the thumbs open, then the first knuckles, then
        # the hands move out a little, until nothing is more than 4 mm in.
        def bite():
            info = pose(0.0)
            pts, cats, kinds = points(c)
            return extra_goblet(info, pts, cats, kinds)["hand_db_cm"]
        for thumb, first, out in [] if c.figure else [(8, 22, 0.0), (0, 22, 0.0), (-8, 22, 0.0), (-16, 22, 0.0), (-16, 14, 0.0),
                                  (-16, 14, 0.004), (-24, 8, 0.004), (-24, 8, 0.008)]:
            grip["thumb"], grip["curl"], grip["out"] = thumb, (first, 42, 30), out
            b = bite()
            if b >= -0.4:
                break
        if c.figure:
            b = bite()
        print("GOBLET bottom lean %.1f, dumbbell %.3f in front of the shoulder joints, thumbs %d, first knuckles %d, "
              "hands %.3f out, %.1f cm into the top end" % (st["lean"], shoulders(P).y - centre.y, grip["thumb"],
                                                            grip["curl"][0], grip["out"], -b))
        return pose, extra_goblet, r

    def hands_legs(pts, cats):
        gaps = []
        for sx in (1, -1):
            h = pts[(cats == "hand") & (pts[:, 0] * sx > 0)]
            l = pts[np.isin(cats, ["leg", "foot"]) & (pts[:, 0] * sx > 0)]
            l = l[(l[:, 2] > h[:, 2].min() - 0.05) & (l[:, 2] < h[:, 2].max() + 0.05)]
            if not len(l):
                gaps.append(0.99)
                continue
            d = np.linalg.norm(h[::3, None, :] - l[None, ::2, :], axis=2)
            gaps.append(float(d.min()))
        return min(gaps)

    # The hands hang outside the knees on the way down: move them out until they clear the legs by 2 cm throughout.
    def tightest():
        gaps = []
        for u in (0.2, 0.4, 0.6, 0.8, 1.0):
            pose(u)
            pts, cats, kinds = points(c)
            gaps.append(hands_legs(pts, cats))
        return min(gaps)

    for _ in range(6):  # standing: the hands hang just clear of the thighs
        pose(0.0)
        pts, cats, kinds = points(c)
        if hands_legs(pts, cats) >= 0.022:   # 1.5 cm on the sampled points left 0.8 on all of them
            break
        st["out0"] += 0.008
    st["out"] = st["out0"]
    for _ in range(8):
        if tightest() >= 0.025:
            break
        st["out"] += 0.015
    print("SQUAT bottom lean %.1f, hands out %.3f standing, %.3f at the bottom" % (st["lean"], st["out0"], st["out"]))

    def extra(info, pts, cats, kinds):
        return {"hands_legs_cm": hands_legs(pts, cats) * 100}

    return pose, extra, 0.014


# ---------------------------------------------------------------------------------------------------------------------
# Barbell curl (standing, straight bar, palms up, shoulder-width grip)

def make_barbell_curl(c, reverse=False, shrug=0.0):
    """reverse: palms down (the reverse curl). shrug: no curl at all; the collarbones lift this many degrees and the
    bar rides up with the shoulders (the barbell shrug, which ACE holds palms down)."""
    P, B = c.P, c.B
    bar = p.Barbell(c.female)
    bar.plate_r = 0.15  # small plates, so the bar clears the floor and the legs stay in view
    if c.figure and shrug:
        # A gym's short fixed barbell: whole in the picture while the camera stays close enough to see a small lift.
        bar.inner, bar.length = 0.92, 1.20
    toe_out, half = 8.0, B.hip.x * 1.35
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = p.midfoot_y(B, 0.0)
    go = p.grip_out(bar.r)
    # Palms down, the bar sits on the body's side of the hands, which pushes the arms further forward to clear the
    # thighs. A softer elbow at the bottom keeps the upper arms nearer the sides and both arms within reach.
    BOTTOM, TOP, FWD_TOP = (12.0 if reverse else 8.0), 132.0, 9.0
    grip_x = B.shoulder.x * (1.22 if c.figure and shrug and c.female else 1.05)     # a figure's hands show either side of her hips from behind
    st = {"fwd0": 0.0, "lift": 0.0}
    over = -1.0 if reverse or shrug else 1.0
    # The shrug: the bar rests on the thighs (ACE, NASM) and the whole body sits a few degrees back from the ankles, so
    # lifter and bar together stay over the midfoot (the bar alone hangs 13 to 15 cm in front of it).
    # The frame checks: no swinging (trunk within 3 degrees) and the bar 3 mm clear of the body.
    ANKLE, LEAN = (0.0, 2.0) if shrug else (2.5, 0.0)
    CLEAR = 0.004 if shrug else 0.008

    def body():
        P.reset()
        hc = p.sagittal_hip(B, al, 2.0, ANKLE, toe_out)
        p.trunk_pose(P, B, hc, LEAN, neck=-LEAN)
        legs_standing(c, al, ar, toe_out)
        if shrug:
            depress_shoulders(P, -shrug * st["lift"], back=0.0)

    def arms(u):
        flex = lerp(BOTTOM, TOP, 0.0 if shrug else u)
        fwd = lerp(st["fwd0"], max(st["fwd0"], FWD_TOP), smoothstep(u, 0.35, 1.0))
        gs, poles = {}, {}
        for side, sx in (("l", 1), ("r", -1)):
            sh = P.head(f"upperarm_{side}")
            lat = (grip_x - abs(sh.x)) / c.reach
            du = p.rot_x(-fwd) @ Vector((sx * lat, 0, -math.sqrt(1 - lat * lat)))
            e = sh + du * B.upper
            df = p.rot_x(-flex) @ du
            w = e + df * B.fore
            hd = Vector((0, df.y, df.z)).normalized()
            pn = p.rot_x(-flex - fwd) @ Vector((0, -over, 0))
            gs[side] = w + hd * p.GRIP_ALONG + pn * go
            poles[side] = (e - (sh + w) / 2, pn)
        # One straight bar through both hands: the shoulders are not quite level, so it tilts by a millimetre or two.
        b = Vector((0, (gs["l"].y + gs["r"].y) / 2, (gs["l"].z + gs["r"].z) / 2))
        tilt = (gs["l"].z - gs["r"].z) / 2
        for side, sx in (("l", 1), ("r", -1)):
            g = Vector((sx * grip_x, b.y, b.z + sx * tilt))
            p.hand_on_bar(P, side, g, palm_hint=poles[side][1], elbow_pole=poles[side][0], bar_r=bar.r)
        return b, tilt

    # The bar hangs in front of the thighs: swing the arms forward from the shoulders until it clears them by 8 mm.
    def clear(fwd):
        st["fwd0"] = fwd
        body()
        b, _ = arms(0.0)
        pts, cats, kinds = points(c)
        near = np.isin(cats, ["leg", "trunk"]) & (np.abs(pts[:, 2] - b.z) < 0.03) & (np.abs(pts[:, 0]) < grip_x + 0.08)
        # The bar 8 mm clear of the thighs, and the hands no more than 7 mm into them (her knuckles sat 1.1 cm in at
        # the bottom of the curl; under a centimetre is skin giving way, the limit of the pass-through rule).
        return min(float(pts[near, 1].min()) - bar.r - CLEAR - b.y, 0.007 - through.measure()["arms_cm"] / 100)

    through = pass_through.Through(B, c.parts)

    need = 0.0
    for lift in ((0.0, 0.5, 1.0) if shrug else (0.0,)):
        st["lift"] = lift
        need = max(need, 0.0 if clear(0.0) >= 0 else p.bisect(clear, 0.0, 30.0, iters=10))
    st["fwd0"] = need
    print("CURL bar: arms %.1f degrees forward at the bottom, grip x %.3f (shoulder %.3f)" % (st["fwd0"], grip_x, B.shoulder.x))

    def pose(u, f=None):
        st["lift"] = u
        body()
        b, tilt = arms(u)
        info = {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))], "midfoot_y": mid_y,
                "props": {"barbell": bar_matrix(b, grip_x, tilt)}, "tilt": tilt}
        if over < 0:
            # The side of the hand that is on the bar (see the chin-up): how far it is from facing straight back.
            info["palm_back_deg"] = max(math.degrees(P.matrix(f"hand_{s}").to_3x3().col[2].angle(Vector((0, 1, 0))))
                                        for s in "lr")
        return info

    # The figures curl a lighter bar: small thin plates, so the hands and the biceps show past them.
    c.props["barbell"] = slim_barbell(bar, r=0.15 if shrug else 0.115) if c.figure else p.make_barbell(bar)
    return pose, None, bar.r


# ---------------------------------------------------------------------------------------------------------------------
# Close-grip bench press: the bench press with the hands in line with the shoulders and the elbows by the ribs

def make_reverse_curl(c):
    return make_barbell_curl(c, reverse=True)


def make_barbell_shrug(c):
    return make_barbell_curl(c, shrug=22.0)


def make_front_raise(c, lateral=False, hinge=False):
    """Dumbbell front raise (ACE): from in front of the thighs, palms towards them, to arms level with the shoulders,
    elbows a little bent. Past 60 degrees the hands turn out a little, so each dumbbell's inner end comes up.
    lateral: ACE's lateral raise. The same arm, turned a quarter turn about the upright line through the shoulder:
    from beside the thighs, palms towards them, out to the sides; past 60 degrees each dumbbell's front end comes
    up."""
    P, B = c.P, c.B
    toe_out, half = 8.0, B.hip.x * 1.35
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    r = 0.015
    for sd in "lr":
        c.props[f"db_{sd}"], reach_in = make_dumbbell(f"db_{sd}", r, c.female)
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    go = p.grip_out(r)
    TOP, BEND, TURN, DEPRESS = 90.0, 170.0, 20.0, 2.0
    # hinge: the bent-over reverse fly (Sweat, BarBend). Hinged at the hips, back flat, knees a little bent; the
    # same arm path in the room, out to the sides until the arms are level with the floor, palms facing each other
    # at the bottom. No turning of the hands at the top.
    LEAN, KNEE, ANKLE = 72.0, 25.0, -5.0
    if hinge:
        TURN = 0.0
        # 66 and 164 (were 72 and 170): the hip measured 78 (spec 80 to 125) and the elbows 172 (spec 150 to 170;
        # the frame check wants 3 to 20 degrees of bend).
        LEAN, BEND = 67.5 if c.figure else 66.0, 164.0
    if c.figure and lateral:
        TURN = 12.0
        BEND = 160.0 if c.female else 157.0     # a soft bend that shows (independent review, 25 December 2026: 170 looked locked, 162 barely bent)
    d_arm = straight_reach(c, BEND)
    grip_x = max(B.shoulder.x, reach_in + (0.050 if c.figure and c.female else 0.015))
    st = {"low": 0.0}
    ARM = ("clavicle_", "upperarm_", "lowerarm_", "hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")

    def body(u=0.0):
        P.reset()
        if hinge:
            hc = p.sagittal_hip(B, al, KNEE, ANKLE, toe_out)
            p.trunk_pose(P, B, hc, LEAN, neck=-0.15 * LEAN, head=-0.05 * LEAN)
        else:
            hc = p.sagittal_hip(B, al, 2.0, 2.5, toe_out)
            p.trunk_pose(P, B, hc, 0.0, neck=0.0)
        # Shoulder blades down and back throughout (ACE): the collarbones stay on their rest line, a touch lower as
        # the arms rise. The shoulder rhythm would shrug them 4 to 6 cm.
        depress_shoulders(P, DEPRESS * smoothstep(u, 0.1, 0.9))
        legs_standing(c, al, ar, toe_out)

    def arms(u):
        th = lerp(st["low"], TOP, u)
        turn_deg = TURN * smoothstep(th, 55.0, 85.0)
        out = {}
        for side, sx in (("l", 1), ("r", -1)):
            sh = P.head(f"upperarm_{side}")
            lat = 0.0 if lateral else (grip_x - abs(sh.x)) / d_arm
            d = p.rot_x(-th) @ Vector((sx * lat, 0, -math.sqrt(1 - lat * lat)))
            w = sh + d * d_arm
            hd = Vector((0, d.y, d.z)).normalized()
            pn = p.rot_x(-th) @ Vector((0, 1, 0))  # palms face the thighs at the bottom, the floor at the top
            g = w + hd * p.GRIP_ALONG + pn * go
            # Elbows point out and a little up: the slight bend ACE describes, with the elbows leading.
            pole = Vector((sx * 1.0, 0, 0)) - d * 0.3 - pn * 0.3
            if c.figure and lateral:      # the elbows lead, a little above the hands: a bend you can see from the front
                pole = pole.lerp(Vector((sx * 0.35, 0, 0)) - pn, smoothstep(u, 0.1, 0.8))
            p.hand_on_bar(P, side, g, palm_hint=pn, elbow_pole=pole, bar_r=r)
            m = Matrix.Translation(g)
            wr = P.head(f"hand_{side}")
            axis = P.matrix(f"hand_{side}").to_3x3().col[1]
            turn = Matrix.Translation(wr) @ Matrix.Rotation(-sx * D(turn_deg), 4, axis) @ Matrix.Translation(-wr)
            P.pose[f"hand_{side}"] = turn @ P.matrix(f"hand_{side}")
            for n in list(P.pose):
                if n.endswith(f"_{side}") and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                    P.pose[n] = turn @ P.pose[n]
            out[side] = turn @ m
            if lateral:
                # Forwards becomes outwards: the arm, hand and dumbbell turn a quarter turn about the shoulder.
                q = Matrix.Translation(sh) @ Matrix.Rotation(sx * math.pi / 2, 4, "Z") @ Matrix.Translation(-sh)
                for n in list(P.pose):
                    if n.endswith(f"_{side}") and n.startswith(ARM[1:]):
                        P.pose[n] = q @ P.pose[n]
                out[side] = q @ out[side]
        return out

    def gap(u):
        def go_():
            body(u)
            return arms(u)
        g = settle(c, go_)
        pts, cats, kinds = points(c)
        return min(dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] for m in g.values())

    # The dumbbells start in front of the thighs, 8 mm off them: found coming in from the front (from behind, a
    # dumbbell inside the thigh can measure as clear).
    for low in range(40, -1, -1):
        st["low"] = float(low)
        if gap(0.0) < 0.008:
            st["low"] = float(low + 1)
            break
    print("RAISE starts %.0f degrees %s, hands %.2f m apart" % (st["low"], "out" if lateral else "forward", 2 * grip_x))
    body()
    arms(0.0)
    held = {n: P.matrix(f"hand_{n[-1]}").inverted() @ m for n, m in P.pose.items()
            if n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}

    def pose(u, f=None):
        body(u)
        g = arms(u)
        for n, m in held.items():
            P.pose[n] = P.matrix(f"hand_{n[-1]}") @ m
        gl, gr = g["l"].translation, g["r"].translation
        return {"bar": Vector((0, gl.y, gl.z)), "grip": [gl, gr], "props": {"db_l": g["l"], "db_r": g["r"]}}

    def extra(info, pts, cats, kinds):
        ms_ = [info["props"][f"db_{sd}"] for sd in "lr"]
        both = [dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in) for m in ms_]
        tilt = max(abs(math.degrees(math.asin(max(-1.0, min(1.0, m.to_3x3().col[0].z))))) for m in ms_)
        out = {"hand_db_cm": min(h for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
               "handle_tilt_deg": tilt}
        if lateral:
            # How far the front end of each handle sits above its back end, and how far the handles are from pointing
            # front to back, seen from above.
            ax = [m.to_3x3().col[0].normalized() for m in ms_]
            ax = [a if a.y < 0 else -a for a in ax]
            out["front_up_deg"] = min(math.degrees(math.asin(a.z)) for a in ax)
            out["handle_yaw_deg"] = max(abs(math.degrees(math.atan2(a.x, -a.y))) for a in ax)
        return out

    return pose, extra, r


def make_lateral_raise(c):
    return make_front_raise(c, lateral=True)


def make_rear_delt_fly(c):
    return make_front_raise(c, lateral=True, hinge=True)


def make_seated_dumbbell_press(c):
    """Seated overhead press with dumbbells (ACE): on a bench with an upright back, feet flat, a dumbbell in each hand
    beside the shoulders with the palms forward; pressed overhead together until the elbows are straight."""
    P, B = c.P, c.B
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    for sd in "lr":
        c.props[f"db_{sd}"], reach_in = make_dumbbell(f"db_{sd}", r, c.female)
    toe_out, half = 8.0, B.hip.x * 1.6
    hip_z = c.ank_z + B.shank + 0.01
    go = p.grip_out(r)
    TOP_X, LOW_X, FWD = 1.15, (2.7 if c.female else 2.45), 0.06  # hand width (of the shoulder joints') at the top and bottom; bottom, in front
    POLE = (0.8, -0.45, -1)  # elbows out to the sides and a little in front
    d = straight_reach(c, 173.0)
    st = {"tilt": 0.0}

    def body():
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, hip_z)), 0.0, neck=0.0)
        hip = P.head("thigh_l")
        ay = hip.y - math.sqrt(max(B.thigh ** 2 - (hip.z - c.ank_z - B.shank) ** 2 - (half - hip.x) ** 2, 0.01))
        for side, sx in (("l", 1), ("r", -1)):
            ank = Vector((sx * half, ay, c.ank_z))
            p.leg_ik(P, side, ank, None, track=toe_out)
            p.place_foot(P, B, side, ank, toe_out)
        return ay

    def arms(b, gx):
        bar_hands(c, b, gx, st["tilt"], r, (0, -1, 0.1), POLE)

    def db_at(b, gx):
        return {f"db_{sd}": Matrix.Translation((sx * gx, b.y, b.z + sx * st["tilt"])) for sd, sx in (("l", 1), ("r", -1))}

    top_x, low_x = B.shoulder.x * TOP_X, B.shoulder.x * LOW_X

    def at_top(z=None, tilt=None):
        if tilt is not None:
            st["tilt"] = tilt
        body()
        sh = shoulders(P)
        dx = top_x - P.head("upperarm_l").x
        b = Vector((0, sh.y, sh.z + math.sqrt(d * d - dx * dx - go * go) + p.GRIP_ALONG))
        if z is not None:
            b.z = z
        arms(b, top_x)
        return b

    top = settle(c, at_top)
    zt, st["tilt"] = lockout(c, at_top, top.z - 0.05, top.z + 0.015, 5.0)
    top = settle(c, lambda: at_top(zt))
    # Bottom: the dumbbells beside the shoulders. The handles sit 14 cm above the shoulder joints, which puts the wrists
    # about 5 cm above them and the dumbbells' lower edges just over the shoulders (the hand is 10 cm long from wrist to
    # handle, and with the handles any lower the elbows fold past 150 degrees). Higher if a dumbbell would touch.
    HANDLE_UP = 0.255  # elbows near shoulder height, bent about a right angle (spec); 0.24 left the longer arms at 70
    bot = Vector((0, 0, 0))

    def at_bot():
        body()
        arms(bot, low_x)

    body()
    sh = shoulders(P)
    for _ in range(3):
        bot.y, bot.z = sh.y - FWD, sh.z + HANDLE_UP
        settle(c, at_bot)
        sh = shoulders(P)  # the shoulder joints sit lower here than at the top: the shoulder rhythm

    def gap():
        settle(c, at_bot)
        pts, cats, kinds = points(c)
        return min(dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] for m in db_at(bot, low_x).values())

    for _ in range(20):
        if gap() >= 0.015:
            break
        bot.z += 0.01
    bot = bot.copy()
    print("SEATED top %.3f bottom %.3f (shoulder joints at the bottom %.3f) tilt %.4f, elbows at the bottom %.0f" % (
        top.z, bot.z, sh.z, st["tilt"], elbow_flex(P, "l")))

    # Seat and back pad from the seated body: the back stops at the shoulders.
    settle(c, at_bot)
    sh = shoulders(P)
    pts, cats, kinds = points(c)
    hipy = P.head("thigh_l").y
    under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
    seat = float(pts[under, 2].min()) + 0.006
    back_top = sh.z + 0.02
    behind = (np.abs(pts[:, 0]) < 0.15) & (pts[:, 2] > seat + 0.05) & (pts[:, 2] < back_top) & np.isin(kinds, ["body", "top", "shorts"]) \
        & (cats == "trunk")
    back_y = float(pts[behind, 1].max()) - 0.004
    # The seat stops 11 cm short of the knee joints: a deeper one ran into the back of her calves.
    front = min(0.26, B.thigh - 0.11)
    box("seat_pad", (0.36, back_y - hipy + front, 0.06), (0, (back_y + hipy - front) / 2, seat - 0.03), "pad")
    box("back_pad", (0.30, 0.06, back_top - seat - 0.02), (0, back_y + 0.03, (back_top + seat + 0.02) / 2), "pad")
    box("back_post", (0.06, 0.05, back_top - 0.10), (0, back_y + 0.085, (back_top - 0.10) / 2 + 0.03), "frame")
    box("seat_post", (0.06, 0.06, seat - 0.09), (0, hipy - 0.12, (seat - 0.09) / 2 + 0.03), "frame")
    for i, y in enumerate((hipy - 0.12, back_y + 0.085)):
        box(f"seat_foot{i}", (0.46, 0.07, 0.03), (0, y, 0.015), "frame")
    box("seat_beam", (0.06, back_y - hipy + 0.2, 0.05), (0, (back_y + 0.085 + hipy - 0.12) / 2, seat - 0.085), "frame")

    def pose(u, f=None):
        body()
        b = lerp(bot, top, u)
        gx = lerp(low_x, top_x, smoothstep(u, 0.0, 1.0))
        arms(b, gx)
        palm = max(math.degrees(P.matrix(f"hand_{sd}").to_3x3().col[2].angle(Vector((0, -1, 0)))) for sd in "lr")
        return {"bar": b, "grip": [Vector((gx, b.y, b.z)), Vector((-gx, b.y, b.z))], "props": db_at(b, gx),
                "tilt": st["tilt"], "palm_fwd_deg": palm}

    def extra(info, pts, cats, kinds):
        both = [dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in) for m in info["props"].values()]
        under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
        behind = (np.abs(pts[:, 0]) < 0.15) & (pts[:, 2] > seat + 0.05) & (pts[:, 2] < back_top) & np.isin(kinds, ["body", "top", "shorts"]) \
            & (cats == "trunk")
        return {"hand_db_cm": min(h for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "seat_cm": (float(pts[under, 2].min()) - seat) * 100, "back_cm": (back_y - float(pts[behind, 1].max())) * 100}

    return pose, extra, r


def make_incline_dumbbell_press(c, incline=45.0, curl=False):
    """Incline dumbbell press: lying back on a bench set at `incline` degrees, feet flat, a dumbbell in each hand.
    From straight arms over the shoulder joints, palms towards the feet, down and wider until the upper arms are
    FLARE degrees from the trunk with the elbows BEHIND the line of the shoulders, forearms upright, and back up.
    (With upright forearms on a 45 degree bench the handles cannot reach the chest: they finish beside the
    shoulders.) The bench's back is a plane: `s` is measured up it from the floor line, `q` square off it."""
    P, B = c.P, c.B
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    for sd in "lr":
        c.props[f"db_{sd}"], reach_in = make_dumbbell(f"db_{sd}", r, c.female)
    inc = D(incline)
    t, n = Vector((0, math.cos(inc), math.sin(inc))), Vector((0, -math.sin(inc), math.cos(inc)))
    tn, nn = np.array(t), np.array(n)
    toe_out, half = 12.0, B.hip.x * 2.0
    padw = 0.27
    TOP_X = 1.25                 # hand width at the top, of the shoulder joints': as in the flat press
    # Decision 1 (19 December 2026): 54 and 0.005 (were 45 and 0.04; elbow 52 to 53, spec 65 to 105).
    FLARE, BEHIND = 54.7, 0.002  # the bottom: upper arms this far from the trunk's line, elbows this far behind the
    a = B.upper                  # shoulder joints, square to the bench
    ux = math.sqrt(a * a - BEHIND ** 2 - (a * math.cos(D(FLARE))) ** 2)
    u = Vector((ux, 0, 0)) - t * (a * math.cos(D(FLARE))) - n * BEHIND   # shoulder to elbow at the bottom, left arm
    go = p.grip_out(r)
    d = straight_reach(c, 173.0)
    st = {"lean": incline - 90.0, "neck": 0.0, "tilt": 0.0, "arch": 0.03, "hz": c.ank_z + B.shank + 0.01}
    occiput = P.rest["head"].inverted() @ (P.rest["head"].translation + Vector((0, 0.0633, 0.0444)) * B.height)
    if c.figure:
        occiput = figure_occiput(c)

    def body():
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, st["hz"])), st["lean"], neck=st["neck"], spine_share=(0.0, st["arch"], st["arch"]))
        hip = P.head("thigh_l")
        ay = hip.y - math.sqrt(max(B.thigh ** 2 - (hip.z - c.ank_z - B.shank) ** 2 - (half - hip.x) ** 2, 0.01))
        for side, sx in (("l", 1), ("r", -1)):
            ank = Vector((sx * half, ay, c.ank_z))
            p.leg_ik(P, side, ank, None, track=toe_out)
            p.place_foot(P, B, side, ank, toe_out)

    def lows():
        """How far the upper back and the hips stand off the origin plane, square to the bench."""
        pts, cats, kinds = points(c)
        on = (np.abs(pts[:, 0]) < padw / 2 - 0.01) & np.isin(kinds, ["body", "top", "shorts"]) & (cats == "trunk")
        s = pts @ tn - float(P.head("thigh_l") @ t)
        q = pts @ nn
        return float(q[on & (s > 0.28)].min()), float(q[on & (s < 0.10)].min())

    def tilt(lean):
        st["lean"] = lean
        body()
        zu, zg = lows()
        return zu - zg

    # Upper back and hips both against the bench's back, then the head.
    lo, hi = incline - 102.0, incline - 78.0
    if tilt(lo) * tilt(hi) < 0:
        st["lean"] = p.bisect(tilt, lo, hi, iters=10)
    else:
        st["lean"] = incline - 90.0
    body()
    zu, zg = lows()
    Q = min(zu, zg) + 0.006   # the pad's surface: the body sinks 6 mm into it

    def nod(neck):
        st["neck"] = neck
        body()
        return float((P.matrix("head") @ occiput) @ n) - (Q + 0.004)

    if nod(-35.0) * nod(30.0) < 0:
        st["neck"] = p.bisect(nod, -35.0, 30.0, iters=12)
    else:
        st["neck"] = min((abs(nod(a)), a) for a in range(-35, 31, 5))[1]
    body()
    flat = flatten_onto(c, Q + 0.002, normal=n, within=lambda w: np.abs(w[:, 0]) < padw / 2 + 0.03)
    body()
    print("INCLINE %.0f: lean %.1f, neck %.1f, back %.1f and hips %.1f cm off the pad, %d points of the head and hair "
          "pressed flat" % (incline, st["lean"], st["neck"], (zu - Q) * 100, (zg - Q) * 100, flat))

    def build_bench():
        """The bench, from the body on it as posed now: a seat, and a back along the plane from just above the seat
        to past the head."""
        pts, cats, kinds = points(c)
        hipy = P.head("thigh_l").y
        under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
        seat = float(pts[under, 2].min()) + 0.006
        meet = (math.cos(inc) * seat - Q) / math.sin(inc)   # where the back's surface comes down to the seat's
        front = min(0.26, B.thigh - 0.11)
        box("seat_pad", (0.36, meet - hipy + front, 0.06), (0, (meet + hipy - front) / 2, seat - 0.03), "pad")
        s_lo = float(Vector((0, meet, seat)) @ t) + 0.05
        s_hi = float((pts[cats == "head"] @ tn).max()) + 0.04
        back = box("back_pad", (padw, s_hi - s_lo, 0.06), t * ((s_lo + s_hi) / 2) + n * (Q - 0.03), "pad")
        back.rotation_euler = (inc, 0, 0)
        prop = t * (s_lo + (s_hi - s_lo) * 0.62) + n * (Q - 0.06)   # under the back, where its strut meets it
        box("back_post", (0.06, 0.05, prop.z - 0.03), (0, prop.y, (prop.z - 0.03) / 2 + 0.03), "frame")
        box("seat_post", (0.06, 0.06, seat - 0.09), (0, hipy - 0.12, (seat - 0.09) / 2 + 0.03), "frame")
        for i, y in enumerate((hipy - 0.12, prop.y)):
            box(f"seat_foot{i}", (0.46, 0.07, 0.03), (0, y, 0.015), "frame")
        box("seat_beam", (0.06, prop.y - hipy + 0.2, 0.05), (0, (prop.y + hipy - 0.12) / 2, 0.055), "frame")
        return seat, hipy

    if curl:
        return incline_curl(c, body, build_bench, reach_in)

    def arms(b, gx):
        # The elbows point where they finish: out, down the bench and a little behind it.
        bar_hands(c, b, gx, st["tilt"], r, (0, -1, 0.15), tuple(u))

    def db_at(b, gx):
        return {f"db_{sd}": Matrix.Translation((sx * gx, b.y, b.z + sx * st["tilt"])) for sd, sx in (("l", 1), ("r", -1))}

    top_x = B.shoulder.x * TOP_X

    def at_top(z=None, tilt=None):
        if tilt is not None:
            st["tilt"] = tilt
        body()
        sh = shoulders(P)
        dx = top_x - P.head("upperarm_l").x
        b = Vector((0, sh.y, sh.z + math.sqrt(d * d - dx * dx - go * go) + p.GRIP_ALONG))
        if z is not None:
            b.z = z
        arms(b, top_x)
        return b

    top = settle(c, at_top)
    zt, st["tilt"] = lockout(c, at_top, top.z - 0.05, top.z + 0.015, 5.0)
    top = settle(c, lambda: at_top(zt))

    # Bottom: the hands where the elbows, straight below the wrists, sit at `u` from the shoulder joints.
    body()
    sh = shoulders(P)
    bot = Vector((0, sh.y + u.y, sh.z + u.z + B.fore + p.GRIP_ALONG))
    st["low_x"] = P.head("upperarm_l").x + u.x

    def at_bot():
        body()
        arms(bot, st["low_x"])

    def elbows():
        """Mean of the two shoulder-to-elbow vectors, the right one mirrored."""
        l = P.head("lowerarm_l") - P.head("upperarm_l")
        rr = P.head("lowerarm_r") - P.head("upperarm_r")
        return Vector(((l.x - rr.x) / 2, (l.y + rr.y) / 2, (l.z + rr.z) / 2))

    def wrists():
        """The same, shoulder to wrist."""
        l = P.head("hand_l") - P.head("upperarm_l")
        rr = P.head("hand_r") - P.head("upperarm_r")
        return Vector(((l.x - rr.x) / 2, (l.y + rr.y) / 2, (l.z + rr.z) / 2))

    # The wrists go straight above where the elbows belong; the elbows, pointed there, then sit there.
    for _ in range(8):
        settle(c, at_bot)
        err = u + Vector((0, 0, B.fore)) - wrists()
        bot.y, bot.z, st["low_x"] = bot.y + err.y, bot.z + err.z, st["low_x"] + err.x

    def gap():
        settle(c, at_bot)
        pts, cats, kinds = points(c)
        return min(dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] for m in db_at(bot, st["low_x"]).values())

    for _ in range(20):
        if gap() >= 0.010:
            break
        bot.z += 0.005
    bot, low_x = bot.copy(), st["low_x"]
    e = elbows()
    print("INCLINE top %.3f, bottom (%.3f, %.3f), hands %.3f from the middle (%.2f shoulder widths), tilt %.4f, elbows "
          "bent %.0f at the bottom, %.1f cm behind the shoulders, dumbbells %.1f cm off the body" % (
              top.z, bot.y, bot.z, low_x, low_x / B.shoulder.x, st["tilt"], elbow_flex(P, "l"), -float(e @ n) * 100, gap() * 100))

    # The bench, from the body on it.
    settle(c, at_bot)
    seat, hipy = build_bench()

    def pose(u, f=None):
        body()
        b = Vector((0, lerp(top.y, bot.y, math.sin(u * math.pi / 2)), lerp(top.z, bot.z, u)))
        gx = lerp(top_x, low_x, smoothstep(u, 0.0, 1.0))
        arms(b, gx)
        return {"bar": b, "grip": [Vector((gx, b.y, b.z)), Vector((-gx, b.y, b.z))], "props": db_at(b, gx),
                "tilt": st["tilt"]}

    def extra(info, pts, cats, kinds):
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        both = [dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in) for m in info["props"].values()]
        bb = info["bar"]
        on = (np.abs(pts[:, 0]) < padw / 2 - 0.01) & np.isin(kinds, ["body", "top", "shorts"]) & (cats == "trunk")
        s = pts @ tn
        q = pts @ nn
        hip_s = float((mw @ pb["thigh_l"].head) @ t)
        hd = (cats == "head") & (s > float((mw @ pb["head"].head) @ t))
        under = (np.abs(pts[:, 0]) < 0.17) & (pts[:, 1] > hipy - 0.22) & (pts[:, 1] < hipy + 0.14) & np.isin(kinds, ["body", "shorts"])
        behind = [-float((mw @ pb[f"lowerarm_{sd}"].head - mw @ pb[f"upperarm_{sd}"].head) @ n) * 100 for sd in "lr"]
        return {"hand_db_cm": min(a for a, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "elbow_behind_l_cm": behind[0], "elbow_behind_r_cm": behind[1],
                "bench_back_cm": (float(q[on & (s - hip_s > 0.28)].min()) - Q) * 100,
                "bench_hips_cm": (float(q[on & (s - hip_s < 0.10)].min()) - Q) * 100,
                "bench_head_cm": (float(q[hd].min()) - Q) * 100,
                "seat_cm": (float(pts[under, 2].min()) - seat) * 100}

    return pose, extra, r


INCLINE_CURL_STEPS = [("curl", 1.0, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                      ("bottom", 0.3, "hold", 0.0)]


def make_incline_db_curl(c):
    """Incline dumbbell curl (StrengthLog, BarBend): seated back against an incline bench (BarBend: 45 to 65 degrees;
    55 here), a dumbbell in each hand, the arms hanging straight down (both: perpendicular to the floor, BarBend), so
    behind the body. Curl both together (BarBend allows alternating) as high as the elbows allow without drifting
    forward (BarBend: the upper arms stay fixed behind the body), then lower with control to hanging arms (both)."""
    return make_incline_dumbbell_press(c, incline=55.0, curl=True)


def incline_curl(c, body, build_bench, reach_in):
    """The arms of the incline curl, on the incline press's body and bench (see make_incline_db_curl)."""
    P, B = c.P, c.B
    r = 0.015
    head_r, head_l = (0.050, 0.045) if c.female else (0.058, 0.05)
    go = p.grip_out(r)
    BOTTOM = 10.0   # a near-straight arm (8) left the elbow solve touchy; 12 measured 16 on the longer arms
    st = {"grip_x": B.shoulder.x + 0.03, "top": 135.0}

    def arms(u):
        flex = lerp(BOTTOM, st["top"], u)
        out = {}
        for side, sx in (("l", 1), ("r", -1)):
            sh = P.head(f"upperarm_{side}")
            lat = (st["grip_x"] - abs(sh.x)) / c.reach
            du = Vector((sx * lat, 0, -math.sqrt(1 - lat * lat)))   # straight down: the upper arms do not move
            e = sh + du * B.upper
            df = p.rot_x(-flex) @ du
            w = e + df * B.fore
            hd = Vector((0, df.y, df.z)).normalized()
            pn = p.rot_x(-flex) @ Vector((0, -1, 0))
            g = w + (df if c.figure else hd) * p.GRIP_ALONG + pn * go   # a figure's hand follows the forearm's line
            # A fixed pole, the elbows pointing down and back: one taken from the bend swings about while the arm is near straight.
            p.hand_on_bar(P, side, g, palm_hint=pn, elbow_pole=Vector((sx * 0.15, 0.5, -1.0)), bar_r=r)
            out[side] = Matrix.Translation(g)
        return out

    def gap(u):
        body()
        g = arms(u)
        pts, cats, kinds = points(c)
        return min(dumbbell_gaps(m, pts, cats, r, head_r, head_l, reach_in)[1] for m in g.values())

    # Out to the side until the dumbbells clear the body (thighs, hips) all the way up; then the top as high as
    # leaves them 1.5 cm off the shoulders.
    for _ in range(30):
        # Every tenth of the curl up to 0.8 (0, 0.2, 0.4, 0.6 left the man's dumbbell 0.4 cm off the body between them).
        if min(gap(k) for k in (0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8)) >= 0.015:
            break
        st["grip_x"] += 0.005
    for _ in range(12):
        if gap(1.0) >= 0.015:
            break
        st["top"] -= 4.0
    body()
    arms(0.0)
    held = {n: P.matrix(f"hand_{n[-1]}").inverted() @ m for n, m in P.pose.items()
            if n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}
    seat, hipy = build_bench()
    print("INCLINECURL grip x %.3f (shoulder %.3f), top %.0f, seat %.3f" % (st["grip_x"], B.shoulder.x, st["top"], seat))

    def pose(u, f=None):
        body()
        g = arms(u)
        for n, m in held.items():
            P.pose[n] = P.matrix(f"hand_{n[-1]}") @ m
        return {"props": {"db_l": g["l"], "db_r": g["r"]}, "M": g}

    def extra(info, pts, cats, kinds):
        both = [dumbbell_gaps(info["M"][s], pts, cats, r, head_r, head_l, reach_in) for s in "lr"]
        mw, pb = B.rig.matrix_world, B.rig.pose.bones
        fwd = []
        for s in "lr":
            v = mw @ pb[f"lowerarm_{s}"].head - mw @ pb[f"upperarm_{s}"].head
            fwd.append(math.degrees(math.atan2(-v.y, -v.z)))   # the upper arm forward of straight down
        return {"hand_db_cm": min(h for h, _ in both) * 100, "db_body_cm": min(b for _, b in both) * 100,
                "upper_arm_fwd_deg": max(fwd), "db_floor_cm": min(float(m.translation.z) for m in info["M"].values())
                * 100 - head_r * 100}

    return pose, extra, r


BRIDGE_SHIN = -13.5


def make_glute_bridge(c, single=False, walk=False):
    """Glute bridge (ACE): lying on the back, knees bent, feet flat and hip width apart, arms by the sides. The hips
    are pressed up until shoulders, hips and knees are in one line, and no higher. Single: the right foot slides in
    towards the middle and does the work; the left leg is held straight, its thigh alongside the right one."""
    P, B = c.P, c.B
    hand_frames(c)
    toe_out, half = 4.0, B.hip.x * (1.15 if c.figure and c.female else 1.0 if c.figure else 1.3)
    fx = {"l": half, "r": half * (0.1 if c.figure and not c.female else 0.35) if single else half}
    # Feet far enough from the hips for the knees to be at about 90 to 100 degrees at the top (ACE, NASM: 85 to 110).
    # The knees this far behind the ankles at the top; the body sinks this far into the mat. With the shins upright
    # (-9.5, 19 December 2026) the knee closed to 68 to 70 against the spec's 85 to 110: coach to check.
    # Bridges (walk False): shins near upright at the top, within 15 (coach review, 21 December 2026, pages 10 and 19:
    # "near-vertical shins at top ... knee inside commonly ~65 to 100"). Was -36, the long-lever version.
    SHIN, IN = ({"slide": -33.0, True: -36.0}.get(walk, BRIDGE_SHIN)), 0.005   # slide: -36 left the curled knee at 101
    kz = c.ank_z + B.shank * math.cos(D(SHIN))
    occiput = P.rest["head"].inverted() @ (P.rest["head"].translation + Vector((0, 0.0633, 0.0444)) * B.height)
    if c.figure:
        occiput = figure_occiput(c)
    st = {"ay": 0.0}

    def trunk(lean, neck, hz, head=None):
        """Lying back: the shoulder joints stay over y = 0 while the hips rise and fall."""
        head = neck * 0.3 if head is None else head
        P.reset()
        p.trunk_pose(P, B, Vector((0, 0, hz)), lean, neck=neck, head=head)
        sy = shoulders(P).y
        P.reset()
        p.trunk_pose(P, B, Vector((0, -sy, hz)), lean, neck=neck, head=head)

    def lows():
        pts, cats, kinds = points(c)
        on = (cats == "trunk") & np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        up, gl = on & (pts[:, 1] > hy + 0.28), on & (pts[:, 1] < hy + 0.10)
        hd = (cats == "head") & (kinds == "body")
        return float(pts[up, 2].min()), float(pts[gl, 2].min()), float(pts[on, 2].min()), float(pts[hd, 2].min())

    def legs():
        # Knees straight up from the line of hip and ankle: lying down, the standing solver's forward is the ceiling.
        for side, sx in (("l", 1), ("r", -1)):
            if single and side == "l":
                continue
            ank = Vector((sx * fx[side], st["ay"], c.ank_z))
            p.leg_ik(P, side, ank, Vector((0, 0, 1)))
            p.place_foot(P, B, side, ank, toe_out)
        if single:
            along = P.head("calf_r") - P.head("thigh_r")
            along.x = 0.0
            along.normalize()
            knee = P.head("thigh_l") + along * B.thigh
            P.aim("thigh_l", knee)
            P.aim("calf_l", knee + along * B.shank)

    def rest(lean, flat, rounds=3):
        """The hip height that keeps the lowest point of the trunk in the mat's surface at this trunk angle, and the
        neck bend that keeps the back of the head on it (each moves the other a little). Lying flat, the head takes
        its share of the bend; from there the head keeps the angle to the floor it had lying flat, so it rests on the
        same patch of hair throughout. Returns (hip height, neck, head)."""
        hz, neck = 0.3, 0.0
        nose = (lambda n: None) if flat else (lambda n: st["nose"] - lean - n)
        for _ in range(rounds):
            trunk(lean, neck, hz, nose(neck))
            legs()
            hz -= lows()[2] + IN

            def nod(n):
                trunk(lean, n, hz, nose(n))
                return (P.matrix("head") @ occiput).z - 0.004

            TOP_N = 75.0 if c.figure else 50.0
            neck = p.bisect(nod, -30.0, TOP_N, iters=12) if nod(-30.0) * nod(TOP_N) < 0 else \
                min((abs(nod(n)), n) for n in range(-30, int(TOP_N) + 1, 5))[1]
        if flat:
            st["nose"] = lean + neck * 1.3
        return hz, neck, neck * 0.3 if flat else nose(neck)

    # Flat: upper back and hips both on the mat.
    def tilt(lean):
        trunk(lean, 0.0, 0.3)
        legs()
        zu, zg, _, _ = lows()
        return zu - zg

    def line(lean):
        lying(lean)
        hip = P.head("thigh_l")
        run = math.sqrt(max(B.thigh ** 2 - (kz - hip.z) ** 2 - (fx["r"] - hip.x) ** 2, 0.01))
        st["ay"] = hip.y - run + B.shank * math.sin(D(SHIN))
        legs()
        worst = -99.0
        for sd in "lr":
            hip, knee, sh = P.head(f"thigh_{sd}"), P.head(f"calf_{sd}"), P.head(f"upperarm_{sd}")
            worst = max(worst, R2D(math.atan2(knee.z - hip.z, hip.y - knee.y)) - R2D(math.atan2(hip.z - sh.z, sh.y - hip.y)))
        return worst - 2.0

    # The feet are placed from the top position and the body's rest on the mat is found with the legs bent, so the two
    # are solved in turn. Top: shoulders, hips and knees in one line (the hips 2 degrees short of it).
    trunk(-88.0, 0.0, 0.1)
    st["ay"] = P.head("thigh_l").y - B.thigh * 0.75
    for rnd in range(3):
        FLAT = p.bisect(tilt, -100.0, -78.0, iters=10)
        grid = [FLAT - 4.0 * i for i in range(12)]
        tab = [rest(lean, i == 0) for i, lean in enumerate(grid)]
        xs, tab_h, tab_n, tab_d = [-g for g in grid], [t[0] for t in tab], [t[1] for t in tab], [t[2] for t in tab]

        def lying(lean):
            trunk(lean, float(np.interp(-lean, xs, tab_n)), float(np.interp(-lean, xs, tab_h)), float(np.interp(-lean, xs, tab_d)))

        ay = st["ay"]
        TOP = p.bisect(line, grid[-1], FLAT, iters=16)
        line(TOP)
        if abs(st["ay"] - ay) < 0.004:
            break

    # Hands flat on the mat beside the hips, where the arms reach with the elbows a little bent; they stay there.
    lying(FLAT)
    legs()
    pts, cats, kinds = points(c)
    sh = {sd: P.head(f"upperarm_{sd}") for sd in "lr"}
    d = straight_reach(c, 150.0)
    wz = {sd: c.palm[sd][2] - 0.001 for sd in "lr"}
    wrist = {}

    st["lift"] = 8.0  # the elbows point out to the sides and this far up, so the arms lie on the mat, not in it

    def arms():
        a = D(st["lift"])
        for side, sx in (("l", 1), ("r", -1)):
            p.arm_ik(P, side, wrist[side], Vector((sx * math.cos(a), 0, math.sin(a))))
            flat_hand(c, side, yaw_out=0.0)

    for rnd in range(2):
        for side, sx in (("l", 1), ("r", -1)):
            wy = sh[side].y - d * 0.97
            near = np.isin(cats, ["trunk", "leg"]) & (np.abs(pts[:, 1] - (wy - 0.08)) < 0.12) & (pts[:, 2] < 0.12)
            wx = max(abs(sh[side].x), float(np.abs(pts[near, 0]).max()) + ((0.22 if c.female else 0.32) if single and c.figure else 0.065))
            dx, dz = wx - abs(sh[side].x), sh[side].z - wz[side]
            wrist[side] = Vector((sx * wx, sh[side].y - math.sqrt(d * d - dx * dx - dz * dz), wz[side]))
        lying(FLAT)
        legs()
        arms()
        hp, hc, _ = points(c)
        for side, sx in (("l", 1), ("r", -1)):
            wz[side] -= float(hp[(hc == "hand") & (hp[:, 0] * sx > 0), 2].min()) + 0.002

    # Hair under the head is pressed flat on the mat: where it lies lying flat, then what is still under at the top.
    lying(FLAT)
    flat = flatten_onto(c, 0.002)
    lying(TOP)
    flat += flatten_onto(c, 0.002)
    lying(FLAT)
    allp, allc, _ = eval_points(c)
    make_mat(st["ay"] - (0.85 if walk else 0.30), float(allp[allc == "head", 1].max()) + 0.12, 0.66)

    def body(u):
        lying(lerp(FLAT, TOP, u))
        legs()
        arms()

    for lift in (8.0, 16.0, 24.0, 32.0, 40.0, 50.0, 60.0, 70.0):
        st["lift"], low = lift, 1.0
        for u in (0.0, 0.5, 1.0):
            body(u)
            ap, ac, _ = points(c)
            low = min(low, float(ap[np.isin(ac, ["upperarm", "forearm"]), 2].min()))
        if low >= -0.003:
            break
    print("BRIDGE elbows %.0f degrees up, arms' lowest point %.1f cm" % (st["lift"], low * 100))
    body(0.0)
    k0 = 180.0 - p.angle3(P.head("thigh_l"), P.head("calf_l"), P.head("foot_l"))
    body(1.0)
    print("BRIDGE flat %.1f top %.1f (%.0f degrees up), hips %.3f to %.3f, neck %.0f to %.0f, knees %.0f to %.0f, hair "
          "flattened at %d points" % (FLAT, TOP, FLAT - TOP, float(np.interp(-FLAT, xs, tab_h)), float(np.interp(-TOP, xs, tab_h)),
                                      float(np.interp(-FLAT, xs, tab_n)), float(np.interp(-TOP, xs, tab_n)), k0,
                                      180.0 - p.angle3(P.head("thigh_l"), P.head("calf_l"), P.head("foot_l")), flat))

    if walk:
        return walkout(c, lying, legs, arms, st, FLAT, TOP, fx, toe_out, slide=(walk == "slide"))

    def pose(u, f=None):
        body(u)
        return {"hands": 1.0}

    def extra(info, pts, cats, kinds):
        on = (cats == "trunk") & np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        hd = (cats == "head") & (pts[:, 1] > (B.rig.matrix_world @ B.rig.pose.bones["head"].head).y)
        return {"back_floor_cm": float(pts[on & (pts[:, 1] > hy + 0.28), 2].min()) * 100,
                "hips_floor_cm": float(pts[on & (pts[:, 1] < hy + 0.10), 2].min()) * 100,
                "head_floor_cm": float(pts[hd, 2].min()) * 100}

    return pose, extra, 0.014


def walkout(c, lying, legs, arms, st, FLAT, TOP, fx, toe_out, slide=False):
    """Hamstring walkout (Sweat, Catalyst Athletics, Runna), from the glute bridge at its top: the heels walk away
    one at a time, three steps each, while the hips stay as high as the legs allow, until the knees are nearly
    straight; then they walk back in. The feet pivot on their heels, toes coming up, as the shins tip towards the
    floor.
    slide: the sliding leg curl (NISMAT, Stylist). The heels rest on sliders; from the bridge both slide away
    together, smoothly, until the legs are almost straight (Stylist), and curl back in, the hips held up (NISMAT)."""
    P, B = c.P, c.B
    # Two steps each way (was three), so the middle frame shows one heel a whole step (about 15 cm) beyond the other
    # (third-pass review, 22 December 2026, page 17: the heels overlapped in projection).
    KOUT, STEPS, LIFT = 26.0, 2, 0.035   # KOUT was 28, before the damped foot pitch below
    HZ = 0.001                        # the heel corner on the mat
    SLIDER_R, SLIDER_T = (0.10, 0.022) if slide else (0.09, 0.012)   # slide: thicker, to be seen (coach review, 21 December 2026, page 57)
    if slide:
        # Almost straight: knee_bend is measured to where the ankle was asked to go, and the leg falls about 12
        # degrees straighter than that as it reaches. The heel corner a little into the slider's top: the foot's
        # skin under it is lower than the corner.
        KOUT, LIFT, HZ = 22.0, 0.0, SLIDER_T - 0.008   # was 26, before the damped foot pitch below
    rest_foot = {s: P.rest[f"foot_{s}"].to_3x3() for s in "lr"}

    def foot_r(s, pitch):
        sx = 1 if s == "l" else -1
        return p.rot_z(sx * toe_out) @ p.rot_x(pitch) @ rest_foot[s]

    def heel_of(s):
        return P.matrix(f"foot_{s}") @ Vector(c.heel_local[s])

    def shin_elev(s):
        kn, an = P.head(f"calf_{s}"), P.head(f"foot_{s}")
        return math.degrees(math.atan2(kn.z - an.z, kn.y - an.y))

    # Where the heels are in the bridge, and how steep the shins are.
    lying(TOP)
    legs()
    heel_in = {s: heel_of(s) for s in "lr"}
    elev_in = {s: shin_elev(s) for s in "lr"}

    def feet(hy, lift):
        for s in "lr":
            heel = Vector((heel_in[s].x, hy[s], HZ + st.get("hz_fix", 0.0) + lift[s]))
            pitch = 0.0
            # Damped (each pass moves halfway to the new pitch), 10 passes: with 4 plain passes the toe stepped 4, 9,
            # 4 mm on alternate frames as the shin tipped (a joint jump in the man's walkout, 22 December 2026); more
            # plain passes flipped between two pitches.
            for k in range(10):
                R = foot_r(s, pitch)
                an = heel - R @ Vector(c.heel_local[s])
                p.leg_ik(P, s, an, Vector((0, 0, 1)))
                P.set(f"foot_{s}", R, head=an)
                new = -(6.0 if slide and c.figure else 0.0) - max(0.0, elev_in[s] - shin_elev(s))     # a figure rests on the heels, toes clear of the mat
                pitch = new if k == 0 else 0.5 * (pitch + new)
            R = foot_r(s, pitch)
            an = heel - R @ Vector(c.heel_local[s])
            p.leg_ik(P, s, an, Vector((0, 0, 1)))
            P.set(f"foot_{s}", R, head=an)

    L1 = {s: (P.rest[f"calf_{s}"].translation - P.rest[f"thigh_{s}"].translation).length for s in "lr"}
    L2 = {s: (P.rest[f"foot_{s}"].translation - P.rest[f"calf_{s}"].translation).length for s in "lr"}

    def knee_bend(s):
        """From the hip to the ankle it was asked to reach: negative where the leg cannot reach it."""
        d = (P.head(f"foot_{s}") - P.head(f"thigh_{s}")).length
        a, b = L1[s], L2[s]
        if d >= a + b:
            return -100.0 * (d - a - b)
        return 180.0 - math.degrees(math.acos(max(-1.0, min(1.0, (a * a + b * b - d * d) / (2 * a * b)))))

    def pose_at(lean, hy, lift):
        lying(lean)
        feet(hy, lift)
        arms()

    # The hips as high as leaves both knees bent at least KOUT, never above the bridge.
    def lean_for(h):
        def ok(lean):
            pose_at(lean, {"l": h, "r": h}, {"l": 0.0, "r": 0.0})
            return min(knee_bend("l"), knee_bend("r")) - KOUT
        if ok(TOP) >= 0:
            return TOP
        return p.bisect(ok, TOP, FLAT, iters=14) if ok(FLAT) > 0 else FLAT

    # The far point: the hips halfway back down, the knees at KOUT.
    # slide: 0.4, the pelvis clearly off the floor with the legs out (coach review, 21 December 2026, page 57: the start
    # read as lying flat). The trunk at the far point is advisory now. Was 0.6.
    # Walkout: the hips sink only 30% of the way from the bridge to flat at the far point (was 50%), a shorter
    # walk with the pelvis clearly off the mat (third-pass review, page 17: "shorten extension so both pelvises
    # clearly above floor").
    LEAN_OUT = lerp(TOP, FLAT, 0.4 if slide else float(os.environ.get("WALK_SINK", "0.3")))

    def reach(h):
        pose_at(LEAN_OUT, {"l": h, "r": h}, {"l": 0.0, "r": 0.0})
        return knee_bend("l") - KOUT
    y_in = (heel_in["l"].y + heel_in["r"].y) / 2
    h_out = p.bisect(reach, y_in, y_in - 1.2, iters=16)
    grid = list(np.linspace(y_in, h_out, 9))
    leans = [lean_for(h) for h in grid]

    def lean_at(h):
        return float(np.interp(-h, [-g for g in grid], leans))

    # Six moves on the way out, left heel first; the walk back plays them in reverse.
    def place(u):
        if slide:
            k = smoothstep(u, 0.0, 1.0)
            return {s: lerp(heel_in[s].y, h_out, k) for s in "lr"}, {"l": 0.0, "r": 0.0}
        n = 2 * STEPS
        x = min(max(u, 0.0), 1.0) * n
        i = min(int(x), n - 1)
        f = x - i
        hy, lift = {}, {"l": 0.0, "r": 0.0}
        for s, k in (("l", 0), ("r", 1)):
            before = sum(1 for j in range(i) if j % 2 == k)
            moving = (i % 2 == k)
            pos = before + (smoothstep(f, 0.0, 1.0) if moving else 0.0)
            hy[s] = lerp(heel_in[s].y, h_out, pos / STEPS)
            if moving:
                lift[s] = LIFT * math.sin(math.pi * f) ** 2
        return hy, lift

    def body(u):
        if "hz_at" in st:
            st["hz_fix"] = float(np.interp(u, *st["hz_at"]))
        hy, lift = place(u)
        pose_at(lean_at(min(hy.values())), hy, lift)

    if slide:
        # A slider disc under each heel, centred a little in front of the heel's back edge.
        for s in "lr":
            c.props[f"slider_{s}"] = cyl(f"slider_{s}", SLIDER_R, SLIDER_T, (0, 0, 0), "Z", "plate", verts=40)

    def heel_low(s):
        """Where this heel rests: the mean of the back quarter of the shoe, weighted to its lowest few millimetres (the
        single lowest point hops between vertices as the foot tips)."""
        pts, cats, kinds = points(c)
        sx = 1 if s == "l" else -1
        ft = pts[(cats == "foot") & (kinds != "eyes") & (pts[:, 0] * sx > 0)]
        # Along the foot, heel to toe, the way tools/contact.py finds the heel.
        ax = P.head(f"ball_{s}") - heel_of(s)
        ax = np.array([ax.x, ax.y])
        ax /= np.linalg.norm(ax)
        t = ft[:, :2] @ ax
        back = ft[t <= t.min() + 0.25 * (t.max() - t.min())]
        w = np.exp(-(back[:, 2] - back[:, 2].min()) / 0.0007)
        return (back * w[:, None]).sum(0) / w.sum()

    def sliders():
        # Centred under the heel's own contact patch in every frame (22 December 2026 review, page 21: "place both
        # discs directly under heels in every phase and move them with heels"). A fixed offset from the shoe's back
        # corner left the disc 1 to 6 cm off as the foot rolled.
        out = {}
        for s in "lr":
            q = heel_low(s)
            out[f"slider_{s}"] = Matrix.Translation((float(q[0]), float(q[1]), SLIDER_T / 2))
        return out

    if slide:
        # The foot's skin under the heel corner rises and falls a few millimetres as the foot tips: hold it 2 mm over
        # the slider's top all the way along the slide, for this body (one height for the whole slide left it 0.6 cm
        # inside at one end and 1.0 cm over at the other).
        us, fix = list(np.linspace(0.0, 1.0, 9)), []
        for u in us:
            st["hz_fix"] = 0.0
            for _ in range(2):
                body(u)
                pts, cats, kinds = points(c)
                gap = []
                for s, sx in (("l", 1), ("r", -1)):
                    m = sliders()[f"slider_{s}"]
                    ft = pts[(cats == "foot") & (kinds != "eyes") & (pts[:, 0] * sx > 0)]
                    over = ft[np.hypot(ft[:, 0] - m.translation.x, ft[:, 1] - m.translation.y) < SLIDER_R]
                    gap.append(float(over[:, 2].min()) - SLIDER_T)
                st["hz_fix"] += 0.002 - sum(gap) / 2
            fix.append(st["hz_fix"])
        st["hz_at"] = (us, fix)
        print("SLIDE heel height moved %.1f to %.1f cm along the slide" % (min(fix) * 100, max(fix) * 100))

    body(1.0)
    print("WALKOUT heels %.2f m out, hips %.1f to %.1f degrees (flat %.1f), knees %.0f, %.0f at the far point" % (
        y_in - h_out, TOP, lean_at(h_out), FLAT, knee_bend("l"), knee_bend("r")))

    def pose(u, f=None):
        body(u)
        return {"hands": 1.0, "props": sliders()} if slide else {"hands": 1.0}

    def extra(info, pts, cats, kinds):
        on = (cats == "trunk") & np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        hd = (cats == "head") & (pts[:, 1] > (B.rig.matrix_world @ B.rig.pose.bones["head"].head).y)
        pb, mw = B.rig.pose.bones, B.rig.matrix_world
        if slide:
            # Each heel's lowest point to its slider's top, and its distance in from the slider's edge.
            out = {}
            gaps, edge = [], []
            for s, sx in (("l", 1), ("r", -1)):
                m = info["props"][f"slider_{s}"]
                ft = pts[(cats == "foot") & (kinds != "eyes") & (pts[:, 0] * sx > 0)]
                d = np.hypot(ft[:, 0] - m.translation.x, ft[:, 1] - m.translation.y)
                over = ft[d < SLIDER_R]
                gaps.append(float(over[:, 2].min()) - SLIDER_T if len(over) else 0.99)
                hl = mw @ (pb[f"foot_{s}"].matrix @ c.heel_local[s])
                edge.append(SLIDER_R - math.hypot(hl.x - m.translation.x, hl.y - m.translation.y))
            out.update({"heel_slider_cm": min(gaps) * 100, "heel_slider_max_cm": max(gaps) * 100,
                        "heel_in_slider_cm": min(edge) * 100})
        heels = [float((mw @ (pb[f"foot_{s}"].matrix @ c.heel_local[s])).z) * 100 for s in "lr"]
        res = {"back_floor_cm": float(pts[on & (pts[:, 1] > hy + 0.28), 2].min()) * 100,
               "hips_floor_cm": float(pts[on & (pts[:, 1] < hy + 0.10), 2].min()) * 100,
               "head_floor_cm": float(pts[hd, 2].min()) * 100,
               "heel_low_cm": min(heels), "heel_high_cm": max(heels),
               "feet_floor_cm": float(pts[(cats == "foot") & (kinds != "eyes"), 2].min()) * 100}
        if slide:
            res.update(out)
        return res

    return pose, extra, 0.014


def make_hamstring_walkout(c):
    return make_glute_bridge(c, walk=True)


def make_sliding_leg_curl(c):
    return make_glute_bridge(c, walk="slide")


def make_dead_bug(c):
    """Dead bug (NASM): lying on the back, arms straight up, hips and knees at right angles. One arm reaches overhead
    while the opposite leg straightens, both stopping just short of the floor, then both come back; then the other
    pair. u from 0 to 1 is the right arm with the left leg, 0 to -1 the left arm with the right leg."""
    P, B = c.P, c.B
    IN, HOVER, KNEE_OUT = 0.005, 0.06, 10.0
    occiput = P.rest["head"].inverted() @ (P.rest["head"].translation + Vector((0, 0.0633, 0.0444)) * B.height)
    if c.figure:
        occiput = figure_occiput(c)
    d = straight_reach(c, 172.0)
    st = {"leg": {"l": 20.0, "r": 20.0}, "arm": {"l": 20.0, "r": 20.0}, "lie": (-88.0, 0.0, 0.3)}

    def trunk(lean, neck, hz):
        """Lying back, the shoulder joints over y = 0 with the arms up. Once solved the hips are pinned where that put
        them: the shoulder joints travel as an arm reaches overhead, and the trunk must not follow them."""
        if st.get("y0") is None:
            P.reset()
            p.trunk_pose(P, B, Vector((0, 0, hz)), lean, neck=neck, head=neck * 0.3)
            st["y"] = -shoulders(P).y
        P.reset()
        p.trunk_pose(P, B, Vector((0, st["y"] if st.get("y0") is None else st["y0"], hz)), lean, neck=neck, head=neck * 0.3)

    def limbs(u):
        # Legs: the thigh this far above the floor (towards the feet) and the knee this far bent. Upright thigh and a
        # right angle at the knee is the table-top; the knee is above the line from hip to ankle (the ceiling).
        for side, ext in (("l", max(u, 0.0)), ("r", max(-u, 0.0))):
            hip = P.head(f"thigh_{side}")
            th, k = D(lerp(90.0, st["leg"][side], ext)), D(lerp(90.0, KNEE_OUT, ext))
            ank = hip + B.thigh * Vector((0, -math.cos(th), math.sin(th))) + \
                B.shank * Vector((0, -math.cos(th - k), math.sin(th - k)))
            p.leg_ik(P, side, ank, Vector((0, 0, 1)))
        # Arms: straight, this far above the floor towards the head. Upright is over the shoulder.
        for side, sx, ext in (("r", -1, max(u, 0.0)), ("l", 1, max(-u, 0.0))):
            sh = P.head(f"upperarm_{side}")
            a = D(lerp(90.0, st["arm"][side], ext))
            p.arm_ik(P, side, sh + d * Vector((0, math.cos(a), math.sin(a))), Vector((sx, -0.5, 0.3)))
            curl_fingers(P, side)

    def body(u):
        trunk(*st["lie"])
        limbs(u)

    def lows():
        pts, cats, kinds = points(c)
        on = (cats == "trunk") & np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        under = np.isin(cats, ["trunk", "leg"]) & np.isin(kinds, ["body", "top", "shorts"])
        return (float(pts[on & (pts[:, 1] > hy + 0.28), 2].min()), float(pts[on & (pts[:, 1] < hy + 0.10), 2].min()),
                float(pts[under, 2].min()))

    # Flat: upper back and hips both on the mat.
    def tilt(lean):
        st["lie"] = (lean, 0.0, 0.3)
        body(0.0)
        zu, zg, _ = lows()
        return zu - zg

    def low_of(side, names, u):
        def f(deg):
            st["leg" if "foot" in names else "arm"][side] = deg
            body(u)
            pts, cats, _ = points(c)
            sx = 1 if side == "l" else -1
            return float(pts[np.isin(cats, names) & (pts[:, 0] * sx > 0), 2].min()) - HOVER
        return f

    lean = p.bisect(tilt, -100.0, -78.0, iters=10)
    hz, neck = 0.3, 0.0
    for _ in range(3):
        # The hips as high as keeps the lowest point of the trunk and thighs 5 mm into the mat at the worst moment: a
        # leg that straightens takes the flesh under the hip down with it.
        low = 9.0
        for u in (0.0, 0.4, 0.7, 1.0, -0.4, -0.7, -1.0):
            st["lie"] = (lean, neck, hz)
            settle(c, lambda: body(u))
            low = min(low, lows()[2])
        hz -= low + IN

        # The upper back on the mat too.
        def upper(ln):
            st["lie"] = (ln, neck, hz)
            body(0.0)
            return lows()[0] + IN

        lean = p.bisect(upper, lean - 5.0, lean + 5.0, iters=10) if upper(lean - 5.0) * upper(lean + 5.0) < 0 else lean

        # The back of the head just above the floor (the hair under it is pressed flat afterwards).
        def nod(n):
            trunk(lean, n, hz)
            return (P.matrix("head") @ occiput).z - 0.004

        neck = p.bisect(nod, -30.0, 50.0, iters=12) if nod(-30.0) * nod(50.0) < 0 else \
            min((abs(nod(n)), n) for n in range(-30, 51, 5))[1]
        st["lie"] = (lean, neck, hz)
        # Full reach: the lowest point of the foot, and of the hand and forearm, 6 cm off the floor. (The thigh and
        # the upper arm lie near the floor at the hip and the shoulder whatever the limb does, so they are not
        # measured.)
        for side, u in (("l", 1.0), ("r", -1.0)):
            st["leg"][side] = p.bisect(low_of(side, ["foot"], u), 0.0, 45.0, iters=12)
        for side, u in (("r", 1.0), ("l", -1.0)):
            st["arm"][side] = p.bisect(low_of(side, ["hand", "forearm"], u), -5.0, 45.0, iters=12)
    FLAT = lean
    body(0.0)
    st["y0"] = st["y"]
    body(0.0)
    flat = flatten_onto(c, 0.002)
    allp, allc, _ = eval_points(c)
    make_mat(-1.45 * B.height / 1.8, float(allp[allc == "head", 1].max()) + 0.15, 0.66)
    print("DEADBUG flat %.1f, hips %.3f, neck %.0f; legs reach to %.0f and %.0f degrees above the floor, arms to %.0f "
          "and %.0f; hair flattened at %d points" % (FLAT, hz, neck, st["leg"]["l"], st["leg"]["r"], st["arm"]["l"],
                                                      st["arm"]["r"], flat))

    def pose(u, f=None):
        body(u)
        return {"hands": 1.0}

    def extra(info, pts, cats, kinds):
        on = (cats == "trunk") & np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        hd = (cats == "head") & (pts[:, 1] > (B.rig.matrix_world @ B.rig.pose.bones["head"].head).y)
        arm = np.isin(cats, ["hand", "forearm"])
        out = {"back_floor_cm": float(pts[on & (pts[:, 1] > hy + 0.28), 2].min()) * 100,
               "hips_floor_cm": float(pts[on & (pts[:, 1] < hy + 0.10), 2].min()) * 100,
               "head_floor_cm": float(pts[hd, 2].min()) * 100}
        for side, sx in (("l", 1), ("r", -1)):
            mine = pts[:, 0] * sx > 0
            out[f"arm_floor_{side}_cm"] = float(pts[arm & mine, 2].min()) * 100
            out[f"leg_floor_{side}_cm"] = float(pts[(cats == "foot") & mine, 2].min()) * 100
        return out

    return pose, extra, 0.014


def make_single_leg_bridge(c):
    return make_glute_bridge(c, single=True)


def dip_belt(c, zc, half_h=0.028, gap=0.004, thick=0.010, n=14):
    """A weight belt round the waist: n flat plates on the outline of the body at height zc above the hip joints,
    each just off the skin, moving with the pelvis. Returns {prop name: matrix in the pelvis bone's frame} and the
    belt's front points (world, as posed now) for the chains."""
    P = c.P
    hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
    pel = P.matrix("pelvis").to_3x3() @ P.rest["pelvis"].to_3x3().inverted()   # how the pelvis has turned from rest
    pts, cats, kinds = points(c)
    q = (pts[(cats == "trunk") & (kinds != "eyes")] - np.array(hc)) @ np.array(pel)
    q = q[np.abs(q[:, 2] - zc) < half_h + 0.012]
    mid = np.array([0.0, (q[:, 1].min() + q[:, 1].max()) / 2])
    if c.figure:      # a figure's belt follows the waist: finer plates, on the skin itself and not on the hull round it
        return snug_belt(c, q[:, :2] - mid, mid, hc, pel, zc)
    ang_ = [2 * math.pi * (k + 0.5) / n for k in range(n)]
    nrm = [np.array([math.sin(a), -math.cos(a)]) for a in ang_]          # 0 points to the front
    sup = [float(((q[:, :2] - mid) @ v).max()) + gap + thick / 2 for v in nrm]

    def corner(i, j):
        return np.linalg.solve(np.array([nrm[i], nrm[j]]), np.array([sup[i], sup[j]])) + mid
    local, front = {}, {}
    inv = P.matrix("pelvis").inverted()
    for k in range(n):
        a, b = corner(k - 1, k), corner(k, (k + 1) % n)
        m2, L = (a + b) / 2, float(np.linalg.norm(b - a))
        o = box(f"belt_{k}", (1, 1, 1), (0, 0, 0), "pad")
        c.props[f"belt_{k}"] = o
        R = Matrix(((math.cos(ang_[k]), -math.sin(ang_[k]), 0), (math.sin(ang_[k]), math.cos(ang_[k]), 0), (0, 0, 1)))
        # local x along the belt, y through it
        w = Matrix.Translation(hc + pel @ Vector((float(m2[0]), float(m2[1]), zc))) @ (pel @ R).to_4x4() \
            @ Matrix.Diagonal((L + 0.003, thick, 2 * half_h, 1))
        local[f"belt_{k}"] = inv @ w
        front[k] = inv @ (hc + pel @ Vector((float(m2[0] + nrm[k][0] * thick), float(m2[1] + nrm[k][1] * thick), zc - half_h)))
    return local, {"l": front[1], "r": front[n - 2]}


def make_weighted_pull_up(c):
    """Weighted pull-up (NASM, BarBend): overhand grip a little wider than the shoulders, a plate hanging on two chains
    from a belt round the waist, straight hang to the chin just above the bar, no kip and no swing of the load."""
    return make_chin_up(c, weighted=True)


def make_chin_up(c, neutral=False, weighted=False):
    """Chin-up: the pilot's pull-up (its bar, hang, rise, drift behind the bar and legs) with an underhand grip at
    shoulder width, palms facing the lifter, and the elbows coming down in front of the body.
    weighted: the overhand pull-up with a belt and plate.
    neutral: the neutral-grip pull-up. The same pull on two handles that run fore and aft from a beam in front of the
    lifter, palms facing each other: the chin-up's hold turned a quarter turn about each hand's own line."""
    P, B = c.P, c.B
    r = p.PullUpBar.r
    bar_z = B.shoulder.z + B.upper + B.fore + p.GRIP_ALONG + HANG_CLEAR
    BEAM_Y, BEAM_UP = -0.34, 0.36 if c.figure else 0.15  # the beam: in front of the lifter and above the handles, which hang from it
    if neutral:
        box("beam", (1.43, 0.06, 0.06), (0, BEAM_Y, bar_z + BEAM_UP), "frame")
        for sx in (1, -1):
            box(f"upright{sx}", (0.07, 0.07, bar_z + BEAM_UP + 0.03), (sx * 0.68, BEAM_Y, (bar_z + BEAM_UP + 0.03) / 2), "frame")
            box(f"foot{sx}", (0.09, 1.1, 0.03), (sx * 0.68, BEAM_Y + 0.25, 0.015), "frame")
    else:
        p.make_pullup_rig(bar_z)
    # weighted: 1.55 times the shoulder joints (the pilot's 1.32 folded the elbow to 18 at the top: 21 December review,
    # page 29, about 25 to 90).
    grip_x = B.shoulder.x * 1.55 if weighted else B.shoulder.x + (p.grip_out(r) if neutral else 0.0)
    st = {}
    hd = Vector((0, -0.05 if weighted else 0.05, 1)).normalized()  # the hand's line: up, tipped a little over the bar
    face = Vector((0, -1 if weighted else 1, 0))      # the palm faces back, towards the lifter (weighted: away)
    pn = (face - hd * face.dot(hd)).normalized()
    # Chin just over the bar; on the handles just above them (the neutral-grip spec: elbow inside angle at least 35).
    chin_target = bar_z + r + ((0.015 if neutral else 0.03) if c.figure else 0.015 if neutral or weighted else 0.03)
    l1, l2 = B.upper, B.fore

    def body(rise, hc):
        P.reset()
        elev = 16 - 22 * rise  # clavicles: shrugged at the hang, pulled down at the top
        lean = -4 - (6 if c.figure else 8) * rise  # a slight lean back as the chest comes up
        # A figure looks ahead rather than up, so it is the body that brings the chin over the bar (review, 26 December 2026).
        p.trunk_pose(P, B, hc, lean, neck=(-10 if c.figure else -14) * rise, head=(0 if c.figure else -4) * rise)
        for side, sx in (("l", 1), ("r", -1)):
            cl = P.head(f"clavicle_{side}")
            P.aim(f"clavicle_{side}", cl + Vector((sx * math.cos(D(elev)), 0.01, math.sin(D(elev)))) * P.length[f"clavicle_{side}"])
        # Legs together, a little hip and knee bend, as the pull-up has them.
        hip, knee = lerp(8.0, 6.0 if c.figure else 13.0, rise), lerp(9.0, 13.0, rise)     # a figure hangs nearer plumb: no swing
        if weighted:    # the thighs near plumb so the plate hangs in front of them, the shins a little back
            hip, knee = lerp(2.0, 4.0, rise), lerp(12.0, 18.0, rise)
        for side in "lr":
            th = P.head(f"thigh_{side}")
            k = th + p.rot_x(lean - hip) @ Vector((0, 0, -1)) * B.thigh
            k.x = th.x * 0.8 if not (weighted and c.figure) else math.copysign(0.155, th.x)     # a figure's knees part, so the plate hangs between them
            P.aim(f"thigh_{side}", k)
            a = k + p.rot_x(lean - hip + knee) @ Vector((0, 0, -1)) * B.shank
            a.x = th.x * 0.7 if not (weighted and c.figure) else math.copysign(0.165, th.x)
            P.aim(f"calf_{side}", a)
            P.rotate(f"foot_{side}", p.rot_x(lerp(0.0, 9.0, rise)))

    def hands_line(rise):
        """The hand's line and palm. A figure's hand rolls back on the bar half way up, where the forearm leans most
        (32 degrees), so the wrist stays straight."""
        if not c.figure or weighted:
            return hd, pn
        if neutral:     # square on the handle
            h = Vector((0, 0, 1))
            return h, Vector((0, 1, 0))
        a = D(3.0 + 16.0 * math.exp(-((rise - 0.58) / 0.26) ** 2))
        h = Vector((0, math.sin(a), math.cos(a)))
        return h, (face - h * face.dot(h)).normalized()

    HOLD_R = r + (0.0025 if c.figure and neutral else 0.0)
    SW = (0.11 if c.female else 0.165) if c.figure and neutral else 0.0     # and the shoulders swing back a little more, so the forearms lean less
    BY = (0.081 if c.female else 0.108) if c.figure and not neutral else 0.087 if c.figure and not c.female else 0.055     # how far the shoulders pass behind the bar: his face clears it

    grips_ = held_fingers(c, HOLD_R) if c.figure and neutral else {}

    def pose(u, f=None):
        rise = u
        hl_, pl_ = hands_line(rise)
        at_ = Vector((0, 0, bar_z))
        body(rise, Vector((0, 0, 0)))
        sc = shoulders(P)
        sh = P.head("upperarm_l")
        w = at_ + Vector((grip_x, 0, 0)) - hl_ * p.GRIP_ALONG - pl_ * p.grip_out(HOLD_R)
        chin_rel = ((P.matrix("head") @ B.chin_local) - sh).z
        top_z = chin_target - chin_rel  # shoulder height with the chin over the bar

        def shoulder_z(drift):
            d_top = (w - Vector((sh.x, drift, top_z))).length
            cs = (l1 * l1 + l2 * l2 - d_top * d_top) / (2 * l1 * l2)
            inner_top = math.degrees(math.acos(max(-1, min(1, cs))))
            inner = p.HANG_ELBOW + (inner_top - p.HANG_ELBOW) * rise
            d = math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(D(inner)))
            return w.z - math.sqrt(max(d * d - (w.x - sh.x) ** 2 - (w.y - drift) ** 2, 0))

        # Shoulders drift behind the bar as they rise, and further while the chin passes it, so the face clears.
        drift = 0.075 * rise
        for _ in range(3):
            v = shoulder_z(drift) + chin_rel - (bar_z + r)
            drift = SW * math.exp(-((rise - 0.55) / 0.25) ** 2) + 0.075 * rise + BY * math.exp(-((v + 0.08) ** 2) / (2 * 0.06 ** 2))
        body(rise, Vector((0, drift, shoulder_z(drift) + (sc.z - sh.z))) - sc)
        palm = 0.0
        for side, sx in (("l", 1), ("r", -1)):
            g = at_ + Vector((sx * grip_x, 0, 0))
            if neutral and c.figure:      # the hold every other handle has, on a handle that stays level and still
                g = Vector((sx * B.shoulder.x, -p.grip_out(HOLD_R), bar_z))
                hold_handle(c, side, sx, g, (0, 1, 0), Vector((sx * 0.30, -1, -0.3)), HOLD_R, grips_[side])
                st[side] = g
                palm = max(palm, math.degrees(P.matrix(f"hand_{side}").to_3x3().col[2].angle(Vector((-sx, 0, 0)))))
                continue
            # Elbows a little further in front (0.18 out, was 0.25): with the longer arms they flared 8.4 to 8.9 cm.
            p.hand_on_bar(P, side, g, palm_hint=tuple(face), elbow_pole=(sx * 1, -0.35, -0.4) if weighted
                          else (sx * (0.30 if c.figure and neutral else 0.18), -1, -0.3), bar_r=HOLD_R, hand_dir=tuple(hl_))
            # The side of the hand that is on the bar (the hand bone's z, which every bar grip is posed with). The
            # plane of the knuckles is no use on a closed hand: on these hands it sits 37 to 44 degrees round from it.
            n = P.matrix(f"hand_{side}").to_3x3().col[2]
            if neutral:
                wr = P.head(f"hand_{side}")
                axis = P.matrix(f"hand_{side}").to_3x3().col[1]
                turn = Matrix.Translation(wr) @ Matrix.Rotation(sx * math.pi / 2, 4, axis) @ Matrix.Translation(-wr)
                if (turn.to_3x3() @ n).x * sx > 0:  # the palm must face the middle
                    turn = Matrix.Translation(wr) @ Matrix.Rotation(-sx * math.pi / 2, 4, axis) @ Matrix.Translation(-wr)
                P.pose[f"hand_{side}"] = turn @ P.matrix(f"hand_{side}")
                for nm in list(P.pose):
                    if nm.endswith(f"_{side}") and nm.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                        P.pose[nm] = turn @ P.pose[nm]
                st[side] = turn @ g
                n = P.matrix(f"hand_{side}").to_3x3().col[2]
                palm = max(palm, math.degrees(n.angle(Vector((-sx, 0, 0)))))
            else:
                palm = max(palm, math.degrees(n.angle(face)))
        if neutral:
            return {"rise": rise, "palm_in_deg": palm, "handle_z": bar_z,
                    "handle_ratio": (st["l"].x - st["r"].x) / 2 / B.shoulder.x}
        out = {"bar": Vector((0, 0, bar_z)), "grip": [Vector((grip_x, 0, bar_z)), Vector((-grip_x, 0, bar_z))],
               "rise": rise, "palm_back_deg": palm}
        if weighted and "belt" in st:
            pm = P.matrix("pelvis")
            props = {n: pm @ m for n, m in st["belt"].items()}
            hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
            at = Vector((0, hc.y + float(np.interp(rise, *st["plate_y"])), hc.z - PLATE_DOWN))
            props["load_plate"] = Matrix.Translation(at) @ Matrix.Rotation(-TURN, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
            for s_, sx in (("l", 1), ("r", -1)):
                props[f"chain_{s_}"] = cable_matrix(pm @ st["front"][s_], at + Vector((sx * 0.012, 0, PLATE_R * 0.55)))
            out["props"] = props
        return out

    if weighted:
        PLATE_R, PLATE_T, PLATE_DOWN = (0.105, 0.035, 0.42) if c.figure else (0.11, 0.035, 0.27)
        TURN = 0.0
        settle(c, lambda: pose(0.0))
        belt, st["front"] = dip_belt(c, (0.055 if c.figure else 0.075) * B.height / 1.8)
        c.props["load_plate"] = cyl("load_plate", PLATE_R, PLATE_T, (0, 0, 0), "Y", "plate", verts=40)
        for s_ in "lr":
            c.props[f"chain_{s_}"] = tag(p.cylinder(f"chain_{s_}", 0.006, 1.0, (0, 0, 0), axis="Z", verts=10), "steel")
        # The plate hangs just in front of the thighs, wherever they are on the way up.
        us, ys = [0.0, 0.2, 0.4, 0.6, 0.8, 1.0], []
        for u in us:
            settle(c, lambda: pose(u))
            pts, cats, kinds = points(c)
            hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
            q = pts[np.isin(cats, ["leg", "trunk"]) & (np.abs(pts[:, 0]) < PLATE_R + 0.01)
                    & (np.abs(pts[:, 2] - (hc.z - PLATE_DOWN)) < PLATE_R + 0.01)]
            ys.append(float((q[:, 1] + q[:, 0] * math.tan(TURN)).min()) - PLATE_T / 2 / math.cos(TURN) - (0.008 if c.figure else 0.024) - hc.y)   # 0.006 left a chain 1.6 cm in his thigh at the top
        st["plate_y"] = (us, ys)
        st["belt"] = belt
        print("PULLUP grip %.2f m apart, plate %.1f to %.1f cm in front of the hips" % (2 * grip_x, -max(ys) * 100, -min(ys) * 100))
        return pose, None, r
    if not neutral:
        return pose, None, r
    pose(0.0)
    for side, sx in (("l", 1), ("r", -1)):
        h = st[side]
        # A handle 18 cm long, hung by its ends from an arm that runs back from the beam.
        cyl(f"handle{sx}", r, 0.18, (h.x, h.y, h.z), "Y", "steel")
        box(f"arm{sx}", (0.03, h.y + 0.105 - BEAM_Y, 0.03), (h.x, (h.y + 0.105 + BEAM_Y) / 2, h.z + BEAM_UP), "frame")
        for i, dy in enumerate((-0.09, 0.09)):
            box(f"hanger{sx}{i}", (0.03, 0.02, BEAM_UP), (h.x, h.y + dy, h.z + BEAM_UP / 2), "frame")
    hl, hr = st["l"].copy(), st["r"].copy()

    def extra(info, pts, cats, kinds):
        hd = cats == "hand"
        gaps = []
        for h in (hl, hr):
            sel = hd & (np.abs(pts[:, 0] - h.x) < 0.08) & (np.abs(pts[:, 1] - h.y) < 0.05)
            gaps.append(float((np.hypot(pts[sel, 0] - h.x, pts[sel, 2] - h.z) - r).min()))
        body = np.isin(cats, ["head", "trunk"])
        beam = float((np.hypot(pts[body, 1] - BEAM_Y, pts[body, 2] - (bar_z + BEAM_UP)) - 0.043).min())
        between = body & (pts[:, 2] > bar_z - r - 0.02) & (pts[:, 1] > BEAM_Y)
        side_gap = float((hl.x - 0.015 - np.abs(pts[between, 0])).min()) if between.any() else 0.99
        return {"hand_handle_cm": min(gaps) * 100, "beam_body_cm": beam * 100, "handle_head_cm": side_gap * 100,
                "feet_floor_cm": float(pts[cats == "foot", 2].min()) * 100}

    return pose, extra, r


def make_neutral_grip_pull_up(c):
    return make_chin_up(c, neutral=True)


def make_hanging_raise(c, straight=False):
    """Hanging knee raise, or with straight legs the hanging leg raise: a dead hang from the pull-up bar, overhand.
    The knees come up to hip height or a little above (or the straight legs to level) while the pelvis tucks under,
    then down slowly. Nothing swings: the body hangs so its centre of mass stays under the bar. As the legs come
    forward the hips go back, and the trunk follows most of the tilt of the arms, as a body hanging from its hands
    does: the shoulders stay open and end a little behind the bar."""
    P, B = c.P, c.B
    r = p.PullUpBar.r
    bar_z = B.shoulder.z + B.upper + B.fore + p.GRIP_ALONG + HANG_CLEAR
    p.make_pullup_rig(bar_z)
    grip_x = B.shoulder.x * 1.3
    hd = Vector(p.PULL_HAND_DIR).normalized()
    pn = (Vector((0, -1, 0)) - hd * -hd.y).normalized()
    w = Vector((grip_x, 0, bar_z)) - hd * p.GRIP_ALONG - pn * p.grip_out(r)
    l1, l2 = B.upper, B.fore
    d_arm = math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(D(p.HANG_ELBOW)))
    THIGH, KNEE, TILT = (88.0, 6.0, 10.0) if straight else (97.0, 100.0, 14.0)
    FOLLOW = 0.7  # how much of the arms' tilt the trunk takes up
    st = {"lean": 0.0}

    def body(u, hc):
        P.reset()
        tilt = TILT * u  # the pelvis tucks under and the lower back rounds by as much
        p.trunk_pose(P, B, hc, st["lean"], neck=-st["line"] * 0.6 if "line" in st else 0.0)
        for i in (1, 2, 3):
            P.rotate(f"spine_0{i}", p.rot_x(tilt / 3))
        elev = lerp(16.0, 8.0, u)  # shoulders shrugged at the dead hang, drawn down a little as the legs lift
        for side, sx in (("l", 1), ("r", -1)):
            cl = P.head(f"clavicle_{side}")
            P.aim(f"clavicle_{side}", cl + Vector((sx * math.cos(D(elev)), 0.01, math.sin(D(elev)))) * P.length[f"clavicle_{side}"])
        tw, kf = lerp(5.0, THIGH, u), lerp(6.0, KNEE, u)  # thigh from straight down, and the knee's bend
        for side in "lr":
            th = P.head(f"thigh_{side}")
            k = th + p.rot_x(-tw) @ Vector((0, 0, -1)) * B.thigh
            k.x = th.x * 0.9
            P.aim(f"thigh_{side}", k)
            a = k + p.rot_x(-tw + kf) @ Vector((0, 0, -1)) * B.shank
            a.x = th.x * 0.85
            P.aim(f"calf_{side}", a)

    def com_y():
        """Where the body's weight sits, front to back: a seven-part estimate (trunk half the mass, head 8%, arms 10%,
        each thigh 10%, each shin and foot 6%)."""
        hc, sc = (P.head("thigh_l") + P.head("thigh_r")) / 2, shoulders(P)
        y = 0.50 * (hc.y + sc.y) / 2 + 0.08 * P.head("head").y + 0.10 * sc.y / 2
        for s in "lr":
            h, k, a = P.head(f"thigh_{s}"), P.head(f"calf_{s}"), P.head(f"foot_{s}")
            y += 0.10 * (h.y + (k.y - h.y) * 0.43) + 0.06 * (k.y + a.y) / 2
        return y

    def hang(u, drift):
        body(u, Vector((0, 0, 0)))
        sc, sh = shoulders(P), P.head("upperarm_l")
        z = w.z - math.sqrt(max(d_arm * d_arm - (w.x - sh.x) ** 2 - (w.y - drift) ** 2, 0))
        body(u, Vector((0, drift, z + (sc.z - sh.z))) - sc)
        return com_y()

    def pose(u, f=None):
        st["lean"] = -TILT * u * 0.5
        for _ in range(5):
            drift = p.bisect(lambda dr: hang(u, dr), -0.15, 0.30, iters=14)
            hang(u, drift)
            sh = P.head("upperarm_l")
            arm = R2D(math.atan2(sh.y - w.y, w.z - sh.z))  # the arms' tilt: shoulders behind the hands
            st["line"] = p.lean_of(P)
            st["lean"] += FOLLOW * arm - st["line"]
        com = hang(u, drift)
        palm = 0.0
        for side, sx in (("l", 1), ("r", -1)):
            g = Vector((sx * grip_x, 0, bar_z))
            p.hand_on_bar(P, side, g, palm_hint=(0, -1, 0), elbow_pole=(sx * 1, -0.35, -0.4), bar_r=r, hand_dir=p.PULL_HAND_DIR)
            n = P.matrix(f"hand_{side}").to_3x3().col[2]
            palm = max(palm, math.degrees(n.angle(Vector((0, -1, 0)))))
        return {"bar": Vector((0, 0, bar_z)), "grip": [Vector((grip_x, 0, bar_z)), Vector((-grip_x, 0, bar_z))],
                "rise": u, "palm_fwd_deg": palm, "com_y_cm": com * 100, "shoulder_y_cm": shoulders(P).y * 100}

    pose(1.0)
    print("HANG%s top: shoulders %.1f cm behind the bar, knee %.1f cm above the hip, ankle %.1f cm above the hip" % (
        " straight" if straight else "", shoulders(P).y * 100, (P.head("calf_l").z - P.head("thigh_l").z) * 100,
        (P.head("foot_l").z - P.head("thigh_l").z) * 100))
    return pose, None, r


def make_hanging_knee_raise(c):
    return make_hanging_raise(c)


def make_hanging_leg_raise(c):
    return make_hanging_raise(c, straight=True)


def make_goblet_squat(c):
    return make_bodyweight_squat(c, goblet=True)


def make_hammer_curl(c):
    return make_dumbbell_curl(c, neutral=True)


def make_dumbbell_bench_press(c):
    """ACE's chest press: a dumbbell in each hand, palms towards the feet, down towards the middle of the chest and a
    little wider, towards the armpits."""
    # Bottom 2.15 (was 1.79): "move the handles out and slightly up for vertical forearms" (coach review, 21 December
    # 2026, page 12).
    return make_bench_press(c, touch=0.17, dumbbells=(1.25, 2.4 if c.figure and c.female else 2.15),
                            retract=BENCH_RETRACT + ((7.0 if c.female else 6.0) if c.figure else 0.0))   # decision 1: was 0.13 and 1.6


def make_close_grip_bench(c):
    # The elbows point a little out from straight down the body, so the upper arms pass the edge of the pad instead
    # of through it. The lockout is 8 degrees short of straight: from 5, the first 2 mm of the bar's way down bent
    # the elbows 6 degrees in one frame (a nearly straight arm folds fast), which the joint-jump rule caught.
    # grip 1.12 and touch 0.28 (were 1.2 and 0.30; 1.08 and 0.255 folded the elbow to 47, spec 55 to 90): the checks measured the grip 1.2 times the shoulders (want 0.9 to
    # 1.15) and the touch 26 to 27 cm towards the feet (want 8 to 24) on the corrected arms.
    return make_bench_press(c, grip=1.12, touch=0.295 if c.figure and not c.female else 0.28, pole=(0.35, -0.7, -1), lock=8.0)


def make_lying_triceps_extension(c):
    return make_bench_press(c, grip=1.0, pole=(0.05, -0.5, 1.0), skull=True)


# ---------------------------------------------------------------------------------------------------------------------
# Conventional deadlift (barbell from the floor, double overhand grip)

def make_deadlift(c):
    P, B = c.P, c.B
    bar = p.Barbell(c.female)
    k = B.height / 1.80
    # Escamilla 2000, conventional lifters: stance 32 cm, feet turned out 14 degrees, hands 55 cm apart (here the
    # hands go as wide as these legs need).
    toe_out, half = 14.0, 0.16 * k
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = p.midfoot_y(B, 0.0)
    go = p.grip_out(bar.r)
    z_floor = bar.plate_r
    front = p.make_front(B, P)
    rest = lambda n: P.rest[n].translation
    L = {sd: (rest(f"lowerarm_{sd}") - rest(f"upperarm_{sd}")).length + (rest(f"hand_{sd}") - rest(f"lowerarm_{sd}")).length - 0.0004
         for sd in "lr"}
    OFF = 0.012  # the bar rides this far off the legs
    K_TOP, A_TOP = 7.0, -2.0  # lockout: knees just off straight (the legs never reach full length, so they do not snap)
    A_LO = 20.0  # shins forward at the floor (sources: 5 to 25), which lets the hips sit lower and opens the hip
    SH_FWD = 0.07  # shoulder joints in front of the bar on the floor
    TRUNK_LO = 70.0  # trunk from upright on the floor (sources: 50 to 75)
    PROTRACT = 14.0  # the loaded arms hang long: the shoulder blades slide forward round the ribs
    DEPRESS = 10.0  # and down (the bar pulls them; the arms hang their full length)
    ASIDE, NECK = 0.055, 0.25  # room between the hands and the legs; how much the neck lifts against the lean
    if c.figure:
        # Set on the new bodies, 26 December 2026: shins a little more upright and the hands a little wider than on the
        # old ones. Both bodies pass every check with these, the hip angle at the floor included.
        A_LO, ASIDE, NECK, TRUNK_LO = (12.0, 0.095, 0.15, 71.8) if c.female else (14.0, 0.075, 0.15, 70.0)
    st = {"grip_x": 0.275 * k, "cloth": 0.0}

    def legs(kn, an, lean=0.0):
        hc = p.sagittal_hip(B, al, kn, an, toe_out)
        P.reset()
        p.trunk_pose(P, B, hc, lean, neck=-NECK * lean, head=-0.1 * lean)
        rot = ms.trunk_rot(P)
        for sd, sx in (("l", 1), ("r", -1)):
            fwd = Matrix.Rotation(math.radians(sx * PROTRACT * smoothstep(lean, 10.0, 50.0)), 3, rot @ Vector((0, 0, 1)))
            P.set(f"clavicle_{sd}", fwd @ P.follow(f"clavicle_{sd}").to_3x3())
        depress_shoulders(P, DEPRESS * smoothstep(lean, 10.0, 50.0), back=0.0)
        legs_tracked(c, al, ar, toe_out)

    def hand(side, b, dz=0.0):
        sx = 1 if side == "l" else -1
        w = p.hand_on_bar(P, side, Vector((sx * st["grip_x"], b.y, b.z + dz)), palm_hint=(0, 1, 0), elbow_pole=(sx * 1.0, 0.6, 0.0),
                          bar_r=bar.r)
        return (w - P.head(f"upperarm_{side}")).length - L[side]

    def short(kn, an, lean, b):
        """How far the straight left arm falls short of the bar (negative: the elbow would have to bend)."""
        legs(kn, an, lean)
        return hand("l", b)

    def solve(kn, an, b):
        """Trunk lean that leaves the left arm straight on the bar. The arms are not the same length to the millimetre,
        so the bar's right end sits a millimetre or two higher or lower: returns that offset."""
        lean = p.bisect(lambda l: short(kn, an, l, b), -8.0, 88.0, iters=22)
        legs(kn, an, lean)
        hand("l", b)
        dz = p.bisect(lambda d: hand("r", b, d), -0.012, 0.012, iters=12) if hand("r", b, -0.012) * hand("r", b, 0.012) < 0 else 0.0
        hand("r", b, dz)
        if "held" in st:
            for n, m in st["held"].items():
                P.pose[n] = P.matrix(f"hand_{n[-1]}") @ m
        st["dz"], st["lean"] = dz, lean
        return lean

    def bar_y(z, h):
        """Over the midfoot, or just in front of the legs where they are in the way (legs posed already)."""
        # The legs' front has steps in it (the hem of the shorts stands 3 cm off the thigh). The bar may not jump at
        # them: it takes the furthest-forward line that changes by no more than 0.35 cm per cm of height.
        f = min(front(P, z + d) + 0.35 * abs(d) for d in np.arange(-0.12, 0.1201, 0.015))
        return min(mid_y, f - bar.r - OFF - st["cloth"] * smoothstep(h, 0.45, 0.6))

    # Lockout: standing tall (trunk 1 degree forward), the bar at arm's length against the thighs.
    legs(K_TOP, A_TOP, 1.0)
    top = Vector((0, 0, P.head("upperarm_l").z - L["l"] - p.GRIP_ALONG))

    def at_top():
        legs(K_TOP, A_TOP, 1.0)
        top.y = bar_y(top.z, 1.0)
        top.z = p.bisect(lambda z: short(K_TOP, A_TOP, 1.0, Vector((0, top.y, z))), top.z - 0.10, top.z + 0.10, iters=18)
        solve(K_TOP, A_TOP, top)

    def widest_leg(z):
        pts, cats, kinds = points(c)
        near = (cats == "leg") & (np.abs(pts[:, 2] - z) < 0.03)
        return float(np.abs(pts[near, 0]).max())

    for _ in range(3):
        settle(c, at_top)
        pts, cats, kinds = points(c)
        near = np.isin(cats, ["leg", "trunk"]) & (np.abs(pts[:, 2] - top.z) < 0.03) & (np.abs(pts[:, 0]) < st["grip_x"] - 0.07)
        # The shorts stand off the rigid legs the bar is steered by: keep the bar OFF clear of the cloth as well.
        st["cloth"] += max(-0.03, (top.y + bar.r + OFF) - float(pts[near, 1].min()))
        st["cloth"] = max(st["cloth"], 0.0)

    # On the floor: the bar over the midfoot, or 1 cm in front of the shins if they are in the way.
    legs(70.0, A_LO)
    b_floor = Vector((0, min(mid_y, front(P, z_floor) - bar.r - 0.010), z_floor))

    # Knee bend on the floor: as little as leaves the shoulder joints no more than SH_FWD in front of the bar (the
    # hips as high as that allows).
    def sh_fwd(kn):
        """Hip angle (trunk to thigh) less HIP_LO: the knee bend that opens the hip to HIP_LO with the arms straight."""
        solve(kn, A_LO, b_floor)
        hip, knee, sh = P.head("thigh_l"), P.head("calf_l"), shoulders(P)
        # On these bodies the arms are about 8 cm short of a real lifter's (shoulder to grip 0.585 m against about
        # 0.67), so with straight arms the hip cannot open to 45 without the trunk passing horizontal: the knee bend
        # is the one that leaves the trunk at TRUNK_LO, inside the sources' range, with the hip as open as that allows.
        return st["lean"] - TRUNK_LO

    K_LO = 75.0
    for _ in range(2):
        settle(c, lambda: solve(K_LO, A_LO, b_floor))
        K_LO = p.bisect(sh_fwd, 40.0, 140.0, iters=12) if sh_fwd(40.0) * sh_fwd(140.0) < 0 else 80.0
    lean_lo = settle(c, lambda: solve(K_LO, A_LO, b_floor))

    def path(h):
        e = (1.0 - h) ** 1.5  # the knees and shins straighten early, so the bar passes the knees with the shins upright
        kn, an = lerp(K_TOP, K_LO, e), lerp(A_TOP, A_LO, e)
        z = lerp(z_floor, top.z, h)
        legs(kn, an)
        b = Vector((0, bar_y(z, h) if h > 0 else b_floor.y, z))
        solve(kn, an, b)
        return b

    for h in (0.0, 0.15, 0.3, 0.45, 0.6, 0.8, 1.0):
        b = settle(c, lambda: path(h))
        st["grip_x"] = max(st["grip_x"], widest_leg(b.z) + ASIDE)
    if c.figure:       # the hands went wider since the lockout's height was found: straight arms reach less far down
        settle(c, at_top)
    # Up the thighs the shorts stand further off the rigid legs than at lockout: clear them everywhere.
    for h in (0.6, 0.68, 0.76, 0.84, 0.92):
        b = settle(c, lambda: path(h))
        pts, cats, kinds = points(c)
        near = np.isin(cats, ["leg", "trunk"]) & (np.abs(pts[:, 2] - b.z) < 0.03) & (np.abs(pts[:, 0]) < st["grip_x"] - 0.07)
        st["cloth"] += max(0.0, (b.y + bar.r + OFF) - float(pts[near, 1].min()))
    # The hands close on the bar once, at lockout, and keep that grip (the hand turns about the bar as the arm swings).
    settle(c, lambda: path(1.0))
    st["held"] = {n: P.matrix(f"hand_{n[-1]}").inverted() @ m for n, m in P.pose.items()
                  if n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}
    print("DEADLIFT floor: knee %.0f, shin %.1f, trunk %.0f from upright, bar %.1f cm in front of the midfoot; travel %.2f m; "
          "lockout %.1f cm in front; grip %.0f cm" % (K_LO, A_LO, lean_lo, (mid_y - b_floor.y) * 100, top.z - z_floor,
                                                     (mid_y - top.y) * 100, st["grip_x"] * 200))

    def pose(u, f=None):
        b = path(1.0 - u)  # 0 on the floor, 1 at lockout
        gx, dz = st["grip_x"], st["dz"]
        b = Vector((0, b.y, b.z + dz / 2))
        return {"bar": b, "grip": [Vector((gx, b.y, b.z)), Vector((-gx, b.y, b.z))], "midfoot_y": mid_y,
                "props": {"barbell": bar_matrix(b, gx, -dz / 2)}, "tilt": -dz / 2, "plates_floor_cm": (b.z - bar.plate_r) * 100,
                "sh_fwd_cm": (b.y - shoulders(P).y) * 100}

    c.props["barbell"] = p.make_barbell(bar)
    return pose, None, bar.r


# ---------------------------------------------------------------------------------------------------------------------
# Prone floor back work (21 December 2026): bodyweight back exercises with nothing to pull on, for the plans that lost
# the door and table rows. Face down on a mat, legs long on the toes, forehead over a folded towel.
#   prone-ytw-raise       arms lifted just off the floor in a Y (u 0), a T (u 0.5), then a W (u 1); chest stays down.
#   reverse-snow-angel    arms hover by the sides (u 0), sweep out through a T (u 0.5) to overhead (u 1).
#   prone-back-extension  fingertips by the temples, elbows out; the chest lifts a few centimetres (u 1), pelvis down.

PRONE_TOWEL = (0.24, 0.17, 0.02)
YTW_UPPER = float(os.environ.get("YTW_UPPER", "138"))
YTW_FORE = float(os.environ.get("YTW_FORE", "35"))
SNOW_END = float(os.environ.get("SNOW_END", "6"))


def make_prone_floor(c, kind):
    P, B = c.P, c.B
    hand_frames(c)
    ext = bool(c.figure) and kind == "prone-back-extension"
    c.laces = ext      # a figure's bent toes read as a shoe curled like a hook, so its feet lie pointed
    balls, PITCH = even_toes(c, B.hip.x * 1.0, 148.0 if ext else 78.0)
    if ext:
        for _ in range(3):
            settle(c, lambda: prone(c, 3.0, balls, PITCH))
            pts, cats, kinds = points(c)
            for s_, sx in (("l", 1), ("r", -1)):
                balls[s_].z += 0.001 - float(pts[(cats == "foot") & (pts[:, 0] * sx > 0), 2].min())
    U = (P.rest["lowerarm_l"].translation - P.rest["upperarm_l"].translation).length
    F = (P.rest["hand_l"].translation - P.rest["lowerarm_l"].translation).length
    reach = straight_reach(c, 172.0)
    LIFT = {"prone-back-extension": 17.0}.get(kind, 0.0)
    HW = {"prone-ytw-raise": 0.125, "reverse-snow-angel": 0.088}.get(kind, 0.0)
    if c.figure and HW:     # a figure's closed fist and forearm reach further down
        HW += {"prone-ytw-raise": 0.0 if c.female else 0.026, "reverse-snow-angel": 0.013 if c.female else 0.021}[kind]
    st = {"theta": 3.0, "lean": 87.0, "neck": -20.0, "towel": None}

    def trunk(lift, theta=None):
        prone(c, st["theta"] if theta is None else theta, balls, PITCH, neck=st["neck"], lean=st["lean"] - lift)

    def flat(az, e):
        return lambda sx: Vector((sx * math.sin(D(az)) * math.cos(e), -math.cos(D(az)) * math.cos(e), math.sin(e)))

    def straight(side, sx, az, hw):
        sh = P.head(f"upperarm_{side}")
        e = math.asin(max(-0.95, min(0.95, (hw - sh.z) / reach)))
        p.arm_ik(P, side, sh + reach * flat(az, e)(sx), Vector((sx * 0.3, 0, 1)))

    def bent(side, sx, az_u, az_f, he, hw):
        sh = P.head(f"upperarm_{side}")
        e1 = math.asin(max(-0.95, min(0.95, (he - sh.z) / U)))
        el = sh + U * flat(az_u, e1)(sx)
        e2 = math.asin(max(-0.95, min(0.95, (hw - el.z) / F)))
        return el, el + F * flat(az_f, e2)(sx)

    def arms(u):
        for side, sx in (("l", 1), ("r", -1)):
            if kind == "prone-ytw-raise":
                if u <= 0.5:
                    straight(side, sx, lerp(40.0, 90.0, u / 0.5), HW)
                else:
                    k = smoother((u - 0.5) / 0.5)
                    sh = P.head(f"upperarm_{side}")
                    e = math.asin(max(-0.95, min(0.95, (HW - sh.z) / reach)))
                    el_t = sh + U * flat(90.0, e)(sx)
                    wr_t = sh + reach * flat(90.0, e)(sx)
                    # W: the elbows drop toward the ribs, the upper arms about 45 degrees from the sides (YTW_UPPER
                    # from the head end), the hands back up near shoulder height (third-pass review, 22 December
                    # 2026, page 23: it read as a goalpost with the upper arms at 128).
                    el_w, wr_w = bent(side, sx, *((135.0, 28.0, HW + 0.03, HW + 0.03) if c.figure else (YTW_UPPER, YTW_FORE, HW + 0.02, HW + 0.02)))
                    p.arm_ik(P, side, wr_t.lerp(wr_w, k), (el_t.lerp(el_w, k) - sh) + Vector((0, 0, 0.3 * (1.0 - k) if c.figure else 0.3)))   # a figure: the lift had turned the elbows out, 68 degrees from the sides, not 45
            elif kind == "reverse-snow-angel":
                # Overhead toward the ears (SNOW_END from straight ahead): the third-pass review (page 24) read the
                # finish at 15 as a broad V.
                straight(side, sx, lerp(168.0, SNOW_END, u), HW)
            elif ext and "temple" in st:
                # Fingertips on the temple, the hand in one line with the forearm, palm down.
                T = P.matrix("head") @ st["temple"][side] + P.matrix("head").to_3x3() @ (P.rest["head"].to_3x3().inverted() @ Vector((sx * st["off"], 0, 0)))
                ln = (P.rest[f"middle_03_{side}"].translation - P.rest[f"hand_{side}"].translation).length + P.length[f"middle_03_{side}"]
                v = Vector((sx, 0.2, 0.0)).normalized()
                for _ in range(40):
                    el = p.arm_ik(P, side, T + v * ln * 0.985, Vector((sx, 0.35, 0.10)))
                    v = (v + (el - T).normalized()).normalized()
                p.arm_ik(P, side, T + v * ln * 0.985, Vector((sx, 0.35, 0.10)))
                fwd, dn = -v, Vector((0, 0, -1))
                dn = (dn - fwd * dn.dot(fwd)).normalized()
                n_, along, _ = c.palm[side]
                P.set(f"hand_{side}", Matrix((fwd.cross(dn), fwd, dn)).transposed() @ Matrix((along.cross(n_), along, n_)))
                for nm in list(P.pose):
                    if nm.endswith(f"_{side}") and nm.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                        P.pose.pop(nm)
                for f_ in p.FINGERS + ["thumb"]:
                    bones = [f"{f_}_0{i}_{side}" for i in (1, 2, 3)]
                    side_ = P.head(bones[0]) - P.head(f"hand_{side}")
                    side_ = side_ - fwd * side_.dot(fwd) - dn * side_.dot(dn)
                    for i, b_ in enumerate(bones):
                        P.pose.pop(b_, None)
                        P.aim(b_, P.follow(b_).translation + (fwd + side_ * (0.5 if f_ != "thumb" else 8.0) + dn * 0.06 * i) * 0.1)
                continue
            else:
                # Fingertips at the temples: the wrist beside the head, the elbow out to the side.
                t = (P.head("head") - (P.head("thigh_l") + P.head("thigh_r")) / 2).normalized()
                n = t.cross(Vector((1, 0, 0))).normalized()
                w = P.head("head") + t * 0.05 + n * 0.01 + Vector((sx * st.get("temple_x", 0.195), 0, 0))
                p.arm_ik(P, side, w, Vector((sx, 0.6, 0.15)))
            curl_fingers(P, side)

    def body(u, theta=None):
        trunk(LIFT * u, theta)
        arms(u)

    def regions():
        pts, cats, kinds = points(c)
        skin = np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        tr = (cats == "trunk") & skin
        chest = float(pts[tr & (pts[:, 1] < hy - 0.28), 2].min())
        hips = float(pts[(np.isin(cats, ["trunk", "leg"])) & skin & (pts[:, 1] > hy - 0.12) & (pts[:, 1] < hy + 0.35), 2].min())
        head = float(pts[cats == "head", 2].min())
        return chest, hips, head

    if ext:      # the temples, in the head's own frame: 13.5 cm above the chin, 10 cm behind the brow
        settle(c, lambda: body(0.0))
        pts, cats, kinds = points(c)
        inv, rh = P.matrix("head").inverted(), P.rest["head"]
        q = np.array([tuple(rh @ (inv @ Vector(v))) for v in pts[cats == "head"]])
        zt = (rh @ B.chin_local).z + 0.135
        q = q[np.abs(q[:, 2] - zt) < 0.012]
        yt = float(q[:, 1].min()) + 0.100
        xt = float(np.abs(q[np.abs(q[:, 1] - yt) < 0.015, 0]).max())
        st["off"] = 0.008
        st["temple"] = {s_: rh.inverted() @ Vector((sx * xt, yt, zt)) for s_, sx in (("l", 1), ("r", -1))}
    for _ in range(3):
        def tilt(ln):
            st["lean"] = ln
            settle(c, lambda: body(0.0))
            ch, hp, _ = regions()
            return ch - hp
        st["lean"] = p.bisect(tilt, 80.0, 96.0, iters=10) if tilt(80.0) * tilt(96.0) < 0 else st["lean"]

        def low(th):
            settle(c, lambda: body(0.0, th))
            return min(regions()[:2]) + 0.002
        st["theta"] = p.bisect(low, -4.0, 12.0, iters=12)

        def nod(n):
            st["neck"] = n
            settle(c, lambda: body(0.0))
            return regions()[2] - (PRONE_TOWEL[2] + 0.002)
        st["neck"] = p.bisect(nod, -45.0, 20.0, iters=10) if nod(-45.0) * nod(20.0) < 0 else st["neck"]
    theta0 = st["theta"]
    theta1 = theta0
    if LIFT:
        # The chest lifts about the hips; the front of the pelvis stays on the mat.
        def low1(th):
            settle(c, lambda: body(1.0, th))
            return regions()[1] + 0.002
        theta1 = p.bisect(low1, theta0 - 8.0, theta0 + 8.0, iters=12)
    if kind == "prone-back-extension":
        # The hands beside the head, 1.5 cm clear of it (hair included).
        from mathutils.kdtree import KDTree

        def clear(u):
            settle(c, lambda: body(u, lerp(theta0, theta1, u)))
            pts, cats, kinds = points(c)
            hd = pts[cats == "head"]
            t = KDTree(len(hd))
            for i, q in enumerate(hd):
                t.insert(q, i)
            t.balance()
            return min(t.find(Vector(q))[2] for q in pts[np.isin(cats, ["hand", "forearm"])][::2])
        for _ in range(12):
            if min(clear(u) for u in (0.0, 0.5, 1.0)) >= (0.002 if ext else 0.015):
                break
            st["off"] = st.get("off", 0.0) + 0.002
            st["temple_x"] = st.get("temple_x", 0.195) + 0.01
    settle(c, lambda: body(0.0))
    hp, hc, _ = points(c)
    hp = hp[hc == "head"]
    head_y = float(hp[np.argmin(hp[:, 2]), 1])  # under the forehead
    pts = []
    for u in (0.0, 0.5, 1.0):
        settle(c, lambda: body(u, lerp(theta0, theta1, u)))
        allp, allc, _ = points(c)
        pts.append(allp)
    allp = np.concatenate(pts)
    make_mat(float(allp[:, 1].min()) - 0.12, float(allp[:, 1].max()) + 0.12, max(0.7, 2 * float(np.abs(allp[:, 0]).max()) + 0.14))
    ytw = c.figure and kind == "prone-ytw-raise"
    towel = box("towel", (0.36, 0.20, PRONE_TOWEL[2]) if ytw else PRONE_TOWEL, (0, head_y, PRONE_TOWEL[2] / 2 - 0.004), "pad")
    towel["quiet"], towel["cloth"] = int(ext), int(ytw)     # a dark slab under a figure's forehead drew the eye; from above it read as a clamp
    print("PRONE %s lean %.1f theta %.1f to %.1f neck %.0f" % (kind, st["lean"], theta0, theta1, st["neck"]))

    def pose(u, f=None):
        settle(c, lambda: body(u, lerp(theta0, theta1, u)))
        return {"hands": 1.0}

    def extra(info, pts, cats, kinds):
        skin = np.isin(kinds, ["body", "top", "shorts"])
        hy = P.head("thigh_l").y
        tr = (cats == "trunk") & skin
        out = {"chest_floor_cm": float(pts[tr & (pts[:, 1] < hy - 0.28), 2].min()) * 100,
               "hips_floor_cm": float(pts[np.isin(cats, ["trunk", "leg"]) & skin & (pts[:, 1] > hy - 0.12) & (pts[:, 1] < hy + 0.35), 2].min()) * 100,
               "head_floor_cm": float(pts[cats == "head", 2].min()) * 100}
        arm = np.isin(cats, ["hand", "forearm"])
        for side, sx in (("l", 1), ("r", -1)):
            out[f"arm_floor_{side}_cm"] = float(pts[arm & (pts[:, 0] * sx > 0), 2].min()) * 100
        return out

    return pose, extra, 0.014


def make_prone_ytw_raise(c):
    return make_prone_floor(c, "prone-ytw-raise")


def make_reverse_snow_angel(c):
    return make_prone_floor(c, "reverse-snow-angel")


def make_prone_back_extension(c):
    return make_prone_floor(c, "prone-back-extension")



EXERCISES = {
    "bench-press": {
        # The man's figure has longer forearms for his chest: a slightly wider grip gives the same 70 to 105 elbow.
        "make": lambda c: make_bench_press(c, retract=BENCH_RETRACT - (6.0 if c.female or c.figure else 0.0),
                                           **(dict(grip=1.86 if c.female else 1.90, touch=0.17 if not c.female else 0.20) if c.figure else {})),
        "steps": [("descent", 2.0, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("press", 1.3, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (60, 14, 3.9, 50), "target": (0, 0.30, 0.66), "poster": 0.5,
    },
    "overhead-press": {
        "make": make_overhead_press,
        "steps": [("press", 1.2, "concentric", 1.0), ("top", 0.4, "hold", 1.0), ("lower", 1.6, "eccentric", 0.0),
                  ("rack", 0.4, "hold", 0.0)],
        "camera": (36, 8, 4.6, 50), "target": (0, 0, 1.12), "poster": 0.3,
    },
    "barbell-row": {
        "make": make_barbell_row,
        "steps": [("pull", 0.9, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 1.4, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (48, 10, 3.6, 50), "target": (0, -0.15, 0.80), "poster": 0.3,
    },
}
EXERCISES.update({
    "dumbbell-row": {
        "make": make_dumbbell_row,
        "steps": [("pull", 0.9, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 1.4, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (38, 10, 3.6, 50), "target": (0, -0.15, 0.80), "poster": 0.3,
    },
    "dumbbell-rdl": {
        "make": make_dumbbell_rdl,
        "steps": [("lower", 2.5, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("lift", 1.5, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (44, 10, 4.0, 50), "target": (0, -0.10, 0.78), "poster": 0.5,
    },
    "calf-raise": {
        "make": make_calf_raise,
        "steps": [("raise", 1.0, "concentric", 1.0), ("top", 0.6, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.5, "hold", 0.0)],
        "camera": (48, 8, 3.8, 50), "target": (0, 0.05, 0.95), "poster": 0.3, "whole": ("block",),
    },
    "push-up": {
        # With the longer arms (19 December 2026) the chest 5 cm off the floor bent the elbows to 52 (spec 70 to 100).
        # The chest stops about a fist off the floor (7.5 cm; the frame check allows 2 to 8), the hands a little wider
        # and nearer the hips, which also keeps the upper arms nearer the trunk (spec 5 to 40).
        "make": lambda c: make_push_up(c, hands=1.58, back=0.058, draw=12.0 if c.figure else 0.0, gap=0.079, pole=(0.4, 0.7, 0.3)),
        "steps": [("descent", 1.6, "eccentric", 1.0), ("bottom", 0.2, "hold", 1.0), ("press", 1.1, "concentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (62, 12, 3.9, 50), "target": (0, -0.72, 0.30), "poster": 0.5,
    },
    "incline-push-up": {
        "make": make_incline_push_up,
        "steps": [("descent", 1.6, "eccentric", 1.0), ("bottom", 0.2, "hold", 1.0), ("press", 1.1, "concentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (62, 12, 4.0, 50), "target": (0, -0.66, 0.42), "poster": 0.5,
    },
    "decline-push-up": {
        "make": make_decline_push_up,
        "steps": [("descent", 1.6, "eccentric", 1.0), ("bottom", 0.2, "hold", 1.0), ("press", 1.1, "concentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (62, 12, 4.1, 50), "target": (0, -0.70, 0.46), "poster": 0.5,
    },
    "diamond-push-up": {
        "make": make_diamond_push_up,
        "steps": [("descent", 1.6, "eccentric", 1.0), ("bottom", 0.2, "hold", 1.0), ("press", 1.1, "concentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (62, 12, 3.9, 50), "target": (0, -0.72, 0.30), "poster": 0.5,
    },
    "plank": {
        "make": make_plank,
        "steps": [("hold", 1.5, "hold", 1.0), ("hold-out", 1.5, "hold", 0.0)],
        "camera": (62, 12, 3.7, 50), "target": (0, -0.72, 0.26), "poster": 0.0,
    },
    "forward-lunge": {
        "make": make_forward_lunge,
        "steps": LUNGE_STEPS,
        "camera": (58, 8, 4.3, 50), "target": (0, -0.42, 0.88), "poster": 0.47,
    },
    "dumbbell-curl": {
        # Alternating (coach review, 21 December 2026, page 35): the right arm curls while the left hangs, then the left.
        "make": lambda c: make_dumbbell_curl(c, alternate=True),
        "steps": [("curl", 1.0, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("curl-left", 1.0, "concentric", -1.0), ("top-left", 0.3, "hold", -1.0),
                  ("lower-left", 2.0, "eccentric", 0.0), ("bottom", 0.3, "hold", 0.0)],
        "camera": (36, 8, 3.7, 50), "target": (0, 0, 0.95), "poster": 0.3,
    },
    "hip-thrust": {
        "make": make_hip_thrust,
        "steps": [("thrust", 1.0, "concentric", 0.0), ("top", 0.6, "hold", 0.0), ("lower", 1.6, "eccentric", 1.0),
                  ("bottom", 0.3, "hold", 1.0)],
        "camera": (40, 16, 4.0, 50), "target": (0, -0.30, 0.50), "poster": 0.3,
    },
    "lat-pulldown": {
        "make": make_lat_pulldown,
        "steps": [("pull", 1.1, "concentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("return", 1.8, "eccentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (40, 6, 5.0, 50), "target": (0, -0.2, 1.10), "poster": 0.3,
    },
    "bodyweight-squat": {
        "make": make_bodyweight_squat,
        "steps": [("descent", 2.0, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("ascent", 1.3, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (40, 10, 3.6, 50), "target": (0, -0.05, 0.88), "poster": 0.5,
    },
    "barbell-curl": {
        "make": make_barbell_curl,
        "steps": [("curl", 1.0, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.3, "hold", 0.0)],
        "camera": (36, 8, 4.1, 50), "target": (0, 0, 0.95), "poster": 0.3,
    },
    "reverse-curl": {
        "make": make_reverse_curl,
        "steps": [("curl", 1.0, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.3, "hold", 0.0)],
        "camera": (36, 8, 4.1, 50), "target": (0, 0, 0.95), "poster": 0.3,
    },
    "barbell-shrug": {
        "make": make_barbell_shrug,
        "steps": [("shrug", 0.9, "concentric", 1.0), ("top", 0.5, "hold", 1.0), ("lower", 1.6, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (30, 6, 3.3, 50), "target": (0, 0, 1.12), "poster": 0.4,
    },
    "close-grip-bench": {
        "make": make_close_grip_bench,
        "steps": [("descent", 2.0, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("press", 1.3, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (60, 14, 3.9, 50), "target": (0, 0.30, 0.66), "poster": 0.5,
    },
    "lying-triceps-extension": {
        "make": make_lying_triceps_extension,
        "steps": [("lower", 1.8, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("press", 1.2, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (60, 14, 3.9, 50), "target": (0, 0.30, 0.66), "poster": 0.5,
    },
    "goblet-squat": {
        "make": make_goblet_squat,
        "steps": [("descent", 2.0, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("ascent", 1.3, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (40, 10, 3.6, 50), "target": (0, -0.05, 0.85), "poster": 0.45,
    },
    "seated-dumbbell-press": {
        "make": make_seated_dumbbell_press,
        "steps": [("press", 1.2, "concentric", 1.0), ("top", 0.4, "hold", 1.0), ("lower", 1.8, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (40, 10, 4.1, 50), "target": (0, -0.05, 0.92), "poster": 0.3,
    },
    "incline-dumbbell-press": {
        "make": make_incline_dumbbell_press,
        "steps": [("descent", 2.0, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("press", 1.3, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (52, 12, 4.0, 50), "target": (0, 0.15, 0.85), "poster": 0.5,
    },
    "db-pullover": {
        "make": lambda c: make_bench_press(c, pullover=True),
        "steps": PULLOVER_STEPS,
        "camera": (60, 14, 3.9, 50), "target": (0, 0.45, 0.75), "poster": 0.6,
    },
    "cable-chest-fly": {
        "make": make_cable_fly,
        "steps": FLY_STEPS,
        "camera": (32, 14, 5.5, 50), "target": (0, 0.0, 1.1), "poster": 0.7,
    },
    "bw-reverse-lunge": {
        # The app's bodyweight reverse lunge (third-pass review, 22 December 2026, page 16): the dumbbell reverse
        # lunge's legs, arms free. Replaces the forward-lunge clip, whose front foot stepped forward.
        "make": lambda c: make_curtsy_lunge(c, reverse=True, bodyweight=True),
        "steps": CURTSY_STEPS,
        "camera": (60, 8, 4.3, 50), "target": (0, 0.2, 0.75), "poster": 0.55,
    },
    "reverse-lunge": {
        "make": lambda c: make_curtsy_lunge(c, reverse=True),
        "steps": CURTSY_STEPS,
        "camera": (60, 8, 4.3, 50), "target": (0, 0.2, 0.75), "poster": 0.55,
    },
    "chest-supported-row": {
        "make": make_chest_supported_row,
        "steps": CHEST_ROW_STEPS,
        "camera": (70, 10, 4.4, 50), "target": (0, -0.1, 0.7), "poster": 0.75,
    },
    "bench-dip": {
        "make": make_bench_dip,
        "steps": BENCH_DIP_STEPS,
        "camera": (70, 10, 4.0, 50), "target": (0, -0.3, 0.5), "poster": 0.5,
    },
    "cable-seated-row": {
        "make": make_cable_seated_row,
        "steps": SEATED_ROW_STEPS,
        "camera": (75, 10, 5.0, 50), "target": (0, -0.45, 0.6), "poster": 0.5,
    },
    "trap-bar-deadlift": {
        "make": make_trap_bar_deadlift,
        "steps": TRAP_STEPS,
        "camera": (44, 10, 4.2, 50), "target": (0, 0, 0.75), "poster": 0.3,
    },
    "pallof-press": {
        "make": make_pallof_press,
        "steps": PALLOF_STEPS,
        "camera": (-55, 10, 5.0, 50), "target": (0.4, 0, 1.0), "poster": 0.6,
    },
    "incline-db-curl": {
        "make": make_incline_db_curl,
        "steps": INCLINE_CURL_STEPS,
        "camera": (70, 10, 4.0, 50), "target": (0, 0.15, 0.85), "poster": 0.5,
    },
    "db-chest-fly": {
        "make": make_db_chest_fly,
        "steps": DB_FLY_STEPS,
        "camera": (55, 16, 3.8, 50), "target": (0, 0.30, 0.62), "poster": 0.6,
    },
    "leg-extension": {
        "make": make_leg_extension,
        "steps": LEG_EXT_STEPS,
        "camera": (75, 8, 4.4, 50), "target": (0, 0, 0.7), "poster": 0.7,
    },
    "leg-curl": {
        "make": make_seated_leg_curl,
        "steps": SEATED_CURL_STEPS,
        "camera": (75, 8, 4.4, 50), "target": (0, 0, 0.7), "poster": 0.7,
    },
    "pec-deck-fly": {
        "make": make_pec_deck,
        "steps": PEC_STEPS,
        "camera": (25, 12, 4.4, 50), "target": (0, 0, 1.0), "poster": 0.6,
    },
    "chair-split-squat": {
        "make": make_chair_split_squat,
        "steps": CHAIR_SPLIT_STEPS,
        "camera": (60, 8, 4.4, 50), "target": (0, 0.3, 0.7), "poster": 0.55,
    },
    "split-squat": {
        "make": make_split_squat,
        "steps": SPLIT_STEPS,
        "camera": (60, 8, 4.4, 50), "target": (0, 0.3, 0.7), "poster": 0.55,
    },
    "thruster-db": {
        "make": make_thruster,
        "steps": THRUSTER_STEPS,
        "camera": (35, 8, 4.4, 50), "target": (0, 0.0, 1.0), "poster": 0.62,
    },
    "curtsy-lunge": {
        "make": make_curtsy_lunge,
        "steps": CURTSY_STEPS,
        "camera": (14, 8, 4.3, 50), "target": (0, 0.2, 0.75), "poster": 0.6,
    },
    "lying-leg-curl": {
        "make": make_lying_leg_curl,
        "steps": LYING_CURL_STEPS,
        "camera": (75, 8, 4.4, 50), "target": (0, 0.2, 0.6), "poster": 0.7,
    },
    "sliding-leg-curl": {
        "make": make_sliding_leg_curl,
        "steps": [("slide out", 2.0, "eccentric", 1.0), ("out", 0.3, "hold", 1.0), ("curl in", 1.6, "concentric", 0.0),
                  ("in", 0.5, "hold", 0.0)],
        "camera": (58, 14, 3.9, 50), "target": (0, -0.5, 0.25), "poster": 0.5,
    },
    "hamstring-walkout": {
        "make": make_hamstring_walkout,
        "steps": [("walk out", 3.6, "eccentric", 1.0), ("out", 0.6, "hold", 1.0), ("walk in", 3.0, "concentric", 0.0),
                  ("in", 0.6, "hold", 0.0)],
        "camera": (58, 14, 3.9, 50), "target": (0, -0.5, 0.25), "poster": 0.5,
    },
    "glute-bridge": {
        "make": make_glute_bridge,
        "steps": [("lift", 1.2, "concentric", 1.0), ("top", 0.6, "hold", 1.0), ("lower", 1.8, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (58, 14, 3.9, 50), "target": (0, -0.35, 0.28), "poster": 0.3,
    },
    "dead-bug": {
        "make": make_dead_bug,
        "steps": [("reach", 1.4, "eccentric", 1.0), ("out", 0.3, "hold", 1.0), ("return", 1.2, "concentric", 0.0),
                  ("table-top", 0.2, "hold", 0.0), ("reach-other", 1.4, "eccentric", -1.0),
                  ("out-other", 0.3, "hold", -1.0), ("return-other", 1.2, "concentric", 0.0),
                  ("table-top-other", 0.2, "hold", 0.0)],
        "camera": (58, 16, 3.7, 50), "target": (0, -0.42, 0.26), "poster": 0.23,
    },
    "single-leg-bridge": {
        "make": make_single_leg_bridge,
        "steps": [("lift", 1.2, "concentric", 1.0), ("top", 0.6, "hold", 1.0), ("lower", 1.8, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (58, 14, 4.4, 50), "target": (0, -0.50, 0.30), "poster": 0.3,
    },
    "weighted-pull-up": {
        "make": make_weighted_pull_up,
        "steps": [("pull", 1.2, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 1.8, "eccentric", 0.0),
                  ("hang", 0.5, "hold", 0.0)],
        "camera": (36, 6, 4.65, 50), "target": (0, 0.0, 1.19), "poster": 0.35,
    },
    "band-row": {
        "make": make_band_row,
        "steps": BAND_ROW_STEPS,
        "camera": (62, 12, 3.9, 50), "target": (0, -0.35, 0.40), "poster": 0.4,
    },
    "band-pull-apart": {
        "make": make_band_pull_apart,
        "steps": PULL_APART_STEPS,
        "camera": (30, 12, 4.2, 50), "target": (0, -0.10, 0.95), "poster": 0.4,
    },
    "chin-up": {
        "make": make_chin_up,
        "steps": [("pull", 1.2, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 1.8, "eccentric", 0.0),
                  ("hang", 0.5, "hold", 0.0)],
        "camera": (36, 8, 4.65, 50), "target": (0, 0.0, 1.19), "poster": 0.35,
    },
    "neutral-grip-pull-up": {
        "make": make_neutral_grip_pull_up,
        "steps": [("pull", 1.2, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 1.8, "eccentric", 0.0),
                  ("hang", 0.5, "hold", 0.0)],
        "camera": (36, 8, 4.65, 50), "target": (0, 0.0, 1.19), "poster": 0.35,
    },
    "hanging-knee-raise": {
        "make": make_hanging_knee_raise,
        "steps": [("raise", 1.2, "concentric", 1.0), ("top", 0.4, "hold", 1.0), ("lower", 3.0, "eccentric", 0.0),
                  ("hang", 0.4, "hold", 0.0)],
        "camera": (52, 8, 4.65, 50), "target": (0, -0.08, 1.22), "poster": 0.3,
    },
    "hanging-leg-raise": {
        "make": make_hanging_leg_raise,
        "steps": [("raise", 1.4, "concentric", 1.0), ("top", 0.4, "hold", 1.0), ("lower", 3.0, "eccentric", 0.0),
                  ("hang", 0.4, "hold", 0.0)],
        "camera": (52, 8, 4.75, 50), "target": (0, -0.14, 1.22), "poster": 0.3,
    },
    "sissy-squat": {
        "make": make_sissy_squat,
        "steps": [("lower", 2.5, "eccentric", 1.0), ("bottom", 0.6, "hold", 1.0), ("rise", 1.5, "concentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (75, 8, 4.0, 50), "target": (0, -0.1, 0.8), "poster": 0.5,
    },
    "rear-delt-fly": {
        "make": make_rear_delt_fly,
        "steps": [("raise", 1.2, "concentric", 1.0), ("top", 0.4, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.3, "hold", 0.0)],
        "camera": (40, 12, 4.4, 50), "target": (0, -0.2, 0.9), "poster": 0.4,
    },
    "lateral-raise": {
        "make": make_lateral_raise,
        "steps": [("raise", 1.2, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.3, "hold", 0.0)],
        "camera": (25, 8, 4.7, 50), "target": (0, 0.0, 0.98), "poster": 0.35,
    },
    "front-raise": {
        "make": make_front_raise,
        "steps": [("raise", 1.2, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.3, "hold", 0.0)],
        "camera": (40, 8, 3.9, 50), "target": (0, -0.15, 0.98), "poster": 0.35,
    },
    "hammer-curl": {
        "make": make_hammer_curl,
        "steps": [("curl", 1.0, "concentric", 1.0), ("top", 0.3, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.3, "hold", 0.0)],
        "camera": (36, 8, 3.7, 50), "target": (0, 0, 0.95), "poster": 0.3,
    },
    "dumbbell-bench-press": {
        "make": make_dumbbell_bench_press,
        "steps": [("descent", 2.0, "eccentric", 1.0), ("bottom", 0.3, "hold", 1.0), ("press", 1.3, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (60, 14, 3.6, 50), "target": (0, 0.30, 0.62), "poster": 0.5,
    },
    "db-overhead-tricep": {
        "make": make_db_overhead_tricep,
        "steps": [("lower", 2.0, "eccentric", 1.0), ("bottom", 0.4, "hold", 1.0), ("extend", 1.0, "concentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (65, 6, 4.4, 50), "target": (0, 0.1, 1.1), "poster": 0.4,
    },
    "table-row": {
        "make": make_table_row,
        "steps": [("pull", 1.2, "concentric", 1.0), ("top", 0.5, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (75, 10, 4.0, 50), "target": (0, -0.4, 0.4), "poster": 0.4,
    },
    "single-leg-db-calf-raise": {
        "make": make_single_leg_db_calf_raise,
        "steps": [("raise", 1.0, "concentric", 1.0), ("top", 0.6, "hold", 1.0), ("lower", 2.5, "eccentric", 0.0),
                  ("bottom", 0.5, "hold", 0.0)],
        "camera": (40, 8, 3.8, 50), "target": (0, 0.05, 0.95), "poster": 0.3, "whole": ("step",),
    },
    "single-leg-rdl": {
        "make": make_single_leg_rdl,
        "steps": [("hinge", 2.0, "eccentric", 1.0), ("bottom", 0.5, "hold", 1.0), ("rise", 1.5, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (-70, 8, 4.0, 50), "target": (0, 0.0, 0.85), "poster": 0.4,
    },
    "bw-single-leg-rdl": {
        "make": make_bw_single_leg_rdl,
        "steps": [("hinge", 2.0, "eccentric", 1.0), ("bottom", 0.5, "hold", 1.0), ("rise", 1.5, "concentric", 0.0),
                  ("top", 0.5, "hold", 0.0)],
        "camera": (70, 8, 4.0, 50), "target": (0, 0.0, 0.85), "poster": 0.4,
    },
    "pike-push-up": {
        "make": make_pike_push_up,
        "steps": [("descent", 3.0, "eccentric", 1.0), ("bottom", 1.0, "hold", 1.0), ("press", 1.2, "concentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (70, 8, 4.0, 50), "target": (0, -0.4, 0.5), "poster": 0.5,
    },
    "prone-ytw-raise": {
        "make": make_prone_ytw_raise,
        "steps": [("T", 1.2, "concentric", 0.5), ("W", 1.2, "concentric", 1.0), ("hold", 0.6, "hold", 1.0),
                  ("return", 2.4, "eccentric", 0.0), ("Y", 0.6, "hold", 0.0)],
        "camera": (50, 28, 4.6, 50), "target": (0, -0.9, 0.15), "poster": 0.0,
    },
    "reverse-snow-angel": {
        "make": make_reverse_snow_angel,
        "steps": [("sweep", 2.0, "concentric", 1.0), ("overhead", 0.4, "hold", 1.0), ("return", 2.0, "eccentric", 0.0),
                  ("sides", 0.4, "hold", 0.0)],
        "camera": (50, 28, 4.6, 50), "target": (0, -0.9, 0.15), "poster": 0.0,
    },
    "prone-back-extension": {
        "make": make_prone_back_extension,
        "steps": [("lift", 1.2, "concentric", 1.0), ("hold", 1.0, "hold", 1.0), ("lower", 1.6, "eccentric", 0.0),
                  ("rest", 0.6, "hold", 0.0)],
        "camera": (62, 14, 4.4, 50), "target": (0, -0.9, 0.15), "poster": 0.0,
    },
    "door-frame-row": {
        "make": make_door_frame_row,
        "steps": [("pull", 1.2, "concentric", 1.0), ("top", 1.0, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (75, 6, 4.2, 50), "target": (0, -0.1, 0.95), "poster": 0.3,
    },
    "single-arm-db-row": {
        "make": make_single_arm_db_row,
        "steps": [("pull", 1.0, "concentric", 1.0), ("top", 1.0, "hold", 1.0), ("lower", 2.0, "eccentric", 0.0),
                  ("bottom", 0.4, "hold", 0.0)],
        "camera": (40, 10, 3.8, 50), "target": (0, -0.2, 0.60), "poster": 0.3,
    },
    "hip-abduction": {
        "make": make_hip_abduction,
        "steps": [("out", 1.2, "concentric", 1.0), ("hold", 1.0, "hold", 1.0), ("return", 2.5, "eccentric", 0.0),
                  ("start", 0.3, "hold", 0.0)],
        "camera": (25, 14, 4.0, 50), "target": (0, -0.2, 0.75), "poster": 0.35,
    },
    "hack-squat": {
        "make": make_hack_squat,
        "steps": [("lower", 2.5, "eccentric", 1.0), ("bottom", 0.4, "hold", 1.0), ("drive", 1.2, "concentric", 0.0),
                  ("top", 0.3, "hold", 0.0)],
        "camera": (88, 4, 4.6, 50), "target": (0, 0.3, 1.0), "poster": 0.4,
    },
    "face-pull": {
        "make": make_face_pull,
        "steps": [("pull", 1.2, "concentric", 1.0), ("squeeze", 0.8, "hold", 1.0), ("return", 2.0, "eccentric", 0.0),
                  ("reach", 0.3, "hold", 0.0)],
        "camera": (72, 8, 4.4, 50), "target": (0, -0.4, 1.20), "poster": 0.4,
    },
    "overhead-cable-ext": {
        "make": make_overhead_cable_ext,
        "steps": [("lower", 2.0, "eccentric", 1.0), ("bottom", 0.4, "hold", 1.0), ("extend", 1.0, "concentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (65, 6, 4.4, 50), "target": (0, 0.2, 1.05), "poster": 0.4,
    },
    "rope-tricep-pushdown": {
        "make": make_rope_pushdown,
        "steps": [("push", 1.0, "concentric", 1.0), ("bottom", 0.4, "hold", 1.0), ("return", 2.0, "eccentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (65, 6, 4.4, 50), "target": (0, -0.2, 1.05), "poster": 0.4,
    },
    "cable-crunch": {
        "make": make_cable_crunch,
        "steps": [("crunch", 1.5, "concentric", 1.0), ("bottom", 0.5, "hold", 1.0), ("return", 2.0, "eccentric", 0.0),
                  ("top", 0.4, "hold", 0.0)],
        "camera": (62, 8, 3.6, 50), "target": (0, -0.15, 0.70), "poster": 0.4,
    },
    "deadlift": {
        "make": make_deadlift,
        "steps": [("lift", 1.5, "concentric", 0.0), ("top", 0.5, "hold", 0.0), ("lower", 2.0, "eccentric", 1.0),
                  ("floor", 0.5, "hold", 1.0)],
        "camera": (44, 10, 4.0, 50), "target": (0, -0.10, 0.78), "poster": 0.3,
    },
})
for _k, _v in EXERCISES.items():
    _v["timeline"] = Timeline(_v["steps"])


# ---------------------------------------------------------------------------------------------------------------------
# One clip

def measure(c, ex_id, info, bar_r, extra):
    i2 = dict(info)
    has_bar = "bar" in info
    if not has_bar:
        i2["bar"] = Vector((0, 50, 50))
        i2["grip"] = [Vector((1, 50, 50)), Vector((-1, 50, 50))]
    m = p.measure_frame(c.B, c.parts, ex_id, i2, bar_r)
    if not has_bar:
        for k in ("hand_bar_cm", "bar_body_cm", "bar_back_cm", "bar_legs_cm", "bar", "grip_x", "grip_outside_legs_cm"):
            m.pop(k, None)
    pts, cats, kinds = eval_points(c)
    if has_bar and info.get("tilt"):
        # The bar is not quite level (see lockout): measure each hand against the bar where that hand holds it.
        gaps = []
        for g, sx in zip(info["grip"], (1, -1)):
            hs = (cats == "hand") & (np.abs(pts[:, 0] - g.x) < 0.06)
            gaps.append(float(np.hypot(pts[hs, 1] - g.y, pts[hs, 2] - (g.z + sx * info["tilt"])).min() - bar_r) * 100)
        m["hand_bar_cm"] = min(gaps)
    x = {}
    for cat in ("head", "trunk", "leg", "foot", "hand", "forearm", "upperarm"):
        s = cats == cat
        x[f"low_{cat}_cm"] = float(pts[s, 2].min()) * 100 if s.any() else 999.0
    pb = c.B.rig.pose.bones
    mw = c.B.rig.matrix_world
    for s in "lr":
        m["joints"][f"heel_{s}"] = list(mw @ (pb[f"foot_{s}"].matrix @ c.heel_local[s]))
        m["joints"][f"hand_{s}"] = list(mw @ pb[f"middle_01_{s}"].head)
    m["joints"]["head"] = list(mw @ pb["head"].head)
    m["joints"]["neck"] = list(mw @ pb["neck_01"].head)
    m["joints"]["pelvis"] = list(mw @ pb["pelvis"].head)
    for n, v in spine_joints(c.B.rig).items():
        m["joints"][f"sp_{n}"] = v
    m["head_dir"] = list((mw.to_3x3() @ pb["head"].matrix.to_3x3() @ c.head_up_local).normalized())
    if getattr(c, "through", None) is None:
        c.through = pass_through.Through(c.B, c.parts)
    m["through"] = c.through.measure()
    m["contact"] = contact.measure(c, pts, cats, kinds, m["joints"])
    if extra:
        x.update({k: float(v) for k, v in extra(info, pts, cats, kinds).items()})
    for k, v in info.items():
        if isinstance(v, (int, float)) and k not in ("toe_out",):
            x[k] = float(v)
    m["x"] = x
    return m


SPINE = ("pelvis", "spine_01", "spine_02", "spine_03", "neck_01")


def spine_joints(rig, rest=False):
    """The spine's joints in world space, posed or at rest: the neutral-spine check compares their curve with the
    body's own at rest."""
    mw = rig.matrix_world
    return {n: list(mw @ (rig.data.bones[n].head_local if rest else rig.pose.bones[n].head)) for n in SPINE}


def heel_points(c):
    """The back-bottom corner of each shoe in its foot bone's frame, and the head's up direction, at rest."""
    B = c.B
    shoe = next(o for o in B.meshes if "shoes" in o.name)
    s = p.mesh_world(shoe)
    c.heel_local = {}
    for side, sx in (("l", 1), ("r", -1)):
        q = s[s[:, 0] * sx > 0]
        heel = Vector((float(np.median(q[q[:, 1] > q[:, 1].max() - 0.02, 0])), float(q[:, 1].max()), float(q[:, 2].min())))
        c.heel_local[side] = B.rig.data.bones[f"foot_{side}"].matrix_local.inverted() @ heel
    c.head_up_local = B.rig.data.bones["head"].matrix_local.to_3x3().inverted() @ Vector((0, 0, 1))


def build_clip(body, ex_id, source):
    bpy.ops.wm.open_mainfile(filepath=source)
    ex = EXERCISES[ex_id]
    tl = ex["timeline"]
    c = Ctx(body)
    heel_points(c)
    B, P = c.B, c.P
    solve, extra, bar_r = ex["make"](c)
    p.PHASES[ex_id] = tl.phases
    p.paint_working(B, ex_id)
    p.set_materials(B)
    sc = bpy.context.scene
    infos = []
    for f in range(tl.frames + 1):
        u = tl.u(f)
        info = settle(c, lambda: solve(u, f))
        P.key(f)
        for name, m in info.get("props", {}).items():
            o = c.props[name]
            o.rotation_mode = "QUATERNION"
            loc, rot, scl = m.decompose()
            o.location, o.rotation_quaternion, o.scale = loc, rot, scl
            for path in ("location", "rotation_quaternion", "scale"):
                o.keyframe_insert(path, frame=f)
        for name, v in info.pop("shapes", {}).items():
            set_shape(c, name, v, f)
        info["u"] = u
        infos.append(info)
    sc.frame_start, sc.frame_end = 0, tl.frames - 1
    frames = []
    for f in range(tl.frames + 1):
        sc.frame_set(f)
        m = measure(c, ex_id, infos[f], bar_r, extra)
        m["f"], m["t"] = f, f / FPS
        frames.append(m)
    meta = {"body": body, "exercise": ex_id, "fps": FPS, "frames": tl.frames, "phases": tl.phases, "bar_r": bar_r,
            "shoulder_x": B.shoulder.x, "height": B.height, "status": "needs coach review",
            "tint": list(illustrated.MUSCLE_WEIGHTS[ex_id]), "thigh": B.thigh, "shank": B.shank, "upper": B.upper,
            "fore": B.fore, "spine_rest": spine_joints(B.rig, rest=True)}
    tgt = bpy.data.objects.new("look", None)
    sc.collection.objects.link(tgt)
    tgt.location = Vector(ex["target"]) * (B.height / 1.80) if ex.get("scale_target", True) else Vector(ex["target"])
    p.studio(tgt, {"three-quarter": ex["camera"]})
    kit_materials()
    framing.fit(B.meshes, ex.get("whole", ()))
    os.makedirs(os.path.join(p.ROOT, "out", "measures"), exist_ok=True)
    with open(os.path.join(p.ROOT, "out", "measures", f"{ex_id}.{body}.json"), "w") as fh:
        json.dump(p.rounded({"meta": meta, "frames": frames}), fh, separators=(",", ":"))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(p.BUILD, f"{ex_id}.{body}.blend"))
    print("CLIP", ex_id, body, "frames", tl.frames)
