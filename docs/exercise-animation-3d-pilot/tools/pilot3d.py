# The 3D pilot, run inside Blender: poses an MPFB body through an exercise from the 2D pilot's form specs, sets up the
# studio, tints the working muscles and measures every frame from the deformed meshes.
#
# World axes: x to the body's left, y backwards (the body faces -y), z up. Metres.
# Bones are posed by building each bone's armature-space matrix top-down (Poser), so the result is exact and needs no
# constraint evaluation: feet and hands are placed with two-bone IK, then the bones are aimed at the solved joints.
import json
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
PILOT2D = os.path.normpath(os.path.join(ROOT, "..", "exercise-animation-pilot"))
BUILD = os.path.join(ROOT, "build")
FPS = 30
D = math.radians
R2D = math.degrees

# Performance, the 4 Cores' purple (apps/mobile/src/ui/tokens.ts, light). Used at low strength over skin and cloth.
PERFORMANCE = (0x8E / 255, 0x2D / 255, 0xE2 / 255)
TINT = {"skin": 0.5, "cloth": 0.3}  # dark cloth shows the tint at a lower strength than skin
HAIR = "#2E241E"  # the CC0 hair textures are light; multiplied down to a dark brown

# Phases, copied from the 2D pilot (tools/exercises.ts), so the rules mean the same thing.
PHASES = {
    "back-squat": [("descent", 0, 2.0, "eccentric"), ("bottom", 2.0, 2.3, "hold"), ("ascent", 2.3, 3.5, "concentric"), ("top", 3.5, 4.1, "hold")],
    "romanian-deadlift": [("descent", 0, 2.5, "eccentric"), ("bottom", 2.5, 2.8, "hold"), ("ascent", 2.8, 4.3, "concentric"), ("top", 4.3, 4.8, "hold")],
    "pull-up": [("pull", 0, 1.2, "concentric"), ("top", 1.2, 1.5, "hold"), ("lower", 1.5, 3.3, "eccentric"), ("hang", 3.3, 3.8, "hold")],
}


# ---------------------------------------------------------------------------------------------------------------------
# 2D keyframes: the time profile of every clip comes from the checked 2D clip.

class Keys:
    def __init__(self, ex_id):
        with open(os.path.join(PILOT2D, "keyframes", f"{ex_id}.json")) as f:
            kf = json.load(f)
        self.frames = kf["frames"]
        self.channels = kf["channels"]
        self.keys = kf["keys"]

    def at(self, frame):
        ks = self.keys
        f = frame % self.frames if frame != self.frames else frame
        for i in range(len(ks) - 1):
            a, b = ks[i], ks[i + 1]
            if a[0] <= f <= b[0]:
                u = 0 if b[0] == a[0] else (f - a[0]) / (b[0] - a[0])
                return {c: a[j + 1] + (b[j + 1] - a[j + 1]) * u for j, c in enumerate(self.channels)}
        last = ks[-1]
        return {c: last[j + 1] for j, c in enumerate(self.channels)}


# ---------------------------------------------------------------------------------------------------------------------
# Posing

def depth_order(arm):
    def depth(b):
        n = 0
        while b.parent:
            b, n = b.parent, n + 1
        return n
    return sorted(arm.data.bones, key=depth)


class Poser:
    """Armature-space pose matrices, built top-down. Unset bones follow their parent rigidly."""

    def __init__(self, arm):
        self.arm = arm
        self.order = [b.name for b in depth_order(arm)]
        self.rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
        self.length = {b.name: b.length for b in arm.data.bones}
        self.parent = {b.name: (b.parent.name if b.parent else None) for b in arm.data.bones}
        self.pose = {}

    def reset(self):
        self.pose = {}

    def follow(self, name):
        p = self.parent[name]
        if p is None:
            return self.rest[name].copy()
        return self.matrix(p) @ self.rest[p].inverted() @ self.rest[name]

    def matrix(self, name):
        if name not in self.pose:
            self.pose[name] = self.follow(name)
        return self.pose[name]

    def head(self, name):
        return self.matrix(name).translation.copy()

    def tail(self, name):
        m = self.matrix(name)
        return m.translation + m.to_3x3().col[1] * self.length[name]

    def set(self, name, rot3=None, head=None):
        m = self.follow(name)
        h = m.translation.copy() if head is None else Vector(head)
        r = m.to_3x3() if rot3 is None else rot3
        self.pose[name] = Matrix.Translation(h) @ r.to_4x4()

    def rotate(self, name, rot3, head=None):
        """Rotate the bone's followed orientation by a world rotation."""
        m = self.follow(name)
        self.set(name, rot3 @ m.to_3x3(), head)

    def aim(self, name, target, twist=0.0):
        """Point the bone's Y axis at target with the least swing from where its parent carries it."""
        m = self.follow(name)
        h = m.translation.copy()
        r = m.to_3x3()
        d = (Vector(target) - h).normalized()
        q = r.col[1].rotation_difference(d)
        r = q.to_matrix() @ r
        if twist:
            r = Matrix.Rotation(twist, 3, d) @ r
        self.pose[name] = Matrix.Translation(h) @ r.to_4x4()

    def local(self, name, rot3_local):
        """Rotate in the bone's own frame (finger curls)."""
        m = self.follow(name)
        self.pose[name] = m @ rot3_local.to_4x4()

    def fill(self):
        for n in self.order:
            self.matrix(n)

    def basis(self, name):
        p = self.parent[name]
        if p is None:
            return self.rest[name].inverted() @ self.pose[name]
        return (self.rest[p].inverted() @ self.rest[name]).inverted() @ self.pose[p].inverted() @ self.pose[name]

    def apply(self):
        """Set the pose on the rig without keying it (for measuring a trial pose)."""
        self.fill()
        for pb in self.arm.pose.bones:
            pb.rotation_mode = "QUATERNION"
            loc, rot, _ = self.basis(pb.name).decompose()
            pb.location = loc
            pb.rotation_quaternion = rot

    def key(self, frame):
        self.fill()
        for pb in self.arm.pose.bones:
            pb.rotation_mode = "QUATERNION"
            b = self.basis(pb.name)
            loc, rot, _ = b.decompose()
            pb.location = loc
            pb.rotation_quaternion = rot
            pb.keyframe_insert("location", frame=frame)
            pb.keyframe_insert("rotation_quaternion", frame=frame)


def two_bone(a, t, l1, l2, pole):
    """Middle joint of a two-link chain from a to t, bending towards pole (a direction)."""
    a, t, pole = Vector(a), Vector(t), Vector(pole)
    d = (t - a).length
    d = min(d, l1 + l2 - 1e-4)
    u = (t - a).normalized()
    x = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
    h = math.sqrt(max(l1 * l1 - x * x, 0.0))
    p = pole - u * pole.dot(u)
    p.normalize()
    return a + u * x + p * h


def rot_x(deg):
    return Matrix.Rotation(D(deg), 3, "X")


def rot_z(deg):
    return Matrix.Rotation(D(deg), 3, "Z")


# ---------------------------------------------------------------------------------------------------------------------
# The body as built

def objects():
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    body = next(o for o in bpy.data.objects if o.name.endswith(".body"))
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == rig]
    return rig, body, meshes


