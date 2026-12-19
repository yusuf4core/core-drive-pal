"""Measured angles for one still: joint angles as inside angles (180 is straight), trunk from vertical, the arm's
angle to the trunk, and the spine's curve against the body's own at rest. Plain Python (no Blender)."""
import json
import math
import os

import pose_frames

SPINE = ("pelvis", "spine_01", "spine_02", "spine_03", "neck_01")


def _sub(a, b):
    return [a[i] - b[i] for i in range(3)]


def _dot(a, b):
    return sum(a[i] * b[i] for i in range(3))


def _cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def _angle(a, b):
    n = math.sqrt(_dot(a, a) * _dot(b, b))
    return math.degrees(math.acos(max(-1.0, min(1.0, _dot(a, b) / n)))) if n > 1e-12 else 0.0


def _signed(a, b, axis):
    """Angle from a to b about axis (deg): with axis the body's left, + bends forward (flexion)."""
    return math.degrees(math.atan2(_dot(_cross(a, b), axis), _dot(a, b)))


def spine_curve(sp, left):
    """Lumbar (pelvis to spine_02) and thoracic (spine_02 to the neck) bends, + is flexion (rounding)."""
    seg = [_sub(sp[SPINE[i + 1]], sp[SPINE[i]]) for i in range(4)]
    lumbar = _signed(seg[0], seg[2], left)
    thoracic = _signed(seg[2], seg[3], left)
    return lumbar, thoracic


# Segment masses (fraction of body mass) and centres along each segment from its proximal joint (Winter, Biomechanics
# and Motor Control of Human Movement, table 4.1).
SEGMENTS = [("trunk", 0.497), ("head", 0.081)] + [
    (f"{seg}_{s}", w) for s in "lr" for seg, w in (("upperarm", 0.028), ("forearm", 0.016), ("hand", 0.006),
                                                   ("thigh", 0.100), ("shank", 0.0465), ("foot", 0.0145))]
HELD_CM = 4.0   # a load this close to the body counts as held against it
# Yusuf, December 2026: for these the combined centre of mass is checked through the whole lift, not the load alone.
HELD_ALWAYS = {"barbell-curl", "reverse-curl", "barbell-shrug"}
# The load as a fraction of body mass, for the combined centre of mass: typical working loads for a trained adult
# (coach to check). Only the exercises whose load is held against the body use it.
LOAD_PER_BODY = {
    "barbell-curl": 0.35, "reverse-curl": 0.25, "barbell-shrug": 1.0, "deadlift": 1.5, "romanian-deadlift": 1.0,
    "trap-bar-deadlift": 1.5, "dumbbell-rdl": 0.5, "goblet-squat": 0.3, "back-squat": 1.2, "overhead-press": 0.6,
    "thruster-db": 0.3, "dumbbell-curl": 0.2, "hammer-curl": 0.2, "front-raise": 0.15, "hip-thrust": 1.0,
    "single-leg-rdl": 0.25, "calf-raise": 0.3, "single-leg-db-calf-raise": 0.15, "barbell-row": 0.8,
}
DEFAULT_LOAD_PER_BODY = 0.5


def _mix(a, b, t):
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def body_com(j):
    """The body's centre of mass from the joints (Winter's segment table)."""
    mid = lambda a, b: _mix(j[a], j[b], 0.5)
    sh = _mix(j["shoulder_l"], j["shoulder_r"], 0.5)
    hp = _mix(j["hip_l"], j["hip_r"], 0.5)
    pos = {"trunk": _mix(sh, hp, 0.5), "head": j.get("head") or j.get("neck") or sh}
    for s in "lr":
        pos[f"upperarm_{s}"] = _mix(j[f"shoulder_{s}"], j[f"elbow_{s}"], 0.436)
        pos[f"forearm_{s}"] = _mix(j[f"elbow_{s}"], j[f"wrist_{s}"], 0.430)
        pos[f"hand_{s}"] = mid(f"wrist_{s}", f"knuckle_{s}")
        pos[f"thigh_{s}"] = _mix(j[f"hip_{s}"], j[f"knee_{s}"], 0.433)
        pos[f"shank_{s}"] = _mix(j[f"knee_{s}"], j[f"ankle_{s}"], 0.433)
        pos[f"foot_{s}"] = mid(f"heel_{s}" if f"heel_{s}" in j else f"ankle_{s}", f"ball_{s}")
    return [sum(w * pos[n][i] for n, w in SEGMENTS) for i in range(3)]


