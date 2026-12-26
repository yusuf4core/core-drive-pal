# Pose-solver changes for the Meshy characters, applied over the 3D pilot's solver (pilot3d.py) without editing it.
# Imported by tools/meshy_textured.py before build_clip. Each change is for something the Meshy bodies do that the
# MPFB placeholders, which the pilot was tuned on, do not.
import math
import os

import numpy as np
from mathutils import Matrix, Vector

import illustrated

p = illustrated.pilot3d
D, rot_z, bisect = p.D, p.rot_z, p.bisect

# 1. Feet. Meshy's rest feet point 23 to 27 degrees outward (the A-pose model stands with its toes out), and the
#    pilot turns the foot by toe_out on top of its rest direction. Turn it to exactly toe_out from straight ahead,
#    so the knees, which the solver tracks at toe_out, follow the line of the foot.


def rest_yaw(P, side):
    a = P.rest[f"foot_{side}"].translation
    b = P.rest[f"ball_{side}"].translation
    d = b - a
    sx = 1 if side == "l" else -1
    return math.degrees(math.atan2(sx * d.x, -d.y))


def place_foot(P, B, side, ankle, toe_out):
    sx = 1 if side == "l" else -1
    rest = P.rest[f"foot_{side}"].to_3x3()
    P.set(f"foot_{side}", rot_z(sx * (toe_out - rest_yaw(P, side))) @ rest, head=ankle)


p.place_foot = place_foot

# 2. Back squat: the pilot puts the bar at a fixed offset behind the base of the neck, which sinks into the Meshy
#    bodies' thicker traps. Find the offset from the mesh instead: at the pilot's bar height, the bar centre goes as
#    far behind the neck as the traps and collar reach (body and top, across the shoulders), plus the bar's radius
#    and BAR_CLEAR.
BAR_CLEAR = 0.003


# How far below the neck joint the bar sits (m). At 0.035 the skin at the base of the neck came within 1.0 to 1.2 cm of
# the shaft (contact check: head and neck at least 2 cm clear; third-pass review, 22 December 2026), so the bar sits
# further down the traps, and the neck cranks back less against the lean (it took back 0.45 of it).
BAR_DOWN = {"male": 0.058, "female": 0.072}
NOD = {"male": 1.0, "female": 2.0}
HEAD_UP = {"male": 0.38, "female": 0.27}


def bar_rest_on_traps(B, P, down=0.035):
    neck = P.rest["neck_01"].translation
    z = neck.z - down
    pts = []
    for o in B.meshes:
        if o.name.split(".")[-1] not in ("body", "top"):
            continue
        co = p.mesh_world(o)
        pts.append(co[(np.abs(co[:, 0]) < B.shoulder.x * 0.9) & (np.abs(co[:, 2] - z) < 0.03)])
    pts = np.concatenate(pts)
    r = 0.014 + BAR_CLEAR

    def clear(y):
        return float(np.hypot(pts[:, 1] - y, pts[:, 2] - z).min()) >= r

    # From behind the back, bring the bar forward until it would touch.
    y = float(pts[:, 1].max()) + r
    while clear(y - 0.001):
        y -= 0.001
    return Vector((0, y, z))


_solve_back_squat = p.solve_back_squat


def solve_back_squat(P, B, kf, bar, female):
    who = "female" if female else "male"
    bar_rest = bar_rest_on_traps(B, P, BAR_DOWN[who])
    neck = P.rest["neck_01"].translation
    print("BAR on traps: %.1f cm behind the neck (pilot: 8.5)" % ((bar_rest.y - neck.y) * 100))
    # The pilot's solver builds bar_rest from neck_01's rest translation: shift that bone's rest for the call only.
    saved = P.rest["neck_01"].copy()
    shifted = saved.copy()
    shifted.translation = Vector((neck.x, bar_rest.y - 0.085, neck.z))
    P.rest["neck_01"] = shifted
    try:
        pose = solve_back_squat_standing(P, B, kf, bar, female)
    finally:
        P.rest["neck_01"] = saved
    return pose