def mesh_world(obj, dg=None):
    dg = dg or bpy.context.evaluated_depsgraph_get()
    e = obj.evaluated_get(dg)
    m = e.to_mesh()
    n = len(m.vertices)
    co = np.empty(n * 3, dtype=np.float64)
    m.vertices.foreach_get("co", co)
    co = co.reshape(n, 3)
    mw = np.array(e.matrix_world)
    co = co @ mw[:3, :3].T + mw[:3, 3]
    e.to_mesh_clear()
    return co


class Body:
    """Rest measurements of one built body."""

    def __init__(self, name):
        self.name = name
        self.rig, self.body, self.meshes = objects()
        bones = self.rig.data.bones
        h = lambda n: (self.rig.matrix_world @ bones[n].head_local).copy()
        t = lambda n: (self.rig.matrix_world @ bones[n].tail_local).copy()
        self.hip = h("thigh_l")
        self.knee = h("calf_l")
        self.ankle = h("foot_l")
        self.ball = h("ball_l")
        self.toe = t("ball_l")
        self.shoulder = h("upperarm_l")
        self.elbow = h("lowerarm_l")
        self.wrist = h("hand_l")
        self.thigh = (self.knee - self.hip).length
        self.shank = (self.ankle - self.knee).length
        self.upper = (self.elbow - self.shoulder).length
        self.fore = (self.wrist - self.elbow).length
        self.pelvis_head = h("pelvis")
        self.hip_centre = Vector((0, self.hip.y, self.hip.z))
        self.shoulder_centre = Vector((0, self.shoulder.y, self.shoulder.z))
        self.height = max(mesh_world(o)[:, 2].max() for o in self.meshes)
        shoe = next(o for o in self.meshes if "shoes" in o.name)
        s = mesh_world(shoe)
        s = s[s[:, 0] > 0]
        self.heel_y = float(s[:, 1].max())
        self.toe_y = float(s[:, 1].min())
        self.sole_z = float(s[:, 2].min())
        # Chin: the front-most midline point of the jaw.
        b = mesh_world(self.body)
        head_z = h("head").z
        mid = b[(np.abs(b[:, 0]) < 0.008) & (b[:, 2] > head_z - 0.10) & (b[:, 2] < head_z - 0.07)]
        c = mid[np.argmin(mid[:, 1])]
        self.chin_local = self.local_point("head", Vector(c))
        print(f"BODY {name}: height {self.height:.3f}, thigh {self.thigh:.3f}, shank {self.shank:.3f}, upper {self.upper:.3f}, "
              f"fore {self.fore:.3f}, shoulder x {self.shoulder.x:.3f}, hip x {self.hip.x:.3f}, chin {tuple(round(v, 3) for v in c)}")

    def local_point(self, bone, p):
        return self.rig.data.bones[bone].matrix_local.inverted() @ p

    @property
    def midfoot_rest_y(self):
        return (self.heel_y + self.toe_y) / 2


# ---------------------------------------------------------------------------------------------------------------------
# Shared pose pieces

FINGERS = ["index", "middle", "ring", "pinky"]


FINGER_R = 0.011  # half a finger's thickness: the bone axis stays this far off the bar's surface


def wrap_finger(P, bones, bar_yz, bar_r, palm, max_curl=(85, 100, 75), local_x=False):
    """Curl a finger round a bar (axis along x): each joint bends towards the palm as far as it can while the rest
    of the finger, still straight, stays clear of the bar. The base passes over the bar, the next joints wrap it."""
    by, bz = bar_yz
    axis = P.follow(bones[0]).to_3x3().col[1].cross(palm).normalized()

    def clear(name):
        h, t = P.head(name), P.tail(name)
        return min(math.hypot(h.y + (t.y - h.y) * u - by, h.z + (t.z - h.z) * u - bz) for u in (0.0, 0.25, 0.5, 0.75, 1.0))

    def curl(i, deg):
        for n in bones[i:]:
            P.pose.pop(n, None)
        if local_x:
            P.local(bones[i], Matrix.Rotation(D(deg), 3, "X"))
            return
        m = P.follow(bones[i]).to_3x3()
        P.set(bones[i], Matrix.Rotation(D(deg), 3, axis) @ m)

    def ok(i):
        return min(clear(n) for n in bones[i:]) >= bar_r + FINGER_R

    for i, mx in enumerate(max_curl):
        curl(i, 0.0)
        if not ok(i):
            continue
        lo, hi = 0.0, float(mx)
        for _ in range(16):
            mid = (lo + hi) / 2
            curl(i, mid)
            if ok(i):
                lo = mid
            else:
                hi = mid
        curl(i, lo)
    # The last segment is free to close onto the bar.
    last = len(bones) - 1
    lo, hi = 0.0, float(max_curl[last])
    for _ in range(16):
        mid = (lo + hi) / 2
        curl(last, mid)
        if clear(bones[last]) >= bar_r + FINGER_R:
            lo = mid
        else:
            hi = mid
    curl(last, lo)


def grip_fingers(P, side, bar_yz, bar_r):
    palm = P.matrix(f"hand_{side}").to_3x3().col[2]
    for f in FINGERS:
        wrap_finger(P, [f"{f}_0{i}_{side}" for i in (1, 2, 3)], bar_yz, bar_r, palm)
    # The thumb closes round the bar from the other side, about its own X axis.
    wrap_finger(P, [f"thumb_0{i}_{side}" for i in (1, 2, 3)], bar_yz, bar_r, palm, max_curl=(30, 30, 25), local_x=True)


def place_foot(P, B, side, ankle, toe_out):
    """Foot flat on the floor at its rest pitch, turned out about the ankle, ball and toes following."""
    sx = 1 if side == "l" else -1
    rest = P.rest[f"foot_{side}"].to_3x3()
    P.set(f"foot_{side}", rot_z(sx * toe_out) @ rest, head=ankle)


def leg_ik(P, side, ankle, pole, track=None):
    """Two-bone leg. With track (degrees of toe-out), the pole is turned until the knee, seen from above, sits on
    the line of the foot: knees over the toes."""
    hip = P.head(f"thigh_{side}")
    l1 = (P.rest[f"calf_{side}"].translation - P.rest[f"thigh_{side}"].translation).length
    l2 = (P.rest[f"foot_{side}"].translation - P.rest[f"calf_{side}"].translation).length
    if track is not None:
        sx = 1 if side == "l" else -1
        foot = Vector((sx * math.sin(D(track)), -math.cos(D(track)), 0))

        def off(az):
            k = two_bone(hip, ankle, l1, l2, Vector((sx * math.sin(D(az)), -math.cos(D(az)), 0.1)))
            h = Vector((k.x - ankle.x, k.y - ankle.y, 0))
            return sx * (foot.x * h.y - foot.y * h.x) if h.length > 1e-4 else 0.0

        az = bisect(off, track - 30, track + 70) if off(track - 30) * off(track + 70) < 0 else track
        pole = Vector((sx * math.sin(D(az)), -math.cos(D(az)), 0.1))
    knee = two_bone(hip, ankle, l1, l2, pole)
    P.aim(f"thigh_{side}", knee)
    P.aim(f"calf_{side}", ankle)
    return knee


