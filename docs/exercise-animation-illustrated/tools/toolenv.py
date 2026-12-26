"""The pinned environment the image tools run in (tools/environment.json), and the check that a run is in it.

    ./py tools/toolenv.py           prints the environment and exits 2 if anything differs from the record

render_stills.py and render_library.py call require() first, so a changed Python, missing package or different
Blender stops the run with exit 2 (a crash, as the checks treat it) before anything is built or drawn.
"""
import json
import os
import re
import subprocess
import sys
from importlib import metadata

HERE = os.path.dirname(os.path.abspath(__file__))
RECORD = json.load(open(os.path.join(HERE, "environment.json")))
BLENDER = os.environ.get("BLENDER", RECORD["blender"]["path"])


def blender_version(path=BLENDER):
    try:
        out = subprocess.run([path, "--version"], capture_output=True, text=True, timeout=120).stdout
    except (OSError, subprocess.TimeoutExpired):
        return None
    m = re.search(r"Blender (\d+\.\d+\.\d+)", out)
    return m.group(1) if m else None


def problems(blender=True):
    out = []
    py = ".".join(map(str, sys.version_info[:3]))
    if py != RECORD["python"]:
        out.append(f"Python is {py} ({sys.executable}), the record says {RECORD['python']}: run tools with ./py")
    for name, want in RECORD["packages"].items():
        try:
            have = metadata.version(name)
        except metadata.PackageNotFoundError:
            have = None
        if have != want:
            out.append(f"{name} is {have or 'missing'}, the record says {want}: run tools with ./py")
    if blender:
        have = blender_version()
        if have != RECORD["blender"]["version"]:
            out.append(f"Blender at {BLENDER} is {have or 'not found'}, the record says {RECORD['blender']['version']}")
    return out


def require(blender=True):
    found = problems(blender)
    if found:
        for p in found:
            print("environment:", p, file=sys.stderr)
        print("environment: not the pinned one (tools/environment.json); see README.md, Python environment",
              file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    print(f"Python {sys.version.split()[0]} at {sys.executable}")
    for name in RECORD["packages"]:
        try:
            print(f"{name} {metadata.version(name)}")
        except metadata.PackageNotFoundError:
            print(f"{name} missing")
    print(f"Blender {blender_version()} at {BLENDER}")
    found = problems()
    for p in found:
        print("differs:", p)
    print("OK" if not found else "NOT the pinned environment")
    sys.exit(2 if found else 0)