# Standing tall at the top (fixes the leaning start). The pilot keeps the bar over the midfoot on every frame by
# leaning the trunk alone, from shins that lean back 4 degrees with the hips over the heels. On these bodies the bar sits
# about 10 cm behind the shoulder joints (thick traps), so at the top that took a 16 to 20 degree trunk lean and as much
# hip bend: it looked as if the descent had begun. Near standing the rule is now the standing posture coaches cue:
# knees and hips locked, the body inclined a little from the ankles, trunk SQUAT_TRUNK_TOP from vertical, bar over
# the midfoot. With the knee bend it fades (smoothstep, gone by
# SQUAT_FADE degrees) into the pilot's rule of bar over the midfoot.
SQUAT_TRUNK_TOP = 4.0     # trunk from vertical at the top (deg, shoulders over hips)
# Standing, the bar goes over the midfoot by inclining the whole body from the ankles: the shins lean until, with the
# trunk SQUAT_TRUNK_TOP from vertical, the bar is over the midfoot. On these bodies that is 8 to 10 degrees of shin, and
# in this stance the straight leg's knee then sits 3 cm inside the line of the toes: the knee-tracking check (it counts
# from 5 cm of shin reach) fails there. Rule query in WAITING_FOR_YUSUF.md. SQUAT_SHIN_REACH (m) instead caps the shin
# under that check's 5 cm; the bar is then 6 to 7 cm behind the midfoot and the midfoot check fails.
SQUAT_SHIN_REACH = None
# How far outside the shoulder joints the hands take the bar (m).
SQUAT_GRIP = {"male": 0.17, "female": 0.15}
SQUAT_ELBOW = 0.35      # how far out the elbows point
SQUAT_STANCE = {"male": 1.85, "female": 1.85}   # ankles apart, times the hip joints
SQUAT_FADE = 40.0       # knee bend by which the standing rule has handed over


def _fade(knee):
    w = max(0.0, min(1.0, 1.0 - knee / SQUAT_FADE))
    return w * w * (3 - 2 * w)


def settled_hand(P, side, g, r, hint=Vector((0, -1, 0.5))):
    """The hand's direction on the squat bar, iterated until it settles. The pilot's four plain passes flipped between
    two wrist positions 2 cm apart from one frame to the next (the woman, frame 12); half steps converge."""
    sx = 1 if side == "l" else -1
    h = g - P.head(f"upperarm_{side}")
    h.x = 0.0
    h.normalize()
    for _ in range(40):
        pn = (hint - h * hint.dot(h)).normalized()
        w = g - h * p.GRIP_ALONG - pn * p.grip_out(r)
        e = p.arm_ik(P, side, w, (sx * SQUAT_ELBOW, 0.8, -1))
        n = w - e
        n.x = 0.0
        h = (h + n.normalized() * 0.5).normalized()
    return h


