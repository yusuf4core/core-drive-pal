# Hip weights for the generated bodies. Imported by tools/meshy_rig.py.
#
# The generators' auto-rigs blend the pelvis into the thigh over a band about 20 cm tall, the same all the way round
# the leg. In deep hip flexion (squat, dead bug, glute bridge, hanging knee raise) that drags the hem of short shorts
# up into the crease, so the shorts all but vanish, and leaves the upper thigh behind as a swollen mass at the hip.
#
# This sets the share of the thigh in each vertex round the hips from where the vertex is: how far down the thigh
# it lies from the hip joint, and on which side of the leg. The blend is short on the outside and front of the leg
# (the leg and the shorts' hem turn with the thigh from just under the joint), lower on the inside (the crotch
# stays with the pelvis, so it does not tear between the legs) and longer at the back (the buttock stretches along
# the thigh instead of staying a ball). Only the split between the pelvis side and the thigh side changes: each
# side's own bones (pelvis and spine; thigh and its twist bones) keep their proportions.
import numpy as np

# (start, end) of the blend, metres down the thigh from the hip joint for a 1.8 m body: all pelvis above the first,
# all thigh below the second.
BANDS = {"outer": (-0.055, 0.030), "front": (-0.030, 0.050), "inner": (0.035, 0.140), "back": (-0.020, 0.105)}
REACH = (-0.14, 0.24)  # nothing outside this range along the thigh is touched
PARTS = ("body", "shorts", "top")


def smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def reweigh(rig, bands=None, parts=PARTS, report=print):
    bands = bands or BANDS
    bones = rig.data.bones
    M = rig.matrix_world
    head = lambda n: np.array((M @ bones[n].head_local)[:])
    height = max(max((o.matrix_world @ v.co).z for v in o.data.vertices) for o in rig.children if o.type == "MESH")
    k = height / 1.8
    pelvis_side = [b.name for b in bones if b.name == "pelvis" or b.name.startswith("spine")]
    for o in [c for c in rig.children if c.type == "MESH" and c.name.split(".")[-1] in parts]:
        names = {g.index: g.name for g in o.vertex_groups}
        co = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])
        changed = 0
        for s, sx in (("l", 1.0), ("r", -1.0)):
            hip, knee = head(f"thigh_{s}"), head(f"calf_{s}")
            axis = (knee - hip) / np.linalg.norm(knee - hip)
            thigh_side = [b.name for b in bones if b.name.startswith("thigh") and b.name.endswith("_" + s)]
            root = f"thigh_twist_01_{s}" if f"thigh_twist_01_{s}" in bones else f"thigh_{s}"
            for g in thigh_side + pelvis_side:
                if g not in o.vertex_groups:
                    o.vertex_groups.new(name=g)
            rel = co - hip
            t = rel @ axis
            radial = rel - np.outer(t, axis)
            r = radial / np.maximum(np.linalg.norm(radial, axis=1), 1e-6)[:, None]
            out, fwd = r[:, 0] * sx, -r[:, 1]
            w = {"outer": np.maximum(out, 0) ** 2, "inner": np.maximum(-out, 0) ** 2,
                 "front": np.maximum(fwd, 0) ** 2, "back": np.maximum(-fwd, 0) ** 2}
            tot = sum(w.values())
            t0 = sum(w[n] * bands[n][0] for n in w) / tot * k
            t1 = sum(w[n] * bands[n][1] for n in w) / tot * k
            share = smooth((t - t0) / (t1 - t0))
            for v in o.data.vertices:
                i = v.index
                if co[i, 0] * sx < 0 or not REACH[0] * k < t[i] < REACH[1] * k:
                    continue
                wt = {names[g.group]: g.weight for g in v.groups if names[g.group] in thigh_side}
                wp = {names[g.group]: g.weight for g in v.groups if names[g.group] in pelvis_side}
                T, P = sum(wt.values()), sum(wp.values())
                if T + P < 0.5 or (T == 0 and share[i] == 0) or (P == 0 and share[i] == 1):
                    continue
                # Ease the new share in over the last 4 cm of the reach, so there is no step where the rule stops.
                edge = smooth(min(t[i] - REACH[0] * k, REACH[1] * k - t[i]) / (0.04 * k))
                new = (1 - edge) * (T / (T + P)) + edge * share[i]
                if abs(new - T / (T + P)) < 0.005:
                    continue
                for n, x in (wt.items() if T > 0 else [(root, 1.0)]):
                    o.vertex_groups[n].add([i], (T + P) * new * x / (T or 1.0), "REPLACE")
                for n, x in (wp.items() if P > 0 else [("pelvis", 1.0)]):
                    o.vertex_groups[n].add([i], (T + P) * (1 - new) * x / (P or 1.0), "REPLACE")
                changed += 1
        report(f"HIPS {o.name}: {changed} vertices reweighted")
