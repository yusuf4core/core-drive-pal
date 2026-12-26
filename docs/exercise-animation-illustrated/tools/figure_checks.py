"""Do the figures' joints keep their shape, and do their hands really hold what they hold? On every frame.

    ./py tools/figure_checks.py [clip ...]      (needs built clips of the figure set)

Measures come from tools/figure_checks_measure.py (Blender); the limits are here. Writes out/figure-checks.json and
FIGURE_CHECKS.md in the figure set's folder. New checks (redesign, December 2026): they add to the frame, pose and
contact checks and replace none of them.
"""
import concurrent.futures as cf
import json
import os
import subprocess
import sys

os.environ.setdefault("CLIP_SET", "figure")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pose_frames  # noqa: E402
import toolenv  # noqa: E402

DATA = pose_frames.DATA
OUT = os.path.join(DATA, "out", "figure")
BUILT = os.path.join(DATA, "build", "textured")
VOLUME = (0.75, 1.25)     # share of the joint's volume at rest: at most a quarter lost, in the deepest folds
NARROW = 0.85             # the thinnest place by an elbow or knee, against the same place at rest
STRETCH = 3.0             # the 99th percentile of how much a patch of skin grows
CROSS = 1.0               # cm one half of a limb may sit inside the other
PRESS = (-0.8, 0.5)       # cm from the skin to the handle: flesh gives, a gap shows
ROUND = {"index": 140, "middle": 140, "ring": 140, "pinky": 110, "thumb": 120}   # degrees round the handle
WRIST = 20.0              # degrees between the back of the hand and the forearm
# Hands' distance apart as a multiple of the shoulder joints'. Clips not listed have a grip rule in the frame checks.
WIDTH = {"back-squat": (1.2, 2.2), "romanian-deadlift": (1.0, 1.8)}
# Nothing in the hands: they lie on the floor or a bench, or move freely (the contact checks measure those).
EMPTY_HANDS = {"push-up", "incline-push-up", "decline-push-up", "diamond-push-up", "pike-push-up", "plank", "dead-bug",
               "glute-bridge", "single-leg-bridge", "hamstring-walkout", "sliding-leg-curl", "prone-back-extension",
               "reverse-snow-angel", "prone-ytw-raise", "bodyweight-squat", "bw-reverse-lunge", "chair-split-squat",
               "bw-single-leg-rdl", "bench-dip"}
# One dumbbell in one hand; what the other hand does (a bench, an upright, free) is in the contact checks.
ONE_HAND = {"single-leg-rdl": "r", "single-arm-db-row": "l", "single-leg-db-calf-raise": "l"}
# The palms under or round the end of one dumbbell: no handle to wrap, so palm and digits must each touch it.
CUPPED = {"goblet-squat", "db-pullover"}


def measure(clip):
    src, dst = os.path.join(BUILT, clip + ".blend"), os.path.join(OUT, clip + ".json")
    r = subprocess.run([toolenv.BLENDER, "-b", src, "-P", os.path.join(HERE, "figure_checks_measure.py"), "--", dst],
                       capture_output=True, text=True, timeout=600)
    if "FIGCHECK" not in r.stdout:
        raise SystemExit(f"{clip}: {r.stdout[-600:]} {r.stderr[-600:]}")
    return clip


def span(v):
    return f"{min(v):.2f} to {max(v):.2f}"