def solve_back_squat_standing(P, B, kf, bar, female):
    toe_out = 15
    half = B.hip.x * SQUAT_STANCE["female" if female else "male"]
    al, ar, _ = p.stance(B, half, toe_out)
    al.y = ar.y = 0.0
    mid_y = p.midfoot_y(B, al.y)
    neck = P.rest["neck_01"].translation
    bar_local = P.rest["spine_03"].inverted() @ Vector((0, neck.y + 0.085, neck.z - BAR_DOWN["female" if female else "male"]))
    grip_x = B.shoulder.x + SQUAT_GRIP["female" if female else "male"]
    top = min(range(kf.frames + 1), key=lambda f: kf.at(f)["knee"])
    ankle_top = kf.at(top)["ankle"]
    shin_top = [ankle_top]

    def channels(frame):
        a = dict(kf.at(frame))
        w = _fade(a["knee"])
        a["ankle"] = a["ankle"] * (1 - w) + shin_top[0] * w
        return a, w

    def bar_at(hc, lean):
        P.reset()
        p.trunk_pose(P, B, hc, lean, neck=NOD["female" if female else "male"] - HEAD_UP["female" if female else "male"] * lean, head=-0.1 * lean)
        return P.matrix("spine_03") @ bar_local

    def trunk_deg():
        sc = (P.head("upperarm_l") + P.head("upperarm_r")) / 2
        hc = (P.head("thigh_l") + P.head("thigh_r")) / 2
        return math.degrees(math.atan2(hc.y - sc.y, sc.z - hc.z))

    def trunk_lean(hc):
        return p.bisect(lambda l: (bar_at(hc, l), trunk_deg())[1] - SQUAT_TRUNK_TOP, -10, 40)

    def bar_off(shin):
        shin_top[0] = shin
        a, _ = channels(top)
        hc = p.sagittal_hip(B, al, a["knee"], a["ankle"], toe_out)
        return bar_at(hc, trunk_lean(hc)).y - mid_y

    def reach(shin):
        shin_top[0] = shin
        a, _ = channels(top)
        hc = p.sagittal_hip(B, al, a["knee"], a["ankle"], toe_out)
        bar_at(hc, 0.0)
        p.leg_ik(P, "l", al, None, track=toe_out)
        k = P.head("calf_l")
        return math.hypot(k.x - al.x, k.y - al.y) - SQUAT_SHIN_REACH

    if SQUAT_SHIN_REACH:
        shin_top[0] = p.bisect(reach, ankle_top, ankle_top + 20) if reach(ankle_top + 20) > 0 else ankle_top + 20
    else:
        shin_top[0] = p.bisect(bar_off, ankle_top - 5, ankle_top + 25, iters=24)
    a, _ = channels(top)
    hc_top = p.sagittal_hip(B, al, a["knee"], a["ankle"], toe_out)
    lean_top = trunk_lean(hc_top)
    print("SQUAT top: shin %.1f (was %.1f), lean %.1f, bar %.1f cm from the midfoot" % (
        shin_top[0], ankle_top, lean_top, (mid_y - bar_at(hc_top, lean_top).y) * 100))

    def pose(frame):
        a, w = channels(frame)
        hc = p.sagittal_hip(B, al, a["knee"], a["ankle"], toe_out)
        # Bar over the midfoot on every frame; standing, the shins were chosen so that this is the trunk's
        # SQUAT_TRUNK_TOP (with SQUAT_SHIN_REACH, the standing trunk is held there instead).
        free = p.bisect(lambda l: bar_at(hc, l).y - mid_y, -10, 70)
        lean = free * (1 - w) + lean_top * w if SQUAT_SHIN_REACH else free
        b = bar_at(hc, lean)
        for side, ank, sx in (("l", al, 1), ("r", ar, -1)):
            p.leg_ik(P, side, ank, None, track=toe_out)
            p.place_foot(P, B, side, ank, toe_out)
            g = Vector((sx * grip_x, b.y, b.z))
            p.hand_on_bar(P, side, g, palm_hint=(0, -1, 0.5), elbow_pole=(sx * SQUAT_ELBOW, 0.8, -1), bar_r=bar.r,
                          hand_dir=settled_hand(P, side, g, bar.r))
        return {"bar": b, "grip": [Vector((grip_x, b.y, b.z)), Vector((-grip_x, b.y, b.z))], "midfoot_y": mid_y,
                "ankles": [al, ar], "toe_out": toe_out}

    return pose


p.solve_back_squat = solve_back_squat

# 3. Dead hang: aim for a straighter elbow (the pilot's 173.5 inside angle measures 17 to 19 degrees of bend on the
#    Meshy rigs, whose elbow joint sits off the shoulder-wrist line at rest).
HANG_ELBOW = float(__import__("os").environ.get("MESHY_HANG_ELBOW", 179.0))
p.HANG_ELBOW = HANG_ELBOW

# 4. RDL grip: hands just outside the Meshy legs and shorts.
p.RDL_GRIP_OUT = {"male": 0.165, "female": 0.155}

# 5. Chin. The pilot takes the front-most midline point 7 to 10 cm below the head joint, which on the female Meshy
#    body is her throat (her real chin is 5 cm higher). Take the chin as the point where the face's profile steps
#    forward from the neck: the first slice, going up the midline from 10 cm below the head joint, that sits 2 cm or
#    more in front of everything below it.
_body_init = p.Body.__init__


def chin_point(B):
    b = p.mesh_world(B.body)
    hz = (B.rig.matrix_world @ B.rig.data.bones["head"].head_local).z
    mid = b[np.abs(b[:, 0]) < 0.012]
    best = None  # the most forward point so far
    for z in np.arange(hz - 0.10, hz + 0.02, 0.005):
        s = mid[np.abs(mid[:, 2] - z) < 0.0025]
        if not len(s):
            continue
        front = s[np.argmin(s[:, 1])]
        if best is not None and best[1] - front[1] > 0.02:
            return Vector(front)
        if best is None or front[1] < best[1]:
            best = front
    return None


