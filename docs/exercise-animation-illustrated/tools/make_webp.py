# python3 tools/make_webp.py
# Animated WebP with alpha for every clip and theme, under 200 KB each, plus a poster PNG.
# Tries settings from best to smallest and keeps the first that fits; writes out/webp/sizes.json.
import json
import os
import shutil
import subprocess
import tempfile

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
LIMIT = 200 * 1024
# (size px, frames per second, quality)
LADDER = [(540, 30, 80), (540, 30, 70), (480, 30, 70), (480, 15, 75), (480, 15, 65), (420, 15, 65), (360, 15, 65),
          (360, 15, 50), (320, 10, 50)]
# Poster: the hardest position of each lift (the bottom of the squat and RDL, chin over the bar).
POSTER = {"back-squat": 66, "romanian-deadlift": 80, "pull-up": 40}


def encode(frames, out, px, fps, q, tmp):
    step = 30 // fps
    picked = frames[::step]
    scaled = []
    for i, f in enumerate(picked):
        s = os.path.join(tmp, f"{i:04d}.png")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f, "-vf", f"scale={px}:{px}:flags=lanczos",
                        "-pix_fmt", "rgba", s], check=True)
        scaled.append(s)
    d = round(1000 / fps)
    args = ["img2webp", "-loop", "0", "-min_size", "-lossy", "-q", str(q), "-m", "6", "-d", str(d)] + scaled + ["-o", out]
    subprocess.run(args, check=True, capture_output=True)
    for s in scaled:
        os.remove(s)
    return os.path.getsize(out)


def main():
    fdir = os.path.join(ROOT, "out", "frames")
    os.makedirs(os.path.join(ROOT, "out", "webp"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "out", "poster"), exist_ok=True)
    sizes = {}
    for clip in sorted(os.listdir(fdir)):
        for theme in ("light", "dark"):
            src = os.path.join(fdir, clip, theme)
            frames = sorted(os.path.join(src, f) for f in os.listdir(src) if f.endswith(".png"))
            out = os.path.join(ROOT, "out", "webp", f"{clip}-{theme}.webp")
            tried = []
            with tempfile.TemporaryDirectory() as tmp:
                for px, fps, q in LADDER:
                    n = encode(frames, out, px, fps, q, tmp)
                    tried.append({"px": px, "fps": fps, "q": q, "bytes": n})
                    if n <= LIMIT:
                        break
            sizes[f"{clip}-{theme}"] = {"chosen": tried[-1], "fits": tried[-1]["bytes"] <= LIMIT, "tried": tried}
            print(clip, theme, tried[-1])
            ex = clip.split(".")[0]
            shutil.copy(frames[POSTER[ex]], os.path.join(ROOT, "out", "poster", f"{clip}-{theme}.png"))
    with open(os.path.join(ROOT, "out", "webp", "sizes.json"), "w") as f:
        json.dump(sizes, f, indent=1)


main()
