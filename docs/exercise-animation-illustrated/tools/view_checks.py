"""Three rule types the developer notes of 26 December 2026 keep raising, for the muscle-map figures.

    CLIP_SET=figure ./py tools/view_checks.py [clip ...]     -> <clip set>/out/view-checks.json and VIEW_CHECKS.md

Grips  each hand shows in the published view, or is proven in an internal one (front, sides, rear, above, below).
Feet   a shoe that rests on a bench, step, block, box or slider is really held up by it, not by its edge.
Tint   only working limbs are tinted: the free limb of a one-sided exercise has no muscle colour anywhere on its skin.
They add to the frame, pose, contact and figure checks and replace none. Measures: tools/view_checks_measure.py.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

os.environ.setdefault("CLIP_SET", "figure")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import toolenv  # noqa: E402
toolenv.require()
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402
import figure_batches  # noqa: E402
import figure_style as F  # noqa: E402
import integrity  # noqa: E402
import pose_frames  # noqa: E402

Image.MAX_IMAGE_PIXELS = None
DATA = pose_frames.DATA
OUT = os.path.join(DATA, "out", "views")
SEEN = 0.30       # share of the hand's own visible skin that shows in the published view
PROOF = 0.60      # and in an internal view, for a hand the published one hides
PLAIN = ("front", "right side", "left side", "rear", "above")
# What holds a foot up: the support's name, the feet, the least share of the contact patch over it, and how far onto
# the support the patch must reach (cm). A calf raise stands on the ball of the foot, so its share is not asked.
FEET = {
    "split-squat": ("bench_pad", "r", 0.85, 5.0), "chair-split-squat": ("bench_pad", "r", 0.85, 5.0),
    "decline-push-up": ("box", "lr", 0.95, 5.0), "calf-raise": ("block", "lr", 0.0, 7.0),
    "single-leg-db-calf-raise": ("step", "l", 0.0, 7.0), "sliding-leg-curl": ("slider_", "lr", 0.90, 5.0),
}
# One-sided exercises (a spec with "sides") whose other limb works too, so it keeps its tint, and why.
BOTH_WORK = {"split-squat": "the rear leg helps to push", "chair-split-squat": "the rear leg helps to push",
             "reverse-lunge": "both legs push", "bw-reverse-lunge": "both legs push", "dead-bug": "no limb is tinted",
             "cable-chest-fly": "both arms work", "pallof-press": "both arms work", "dumbbell-curl": "the arms take turns"}


def measure(clip):
    ex, body = clip
    meta = json.load(open(integrity.measures_path(DATA, ex, body)))["meta"]
    rules = pose_frames.spec_rules(ex) or {}
    cam = rules.get("figure_camera", rules.get("camera", {"azimuth": 90, "elevation": 5}))
    dst = os.path.join(OUT, f"{ex}.{body}.json")
    r = subprocess.run([toolenv.BLENDER, "-b", os.path.join(DATA, "build", "textured", f"{ex}.{body}.blend"), "-P",
                        os.path.join(HERE, "view_checks_measure.py"), "--", dst, json.dumps(pose_frames.frames_for(ex, meta)),
                        str(cam.get("azimuth_" + body, cam["azimuth"])), str(cam.get("elevation_" + body, cam["elevation"]))],
                       capture_output=True, text=True, timeout=600)
    if "VIEWCHECK" not in r.stdout:
        raise SystemExit(f"{ex}.{body}: {r.stdout[-500:]} {r.stderr[-500:]}")


SKIN = {}


def tinted(ex, body):
    """Texels of the free limb that carry a muscle colour, and how many the free limb has in all."""
    if body not in SKIN:
        base = os.path.join(HERE, "..", "characters", "figure", body)
        SKIN[body] = (np.array(Image.open(base + ".regions.png")), np.array(Image.open(base + ".sides.png")),
                      json.load(open(base + ".regions.json"))["labels"])
    lab, part, legend = SKIN[body]
    side, limb = F.FREE[ex]
    mine = (part & F.RIGHT > 0) == (side == "r")
    bad = total = 0
    for k, v in legend.items():
        if v["part"] in F.LIMB[limb]:
            here = mine & (lab == int(k))
            for q in np.unique(part[here]):
                n = int((part[here] == q).sum())
                total += n
                bad += n * (F.role(v, ex, int(q)) != "neutral")
    return bad, total


def judge(ex, body):
    m = json.load(open(os.path.join(OUT, f"{ex}.{body}.json")))
    rows, proof = [], set()
    for s, nm in (("l", "Left"), ("r", "Right")):
        got, ok = [], True
        for pos, r in m.items():
            h = r["hands"][s]
            # Any internal view may prove it; a plain front, side, rear or overhead one is named first.
            best = next((k for k in PLAIN if h[k] >= PROOF), max((k for k in h if k != "published"), key=h.get))
            proof = proof | {best} if h["published"] < SEEN else proof
            if h["published"] >= SEEN:
                got.append(f"{pos} {h['published'] * 100:.0f}% in the picture")
            else:
                ok &= h[best] >= PROOF
                got.append(f"{pos} {h['published'] * 100:.0f}% in the picture, {h[best] * 100:.0f}% from {best}")
        rows.append((f"{nm} hand shows, or is proven in an internal view", ok, "; ".join(got),
                     f"{SEEN * 100:.0f}% in the picture or {PROOF * 100:.0f}% inside"))
    if ex in FEET:
        kit, sides, share, deep = FEET[ex]
        for s in sides:
            for pos, r in m.items():
                on = [v for k, v in r["feet"].get(s, {}).items() if k.startswith(kit)]
                v = max(on, key=lambda q: q["points"]) if on else {"over": 0, "deepest_cm": 0}
                rows.append((f"{'Left' if s == 'l' else 'Right'} foot held up by the {kit.strip('_').replace('_', ' ')}, {pos}",
                             bool(on) and v["over"] >= share and v["deepest_cm"] >= deep,
                             f"{v['over'] * 100:.0f}% of the contact over it, reaching {v['deepest_cm']} cm onto it",
                             (f"at least {share * 100:.0f}% and " if share else "at least ") + f"{deep:.0f} cm"))
    sided = (pose_frames.spec_rules(ex) or {}).get("sides")
    if ex in F.FREE:
        bad, total = tinted(ex, body)
        rows.append((f"Free {F.FREE[ex][1]} not tinted (texels with a muscle colour)", bad == 0 and total > 0, f"{bad} of {total}", "0"))
    elif sided:
        rows.append(("One-sided: the free limb is untinted, or the reason both work is written down", ex in BOTH_WORK,
                     BOTH_WORK.get(ex, "neither"), "one of the two"))
    return {"pass": all(r[1] for r in rows), "rules": rows, "proof_views": sorted(proof), "measures_sha": integrity.sha(integrity.measures_path(DATA, ex, body))}


def main():
    want = sys.argv[1:]
    os.makedirs(OUT, exist_ok=True)
    clips = sorted(tuple(f[:-6].split(".")) for f in os.listdir(os.path.join(DATA, "build", "textured")) if f.endswith(".blend"))
    ours = {ex for b in figure_batches.BATCHES.values() for ex in b}      # the set for review: a retired clip may still have a build
    clips = [c for c in clips if c[0] in (want or ours)]
    with ThreadPoolExecutor(7) as pool:
        list(pool.map(measure, clips))
    path = os.path.join(DATA, "out", "view-checks.json")
    res = json.load(open(path)) if want and os.path.exists(path) else {}
    for ex, body in clips:
        res[f"{ex}.{body}"] = judge(ex, body)
    json.dump(res, open(path, "w"), indent=1)
    ok = sum(r["pass"] for r in res.values())
    L = ["# View checks", "", "Made by `tools/view_checks.py`: hands, supported feet and tinted limbs of the stills.", "", f"**{ok} of {len(res)} clips pass.**", ""]
    for c, r in sorted(res.items()):
        L += [f"## {c}: {'pass' if r['pass'] else 'FAIL'}", "", "| Check | Measured | Wanted | |", "|---|---|---|---|"]
        L += [f"| {n} | {g} | {w} | {'pass' if k else '**FAIL**'} |" for n, k, g, w in r["rules"]] + [""]
    open(os.path.join(DATA, "VIEW_CHECKS.md"), "w").write("\n".join(L))
    print(f"VIEW CHECKS {ok} of {len(res)} pass")
    for ex, body in clips:
        for n, k, g, w in res[f"{ex}.{body}"]["rules"]:
            if not k:
                print(f"  {ex}.{body}: {n}: {g} (want {w})")


if __name__ == "__main__":
    main()