def body_init(self, name):
    _body_init(self, name)
    c = chin_point(self)
    if c is not None:
        self.chin_local = self.local_point("head", c)
        print("CHIN", name, tuple(round(v, 3) for v in c))


p.Body.__init__ = body_init

# 6. RDL, bar over the midfoot. The bar rides on the front of the thighs, and the Meshy thighs and shorts are
#    thicker than the placeholders', so the bar ends up 7 to 8 cm in front of the midfoot. Stand the shins
#    RDL_SHIN_BACK degrees more upright (less ankle bend, same knee bend): hips and thighs move back over the foot.
RDL_SHIN_BACK = {"male": 2.0, "female": 0.0}
_solve_rdl = p.solve_romanian_deadlift


class _ShinsBack:
    def __init__(self, kf, deg):
        self.kf, self.deg = kf, deg

    def __getattr__(self, name):
        return getattr(self.kf, name)

    def at(self, frame):
        a = dict(self.kf.at(frame))
        a["ankle"] -= self.deg
        return a


# 6b. RDL top: stand tall. The keyframes stop 15 degrees short in the knee and 7 in the trunk; the house rule for a
#     standing lockout is knees and hips at least 170 and the trunk within 5 of vertical. Near the top (the trunk
#     under RDL_TOP_FADE degrees of lean) knee and trunk ease to RDL_TOP_KNEE and RDL_TOP_TRUNK.
# Tried 19 December 2026 for the knee-change check (at most 12; this pose changes 18): top 9 and at most 20, then 7.5
# and 19. Both passed it but opened the hip only to 166 to 168 at the top (want 170), pushed the thighs 0.6 cm into the
# bar and put the woman 5.3 cm forward of the midfoot. Kept as it was; coach to check (stills_blocked.json).
RDL_TOP_KNEE, RDL_TOP_TRUNK, RDL_TOP_ANKLE, RDL_TOP_FADE = 4.0, 0.0, -2.5, 30.0
RDL_MAX_KNEE = 90.0   # no cap


class _StandTall:
    def __init__(self, kf):
        self.kf = kf
        self.t0 = kf.at(0)["trunk"]

    def __getattr__(self, name):
        return getattr(self.kf, name)

    def at(self, frame):
        a = dict(self.kf.at(frame))
        x = max(0.0, min(1.0, (a["trunk"] - self.t0) / (RDL_TOP_FADE - self.t0)))
        w = 1.0 - x * x * (3 - 2 * x)
        a["knee"] = min(a["knee"] * (1 - w) + RDL_TOP_KNEE * w, RDL_MAX_KNEE)
        a["trunk"] = a["trunk"] * (1 - w) + min(a["trunk"], RDL_TOP_TRUNK) * w
        # Shins a little back of upright at the top: the hips go back over the heels and the bar, on the front of the
        # Meshy thighs, comes back over the midfoot.
        a["ankle"] = a["ankle"] * (1 - w) + min(a["ankle"], RDL_TOP_ANKLE) * w
        return a


def solve_romanian_deadlift(P, B, kf, bar, female, front):
    deg = RDL_SHIN_BACK["female" if female else "male"]
    kf = _StandTall(kf)
    print("RDL top: knee %.1f trunk %.1f ankle %.1f" % tuple(kf.at(0)[k] for k in ("knee", "trunk", "ankle")))
    return _solve_rdl(P, B, _ShinsBack(kf, deg) if deg else kf, bar, female, front)


p.solve_romanian_deadlift = solve_romanian_deadlift

# 7. Thumbs. The placeholder's thumb is thicker than its fingers, so with the fingers' clearance it closes into the
#    bar. Give the thumb its own clearance.
THUMB_R = 2.0  # times the fingers'


def grip_fingers(P, side, bar_yz, bar_r):
    palm = P.matrix(f"hand_{side}").to_3x3().col[2]
    for f in p.FINGERS:
        p.wrap_finger(P, [f"{f}_0{i}_{side}" for i in (1, 2, 3)], bar_yz, bar_r, palm)
    saved = p.FINGER_R
    p.FINGER_R = saved * getattr(p, "THUMB_R", THUMB_R)   # per body: meshy_textured sets the man's
    try:
        p.wrap_finger(P, [f"thumb_0{i}_{side}" for i in (1, 2, 3)], bar_yz, bar_r, palm, max_curl=(30, 30, 25),
                      local_x=True)
    finally:
        p.FINGER_R = saved


