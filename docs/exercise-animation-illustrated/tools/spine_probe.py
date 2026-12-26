"""Record the spine's joints (and the rest curve) for a built clip, at the frames the stills may use, into
out/measures/<ex>.<body>.spine.json. Clips built before the measures recorded the spine need this; newer builds
carry `sp_*` joints already.

    blender -b build/textured/<ex>.<body>.blend -P tools/spine_probe.py -- <ex> <body>
"""
import json
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pose_frames  # noqa: E402

SPINE = ("pelvis", "spine_01", "spine_02", "spine_03", "neck_01")
ex, body = sys.argv[sys.argv.index("--") + 1:][:2]
mpath = os.path.join(pose_frames.ROOT, "out", "measures", f"{ex}.{body}.json")
meta = json.load(open(mpath))["meta"]
frames = sorted(set(pose_frames.phase_frames(meta)) | set(pose_frames.frames_for(ex, meta).values()))
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
mw = rig.matrix_world
out = {"rest": {n: list(mw @ rig.data.bones[n].head_local) for n in SPINE}, "frames": {}}
sc = bpy.context.scene
for f in frames:
    sc.frame_set(f)
    out["frames"][str(f)] = {n: list(mw @ rig.pose.bones[n].head) for n in SPINE}
with open(mpath.replace(".json", ".spine.json"), "w") as fh:
    json.dump(out, fh)
print("SPINE", ex, body, len(frames), "frames")
