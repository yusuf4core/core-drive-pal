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
            m[f"knee_{s}"] = 180 - a[f"knee_{s}"]
            m[f"hip_{s}"] = 180 - a[f"hip_{s}"]
            m[f"elbow_{s}"] = 180 - a[f"elbow_{s}"]
            m[f"ankle_{s}"] = a[f"ankle_{s}"]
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
        sp, rest = self.spine_at(f)
        if sp:
            left = _sub(j["hip_l"], j["hip_r"])
            l0, t0 = spine_curve(rest, [1.0, 0.0, 0.0])
            l1, t1 = spine_curve(sp, left)
            m["lumbar"], m["thoracic"] = l1 - l0, t1 - t0
        return m