p.grip_fingers = grip_fingers


# 8. Shoulder rhythm. When the arm rises, the shoulder girdle goes with it: after the first SETTING degrees, one
#    degree of girdle for every two of the upper arm, so a third of an overhead reach is the girdle's. The rig's
#    clavicle bone turns about the breastbone end and carries the shoulder joint, so it takes CLAVICLE_SHARE of the
#    girdle's angle (the collarbone's own lift); the rest is the shoulder blade turning on the joint, which the
#    scapula helper bone carries (see meshy_rig.py). Angles are relative to the rest pose, whose mesh already has
#    the girdle where an A-pose puts it.
USE_RHYTHM = True
SETTING = 30.0
GIRDLE_PER_DEG = 60.0 / 150.0  # 60 degrees of girdle by 180 of elevation
CLAVICLE_SHARE = 0.65  # of the girdle's angle, on the clavicle bone: fitted to the T-pose and arms-up panels


def girdle_deg(elev):
    return max(0.0, elev - SETTING) * GIRDLE_PER_DEG


def trunk_rot(P):
    """World rotation the upper trunk (spine_03) has taken from rest."""
    return P.matrix("spine_03").to_3x3() @ P.rest["spine_03"].to_3x3().inverted()


def rest_elevation(P, s):
    d = (P.rest[f"lowerarm_{s}"].translation - P.rest[f"upperarm_{s}"].translation).normalized()
    return math.degrees(math.acos(max(-1.0, min(1.0, -d.z))))


def arm_elevation(P, s):
    """Degrees the upper arm is raised from hanging down the trunk, in any plane."""
    d = (P.head(f"lowerarm_{s}") - P.head(f"upperarm_{s}")).normalized()
    down = trunk_rot(P) @ Vector((0, 0, -1))
    return math.degrees(math.acos(max(-1.0, min(1.0, d.dot(down)))))


def clavicle_lift(P, s, elev):
    return (girdle_deg(elev) - girdle_deg(rest_elevation(P, s))) * CLAVICLE_SHARE


def set_clavicle(P, s, elev):
    """Lift (or lower) the clavicle for an arm raised `elev` degrees, about the trunk's fore-aft axis."""
    sx = 1 if s == "l" else -1
    m = P.follow(f"clavicle_{s}")
    axis = trunk_rot(P) @ Vector((0, 1, 0))
    r = Matrix.Rotation(math.radians(-sx * clavicle_lift(P, s, elev)), 3, axis)
    P.set(f"clavicle_{s}", r @ m.to_3x3())


# 9. The rhythm in every clip. The pilot's solvers pose the trunk first (trunk_pose) and the arms last, and only the
#    pull-up sets the clavicles (its own shrug). Here the clavicles are set right after the trunk from each arm's
#    elevation, which is only known once the arm is solved: each frame is solved twice more with the elevation of
#    the pass before (it settles at once: the elevation changes little as the shoulder joint moves).
RHYTHM_PASSES = 4
RHYTHM = {"l": None, "r": None}  # each arm's elevation from the last pass, degrees
_trunk_pose = p.trunk_pose
_aim = p.Poser.aim


def trunk_pose(P, B, hip_centre, lean, neck=0.0, head=0.0, spine_share=(0.0, 0.0, 0.0)):
    _trunk_pose(P, B, hip_centre, lean, neck=neck, head=head, spine_share=spine_share)
    if USE_RHYTHM:
        for s in "lr":
            if RHYTHM[s] is not None:
                set_clavicle(P, s, RHYTHM[s])


def aim(self, name, target, twist=0.0):
    """The pull-up aims its clavicles itself: straight out to the sides (shoulder blades back, which keeps the chest
    off the bar) and from shrugged at the hang to pulled down at the top. Keep its sideways line and, where it pulls
    the shoulders below their rest height, that pull; the height otherwise comes from the rhythm."""
    if not (USE_RHYTHM and name.startswith("clavicle_") and RHYTHM[name[-1]] is not None):
        return _aim(self, name, target, twist)
    s = name[-1]
    R = trunk_rot(self)
    head = self.head(name)
    d = R.inverted() @ (Vector(target) - head).normalized()
    # Both sides alike (a Meshy body's shoulders are not quite a mirror pair, and the pull-up hangs from both).
    e0 = sum(math.asin((self.rest[f"upperarm_{t}"].translation - self.rest[f"clavicle_{t}"].translation).normalized().z)
             for t in "lr") / 2
    lift = sum(clavicle_lift(self, t, RHYTHM[t]) for t in "lr") / 2
    e = e0 + math.radians(lift) + min(0.0, math.asin(max(-1, min(1, d.z))) - e0)
    h = Vector((d.x, d.y, 0)).normalized()
    _aim(self, name, head + R @ (h * math.cos(e) + Vector((0, 0, math.sin(e)))) * self.length[name], twist)


