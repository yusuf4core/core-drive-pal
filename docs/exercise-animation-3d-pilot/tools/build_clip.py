# blender -b --factory-startup -P tools/build_clip.py -- <body> <exercise>
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pilot3d  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
pilot3d.build_clip(args[0], args[1])