def shin_from_vertical(j, s):
    """The shin (ankle to knee) against vertical, in the plane of the foot's forward direction: + with the knee ahead
    of the ankle. Measured on the shin itself, so a raised heel does not change it."""
    fwd = _sub(j[f"ball_{s}"], j.get(f"heel_{s}", j[f"ankle_{s}"]))
    fwd[2] = 0.0
    n = math.sqrt(_dot(fwd, fwd))
    if n < 1e-9:
        return 0.0
    fwd = [c / n for c in fwd]
    shin = _sub(j[f"knee_{s}"], j[f"ankle_{s}"])
    return math.degrees(math.atan2(_dot(shin, fwd), shin[2]))


class Clip:
    def __init__(self, ex_id, body):
        base = os.path.join(pose_frames.ROOT, "out", "measures", f"{ex_id}.{body}")
        d = json.load(open(base + ".json"))
        self.ex, self.body, self.meta, self.frames = ex_id, body, d["meta"], d["frames"]
        sp = base + ".spine.json"
        self.spine = json.load(open(sp)) if os.path.exists(sp) else None

    def spine_at(self, f):
        j = self.frames[f]["joints"]
        if f"sp_{SPINE[1]}" in j:
            return {n: j[f"sp_{n}"] for n in SPINE}, self.meta.get("spine_rest")
        if self.spine and str(f) in self.spine["frames"]:
            return self.spine["frames"][str(f)], self.spine["rest"]
        return None, None

    def metrics(self, f):
        x = self.frames[f]
        a, j = x["angles"], x["joints"]
        m = {"frame": f}
        for s in "lr":
            m[f"ankle_joint_{s}"] = a[f"ankle_{s}"]   # the ankle joint's own flexion (before December 2026)
            m[f"ankle_{s}"] = shin_from_vertical(j, s)
            m[f"knee_{s}"] = 180 - a[f"knee_{s}"]
            m[f"hip_{s}"] = 180 - a[f"hip_{s}"]
            m[f"elbow_{s}"] = 180 - a[f"elbow_{s}"]
            # The upper arm against the trunk's long axis (shoulders' midpoint to hips' midpoint): 0 hanging by the
            # side, 90 forward or out, 180 overhead.
            down = _sub([(a + b) / 2 for a, b in zip(j["hip_l"], j["hip_r"])],
                        [(a + b) / 2 for a, b in zip(j["shoulder_l"], j["shoulder_r"])])
            m[f"shoulder_{s}"] = _angle(down, _sub(j[f"elbow_{s}"], j[f"shoulder_{s}"]))
        m["trunk"] = a["trunk"]
        for k in ("knee", "hip", "elbow", "ankle", "shoulder"):
            m[k] = min(m[f"{k}_l"], m[f"{k}_r"]) if k in ("knee", "hip", "elbow") else (m[f"{k}_l"] + m[f"{k}_r"]) / 2
        if "bar_fwd_cm" in x:
            m["load_fwd_cm"] = x["bar_fwd_cm"]
            if abs(x["bar_fwd_cm"]) <= 100 and "bar" in x:
                # Held against the body: the lifter and load together must be over the midfoot, not the load alone.
                m["load_held"] = x.get("bar_body_cm", 99.0) <= HELD_CM or self.ex in HELD_ALWAYS
                f_load = LOAD_PER_BODY.get(self.ex, DEFAULT_LOAD_PER_BODY)
                com = body_com(j)
                both = [(com[i] + f_load * x["bar"][i]) / (1 + f_load) for i in range(3)]
                midfoot_y = x["bar"][1] + x["bar_fwd_cm"] / 100.0   # the same midfoot the load is measured from
                m["com_fwd_cm"] = -(both[1] - midfoot_y) * 100.0
                m["body_com_fwd_cm"] = -(com[1] - midfoot_y) * 100.0
        sp, rest = self.spine_at(f)
        if sp:
            left = _sub(j["hip_l"], j["hip_r"])
            l0, t0 = spine_curve(rest, [1.0, 0.0, 0.0])
            l1, t1 = spine_curve(sp, left)
            m["lumbar"], m["thoracic"] = l1 - l0, t1 - t0
        return m
