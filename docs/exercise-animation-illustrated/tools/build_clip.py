# blender -b --factory-startup -P tools/build_clip.py -- <body> <exercise> [character.blend]
# Poses, measures and saves build/<exercise>.<body>.blend with the illustrated look (tools/illustrated.py).
# The character comes from the file given, else characters/<body>.blend (a commissioned model, README.md), else the
# MPFB placeholder build/<body>.blend (tools/make_bodies.py).
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import illustrated  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
body, exercise = args[0], args[1]
source = args[2] if len(args) > 2 else None
if source is None:
    delivered = os.path.join(illustrated.ROOT, "characters", f"{body}.blend")
    source = delivered if os.path.isfile(delivered) else None
print("CHARACTER", source or "placeholder")
illustrated.pilot3d.build_clip(body, exercise, source=source)
