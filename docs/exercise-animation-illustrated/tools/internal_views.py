"""Internal check pictures: the side, front, rear or overhead views that prove what a published still hides.

    CLIP_SET=figure ./py tools/internal_views.py [clip ...]     -> coach-review/figures/internal-views/<clip>.png

One row per view, the man then the woman, light. The views are those tools/view_checks.py used to prove a hidden hand,
plus the ones the developer notes of 26 December 2026 ask for by name. For review only: the app never uses them.
"""
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

os.environ.setdefault("CLIP_SET", "figure")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import toolenv  # noqa: E402
toolenv.require()
from PIL import Image, ImageDraw  # noqa: E402
import integrity  # noqa: E402
import pose_frames  # noqa: E402

VIEWS = {"front": (0, 5), "left side": (90, 5), "right side": (-90, 5), "rear": (180, 5), "above": (0, 80), "below": (0, -60),
         "front, high": (30, 35), "rear, high": (150, 35), "head end, high": (0, 45)}      # as in view_checks_measure.py
ASKED = {
    "bench-press": ["left side", "rear"], "barbell-row": ["left side"], "trap-bar-deadlift": ["left side"], "db-overhead-tricep": ["left side", "front"],
    "face-pull": ["front", "above"], "chin-up": ["left side"], "neutral-grip-pull-up": ["left side"], "weighted-pull-up": ["left side", "front"],
    "hip-thrust": ["left side"], "chest-supported-row": ["left side"], "decline-push-up": ["left side"], "pike-push-up": ["left side"],
    "diamond-push-up": ["left side"], "sliding-leg-curl": ["front, high"], "split-squat": ["left side"], "chair-split-squat": ["left side"],
    "band-row": ["front, high"], "plank": ["left side"], "hamstring-walkout": ["left side"],
    "single-arm-db-row": ["left side", "front, high"], "cable-chest-fly": ["left side", "above"], "prone-ytw-raise": ["left side"],
    "single-leg-bridge": ["left side", "front, high"], "band-pull-apart": ["left side", "front"], "bw-single-leg-rdl": ["left side", "rear"],
    "barbell-shrug": ["left side", "rear"],
}
W = 420


def main():
    want = sys.argv[1:]
    checks = json.load(open(os.path.join(pose_frames.DATA, "out", "view-checks.json")))
    views = {k: list(v) for k, v in ASKED.items()}
    for clip, r in checks.items():
        ex = clip.split(".")[0]
        for v in r["proof_views"]:
            if v not in views.setdefault(ex, []):
                views[ex].append(v)
    views = {k: v for k, v in views.items() if not want or k in want}
    out = os.path.join(pose_frames.ROOT, "coach-review", "figures", "internal-views")
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        def shot(job):
            ex, view, body = job
            meta = json.load(open(integrity.measures_path(pose_frames.DATA, ex, body)))["meta"]
            frames = pose_frames.frames_for(ex, meta)
            d = os.path.join(tmp, f"{ex}-{view}".replace(" ", "_").replace(",", ""))
            os.makedirs(d, exist_ok=True)
            az, el = VIEWS[view]
            r = subprocess.run([toolenv.BLENDER, "-b", os.path.join(pose_frames.DATA, "build", "textured", f"{ex}.{body}.blend"), "-P",
                                os.path.join(HERE, "flat_stills.py"), "--", d, ex, body, json.dumps(frames), str(az), str(el), "", "{}"],
                               capture_output=True, text=True, timeout=600, env={**os.environ, "ONLY_LIGHT": "1"})
            if "FLAT" not in r.stdout:
                raise SystemExit(f"{ex} {view} {body}: {r.stdout[-400:]}")
            return (ex, view, body), [os.path.join(d, f"{ex}-{body}-{p}-light.png") for p in ("start", "middle", "end") if p in frames]

        with ThreadPoolExecutor(7) as pool:
            shots = dict(pool.map(shot, [(ex, v, b) for ex, vs in views.items() for v in vs for b in ("male", "female")]))
        for ex, vs in views.items():
            n = len(shots[(ex, vs[0], "male")])
            sheet = Image.new("RGB", (2 * n * W, len(vs) * W), "white")
            draw = ImageDraw.Draw(sheet)
            for j, v in enumerate(vs):
                for i, f in enumerate(shots[(ex, v, "male")] + shots[(ex, v, "female")]):
                    im = Image.open(f).convert("RGBA")
                    flat = Image.new("RGBA", im.size, "white")
                    flat.alpha_composite(im)
                    sheet.paste(flat.convert("RGB").resize((W, W), Image.LANCZOS), (i * W, j * W))
                draw.text((6, j * W + 4), v, fill="#555")
            sheet.quantize(64).save(os.path.join(out, f"{ex}.png"), optimize=True)
    print(f"INTERNAL VIEWS {len(views)} exercises -> {out}")


if __name__ == "__main__":
    main()