p.trunk_pose = trunk_pose
p.Poser.aim = aim


def with_rhythm(make):
    def solver(P, *a, **k):
        pose = make(P, *a, **k)

        def run(frame, *b):
            if not USE_RHYTHM:
                return pose(frame, *b)
            # Every frame from the same start (the pilot's own clavicles), so a frame does not depend on the one
            # solved before it and the loop closes.
            RHYTHM["l"] = RHYTHM["r"] = None
            for _ in range(RHYTHM_PASSES):
                pose(frame, *b)
                for s in "lr":
                    RHYTHM[s] = arm_elevation(P, s)
            return pose(frame, *b)

        return run

    return solver


p.solve_back_squat = with_rhythm(p.solve_back_squat)
p.solve_romanian_deadlift = with_rhythm(p.solve_romanian_deadlift)
p.solve_pull_up = with_rhythm(p.solve_pull_up)

# 10. Twist and the scapula helper (bones added by meshy_rig.py; without them this does nothing). Run on every pose
#     just before it is applied or keyed.
#     - Arms and legs are solved as two aims, each the least swing from where its parent carries it, so no bone
#       turns about its own length and all of a hand's or foot's turn lands in the wrist or ankle. A body does it
#       the other way round. The elbow and knee are hinges: the upper arm or thigh turns until its hinge lies
#       across the bend (HINGE: fully once the joint is bent this far, not at all when nearly straight). A straight
#       leg takes the foot's turn at the hip. The forearm takes the hand's turn (up to FOREARM_TURN; a straight
#       arm passes the rest to the shoulder).
#     - The twist bones spread each turn along the limb, and the scapula takes SCAPULA_SHARE of the upper arm's
#       swing from the clavicle.
HINGE = (8.0, 30.0)  # the knee
ARM_HINGE = (0.5, 1.5)  # the elbow: the clips' straight arms keep a degree or two of bend, so its hinge is always known
FOREARM_TURN = 80.0
SCAPULA_SHARE = 0.5
_fill = p.Poser.fill
_reset = p.Poser.reset
TWIST_LOG = {}


def smoothstep(x, a, b):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def about_line(point, axis, deg):
    return Matrix.Translation(point) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-Vector(point))


def signed_angle(a, b, axis):
    a = (a - axis * a.dot(axis)).normalized()
    b = (b - axis * b.dot(axis)).normalized()
    return math.degrees(math.atan2(axis.dot(a.cross(b)), a.dot(b)))


def twist_about_y(P, parent, child):
    """How far `child` is turned about `parent`'s length, compared with rest, degrees."""
    rel = P.matrix(parent).to_3x3().transposed() @ P.matrix(child).to_3x3()
    rest = P.rest[parent].to_3x3().transposed() @ P.rest[child].to_3x3()
    q = (rel @ rest.transposed()).to_quaternion()
    a = math.degrees(2 * math.atan2(q.y, q.w))
    return (a + 180) % 360 - 180


def rest_foot_dir(P, s):
    d = P.rest[f"ball_{s}"].translation - P.rest[f"foot_{s}"].translation
    return Vector((d.x, d.y, 0)).normalized()


def limb_twist(P, s, root, mid, end, hinge_rest):
    """Turn `root` (upper arm or thigh) about its length. Returns (degrees, bend at the middle joint)."""
    a, b, c = P.head(root), P.head(mid), P.head(end)
    u, f = (b - a).normalized(), (c - b).normalized()
    bend = math.degrees(u.angle(f))
    carried = P.matrix(root).to_3x3() @ P.rest[root].to_3x3().inverted() @ hinge_rest
    w = smoothstep(bend, *(ARM_HINGE if root.startswith("upperarm") else HINGE))
    plane = signed_angle(carried, u.cross(f), u) if bend > 1.0 else 0.0
    return w * plane, w, bend