def arm_ik(P, side, wrist, pole):
    sh = P.head(f"upperarm_{side}")
    l1 = (P.rest[f"lowerarm_{side}"].translation - P.rest[f"upperarm_{side}"].translation).length
    l2 = (P.rest[f"hand_{side}"].translation - P.rest[f"lowerarm_{side}"].translation).length
    elbow = two_bone(sh, wrist, l1, l2, pole)
    aim_child(P, f"upperarm_{side}", f"lowerarm_{side}", elbow)
    aim_child(P, f"lowerarm_{side}", f"hand_{side}", wrist)
    return elbow


def aim_child(P, name, child, target):
    """Aim a bone so its child's head lands on target (the child's head may sit off the bone's own axis)."""
    P.aim(name, target)
    for _ in range(3):
        h = P.head(name)
        c = P.follow(child).translation
        q = (c - h).rotation_difference(Vector(target) - h)
        P.set(name, q.to_matrix() @ P.matrix(name).to_3x3())


# Wrist to the bar's axis: along the hand and out of the palm, for a closed grip on a 25 to 32 mm bar.
GRIP_ALONG = 0.100
GRIP_OUT = 0.036  # for a 28 mm bar; thicker bars sit further out of the palm


def grip_out(bar_r):
    return GRIP_OUT + 1.5 * (bar_r - 0.014)


def hand_on_bar(P, side, grip, palm_hint, elbow_pole, bar_r, iters=4, hand_dir=None):
    """Hand closed on a bar along x at grip. palm_hint: rough direction from the palm to the bar.
    hand_dir fixes the hand on the bar (the wrist bends instead), as when hanging from it."""
    sh = P.head(f"upperarm_{side}")
    hdir = (grip - sh).normalized() if hand_dir is None else Vector(hand_dir).normalized()
    hdir.x = 0.0
    hdir.normalize()
    if hand_dir is not None:
        iters = 0
    pn = Vector(palm_hint).normalized()
    for _ in range(iters):
        pn = pn - hdir * pn.dot(hdir)
        pn.normalize()
        wrist = grip - hdir * GRIP_ALONG - pn * grip_out(bar_r)
        elbow = arm_ik(P, side, wrist, elbow_pole)
        hdir = (wrist - elbow).normalized()
        hdir.x = 0.0  # the hand lies square across the bar; the wrist takes the sideways angle
        hdir.normalize()
    pn = Vector(palm_hint) - hdir * Vector(palm_hint).dot(hdir)
    pn.normalize()
    wrist = grip - hdir * GRIP_ALONG - pn * grip_out(bar_r)
    arm_ik(P, side, wrist, elbow_pole)
    # Bar axis is x: the palm normal must be square to it.
    pn = pn - Vector((1, 0, 0)) * pn.x
    pn.normalize()
    y = hdir
    z = (pn - y * pn.dot(y)).normalized()
    x = y.cross(z)
    P.set(f"hand_{side}", Matrix((x, y, z)).transposed())
    grip_fingers(P, side, (grip.y, grip.z), bar_r)
    return wrist


def straight_arm_grip(P, side, direction, palm_hint, bar_r):
    """Arm straight along direction from the shoulder; the hand closes on a bar along x. Returns the bar point."""
    sh = P.head(f"upperarm_{side}")
    l1 = (P.rest[f"lowerarm_{side}"].translation - P.rest[f"upperarm_{side}"].translation).length
    l2 = (P.rest[f"hand_{side}"].translation - P.rest[f"lowerarm_{side}"].translation).length
    d = Vector(direction).normalized()
    wrist = sh + d * (l1 + l2 - 0.0001)
    elbow_pole = Vector((1 if side == "l" else -1, 0.6, 0))
    arm_ik(P, side, wrist, elbow_pole)
    hdir = Vector((0, d.y, d.z)).normalized()
    pn = Vector(palm_hint) - hdir * Vector(palm_hint).dot(hdir)
    pn.normalize()
    x = hdir.cross(pn)
    P.set(f"hand_{side}", Matrix((x, hdir, pn)).transposed())
    grip = wrist + hdir * GRIP_ALONG + pn * grip_out(bar_r)
    grip_fingers(P, side, (grip.y, grip.z), bar_r)
    return grip


def trunk_pose(P, B, hip_centre, lean, neck=0.0, head=0.0, spine_share=(0.0, 0.0, 0.0)):
    """Pelvis and spine: the line hip-centre to shoulder-centre leans `lean` degrees forward (negative is back)."""
    rest_lean = R2D(math.atan2(-(B.shoulder_centre.y - B.hip_centre.y), B.shoulder_centre.z - B.hip_centre.z))
    total = lean - rest_lean
    pel = total * (1 - sum(spine_share))
    r = rot_x(pel)
    ph = Vector(hip_centre) - r @ (B.hip_centre - B.pelvis_head)
    P.set("pelvis", r @ P.rest["pelvis"].to_3x3(), head=ph)
    for i, s in enumerate(spine_share):
        if s:
            P.rotate(f"spine_0{i + 1}", rot_x(total * s))
    if neck:
        P.rotate("neck_01", rot_x(neck))
    if head:
        P.rotate("head", rot_x(head))


def lean_of(P):
    hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
    sc = (P.head("upperarm_l") + P.head("upperarm_r")) / 2
    return R2D(math.atan2(-(sc.y - hc.y), sc.z - hc.z))


def bisect(fn, lo, hi, iters=40):
    flo = fn(lo)
    for _ in range(iters):
        mid = (lo + hi) / 2
        fm = fn(mid)
        if (fm > 0) == (flo > 0):
            lo, flo = mid, fm
        else:
            hi = mid
    return (lo + hi) / 2


# ---------------------------------------------------------------------------------------------------------------------
# Equipment

class Barbell:
    def __init__(self, female):
        # Men's 20 kg bar: 2.20 m, 28 mm shaft. Women's 15 kg bar: 2.01 m, 25 mm shaft. Sleeves 50 mm. Plates 450 mm.
        self.length = 2.01 if female else 2.20
        self.r = 0.0125 if female else 0.014
        self.inner = 1.31  # between the collars, both bars
        self.plate_r = 0.225


class PullUpBar:
    r = 0.016  # 32 mm


def stance(B, half_width, toe_out):
    """Ankle positions for a stance, with the ankle at its rest height and fore-aft place."""
    z = B.ankle.z - B.sole_z  # MPFB grounds the bare foot; the shoe sole sits below it
    return Vector((half_width, B.ankle.y, z)), Vector((-half_width, B.ankle.y, z)), toe_out


def midfoot_y(B, ankle_y):
    return ankle_y + (B.midfoot_rest_y - B.ankle.y)


# ---------------------------------------------------------------------------------------------------------------------
# Exercises. Each returns a function frame -> dict of things the checks need that are not bones (bar, grip points).

def sagittal_hip(B, ankle, knee_deg, ankle_deg, toe_out):
    """Hip-joint centre from shank tilt and knee flexion (2D channels), on this body's segment lengths."""
    a, k = D(ankle_deg), D(knee_deg)
    fwd = B.shank * math.sin(a) + B.thigh * math.sin(a - k)
    up = B.shank * math.cos(a) + B.thigh * math.cos(a - k)
    c = math.cos(D(toe_out))
    return Vector((0, ankle.y - fwd * c, ankle.z + up))


