# blender -b --factory-startup -P tools/range_of_motion.py -- <male|female> <character.blend> <out dir> [before]
# The range-of-motion test: one character through the positions the exercise library asks of it, from the front and
# from behind, so that pinching, ballooning, collapsed joints and cloth poking through can be seen at a glance.
#   arms out, arms overhead, arms behind the body, spine twist, side bend, wrists bent with a fist and an open hand,
#   deep squat, hip hinge, lunge, push-up, seated with the arms pulled down, lying on a bench with a bar in the hands
# `before` turns the shoulder rhythm off, for a character from before round 4 (no twist or shoulder blade bones).
# Frames go to <out dir>/<front|back>/<light|dark>/00NN.png, in the order of POSES.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import meshy_textured as mt  # noqa: E402
import library as L  # noqa: E402

p, ms = L.p, L.ms
D = math.radians


def stand(c, lean=0.0, knee=2.0, ankle=0.0, half=None):
    P, B = c.P, c.B
    P.reset()
    al, ar, toe = p.stance(B, half or B.hip.x * 1.4, 10.0)
    al.y = ar.y = 0.0
    hc = p.sagittal_hip(B, al, knee, ankle, toe)
    p.trunk_pose(P, B, hc, lean, neck=-0.4 * lean)
    L.legs_standing(c, al, ar, toe)


def arms(c, offset, pole, turn=None):
    """Both wrists at the shoulder joint plus `offset` (x is outwards), in the trunk's frame when `turn` is given."""
    P = c.P
    for side, sx in (("l", 1), ("r", -1)):
        v = Vector((sx * offset[0], offset[1], offset[2]))
        q = Vector((sx * pole[0], pole[1], pole[2]))
        if turn is not None:
            v, q = turn @ v, turn @ q
        p.arm_ik(P, side, P.head(f"upperarm_{side}") + v, q)
        L.curl_fingers(P, side)


def arms_out(c):
    stand(c)
    arms(c, (c.reach * 0.995, 0, 0), (0, 1, -0.2))


def arms_overhead(c):
    stand(c)
    arms(c, (0.03, -0.02, c.reach * 0.99), (1, 0.3, 0))


def arms_behind(c):
    stand(c)
    arms(c, (0.10, 0.30, -c.reach * 0.84), (0.3, 1, 0))


def spine_twist(c):
    stand(c)
    for b in ("spine_01", "spine_02", "spine_03"):
        c.P.rotate(b, Matrix.Rotation(D(13), 3, "Z"))
    arms(c, (0.11, -0.035, -c.reach * 0.97), (0.3, 1, 0), turn=Matrix.Rotation(D(39), 3, "Z"))


def side_bend(c):
    stand(c)
    for b in ("spine_01", "spine_02", "spine_03"):
        c.P.rotate(b, Matrix.Rotation(D(10), 3, "Y"))
    arms(c, (0.11, -0.035, -c.reach * 0.97), (0.3, 1, 0))


def wrists(c):
    """Elbows at the sides, forearms forward: the left wrist bent down with a fist, the right bent back, hand open."""
    stand(c)
    P = c.P
    arms(c, (0.03, -c.B.fore, -c.B.upper), (0.2, 1, -0.2))
    for side, deg, fingers in (("l", 55, (80, 95, 70)), ("r", -55, (4, 4, 4))):
        m = P.matrix(f"hand_{side}")
        across = m.to_3x3().col[0]
        for n in list(P.pose):
            if n.endswith("_" + side) and n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                del P.pose[n]
        P.set(f"hand_{side}", Matrix.Rotation(D(deg), 3, across) @ m.to_3x3())
        L.curl_fingers(P, side, degs=fingers, thumb=20 if side == "l" else 0)


def deep_squat(c):
    stand(c, lean=40.0, knee=138.0, ankle=34.0, half=c.B.hip.x * 1.85)
    arms(c, (0.02, -c.reach * 0.97, 0.04), (0.3, 0, -1))


def hip_hinge(c):
    stand(c, lean=80.0, knee=20.0, ankle=-4.0)
    arms(c, (0.04, -0.03, -c.reach * 0.975), (0.3, 1, 0))


def from_clip(ex_id, u, seconds=None):
    """A position from one of the exercise clips (its equipment is shown on that frame only)."""
    def make(c):
        before = set(bpy.data.objects)
        solve, _, _ = L.EXERCISES[ex_id]["make"](c)
        made = [o for o in bpy.data.objects if o not in before]
        return (lambda: solve(u, None if seconds is None else round(seconds * L.FPS))), made
    return make