def set_twists(P, s, limb, child, total, spread_from_root=True):
    """Pose a limb's twist bones: about the limb's length, `total` degrees spread from one end to the other."""
    a = P.head(f"{limb}_{s}")
    u = (P.head(f"{child}_{s}") - a).normalized()
    base = P.matrix(f"{limb}_{s}")
    rest = P.rest[f"{limb}_{s}"]
    shares = ((1, -1.0), (2, -0.5)) if spread_from_root else ((2, 0.5), (1, 1.0))
    for i, k in shares:
        n = f"{limb}_twist_0{i}_{s}"
        P.pose[n] = about_line(a, u, total * k) @ base @ rest.inverted() @ P.rest[n]


def finish(P):
    if getattr(P, "_finished", False):
        return
    P._finished = True
    has_twist = "upperarm_twist_01_l" in P.rest
    has_scapula = "scapula_l" in P.rest
    for s, sx in (("l", 1), ("r", -1)):
        swing = P.matrix(f"upperarm_{s}").copy()  # the upper arm as solved: swing only
        if has_twist:
            # Leg.
            t_rest = (P.rest[f"calf_{s}"].translation - P.rest[f"thigh_{s}"].translation).normalized()
            fd = rest_foot_dir(P, s)
            hinge = Vector((-fd.y, fd.x, 0))  # across the foot: +X for a foot pointing straight ahead (-Y)
            hinge = (hinge - t_rest * hinge.dot(t_rest)).normalized()
            hip, knee, ankle = P.head(f"thigh_{s}"), P.head(f"calf_{s}"), P.head(f"foot_{s}")
            turn, w, bend = limb_twist(P, s, f"thigh_{s}", f"calf_{s}", f"foot_{s}", hinge)
            turn += (1 - w) * twist_about_y(P, f"calf_{s}", f"foot_{s}")
            foot = P.matrix(f"foot_{s}").copy()
            ball = P.matrix(f"ball_{s}").copy()
            P.pose[f"thigh_{s}"] = about_line(hip, (knee - hip).normalized(), turn) @ P.matrix(f"thigh_{s}")
            P.pose.pop(f"calf_{s}", None)
            P.aim(f"calf_{s}", ankle)
            P.pose[f"foot_{s}"], P.pose[f"ball_{s}"] = foot, ball
            set_twists(P, s, "thigh", "calf", turn)
            TWIST_LOG[f"thigh_{s}"] = turn
            # Arm.
            u_rest = (P.rest[f"lowerarm_{s}"].translation - P.rest[f"upperarm_{s}"].translation).normalized()
            hinge = u_rest.cross(Vector((0, -1, 0))).normalized()  # bending brings the forearm forward
            sh, el, wr = P.head(f"upperarm_{s}"), P.head(f"lowerarm_{s}"), P.head(f"hand_{s}")
            turn, w, bend = limb_twist(P, s, f"upperarm_{s}", f"lowerarm_{s}", f"hand_{s}", hinge)
            hand = P.matrix(f"hand_{s}").copy()
            fingers = {n: m.copy() for n, m in P.pose.items() if n.endswith("_" + s)
                       and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))}

            def place(turn):
                P.pose[f"upperarm_{s}"] = about_line(sh, (el - sh).normalized(), turn) @ swing
                P.pose.pop(f"lowerarm_{s}", None)
                p.aim_child(P, f"lowerarm_{s}", f"hand_{s}", wr)
                P.pose[f"hand_{s}"] = hand
                return twist_about_y(P, f"lowerarm_{s}", f"hand_{s}")

            ht = place(turn)
            over = ht - max(-FOREARM_TURN, min(FOREARM_TURN, ht))
            if abs(over) > 0.5 and w < 1:
                turn += (1 - w) * over
                ht = place(turn)
            P.pose.update(fingers)
            set_twists(P, s, "upperarm", "lowerarm", turn)
            set_twists(P, s, "lowerarm", "hand", ht, spread_from_root=False)
            TWIST_LOG[f"upperarm_{s}"], TWIST_LOG[f"hand_{s}"] = turn, ht
            if os.environ.get("MESHY_DEBUG") and s == "l":
                print("TWIST bend %.1f upperarm %.1f hand %.1f thigh %.1f rhythm %s" % (bend, turn, ht, TWIST_LOG["thigh_l"], RHYTHM["l"]))
        if has_scapula:
            n = f"scapula_{s}"
            carried = P.follow(n)
            q = (swing.to_3x3() @ P.rest[f"upperarm_{s}"].to_3x3().inverted()
                 @ P.rest[n].to_3x3() @ carried.to_3x3().inverted()).to_quaternion()
            part = Matrix.Identity(3).to_quaternion().slerp(q, SCAPULA_SHARE).to_matrix()
            P.pose[n] = Matrix.Translation(carried.translation) @ (part @ carried.to_3x3()).to_4x4()