def solve_back_squat(P, B, kf, bar, female):
    toe_out = 15
    half = B.hip.x * 1.85
    al, ar, _ = stance(B, half, toe_out)
    al.y = ar.y = 0.0  # midfoot over the origin, roughly
    mid_y = midfoot_y(B, al.y)
    # The bar sits on the upper traps (high bar): a point behind the base of the neck, in spine_03's frame.
    neck = P.rest["neck_01"].translation
    bar_rest = Vector((0, neck.y + 0.085, neck.z - 0.035))
    bar_local = P.rest["spine_03"].inverted() @ bar_rest
    grip_x = B.shoulder.x + (0.17 if not female else 0.15)

    def pose(frame):
        a = kf.at(frame)
        hc = sagittal_hip(B, al, a["knee"], a["ankle"], toe_out)

        def bar_at(lean):
            P.reset()
            trunk_pose(P, B, hc, lean, neck=-0.45 * lean, head=-0.1 * lean)
            return P.matrix("spine_03") @ bar_local

        lean = bisect(lambda l: bar_at(l).y - mid_y, -10, 70)
        b = bar_at(lean)
        for side, ank, sx in (("l", al, 1), ("r", ar, -1)):
            leg_ik(P, side, ank, None, track=toe_out)
            place_foot(P, B, side, ank, toe_out)
            g = Vector((sx * grip_x, b.y, b.z))
            hand_on_bar(P, side, g, palm_hint=(0, -1, 0.5), elbow_pole=(sx * 0.35, 0.8, -1), bar_r=bar.r)
        return {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))], "midfoot_y": mid_y,
                "ankles": [al, ar], "toe_out": toe_out}

    return pose


RDL_GRIP_OUT = {"male": 0.14, "female": 0.13}  # hand outside the hip joint (m): just outside the thighs


def solve_romanian_deadlift(P, B, kf, bar, female, front):
    toe_out = 6
    half = B.hip.x * 1.05
    al, ar, _ = stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = midfoot_y(B, al.y)
    grip_x = B.hip.x + RDL_GRIP_OUT["female" if female else "male"]
    arm = (B.upper + B.fore) - 0.002

    def pose(frame, swing=None):
        a = kf.at(frame)
        hc = sagittal_hip(B, al, a["knee"], a["ankle"], toe_out)
        P.reset()
        lean = a["trunk"]
        trunk_pose(P, B, hc, lean, neck=-0.2 * lean, head=-0.12 * lean)
        for side, ank, sx in (("l", al, 1), ("r", ar, -1)):
            leg_ik(P, side, ank, None, track=toe_out)
            place_foot(P, B, side, ank, toe_out)
        sh = P.head("upperarm_l")
        reach = arm - 0.0001
        vert = math.sqrt(max(reach * reach - (grip_x - sh.x) ** 2, 1e-6))

        def dir_for(swing):
            # Straight arm from the shoulder to above the grip line, swung fore-aft by `swing` degrees.
            return Vector((grip_x - sh.x, -math.sin(D(swing)) * vert, -math.cos(D(swing)) * vert))

        def bar_for(swing):
            d = dir_for(swing).normalized()
            w = sh + d * reach
            h = Vector((0, d.y, d.z)).normalized()
            pn = Vector((0, 1, 0)) - h * h.y
            pn.normalize()
            return w + h * GRIP_ALONG + pn * grip_out(bar.r)

        # Swing the straight arms until the bar just touches the front of the legs.
        def gap(swing):
            b = bar_for(swing)
            return front(P, b.z) - bar.r - 0.004 - b.y

        if swing is None:
            lo, hi = -35.0, 45.0
            swing = bisect(gap, lo, hi) if gap(lo) * gap(hi) < 0 else (lo if gap(lo) > 0 else hi)
        b = None
        for side, sx in (("l", 1), ("r", -1)):
            d = dir_for(swing)
            d = Vector((sx * d.x, d.y, d.z))
            g = straight_arm_grip(P, side, d, (0, 1, 0), bar.r)
            b = Vector((0, g.y, g.z)) if b is None else b
        b = Vector((0, b.y, b.z))
        return {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))], "midfoot_y": mid_y,
                "ankles": [al, ar], "toe_out": toe_out, "swing": swing}

    return pose


PULL_HAND_DIR = (0, -0.05, 1)
HANG_ELBOW = 173.5  # inside angle at the dead hang, as in the 2D clip


def solve_pull_up(P, B, kf, bar_z, female):
    grip_x = B.shoulder.x * (1.32 if not female else 1.30)
    keys = [kf.at(f) for f in range(kf.frames + 1)]
    e = [k["elbow"] for k in keys]
    e_lo, e_hi = min(e), max(e)
    chin_target = bar_z + PullUpBar.r + 0.03
    reach = B.upper + B.fore + GRIP_ALONG

    def body(rise, a, hc):
        P.reset()
        elev = 16 - 22 * rise  # clavicles: shrugged at the hang, pulled down at the top
        lean = -4 - 8 * rise  # a slight lean back as the chest comes up
        trunk_pose(P, B, hc, lean, neck=-14 * rise, head=-4 * rise)
        for side, sx in (("l", 1), ("r", -1)):
            c = P.head(f"clavicle_{side}")
            L = P.length[f"clavicle_{side}"]
            P.aim(f"clavicle_{side}", c + Vector((sx * math.cos(D(elev)), 0.01, math.sin(D(elev)))) * L)
        # Legs together, a little hip and knee bend, toes pointed (2D channels).
        for side in ("l", "r"):
            th = P.head(f"thigh_{side}")
            knee = th + rot_x(lean - a["hip"]) @ Vector((0, 0, -1)) * B.thigh
            knee.x = th.x * 0.8
            P.aim(f"thigh_{side}", knee)
            ank = knee + rot_x(lean - a["hip"] + a["knee"]) @ Vector((0, 0, -1)) * B.shank
            ank.x = th.x * 0.7
            P.aim(f"calf_{side}", ank)
            P.rotate(f"foot_{side}", rot_x(a["ankle"]))

    def pose(frame):
        a = keys[frame]
        rise = (a["elbow"] - e_lo) / (e_hi - e_lo)
        body(rise, a, Vector((0, 0, 0)))
        sc = (P.head("upperarm_l") + P.head("upperarm_r")) / 2
        # The wrist stays put (the hand is fixed on the bar). The elbow's inside angle goes from a near-straight
        # hang to whatever puts the chin over the bar, following the 2D timing, and sets the shoulder height.
        sh = P.head("upperarm_l")
        hd = Vector(PULL_HAND_DIR).normalized()
        pn = Vector((0, -1, 0)) - hd * -hd.y
        pn.normalize()
        w = Vector((grip_x, 0, bar_z)) - hd * GRIP_ALONG - pn * grip_out(PullUpBar.r)
        l1, l2 = B.upper, B.fore
        chin_rel = ((P.matrix("head") @ B.chin_local) - sh).z
        top_z = chin_target - chin_rel  # shoulder z with the chin over the bar

        def shoulder_z(drift):
            d_top = (w - Vector((sh.x, drift, top_z))).length
            c = (l1 * l1 + l2 * l2 - d_top * d_top) / (2 * l1 * l2)
            inner_top = math.degrees(math.acos(max(-1, min(1, c))))
            inner = HANG_ELBOW + (inner_top - HANG_ELBOW) * rise
            d = math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(D(inner)))
            return w.z - math.sqrt(max(d * d - (w.x - sh.x) ** 2 - (w.y - drift) ** 2, 0))

        # Shoulders drift behind the bar as they rise, and further while the chin passes it, so the face clears.
        drift = 0.075 * rise
        for _ in range(3):
            u = shoulder_z(drift) + chin_rel - (bar_z + PullUpBar.r)
            drift = 0.075 * rise + 0.055 * math.exp(-((u + 0.08) ** 2) / (2 * 0.06 ** 2))
        sh_z = shoulder_z(drift)
        target = Vector((0, drift, sh_z + (sc.z - sh.z)))
        body(rise, a, target - sc)
        for side, sx in (("l", 1), ("r", -1)):
            g = Vector((sx * grip_x, 0, bar_z))
            hand_on_bar(P, side, g, palm_hint=(0, -1, 0), elbow_pole=(sx * 1, -0.35, -0.4), bar_r=PullUpBar.r,
                        hand_dir=PULL_HAND_DIR)
        return {"bar": Vector((0, 0, bar_z)), "grip": [Vector((grip_x, 0, bar_z)), Vector((-grip_x, 0, bar_z))], "rise": rise}

    return pose