def judge(clip):
    F = json.load(open(os.path.join(OUT, clip + ".json")))["frames"]
    ex = clip.split(".")[0]
    rules = []

    def rule(name, ok, got, want):
        rules.append([name, bool(ok), got, want])

    for j in ("shoulder", "elbow", "hip", "knee"):
        rows = [f["joints"][f"{j}_{s}"] for f in F for s in "lr"]
        v = [r["volume"] for r in rows]
        rule(f"{j.capitalize()}: keeps its volume (share of rest)", min(v) >= VOLUME[0] and max(v) <= VOLUME[1], span(v),
             f"{VOLUME[0]} to {VOLUME[1]}")
        v = [r["cross_cm"] for r in rows]
        rule(f"{j.capitalize()}: skin never passes through itself (cm)", max(v) <= CROSS, f"{max(v):.2f}", f"at most {CROSS}")
        v = [r["grew"] for r in rows]
        rule(f"{j.capitalize()}: no stretched skin (99% of patches grow by at most)", max(v) <= STRETCH, f"{max(v):.2f}x",
             f"at most {STRETCH}x")
        if "narrow" in rows[0]:
            v = [r["narrow"] for r in rows]
            rule(f"{j.capitalize()}: never pinched (thinnest place, share of rest)", min(v) >= NARROW, f"{min(v):.2f}",
                 f"at least {NARROW}")
    if ex in CUPPED:
        ok = all(s in f["hands"] and "gap" in f["hands"][s] for f in F for s in "lr")
        rule("Both hands on the dumbbell, every frame", ok, "yes" if ok else "no", "yes")
        if ok:
            for d in ("palm", "index", "middle", "ring", "pinky", "thumb"):
                v = [min(g for k, g in f["hands"][s]["gap"].items() if k.startswith(d)) for f in F for s in "lr"]
                rule(f"{d.capitalize()} touches the dumbbell (cm)", PRESS[0] <= min(v) and max(v) <= PRESS[1], span(v),
                     f"{PRESS[0]} to {PRESS[1]}")
    elif ex not in EMPTY_HANDS:
        sides = ONE_HAND.get(ex, "lr")
        ok = all(s in f["hands"] and "gap" in f["hands"][s] and "round" in f["hands"][s] for f in F for s in sides)
        rule("Both hands on the bar or handle, every frame" if sides == "lr" else "The working hand on the handle, every frame",
             ok, "yes" if ok else "no", "yes")
        if ok:
            H = [f["hands"][s] for f in F for s in sides]
            v = [h["gap"]["palm"] for h in H]
            rule("Palm against the handle (cm)", PRESS[0] <= min(v) and max(v) <= PRESS[1], span(v), f"{PRESS[0]} to {PRESS[1]}")
            for d in ("index", "middle", "ring", "pinky", "thumb"):
                v = [min(h["gap"][f"{d}{i}"] for i in (1, 2, 3)) for h in H]
                r = [h["round"][d] for h in H]
                rule(f"{d.capitalize()} {'finger ' if d != 'thumb' else ''}touches the handle (cm)",
                     PRESS[0] <= min(v) and max(v) <= PRESS[1], span(v), f"{PRESS[0]} to {PRESS[1]}")
                rule(f"{d.capitalize()} {'finger ' if d != 'thumb' else ''}wrapped round it (degrees)",
                     min(r) >= ROUND[d] and max(r) <= 330, f"{min(r):.0f} to {max(r):.0f}", f"at least {ROUND[d]}")
            v = [h["wrist_bend"] for h in H]
            rule("Wrists straight over the forearms (degrees)", max(v) <= WRIST, f"{min(v):.0f} to {max(v):.0f}",
                 f"at most {WRIST:.0f}")
            if ex in WIDTH:
                lo, hi = WIDTH[ex]
                v = [abs(f["hands"]["l"]["centre"][0] - f["hands"]["r"]["centre"][0]) / f["shoulders"] for f in F]
                rule("Hands the right width apart (times the shoulder joints')", lo <= min(v) and max(v) <= hi, span(v),
                     f"{lo} to {hi}")
    return {"frames": len(F), "rules": rules, "pass": all(r[1] for r in rules)}


def main():
    want = set(sys.argv[1:])
    clips = sorted(f[:-6] for f in os.listdir(BUILT) if f.endswith(".blend"))
    clips = [c for c in clips if not want or c.split(".")[0] in want]
    with cf.ThreadPoolExecutor(6) as pool:
        list(pool.map(measure, clips))
    path = os.path.join(DATA, "out", "figure-checks.json")
    res = json.load(open(path)) if want and os.path.exists(path) else {}
    for c in clips:
        res[c] = judge(c)
    json.dump(res, open(path, "w"), indent=1)
    L = ["# Figure checks", "",
         "Made by `tools/figure_checks.py`: joints and hands of the muscle-map figures, measured on every frame.", "",
         f"**{sum(r['pass'] for r in res.values())} of {len(res)} clips pass.**", ""]
    for c, r in sorted(res.items()):
        L += [f"## {c} ({r['frames']} frames): {'pass' if r['pass'] else 'FAIL'}", "", "| Check | Measured | Wanted | |", "|---|---|---|---|"]
        L += [f"| {n} | {got} | {w} | {'pass' if ok else '**FAIL**'} |" for n, ok, got, w in r["rules"]] + [""]
    open(os.path.join(DATA, "FIGURE_CHECKS.md"), "w").write("\n".join(L))
    print(f"FIGURE CHECKS {sum(r['pass'] for r in res.values())} of {len(res)} pass")
    for c in clips:
        for n, ok, got, w in res[c]["rules"]:
            if not ok:
                print(f"  {c}: {n}: {got} (want {w})")


if __name__ == "__main__":
    main()
