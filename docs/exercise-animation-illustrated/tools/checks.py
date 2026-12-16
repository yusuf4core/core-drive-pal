# python3 tools/checks.py
# The 3D pilot's frame checks (../exercise-animation-3d-pilot/tools/checks.py), run on this folder's measures:
# out/measures/*.json in, out/checks.json and CHECKS.md out. Exits 1 on any failure.
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.normpath(os.path.join(HERE, "..", "..", "exercise-animation-3d-pilot", "tools")))
import checks  # noqa: E402

checks.ROOT = os.path.normpath(os.path.join(HERE, ".."))
checks.main()