# ---------------------------------------------------------------------------------------------------------------------
# Legs as rigid pieces, for solving where the bar meets the front of the thighs (the checks use the real meshes).

LEG_BONES = ["thigh_l", "calf_l", "thigh_r", "calf_r"]


def dominant_bone_points(B, bone_names, min_weight=0.5):
    """Rest positions of every body and clothes vertex mostly weighted to one of bone_names, grouped by bone."""
    out = {n: [] for n in bone_names}
    for o in B.meshes:
        groups = {g.index: g.name for g in o.vertex_groups if g.name in bone_names}
        if not groups:
            continue
        co = mesh_world(o)  # rest (no pose keyed yet)
        # The evaluated mesh can drop vertices (mask modifiers); map through the original when counts differ.
        if len(co) != len(o.data.vertices):
            co = np.array([o.matrix_world @ v.co for v in o.data.vertices])
        for v in o.data.vertices:
            best, bw = None, min_weight
            for g in v.groups:
                if g.group in groups and g.weight > bw:
                    best, bw = groups[g.group], g.weight
            if best:
                out[best].append(co[v.index])
    return {n: np.array(p) for n, p in out.items() if len(p)}


def make_front(B, P):
    pts = dominant_bone_points(B, LEG_BONES)
    rest_inv = {n: np.array(P.rest[n].inverted()) for n in pts}

    def front(Pp, z, band=0.012):
        best = 9.0
        for n, p in pts.items():
            m = np.array(Pp.matrix(n)) @ rest_inv[n]
            q = p @ m[:3, :3].T + m[:3, 3]
            s = q[np.abs(q[:, 2] - z) < band]
            if len(s):
                best = min(best, float(s[:, 1].min()))
        return best

    return front


# ---------------------------------------------------------------------------------------------------------------------
# Studio: Cycles, transparent film with a shadow-catcher floor, so one render composites onto light and dark.

def material(name, colour, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m


def srgb(hexstr):
    h = hexstr.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# Plain training clothes: one flat colour each, so nothing printed on the source textures can show.
CLOTHES = {
    "t-shirt": "#4A4F57",
    "shorts": "#24272C",
    "sportsuit": "#3C4048",
    "shoes": "#E6E6E3",
}


def clothes_colour(name):
    n = name.lower()
    if "shoes" in n:
        return CLOTHES["shoes"]
    if "shirt" in n:
        return CLOTHES["t-shirt"]
    if "shorts" in n or "pants" in n:
        return CLOTHES["shorts"]
    if "sportsuit" in n:
        return CLOTHES["sportsuit"]
    return None


def tinted(base_node_tree, base_socket, mask_attr="work", strength=0.4):
    """Mix Performance over a base colour by the 'work' colour attribute."""
    nt = base_node_tree
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_type = "GEOMETRY"
    attr.attribute_name = mask_attr
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MIX"
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = strength
    nt.links.new(attr.outputs["Fac"], mul.inputs[0])
    nt.links.new(mul.outputs[0], mix.inputs["Factor"])
    mix.inputs["B"].default_value = (*srgb("#8E2DE2"), 1)
    return mix, base_socket


def set_materials(B):
    """Skin keeps its CC0 diffuse texture; everything else becomes plain. Both get the Performance tint."""
    for o in B.meshes:
        colour = clothes_colour(o.name)
        for slot in o.material_slots:
            m = slot.material
            if m is None:
                continue
            m.use_nodes = True
            nt = m.node_tree
            bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
            if colour:
                for n in list(nt.nodes):
                    nt.nodes.remove(n)
                out = nt.nodes.new("ShaderNodeOutputMaterial")
                bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
                bsdf.inputs["Roughness"].default_value = 0.85 if "shoes" not in o.name else 0.55
                nt.links.new(bsdf.outputs[0], out.inputs["Surface"])
                mix, _ = tinted(nt, None, strength=TINT["cloth"])
                mix.inputs["A"].default_value = (*srgb(colour), 1)
                nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
            elif bsdf is not None and any(h in o.name for h in ("short0", "bob0", "hair")):
                src = bsdf.inputs["Base Color"].links[0].from_socket if bsdf.inputs["Base Color"].links else None
                mul = nt.nodes.new("ShaderNodeMix")
                mul.data_type = "RGBA"
                mul.blend_type = "MULTIPLY"
                mul.inputs["Factor"].default_value = 1.0
                mul.inputs["B"].default_value = (*[min(1.0, c * 2.2) for c in srgb(HAIR)], 1)
                if src is not None:
                    nt.links.new(src, mul.inputs["A"])
                else:
                    mul.inputs["A"].default_value = bsdf.inputs["Base Color"].default_value
                nt.links.new(mul.outputs["Result"], bsdf.inputs["Base Color"])
            elif o == B.body and bsdf is not None:
                src = bsdf.inputs["Base Color"].links[0].from_socket if bsdf.inputs["Base Color"].links else None
                mix, _ = tinted(nt, None, strength=TINT["skin"])
                if src is not None:
                    nt.links.new(src, mix.inputs["A"])
                else:
                    mix.inputs["A"].default_value = bsdf.inputs["Base Color"].default_value
                nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])


