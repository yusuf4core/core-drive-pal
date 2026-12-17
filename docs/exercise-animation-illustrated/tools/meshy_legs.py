# Even legs for the generated bodies. Imported by tools/meshy_rig.py.
#
# A generated body's two legs are never quite the same: on the Meshy female the hip joints sat 6 mm to one side of
# the middle, the left leg was 2.5 mm longer, the knees were bent 4.9 and 6.1 degrees at rest and the ankles sat
# 11 mm apart front to back. Near a straight knee, 2.5 mm of leg is about 10 degrees of knee, so in a squat one knee
# reached straight four frames before the other.
#
# This puts each leg joint (hip, knee, ankle, ball, toe end) at the mean of the left one and the mirrored right one,
# about x = 0. The mesh is not touched: joints move by a few millimetres inside it.
import bpy
from mathutils import Vector

CHAIN = ("thigh", "calf", "foot", "ball")


def mirror(v):
    return Vector((-v.x, v.y, v.z))


def even(rig, report=print):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    moved = 0.0
    for n in CHAIN:
        l, r = eb.get(f"{n}_l"), eb.get(f"{n}_r")
        if l is None or r is None:
            continue
        zl, zr = l.z_axis.copy(), mirror(r.z_axis)
        sign = -1.0 if zl.dot(zr) < 0 else 1.0
        z = (zl + sign * zr).normalized()
        head = (l.head + mirror(r.head)) / 2
        tail = (l.tail + mirror(r.tail)) / 2
        moved = max(moved, (l.head - head).length, (l.tail - tail).length,
                    (r.head - mirror(head)).length, (r.tail - mirror(tail)).length)
        l.head, l.tail = head, tail
        r.head, r.tail = mirror(head), mirror(tail)
        l.align_roll(z)
        r.align_roll(sign * mirror(z))
    bpy.ops.object.mode_set(mode="OBJECT")
    report(f"LEGS evened: largest joint move {moved * 1000:.1f} mm")
    return moved