POSES = [
    ("arms out", arms_out), ("arms overhead", arms_overhead), ("arms behind", arms_behind),
    ("spine twist", spine_twist), ("side bend", side_bend), ("wrists and grip", wrists),
    ("deep squat", deep_squat), ("hip hinge", hip_hinge),
    ("lunge", from_clip("forward-lunge", 1.0, 1.9)), ("push-up", from_clip("push-up", 1.0)),
    ("seated, arms pulled down", from_clip("lat-pulldown", 1.0)), ("lying on a bench", from_clip("bench-press", 1.0)),
]
CAMERAS = {"front": (38, 8, 4.6, 50), "back": (142, 8, 4.6, 50)}
# A closer look at some poses: ROM_POSES="arms out,deep squat" ROM_DIST=2.4, with ROM_LOOK=shoulders, head, hand,
# sleeve or hem to aim the cameras there instead of at the middle of the body.
if os.environ.get("ROM_POSES"):
    POSES = [q for q in POSES if q[0] in os.environ["ROM_POSES"].split(",")]
    d = float(os.environ.get("ROM_DIST", 4.6))
    CAMERAS = {"front": (38, 8, d, 50), "back": (142, 8, d, 50), "side": (90, 4, d, 50), "other": (-52, 8, d, 50)}
    if os.environ.get("ROM_LOOK") == "head":  # the face: straight on, three-quarter and from the side
        CAMERAS = {"front": (0, 0, d, 50), "threeq": (38, 4, d, 50), "side": (90, 0, d, 50)}


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    body, source, out = a[0], a[1], a[2]
    if "before" in a[3:]:
        ms.USE_RHYTHM = False
    bpy.ops.wm.open_mainfile(filepath=source)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    hs = (rig.get("hand_scale_l", 0) + rig.get("hand_scale_r", 0)) / 2
    if hs:
        along, finger = mt.GRIP_TWEAK.get(body, (1.0, 1.0))
        p.GRIP_ALONG, p.GRIP_OUT, p.FINGER_R = 0.100 * hs * along, 0.036 * hs, 0.011 * hs * finger
    c = L.Ctx(body)
    L.heel_points(c)
    L.hand_frames(c)
    B, P = c.B, c.P
    p.PHASES.setdefault("plank", L.EXERCISES["plank"]["timeline"].phases)
    p.paint_working(B, "plank")
    p.set_materials(B)
    sc = bpy.context.scene
    tgt = bpy.data.objects.new("look", None)
    sc.collection.objects.link(tgt)
    shown = {}
    for f, (name, fn) in enumerate(POSES):
        made = []
        if fn.__name__ == "make":
            fn, made = fn(c)
            pose = fn
        else:
            pose = (lambda g: lambda: g(c))(fn)
        info = L.settle(c, pose)
        P.key(f)
        for n, m in (info or {}).get("props", {}).items():
            o = c.props[n]
            o.rotation_mode = "QUATERNION"
            o.location, o.rotation_quaternion, o.scale = m.decompose()
        for o in made:
            shown[o] = f
        centre = (P.head("pelvis") + P.head("head")) / 2
        if os.environ.get("ROM_LOOK") == "head":
            centre = P.head("head") + Vector((0, 0, 0.09 * c.B.height / 1.8))
        if os.environ.get("ROM_LOOK") == "shoulders":
            centre = (P.head("hand_l") + P.head("hand_r") + P.head("head") * 2) / 4
        if os.environ.get("ROM_LOOK") == "hand":
            centre = P.head("hand_l") + (P.head("hand_l") - P.head("lowerarm_l")).normalized() * 0.07
        if os.environ.get("ROM_LOOK") == "sleeve":
            centre = (P.head("upperarm_l") + P.head("lowerarm_l")) / 2
        if os.environ.get("ROM_LOOK") == "hem":
            centre = (P.head("thigh_l") + P.head("thigh_r")) / 2 - Vector((0, 0, 0.12 * c.B.height / 1.8))
        tgt.location = centre
        tgt.keyframe_insert("location", frame=f)
        print("POSE", f, name)
    for o, f in shown.items():
        for g in range(len(POSES)):
            o.hide_render = g != f
            o.keyframe_insert("hide_render", frame=g)
    for fc in (tgt.animation_data.action.fcurves if tgt.animation_data and hasattr(tgt.animation_data.action, "fcurves") else []):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
    p.studio(tgt, CAMERAS)
    L.kit_materials()
    sc.frame_start, sc.frame_end = 0, len(POSES) - 1
    first = True
    for cam in CAMERAS:
        mt.render(os.path.join(out, cam), list(range(len(POSES))), camera=bpy.data.objects[cam], materials=first)
        first = False
    print("RANGE OF MOTION", body, len(POSES), "poses to", out)


main()