def studio(view_target, cam_specs, res=720):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
    except Exception as e:  # CPU still works
        print("GPU setup failed", e)
    sc.cycles.samples = 16
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.fps = FPS
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Base Contrast"
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.9, 0.9, 0.92, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.3
    sc.world = world
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0))
    floor = bpy.context.object
    floor.name = "floor"
    floor.is_shadow_catcher = True
    floor.data.materials.append(material("floor", (0.8, 0.8, 0.8)))

    def area(name, loc, energy, size, colour=(1, 1, 1)):
        d = bpy.data.lights.new(name, "AREA")
        d.energy = energy
        d.size = size
        d.color = colour
        o = bpy.data.objects.new(name, d)
        sc.collection.objects.link(o)
        o.location = loc
        t = o.constraints.new("TRACK_TO")
        t.target = view_target
        t.track_axis = "TRACK_NEGATIVE_Z"
        t.up_axis = "UP_Y"
        return o

    # High, large soft boxes: short, soft floor shadows.
    area("key", (-1.6, -2.2, 4.6), 1300, 3.5, (1.0, 0.98, 0.95))
    fill = area("fill", (2.6, -2.6, 2.4), 450, 3.5, (0.95, 0.97, 1.0))
    rim = area("rim", (0.6, 3.0, 3.6), 520, 2.5)
    # Only the key light casts shadows, so the floor gets one soft shadow under the lifter.
    fill.data.use_shadow = False
    rim.data.use_shadow = False
    cams = {}
    for name, (az, el, dist, lens) in cam_specs.items():
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        co = bpy.data.objects.new(name, cd)
        sc.collection.objects.link(co)
        a, e = D(az), D(el)
        co.location = view_target.location + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
        t = co.constraints.new("TRACK_TO")
        t.target = view_target
        t.track_axis = "TRACK_NEGATIVE_Z"
        t.up_axis = "UP_Y"
        cams[name] = co
    return cams


def cylinder(name, r, length, loc, axis="X", mat=None, verts=40):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=length, location=loc)
    o = bpy.context.object
    o.name = name
    if axis == "X":
        o.rotation_euler = (0, D(90), 0)
    elif axis == "Y":
        o.rotation_euler = (D(90), 0, 0)
    bpy.ops.object.shade_smooth()
    if mat:
        o.data.materials.append(mat)
    return o


def make_barbell(bar, plates=1):
    steel = material("steel", (0.62, 0.63, 0.65), rough=0.32, metal=1.0)
    rubber = material("plate", srgb("#2A2C30"), rough=0.75)
    root = bpy.data.objects.new("barbell", None)
    bpy.context.scene.collection.objects.link(root)
    parts = [cylinder("shaft", bar.r, bar.inner, (0, 0, 0), mat=steel)]
    sleeve = (bar.length - bar.inner) / 2 - 0.03
    for sx in (1, -1):
        parts.append(cylinder(f"collar{sx}", 0.032, 0.03, (sx * (bar.inner / 2 + 0.015), 0, 0), mat=steel))
        parts.append(cylinder(f"sleeve{sx}", 0.025, sleeve, (sx * (bar.inner / 2 + 0.03 + sleeve / 2), 0, 0), mat=steel))
        for i in range(plates):
            x = sx * (bar.inner / 2 + 0.03 + 0.035 + i * 0.065)
            parts.append(cylinder(f"plate{sx}{i}", bar.plate_r, 0.06, (x, 0, 0), mat=rubber, verts=64))
    for p in parts:
        p.parent = root
    return root


def make_pullup_rig(bar_z):
    steel = material("steel", (0.62, 0.63, 0.65), rough=0.32, metal=1.0)
    frame = material("frame", srgb("#30333A"), rough=0.5)
    cylinder("pullup_bar", PullUpBar.r, 1.30, (0, 0, bar_z), mat=steel)
    for sx in (1, -1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * 0.68, 0, (bar_z + 0.06) / 2))
        o = bpy.context.object
        o.name = f"upright{sx}"
        o.scale = (0.07, 0.07, bar_z + 0.06)
        o.data.materials.append(frame)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * 0.68, 0, 0.015))
        f = bpy.context.object
        f.name = f"foot{sx}"
        f.scale = (0.09, 1.1, 0.03)
        f.data.materials.append(frame)


# ---------------------------------------------------------------------------------------------------------------------
# Working muscles: a soft mask on the body from bone weights and rest geometry, copied to the clothes by nearest vertex.

def region_scores(co, nrm, w, B):
    """Per-vertex scores 0..1 for each muscle region, on the rest mesh (A-pose, facing -y)."""
    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    ax = np.abs(x)
    ny = nrm[:, 1]
    hip_z, knee_z = B.hip.z, B.knee.z
    sh_z = B.shoulder.z
    smooth = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
    thigh = np.maximum(w.get("thigh_l", 0), w.get("thigh_r", 0))
    upperarm = np.maximum(w.get("upperarm_l", 0), w.get("upperarm_r", 0))
    trunk = np.maximum.reduce([w.get(n, 0) for n in ("pelvis", "spine_01", "spine_02", "spine_03")])
    s = {}
    s["quads"] = smooth(thigh, 0.4, 0.8) * smooth(-ny, 0.05, 0.45) * smooth(z, knee_z + 0.04, knee_z + 0.10) * smooth(hip_z - 0.03 - z, 0, 0.06)
    s["hamstrings"] = smooth(thigh, 0.4, 0.8) * smooth(ny, 0.05, 0.45) * smooth(z, knee_z + 0.04, knee_z + 0.10) * smooth(hip_z - 0.07 - z, 0, 0.06)
    s["adductors"] = smooth(thigh, 0.4, 0.8) * smooth(-(x * np.sign(x) - (B.hip.x - 0.01)), 0.0, 0.04) * smooth(z, knee_z + 0.12, knee_z + 0.2) * smooth(hip_z - 0.04 - z, 0, 0.05)
    hipish = np.maximum(thigh, w.get("pelvis", 0))
    s["glutes"] = smooth(hipish, 0.3, 0.6) * smooth(ny, 0.15, 0.5) * smooth(z, hip_z - 0.12, hip_z - 0.07) * smooth(hip_z + 0.11 - z, 0, 0.04) * smooth(ax, 0.01, 0.04)
    s["erectors"] = smooth(trunk, 0.3, 0.7) * smooth(ny, 0.25, 0.6) * smooth(0.075 - ax, 0, 0.03) * smooth(z, hip_z + 0.05, hip_z + 0.1) * smooth(sh_z - 0.12 - z, 0, 0.06)
    s["lats"] = smooth(trunk, 0.3, 0.7) * smooth(ny + 0.35, 0.2, 0.6) * smooth(ax, B.hip.x - 0.02, B.hip.x + 0.04) * smooth(z, hip_z + 0.12, hip_z + 0.2) * smooth(sh_z - 0.06 - z, 0, 0.05)
    s["biceps"] = smooth(upperarm, 0.4, 0.8) * smooth(-ny, 0.15, 0.5)
    s["upper_back"] = smooth(trunk, 0.3, 0.7) * smooth(ny, 0.3, 0.6) * smooth(z, sh_z - 0.2, sh_z - 0.14) * smooth(sh_z + 0.03 - z, 0, 0.04) * smooth(B.shoulder.x - ax, 0, 0.05)
    return s


WORKING = {
    "back-squat": {"quads": 1.0, "glutes": 1.0, "adductors": 0.7},
    "romanian-deadlift": {"hamstrings": 1.0, "glutes": 1.0, "erectors": 0.6},
    "pull-up": {"lats": 1.0, "biceps": 0.85, "upper_back": 0.6},
}