def fill(self):
    finish(self)
    _fill(self)


def reset(self):
    self._finished = False
    _reset(self)


p.Poser.fill = fill
p.Poser.reset = reset
p.LEG_BONES = p.LEG_BONES + [f"thigh_twist_0{i}_{s}" for i in (1, 2) for s in "lr"]
_trunk_group = p.GROUPS["trunk"]
p.GROUPS["trunk"] = lambda n: _trunk_group(n) or n.startswith("scapula_")


# 12. Knees that bend from straight. With `track`, the pilot's leg_ik turns the knee until it sits over the line of the
#     foot. A nearly straight leg that runs outwards to its foot cannot get there; the pilot then points the knee
#     along the foot, and on the frame a solution appears the knee jumps 2 to 3 cm sideways (seen in the back squat
#     as it leaves and reaches the top). With TRACK_NEAREST on, the knee goes as near the line as it can, so it
#     moves smoothly into it. Off by default: clips whose legs never straighten are not touched.
TRACK_NEAREST = False
# With a wide stance a straight leg is far from being able to track, and the pole that comes nearest swings the
# thigh's roll round quickly while the knee hardly moves. TRACK_BLEND = (a, b): below a degrees of knee bend the knee
# points along the foot, as the pilot has it; by b degrees it tracks; in between it moves smoothly from one to the
# other.
TRACK_BLEND = None
_leg_ik = p.leg_ik


def leg_ik(P, side, ankle, pole, track=None):
    if track is None or not TRACK_NEAREST:
        return _leg_ik(P, side, ankle, pole, track=track)
    sx = 1 if side == "l" else -1
    hip = P.head(f"thigh_{side}")
    l1 = (P.rest[f"calf_{side}"].translation - P.rest[f"thigh_{side}"].translation).length
    l2 = (P.rest[f"foot_{side}"].translation - P.rest[f"calf_{side}"].translation).length
    foot = Vector((sx * math.sin(math.radians(track)), -math.cos(math.radians(track)), 0))
    aim_at = lambda az: Vector((sx * math.sin(math.radians(az)), -math.cos(math.radians(az)), 0.1))

    def off(az):
        k = p.two_bone(hip, ankle, l1, l2, aim_at(az))
        return sx * (foot.x * (k.y - ankle.y) - foot.y * (k.x - ankle.x))

    lo, hi = track - 30.0, track + 70.0
    if off(lo) * off(hi) < 0:
        az = p.bisect(off, lo, hi)
    elif TRACK_BLEND:
        # No pole puts the knee on the line: the one that comes nearest, searched over the whole range (taking the
        # nearer end, as below, can flip from one end to the other between frames).
        n = 20
        vals = [abs(off(lo + (hi - lo) * i / n)) for i in range(n + 1)]
        i = min(range(n + 1), key=lambda k: vals[k])
        a, b = lo + (hi - lo) * max(i - 1, 0) / n, lo + (hi - lo) * min(i + 1, n) / n
        for _ in range(12):
            m1, m2 = a + (b - a) / 3, b - (b - a) / 3
            a, b = (a, m2) if abs(off(m1)) < abs(off(m2)) else (m1, b)
        az = (a + b) / 2
    else:
        az = lo if abs(off(lo)) < abs(off(hi)) else hi
    if TRACK_BLEND:
        d = (Vector(ankle) - hip).length
        flex = 180.0 - math.degrees(math.acos(max(-1.0, min(1.0, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)))))
        t = max(0.0, min(1.0, (flex - TRACK_BLEND[0]) / (TRACK_BLEND[1] - TRACK_BLEND[0])))
        az = track + (az - track) * t * t * (3 - 2 * t)
    return _leg_ik(P, side, ankle, aim_at(az))


p.leg_ik = leg_ik
