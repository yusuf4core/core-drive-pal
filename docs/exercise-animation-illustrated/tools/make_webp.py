# python3 tools/make_webp.py [clip ...]
# The app clips are the opaque files (OPAQUE=1, below): the standard output since 18 December 2026. The transparent
# files this writes without OPAQUE are kept as a by-product, with the posters.
# Animated WebP with alpha for every clip and theme, under 200 KB each, plus a poster PNG.
# Tries settings from best to smallest and keeps the first that fits; writes out/webp/sizes.json. If even the
# smallest setting is over the limit, that one is kept and the clip is marked as not fitting (the painted Meshy
# characters do not fit: see the report). With REVIEW=1 a second copy is written to out/webp/review/ at REVIEW's
# size, frame rate and quality whatever its size, for looking at the motion.
# With OPAQUE=1 the frames are laid on the app's card colour for their theme (no transparency) and the files go to
# out/webp/opaque/ with their own sizes.json: the transparency is over half of each file, so these fit at a higher
# frame rate. The transparent files are not touched.
import json
import os
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clip_set  # noqa: E402

ROOT = clip_set.root()  # CLIP_SET names another set of bodies (tools/clip_set.py)
LIMIT = 200 * 1024
# (size px, frames per second, quality)
LADDER = [(540, 30, 80), (540, 30, 70), (480, 30, 70), (480, 15, 75), (480, 15, 65), (420, 15, 65), (360, 15, 65),
          (360, 15, 50), (320, 10, 50),
          # Below 10 frames a second the motion stops reading as motion and becomes a run of stills: these three are
          # tried only for a clip that fits nowhere above, and the sizes file says which clips needed them.
          (320, 7.5, 50), (320, 6, 50), (320, 5, 50)]
# Poster: the hardest position of each lift (the bottom of the squat and RDL, chin over the bar). For any other
# clip it is the middle of its first hold, read from the clip's measures.
REVIEW = (480, 30, 70)
OPAQUE = bool(os.environ.get("OPAQUE"))
if OPAQUE:
    # One more step for the opaque files, which have the room for it: 320 px at 15 frames a second. And nothing
    # below 10 frames a second: an app clip that does not fit at 320 px and 10 is marked as not fitting.
    LADDER.insert(LADDER.index((320, 10, 50)), (320, 15, 50))
    LADDER = LADDER[:LADDER.index((320, 10, 50)) + 1]
# `surface` in apps/mobile/src/ui/tokens.ts, light and dark: the card a clip sits on.
CARD = {"light": "0xffffff", "dark": "0x151515"}
POSTER = {"back-squat": 66, "romanian-deadlift": 80, "pull-up": 40}


def poster_frame(clip, count):
    ex = clip.split(".")[0]
    if ex in POSTER:
        return POSTER[ex]
    try:
        with open(os.path.join(ROOT, "out", "measures", clip + ".json")) as f:
            meta = json.load(f)["meta"]
        hold = next(ph for ph in meta["phases"] if ph[3] == "hold")
        return min(count - 1, round((hold[1] + hold[2]) / 2 * meta["fps"]))
    except (OSError, StopIteration, KeyError):
        return 0


def encode(frames, out, px, fps, q, tmp, card=None):
    step = round(30 / fps)
    picked = frames[::step]
    scaled = []
    for i, f in enumerate(picked):
        s = os.path.join(tmp, f"{i:04d}.png")
        if card:
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"color=c={card}:s={px}x{px}", "-i", f,
                            "-filter_complex", f"[1:v]scale={px}:{px}:flags=lanczos[s];[0:v][s]overlay=format=auto",
                            "-frames:v", "1", "-pix_fmt", "rgb24", s], check=True)
        else:
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f, "-vf", f"scale={px}:{px}:flags=lanczos",
                            "-pix_fmt", "rgba", s], check=True)
        scaled.append(s)
    d = round(1000 * step / 30)
    args = ["img2webp", "-loop", "0", "-min_size", "-lossy", "-q", str(q), "-m", "4", "-d", str(d)] + scaled + ["-o", out]
    subprocess.run(args, check=True, capture_output=True)
    for s in scaled:
        os.remove(s)
    return os.path.getsize(out)


def main():
    fdir = os.path.join(ROOT, "out", "frames")
    wdir = os.path.join(ROOT, "out", "webp", "opaque") if OPAQUE else os.path.join(ROOT, "out", "webp")
    os.makedirs(wdir, exist_ok=True)
    os.makedirs(os.path.join(ROOT, "out", "poster"), exist_ok=True)
    sizes_path = os.path.join(wdir, "sizes.json")
    only = sys.argv[1:]
    sizes = {}
    if only and os.path.exists(sizes_path):
        with open(sizes_path) as f:
            sizes = json.load(f)
    def one(job):
        clip, theme = job
        src = os.path.join(fdir, clip, theme)
        frames = sorted(os.path.join(src, f) for f in os.listdir(src) if f.endswith(".png"))
        out = os.path.join(wdir, f"{clip}-{theme}.webp")
        card = CARD[theme] if OPAQUE else None
        tried = []
        with tempfile.TemporaryDirectory() as tmp:
            # The smallest setting first: if that is over the limit, nothing above it can fit.
            px, fps, q = LADDER[-1]
            n = encode(frames, out, px, fps, q, tmp, card)
            tried.append({"px": px, "fps": fps, "q": q, "bytes": n})
            if n <= LIMIT:
                tried = []
                for px, fps, q in LADDER:
                    n = encode(frames, out, px, fps, q, tmp, card)
                    tried.append({"px": px, "fps": fps, "q": q, "bytes": n})
                    if n <= LIMIT:
                        break
            entry = {"chosen": tried[-1], "fits": tried[-1]["bytes"] <= LIMIT, "tried": tried}
            if os.environ.get("REVIEW") and not OPAQUE:
                os.makedirs(os.path.join(ROOT, "out", "webp", "review"), exist_ok=True)
                px, fps, q = REVIEW
                n = encode(frames, os.path.join(ROOT, "out", "webp", "review", f"{clip}-{theme}.webp"), px, fps, q, tmp)
                entry["review"] = {"px": px, "fps": fps, "q": q, "bytes": n}
        print(clip, theme, entry["chosen"], "fits" if entry["fits"] else "OVER THE LIMIT", entry.get("review", ""), flush=True)
        if not OPAQUE:
            shutil.copy(frames[poster_frame(clip, len(frames))], os.path.join(ROOT, "out", "poster", f"{clip}-{theme}.png"))
        return f"{clip}-{theme}", entry

    # One encoder per clip and theme at a time, WEBP_JOBS of them at once (each is a run of ffmpeg and img2webp).
    jobs = [(clip, theme) for clip in sorted(os.listdir(fdir)) if not only or clip in only for theme in ("light", "dark")]
    with ThreadPoolExecutor(int(os.environ.get("WEBP_JOBS", "8"))) as pool:
        for key, entry in pool.map(one, jobs):
            sizes[key] = entry
    with open(sizes_path, "w") as f:
        json.dump(sizes, f, indent=1)


main()