def paint_working(B, ex_id):
    body = B.body
    me = body.data
    n = len(me.vertices)
    co = np.array([v.co[:] for v in me.vertices]) @ np.array(body.matrix_world)[:3, :3].T + np.array(body.matrix_world)[:3, 3]
    nrm = np.array([v.normal[:] for v in me.vertices])
    w = {}
    names = {g.index: g.name for g in body.vertex_groups}
    for v in me.vertices:
        for g in v.groups:
            nm = names[g.group]
            if nm not in w:
                w[nm] = np.zeros(n)
            w[nm][v.index] = g.weight
    sc = region_scores(co, nrm, w, B)
    mask = np.zeros(n)
    for region, k in WORKING[ex_id].items():
        mask = np.maximum(mask, sc[region] * k)
    # Soften the edges: average over mesh neighbours a few times.
    edges = np.array([e.vertices[:] for e in me.edges])
    for _ in range(4):
        acc = np.zeros(n)
        cnt = np.zeros(n)
        np.add.at(acc, edges[:, 0], mask[edges[:, 1]])
        np.add.at(acc, edges[:, 1], mask[edges[:, 0]])
        np.add.at(cnt, edges[:, 0], 1)
        np.add.at(cnt, edges[:, 1], 1)
        mask = 0.5 * mask + 0.5 * acc / np.maximum(cnt, 1)
    write_mask(body, mask)
    kd = KDTree(n)
    for i, c in enumerate(co):
        kd.insert(c, i)
    kd.balance()
    for o in B.meshes:
        if o == body:
            continue
        oc = [o.matrix_world @ v.co for v in o.data.vertices]
        m = np.zeros(len(oc))
        if clothes_colour(o.name) and "shoes" not in o.name:
            for i, c in enumerate(oc):
                _, j, dist = kd.find(c)
                m[i] = mask[j] * (1.0 if dist < 0.05 else 0.0)
        write_mask(o, m)
    return mask


def write_mask(o, mask):
    me = o.data
    if "work" in me.color_attributes:
        me.color_attributes.remove(me.color_attributes["work"])
    a = me.color_attributes.new("work", "FLOAT_COLOR", "POINT")
    flat = np.repeat(np.clip(mask, 0, 1), 4).astype(np.float32)
    flat[3::4] = 1.0
    a.data.foreach_set("color", flat)


# ---------------------------------------------------------------------------------------------------------------------
# Measuring every frame from the evaluated (deformed) meshes.

GROUPS = {
    "hand": lambda n: n.startswith(("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")),
    "forearm": lambda n: n.startswith("lowerarm_"),
    "upperarm": lambda n: n.startswith("upperarm_"),
    "leg": lambda n: n.startswith(("thigh_", "calf_")),
    "foot": lambda n: n.startswith(("foot_", "ball_")),
    "head": lambda n: n in ("head", "neck_01"),
    "trunk": lambda n: n in ("pelvis", "spine_01", "spine_02", "spine_03") or n.startswith("clavicle_"),
}


def tag_vertices(B):
    """Give every mesh a 'vid' attribute and work out each vertex's body part from its strongest bone weight."""
    parts = {}
    for o in B.meshes:
        me = o.data
        if "vid" not in me.attributes:
            a = me.attributes.new("vid", "INT", "POINT")
            a.data.foreach_set("value", np.arange(len(me.vertices), dtype=np.int32))
        names = {g.index: g.name for g in o.vertex_groups}
        cat = np.full(len(me.vertices), "", dtype=object)
        for v in me.vertices:
            best, bw = None, 0.0
            for g in v.groups:
                nm = names.get(g.group, "")
                if nm in B.rig.data.bones and g.weight > bw:
                    best, bw = nm, g.weight
            if best:
                for k, fn in GROUPS.items():
                    if fn(best):
                        cat[v.index] = k
                        break
        parts[o.name] = cat
    return parts


def evaluated_points(B, parts, dg):
    pts, cats = [], []
    for o in B.meshes:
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
        cats.append(parts[o.name][vid])
        e.to_mesh_clear()
    return np.concatenate(pts), np.concatenate(cats)


def angle3(a, b, c):
    """Angle at b in degrees, 180 = straight."""
    u, v = Vector(a) - Vector(b), Vector(c) - Vector(b)
    return R2D(u.angle(v))


def sag(v):
    return Vector((0, v.y, v.z))


def measure_frame(B, parts, ex_id, info, bar_r):
    dg = bpy.context.evaluated_depsgraph_get()
    pb = B.rig.pose.bones
    hd = lambda n: (B.rig.matrix_world @ pb[n].head).copy()
    tl = lambda n: (B.rig.matrix_world @ pb[n].tail).copy()
    j = {}
    for s in ("l", "r"):
        j[f"hip_{s}"], j[f"knee_{s}"], j[f"ankle_{s}"] = hd(f"thigh_{s}"), hd(f"calf_{s}"), hd(f"foot_{s}")
        j[f"ball_{s}"], j[f"toe_{s}"] = hd(f"ball_{s}"), tl(f"ball_{s}")
        j[f"shoulder_{s}"], j[f"elbow_{s}"], j[f"wrist_{s}"] = hd(f"upperarm_{s}"), hd(f"lowerarm_{s}"), hd(f"hand_{s}")
        # Knuckles: where the hand meets the bar (the wrist swings round the bar as the forearm angle changes).
        j[f"knuckle_{s}"] = sum((hd(f"{f}_01_{s}") for f in ("index", "middle", "ring", "pinky")), Vector()) / 4
    hc = (j["hip_l"] + j["hip_r"]) / 2
    sc = (j["shoulder_l"] + j["shoulder_r"]) / 2
    chin = B.rig.matrix_world @ (pb["head"].matrix @ B.chin_local)
    out = {"joints": {k: list(v) for k, v in j.items()}, "chin": list(chin)}
    a = {}
    trunk = sc - hc
    a["trunk"] = R2D(math.atan2(-trunk.y, trunk.z))
    for s in ("l", "r"):
        a[f"knee_{s}"] = 180 - angle3(j[f"hip_{s}"], j[f"knee_{s}"], j[f"ankle_{s}"])
        th = sag(j[f"knee_{s}"] - j[f"hip_{s}"])
        a[f"hip_{s}"] = 180 - R2D(sag(trunk).angle(th)) if th.length > 1e-6 else 0
        a[f"elbow_{s}"] = 180 - angle3(j[f"shoulder_{s}"], j[f"elbow_{s}"], j[f"wrist_{s}"])
        # Dorsiflexion: shank from vertical, in the vertical plane along the foot.
        f = j[f"ball_{s}"] - j[f"ankle_{s}"]
        fd = Vector((f.x, f.y, 0)).normalized()
        sh = j[f"knee_{s}"] - j[f"ankle_{s}"]
        a[f"ankle_{s}"] = R2D(math.atan2(sh.dot(fd), sh.z))
        # Knee over toes: how far the knee's line strays from the foot's line, seen from above (deg).
        ko = Vector((sh.x, sh.y, 0))
        a[f"knee_track_{s}"] = R2D(ko.angle(fd)) if ko.length > 0.05 else 0.0
        a[f"knee_out_{s}"] = (abs(j[f"knee_{s}"].x) - abs(j[f"ankle_{s}"].x)) * 100
    out["angles"] = a
    pts, cats = evaluated_points(B, parts, dg)
    out["floor_cm"] = float(pts[:, 2].min()) * 100
    bar = Vector(info["bar"])
    gx = abs(info["grip"][0].x)
    dyz = np.hypot(pts[:, 1] - bar.y, pts[:, 2] - bar.z)
    ax = np.abs(pts[:, 0])
    inner = ax < gx - 0.07
    hands = cats == "hand"
    gl = np.abs(ax - gx) < 0.06

    def gap(mask):
        return float(dyz[mask].min() - bar_r) * 100 if mask.any() else 99.0

    out["hand_bar_cm"] = gap(hands & gl)
    out["bar_body_cm"] = gap(inner & ~hands & (cats != "forearm"))
    out["bar_back_cm"] = gap(inner & np.isin(cats, ["trunk", "head"]))
    out["bar_legs_cm"] = gap(inner & np.isin(cats, ["leg"]))
    out["bar"] = list(bar)
    out["grip_x"] = gx
    if "midfoot_y" in info:
        out["bar_fwd_cm"] = -(bar.y - info["midfoot_y"]) * 100
    # Grip outside the legs at the bar's height (RDL).
    legs_near = (cats == "leg") & (np.abs(pts[:, 2] - bar.z) < 0.03)
    out["grip_outside_legs_cm"] = float((gx - 0.045 - ax[legs_near].max()) * 100) if legs_near.any() else 99.0
    out["world_rot"] = {b.name: list((B.rig.matrix_world.to_3x3() @ b.matrix.to_3x3()).to_quaternion()) for b in pb}
    return out


