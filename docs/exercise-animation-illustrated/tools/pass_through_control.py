# Positive controls for pass_through: push a dumbbell into the trunk, and swing a hanging arm into the thigh.
# blender -b build/textured/dumbbell-curl.male.blend -P tools/pass_through_control.py
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import illustrated, meshy_solver, pass_through
from mathutils import Vector, Matrix
p = illustrated.pilot3d
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
rig.data.pose_position = "REST"; bpy.context.view_layer.update()
B = p.Body("male"); parts = p.tag_vertices(B)
rig.data.pose_position = "POSE"; bpy.context.view_layer.update()
sc = bpy.context.scene
sc.frame_set(0)
t = pass_through.Through(B, parts)
print("CTRL as built", t.measure())
db = bpy.data.objects["db_l"]
db.animation_data_clear()
hip = rig.matrix_world @ rig.pose.bones["spine_02"].head
for dx in (0.25, 0.2, 0.15, 0.1, 0.0):
    db.location = hip + Vector((dx, 0, 0)); bpy.context.view_layer.update()
    print("CTRL dumbbell %.2f m from the spine" % dx, t.measure())
db.location = Vector((5, 5, 5))
rig.animation_data_clear()
pb = rig.pose.bones["upperarm_l"]; pb.rotation_mode = "QUATERNION"
base = pb.matrix.copy()
sh = base.translation.copy()
for deg in (0, 10, 20, 25, 30, 35, 40):
    pb.matrix = Matrix.Translation(sh) @ Matrix.Rotation(math.radians(deg), 4, "X") @ Matrix.Rotation(math.radians(18), 4, "Y") @ Matrix.Translation(-sh) @ base
    bpy.context.view_layer.update()
    w = rig.matrix_world @ rig.pose.bones["hand_l"].head
    print("CTRL arm swung %d deg back, wrist at %.2f %.2f %.2f" % (deg, w.x, w.y, w.z), t.measure())
