"""Render the flat-figure stills for the library: for each exercise and body, the spec's camera and primary muscles,
the frames from tools/pose_frames.py, then pack (tools/flat_pack.py).

    ./py tools/render_stills.py [--jobs 4] [exercise ...]

Raw renders go to out/stills/raw, packed ones to out/stills/png and out/stills/webp.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import toolenv  # noqa: E402
toolenv.require()
import flat_pack  # noqa: E402
from PIL import Image  # noqa: E402
import flat_style  # noqa: E402
import integrity  # noqa: E402
import pose_frames  # noqa: E402
import flat_style as S  # noqa: E402
import pose_metrics  # noqa: E402

ROOT = pose_frames.ROOT
BLENDER = toolenv.BLENDER
RAW = os.path.join(pose_frames.DATA, "out", "stills", "raw")
OUT = os.path.join(pose_frames.DATA, "out", "stills")
RENDER_TIMEOUT_S = 900
DEFAULT_CAMERA = {"view": "side", "azimuth": 90, "elevation": 5}


def plan(ex):
    rules = pose_frames.spec_rules(ex) or {}
    cam = rules.get("camera", DEFAULT_CAMERA)
    if os.environ.get("CLIP_SET") == "figure":   # the muscle-map figures: the view that shows the working muscles
        cam = rules.get("figure_camera", cam)
    if rules.get("muscles"):
        regions, unknown = flat_style.regions(rules["muscles"])
    else:
        w = json.load(open(os.path.join(HERE, "muscle-weights.json"))).get(ex, {})
        regions, unknown = [r for r, v in w.items() if v >= 1], []
    return cam, regions, unknown


def working_joint(ex, body, frames):
    """The joint whose angle changes most from start to end (the visibility check keeps it clear of equipment)."""
    c = pose_metrics.Clip(ex, body)
    a, b = c.metrics(frames["start"]), c.metrics(frames["end"])
    return max(("knee", "hip", "elbow", "shoulder", "ankle"), key=lambda k: abs(a[k] - b[k]))


def add_arrow(ex, body, direction, vis, at="shoulder"):
    """A small brand-purple arrow beside the outer shoulder (or `at`: ankle, knee, hip) on the end still, for a
    movement too small to read from the two poses alone (a shrug, a calf raise).

    The still itself stays without it: the app draws the arrow over the end still from <ex>-<body>.arrow.json (where
    it is, as fractions of the picture, and which way it points). <name>.arrow.png is the still with it drawn in, for
    the contact sheets."""
    from PIL import Image, ImageDraw
    marks = vis["end"]["marks"]
    xs = [marks[f"{at}_l"], marks[f"{at}_r"]]
    geo = None
    for mode in ("light", "dark"):
        path = os.path.join(RAW, f"{ex}-{body}-end-{mode}.png")
        im = Image.open(path).convert("RGBA")
        n = im.size[0]
        if geo is None:
            a = im.split()[3].load()
            # Outside the figure, level with the mark: start there and walk outwards to clear space.
            sh = max(xs, key=lambda m: abs(m[0] - 0.5))
            leg = (pose_frames.spec_rules(ex) or {}).get("sides", {}).get("leg")
            if os.environ.get("CLIP_SET") == "figure" and leg and at != "shoulder":     # beside the leg that works
                sh = marks[f"{at}_{leg}"]
            sx = 1 if sh[0] > 0.5 else -1
            x, y = int(sh[0] * n), int(sh[1] * n)
            while 0 < x < n - 1 and any(a[x, yy] > 0 for yy in range(max(y - 60, 0), min(y + 60, n))):
                x += sx * 4
            x += sx * int(S.ARROW_GAP * n)
            L = int(S.ARROW_LEN * n)
            up = direction == "up"
            tip, tail = (y - L // 2, y + L // 2) if up else (y + L // 2, y - L // 2)
            geo = {"x": round(x / n, 4), "tip": round(tip / n, 4), "tail": round(tail / n, 4), "direction": direction,
                   "width": S.ARROW_W, "head": S.ARROW_HEAD}
        draw_arrow(im, geo, mode)
        im.save(path[:-4] + ".arrow.png")
    json.dump(geo, open(os.path.join(RAW, f"{ex}-{body}.arrow.json"), "w"))
    return geo


def draw_arrow(im, geo, mode="light"):
    from PIL import ImageDraw
    n = im.size[0]
    x, tip, tail = geo["x"] * n, geo["tip"] * n, geo["tail"] * n
    w, hw = max(int(geo["width"] * n), 2), geo["head"] * n
    base = tip + (hw if tip < tail else -hw)
    d = ImageDraw.Draw(im)
    hexes = S.ARROW
    if os.environ.get("CLIP_SET") == "figure":     # the muscle's own purple, which is lighter on dark
        import figure_style
        hexes = figure_style.colours(mode)["primary"]
    col = (*S.rgb_255(hexes), 255)
    d.line([(x, tail), (x, base)], fill=col, width=w)
    d.polygon([(x, tip), (x - hw * 0.8, base), (x + hw * 0.8, base)], fill=col)


def render(ex, body):
    meta = json.load(open(os.path.join(pose_frames.DATA, "out", "measures", f"{ex}.{body}.json")))["meta"]
    frames = pose_frames.frames_for(ex, meta)
    cam, regions, _ = plan(ex)
    opts = {"joint": working_joint(ex, body, frames)}
    for k in ("focus", "zoom", "whole"):
        if k in cam:
            opts[k] = cam[k]
    cmd = [BLENDER, "-b", os.path.join(pose_frames.DATA, "build", "textured", f"{ex}.{body}.blend"), "-P",
           os.path.join(HERE, "flat_stills.py"), "--", RAW, ex, body, json.dumps(frames), str(cam.get("azimuth_" + body, cam["azimuth"])),
           str(cam.get("elevation_" + body, cam["elevation"])), ",".join(regions), json.dumps(opts)]
    for attempt in range(2):   # Blender now and then stalls at 0% CPU in the background: kill it and try once more
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=RENDER_TIMEOUT_S)
            break
        except subprocess.TimeoutExpired:
            if attempt:
                raise
    line = next((l for l in r.stdout.splitlines() if l.startswith("FLAT")), None)
    if line is None:
        return f"FAILED {ex} {body}: {r.stdout[-400:]} {r.stderr[-400:]}"
    vis_path = os.path.join(RAW, f"{ex}-{body}.vis.json")
    if cam.get("arrow") and os.path.exists(vis_path):
        add_arrow(ex, body, cam["arrow"], json.load(open(vis_path)), cam.get("arrow_at", "shoulder"))
    for pos in frames:
        for mode in ("light", "dark"):
            flat_pack.pack(os.path.join(RAW, f"{ex}-{body}-{pos}-{mode}.png"), OUT)
            arrowed = os.path.join(RAW, f"{ex}-{body}-{pos}-{mode}.arrow.png")
            if cam.get("arrow") and os.path.exists(arrowed):
                # The contact sheets' copy shows the arrow; the app's WebP does not (the app draws it).
                Image.open(arrowed).convert("RGBA").quantize(colors=48, method=Image.Quantize.FASTOCTREE,
                                                             dither=Image.Dither.NONE).save(
                    os.path.join(OUT, "png", f"{ex}-{body}-{pos}-{mode}.png"), optimize=True)
    vis = next((l for l in r.stdout.splitlines() if l.startswith("VIS ")), "VIS {}")
    integrity.write_stamp(pose_frames.DATA, ex, body)   # these stills were drawn from this build
    return line + "\n  " + vis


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