# ---------------------------------------------------------------------------------------------------------------------
# One clip, start to finish.

CAMERAS = {
    # name: (azimuth from the front in degrees, elevation, distance, lens mm)
    "pull-up": {"three-quarter": (36, 8, 4.1, 50)},
    "back-squat": {"three-quarter": (36, 10, 3.7, 50), "side": (90, 6, 3.7, 50)},
    "romanian-deadlift": {"three-quarter": (36, 10, 3.6, 50), "side": (90, 6, 3.6, 50)},
}
TARGET_Z = {"pull-up": 1.36, "back-squat": 0.92, "romanian-deadlift": 0.82}


def rounded(x, nd=5):
    """Floats to 5 decimals (10 microns, 0.0006 degrees of a quaternion), to keep the measures small."""
    if isinstance(x, float):
        return round(x, nd)
    if isinstance(x, dict):
        return {k: rounded(v, nd) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [rounded(v, nd) for v in x]
    return x


def build_clip(body_name, ex_id, save=True, source=None):
    bpy.ops.wm.open_mainfile(filepath=source or os.path.join(BUILD, f"{body_name}.blend"))
    female = body_name == "female"
    B = Body(body_name)
    P = Poser(B.rig)
    kf = Keys(ex_id)
    bar = Barbell(female)
    parts = tag_vertices(B)
    if ex_id == "back-squat":
        solve = solve_back_squat(P, B, kf, bar, female)
        root = make_barbell(bar)
        bar_r = bar.r
    elif ex_id == "romanian-deadlift":
        solve = solve_romanian_deadlift(P, B, kf, bar, female, make_front(B, P))
        root = make_barbell(bar)
        bar_r = bar.r
    else:
        # Bar high enough that the feet hang well clear of the base (0.30 from December 2026, the illustrated
        # library's HANG_CLEAR; 0.18 left the toes near the base once the shoulders rose into the hang).
        reach = B.upper + B.fore + GRIP_ALONG
        bar_z = B.shoulder.z + reach + 0.30
        solve = solve_pull_up(P, B, kf, bar_z, female)
        make_pullup_rig(bar_z)
        root = None
        bar_r = PullUpBar.r
    paint_working(B, ex_id)
    set_materials(B)
    sc = bpy.context.scene

    def key_all(swings=None):
        out = []
        for f in range(kf.frames + 1):
            info = solve(f) if swings is None else solve(f, swings[f])
            P.key(f)
            if root is not None:
                root.location = info["bar"]
                root.keyframe_insert("location", frame=f)
            out.append(info)
        return out

    if ex_id == "romanian-deadlift":
        # The rigid leg model is a first guess. Settle each frame's arm swing on the real (deformed, clothed) legs:
        # the bar 0.5 cm off them. Then smooth the swings over time.
        swings = []
        for f in range(kf.frames + 1):
            sc.frame_set(f)
            s0 = solve(f)["swing"]

            def g(sw):
                info = solve(f, sw)
                P.apply()
                root.location = info["bar"]
                bpy.context.view_layer.update()
                return measure_frame(B, parts, ex_id, info, bar_r)["bar_legs_cm"] / 100 - 0.005

            # The gap is unsigned (it grows again once the bar is inside the legs), so walk back from in front of
            # the legs until it reaches the target, then bisect that step.
            prev_s, prev_g = s0 + 10.0, g(s0 + 10.0)
            found = None
            sw = prev_s
            while sw > s0 - 40.0:
                sw -= 2.0
                gv = g(sw)
                if gv <= 0:
                    found = bisect(g, sw, prev_s, iters=8)
                    break
                if gv > prev_g:  # past the closest point without touching: keep the closest
                    found = prev_s
                    break
                prev_s, prev_g = sw, gv
            swings.append(found if found is not None else prev_s)
        n = len(swings)
        swings = [sum(swings[min(max(k, 0), n - 1)] for k in range(i - 2, i + 3)) / 5 for i in range(n)]
        swings[-1] = swings[0]
        infos = key_all(swings)
    else:
        infos = key_all()
    sc.frame_start, sc.frame_end = 0, kf.frames - 1  # frame N equals frame 0: the loop is 0..N-1
    for o in [B.rig] + ([root] if root else []):
        if o.animation_data and o.animation_data.action:
            for fc in o.animation_data.action.fcurves if hasattr(o.animation_data.action, "fcurves") else []:
                for k in fc.keyframe_points:
                    k.interpolation = "LINEAR"
    frames = []
    for f in range(kf.frames + 1):
        sc.frame_set(f)
        m = measure_frame(B, parts, ex_id, infos[f], bar_r)
        m["f"], m["t"] = f, f / FPS
        if "rise" in infos[f]:
            m["rise"] = infos[f]["rise"]
        frames.append(m)
    # Feet in the floor's frame at frame 0, for drift.
    meta = {"body": body_name, "exercise": ex_id, "fps": FPS, "frames": kf.frames, "phases": PHASES[ex_id],
            "bar_r": bar_r, "shoulder_x": B.shoulder.x, "height": B.height, "status": "needs coach review",
            "tint": list(WORKING[ex_id])}
    tgt = bpy.data.objects.new("look", None)
    sc.collection.objects.link(tgt)
    tgt.location = (0, 0, TARGET_Z[ex_id])
    studio(tgt, CAMERAS[ex_id])
    os.makedirs(os.path.join(ROOT, "out", "measures"), exist_ok=True)
    with open(os.path.join(ROOT, "out", "measures", f"{ex_id}.{body_name}.json"), "w") as fh:
        json.dump(rounded({"meta": meta, "frames": frames}), fh, separators=(",", ":"))
    if save:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BUILD, f"{ex_id}.{body_name}.blend"))
    print("CLIP", ex_id, body_name, "frames", kf.frames)
