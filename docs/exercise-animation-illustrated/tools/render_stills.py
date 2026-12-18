"""Render the flat-figure stills for the library: for each exercise and body, the spec's camera and primary muscles,
the frames from tools/pose_frames.py, then pack (tools/flat_pack.py).

    python3 tools/render_stills.py [--jobs 4] [exercise ...]

Raw renders go to out/stills/raw, packed ones to out/stills/png and out/stills/webp.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import flat_pack  # noqa: E402
import flat_style  # noqa: E402
import pose_frames  # noqa: E402

ROOT = pose_frames.ROOT
BLENDER = "/Applications/Blender.app/Contents/MacOS/Blender"
RAW = os.path.join(ROOT, "out", "stills", "raw")
OUT = os.path.join(ROOT, "out", "stills")
DEFAULT_CAMERA = {"view": "side", "azimuth": 90, "elevation": 5}


def plan(ex):
    rules = pose_frames.spec_rules(ex) or {}
    cam = rules.get("camera", DEFAULT_CAMERA)
    if rules.get("muscles"):
        regions, unknown = flat_style.regions(rules["muscles"])
    else:
        w = json.load(open(os.path.join(HERE, "muscle-weights.json"))).get(ex, {})
        regions, unknown = [r for r, v in w.items() if v >= 1], []
    return cam, regions, unknown


def render(ex, body):
    meta = json.load(open(os.path.join(ROOT, "out", "measures", f"{ex}.{body}.json")))["meta"]
    frames = pose_frames.frames_for(ex, meta)
    cam, regions, _ = plan(ex)
    cmd = [BLENDER, "-b", os.path.join(ROOT, "build", "textured", f"{ex}.{body}.blend"), "-P",
           os.path.join(HERE, "flat_stills.py"), "--", RAW, ex, body, json.dumps(frames), str(cam["azimuth"]),
           str(cam["elevation"]), ",".join(regions)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    line = next((l for l in r.stdout.splitlines() if l.startswith("FLAT")), None)
    if line is None:
        return f"FAILED {ex} {body}: {r.stdout[-400:]} {r.stderr[-400:]}"
    for pos in frames:
        for mode in ("light", "dark"):
            flat_pack.pack(os.path.join(RAW, f"{ex}-{body}-{pos}-{mode}.png"), OUT)
    return line


if __name__ == "__main__":
    a = sys.argv[1:]
    jobs = 4
    if "--jobs" in a:
        i = a.index("--jobs")
        jobs = int(a[i + 1])
        del a[i:i + 2]
    exs = a
    with ThreadPoolExecutor(jobs) as pool:
        for line in pool.map(lambda eb: render(*eb), [(e, b) for e in exs for b in ("male", "female")]):
            print(line, flush=True)
