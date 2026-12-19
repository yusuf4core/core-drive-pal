"""Every frame of every 3D clip, checked against the 2D pilot's spec rules (../exercise-animation-pilot/specs/*.md,
"Checks"), plus rules only 3D can check: grip width, knees over the toes, hands closed on the bar, feet planted, bar
contact with the body and nothing passing through anything.

    python3 tools/checks.py            # all clips in out/measures, writes out/checks.json, exits 1 on any failure

Measures come from tools/pilot3d.py (measure_frame): joint centres from the posed rig, gaps from the deformed meshes.
Angles are degrees, distances centimetres. Left and right are both checked; the worse side is reported.
"""
import json
import math
import os
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


def fmt(v):
    return f"{v:.1f}" if abs(v) < 10 else f"{v:.0f}"


def frames_in(fr, meta, name):
    p = next(x for x in meta["phases"] if x[0] == name)
    return [x for x in fr if p[1] - 1e-9 <= x["t"] <= p[2] + 1e-9]


def at(fr, meta, name):
    ps = frames_in(fr, meta, name)
    return ps[len(ps) // 2]


def sides(fn):
    """Apply fn to both sides; fn(frame, side) -> value."""
    return lambda x: [fn(x, "l"), fn(x, "r")]


def flat(vals):
    out = []
    for v in vals:
        out.extend(v if isinstance(v, list) else [v])
    return out


def every(rule, fn, lo, hi):
    def r(fr, meta):
        v = flat([fn(x) for x in fr])
        a, b = min(v), max(v)
        return rule, a >= lo and b <= hi, f"{fmt(a)} to {fmt(b)}", f"{lo} to {hi}, every frame"
    return r


def key(rule, phase, fn, lo, hi):
    def r(fr, meta):
        v = fn(at(fr, meta, phase))
        v = v if isinstance(v, list) else [v]
        a, b = min(v), max(v)
        got = fmt(a) if a == b else f"{fmt(a)} to {fmt(b)}"
        return rule, a >= lo and b <= hi, got, f"{lo} to {hi} at {phase}"
    return r


def peak(rule, fn, lo, hi):
    def r(fr, meta):
        v = [fn(x) for x in fr]
        per = [max(s) for s in zip(*v)] if isinstance(v[0], list) else [max(v)]
        a, b = min(per), max(per)
        got = fmt(a) if a == b else f"{fmt(a)} to {fmt(b)}"
        return rule, a >= lo and b <= hi, got, f"peak {lo} to {hi}"
    return r


def spread(rule, fn, hi, lo=0):
    def r(fr, meta):
        v = [fn(x) for x in fr]
        cols = list(zip(*v)) if isinstance(v[0], list) else [v]
        s = [max(c) - min(c) for c in cols]
        a, b = min(s), max(s)
        got = fmt(b) if a == b else f"{fmt(a)} to {fmt(b)}"
        return rule, b <= hi and a >= lo, got, (f"{lo} to {hi}" if lo else f"at most {hi}")
    return r


def slower_down(fr, meta):
    ecc = sum(p[2] - p[1] for p in meta["phases"] if p[3] == "eccentric")
    con = sum(p[2] - p[1] for p in meta["phases"] if p[3] == "concentric")
    return "Lowering is slower than lifting", ecc >= con, f"{ecc:.1f} s down, {con:.1f} s up", "down at least as long as up"


J = lambda x, n: x["joints"][n]
A = lambda x, n: x["angles"][n]


def drift(name):
    """How far a joint moves from where it is at frame 0 (cm)."""
    def fn_all(fr, meta):
        worst = 0.0
        for s in ("l", "r"):
            p0 = fr[0]["joints"][f"{name}_{s}"]
            for x in fr:
                p = x["joints"][f"{name}_{s}"]
                worst = max(worst, math.dist(p0, p) * 100)
        return worst
    return fn_all


def planted(rule, name, hi):
    def r(fr, meta):
        v = drift(name)(fr, meta)
        return rule, v <= hi, fmt(v), f"at most {hi}"
    return r


def grip_ratio(x):
    return x["grip_x"] / META["shoulder_x"]


META = {}

RULES = {
    "back-squat": [
        every("Bar stays over the midfoot (cm, + is forward)", lambda x: x["bar_fwd_cm"], -5, 5),
        planted("Feet planted: ankle drift (cm)", "ankle", 0.2),
        planted("Heels and balls of the feet stay down: ball drift (cm)", "ball", 0.2),
        peak("Knee flexion at the bottom", sides(lambda x, s: A(x, f"knee_{s}")), 110, 130),
        peak("Hip flexion at the bottom (side view: thigh and trunk)", sides(lambda x, s: A(x, f"hip_{s}")), 115, 135),
        peak("Ankle dorsiflexion at the bottom", sides(lambda x, s: A(x, f"ankle_{s}")), 20, 38),
        every("Trunk lean never past 50°", lambda x: A(x, "trunk"), -5, 50),
        key("Hip crease at or below the top of the knee at the bottom (cm, hip joint below knee joint)", "bottom",
            sides(lambda x, s: (J(x, f"knee_{s}")[2] - J(x, f"hip_{s}")[2]) * 100), 0, 12),
        key("Standing tall at the top: knee", "top", sides(lambda x, s: A(x, f"knee_{s}")), -5, 5),
        # 3D only
        every("Knees track over the toes (° between knee line and foot line, seen from above)",
              sides(lambda x, s: A(x, f"knee_track_{s}")), 0, 12),
        key("Knees do not cave in at the bottom (cm the knee sits outside the ankle)", "bottom",
            sides(lambda x, s: A(x, f"knee_out_{s}")), 0, 15),
        every("Grip: hands outside the shoulders (grip width / shoulder width)", grip_ratio, 1.3, 2.0),
        every("Bar rests on the upper back (cm gap, cloth included)", lambda x: x["bar_back_cm"], -0.8, 2.0),
        every("Hands closed on the bar (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0),
        slower_down,
    ],
    "romanian-deadlift": [
        every("Bar stays over the midfoot (cm)", lambda x: x["bar_fwd_cm"], -4, 8),
        planted("Feet planted: ankle drift (cm)", "ankle", 0.2),
        planted("Heels and balls of the feet stay down: ball drift (cm)", "ball", 0.2),
        # Knee flexion 0 to 35 (was 10 to 35, corrected 19 December 2026 from the cited sources): ACE and NASM say only
        # "slight knee bend", Lee et al. 2018 (PMC6323186) cue about 15 degrees and measured up to 34 at depth, and the
        # spec's own start is "about 0 to 15". No source gives a 10 degree floor, and the standing rule (knee at least
        # 170 inside) left a window of one value at the top.
        every("Knees soft and nearly fixed: knee flexion", sides(lambda x, s: A(x, f"knee_{s}")), 0, 35),
        spread("Knee angle changes little (no squatting the weight)", sides(lambda x, s: A(x, f"knee_{s}")), 12),
        peak("Hip flexion at the bottom (Lee 2018: 80 ± 16)", sides(lambda x, s: A(x, f"hip_{s}")), 64, 100),
        peak("Trunk lean at the bottom", lambda x: A(x, "trunk"), 55, 80),
        key("Bar reaches between mid-shin and just above the knee (cm above the knee joint)", "bottom",
            lambda x: (x["bar"][2] - (J(x, "knee_l")[2] + J(x, "knee_r")[2]) / 2) * 100, -22, 6),
        every("Arms straight: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 5),
        every("Arms close to vertical (° from vertical)", sides(lambda x, s: math.degrees(math.atan2(
            math.hypot(J(x, f"wrist_{s}")[1] - J(x, f"shoulder_{s}")[1], 0),
            J(x, f"shoulder_{s}")[2] - J(x, f"wrist_{s}")[2]))), 0, 30),
        every("Bar slides down the legs (cm gap to the legs, cloth included)", lambda x: x["bar_legs_cm"], -0.5, 4),
        # 3D only
        every("Grip just outside the legs (cm between hand and the side of the thigh)", lambda x: x["grip_outside_legs_cm"], 0.5, 12),
        every("Knees over the toes (° from the foot line, seen from above)", sides(lambda x, s: A(x, f"knee_track_{s}")), 0, 15),
        every("Hands closed on the bar (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0),
        every("Bar clears the body elsewhere (cm)", lambda x: x["bar_body_cm"], -0.5, 99),
        slower_down,
    ],
    "pull-up": [
        key("Full hang at the bottom: elbow", "hang", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        key("Chin clears the bar at the top (cm above the top of the bar)", "top",
            lambda x: (x["chin"][2] - x["bar"][2] - META["bar_r"]) * 100, 0.5, 12),
        spread("Elbow range of motion (3D, Youdas 2010: 93 ± 15 to a lower top)", sides(lambda x, s: A(x, f"elbow_{s}")), 160, 90),
        spread("No kipping: hip angle change", sides(lambda x, s: A(x, f"hip_{s}")), 10),
        spread("No swinging: trunk angle change", lambda x: A(x, "trunk"), 15),
        every("Head and body stay clear of the bar (cm)", lambda x: x["bar_body_cm"], 0.5, 999),
        every("Feet off the floor (cm)", lambda x: x["floor_cm"], 5, 999),
        # 3D only
        every("Grip a little wider than the shoulders (grip width / shoulder width)", grip_ratio, 1.1, 1.6),
        planted("Hands stay put on the bar: knuckle drift (cm)", "knuckle", 1.5),
        every("Hands closed on the bar (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0),
        slower_down,
    ],
}


def common(fr, meta):
    out = []
    low = min(x["floor_cm"] for x in fr)
    out.append(("Nothing goes through the floor (cm)", low >= -0.6, fmt(low), "lowest point at or above -0.6"))
    worst, where = 0.0, ""
    for i in range(1, len(fr)):
        dt = fr[i]["t"] - fr[i - 1]["t"]
        for b, q in fr[i]["world_rot"].items():
            p = fr[i - 1]["world_rot"][b]
            dot = abs(sum(a * c for a, c in zip(p, q)))
            ang = math.degrees(2 * math.acos(min(1.0, dot)))
            if ang / dt > worst:
                worst, where = ang / dt, f"{b}, frame {fr[i]['f']}"
    out.append(("Smooth: no bone turns faster than 400°/s", worst <= 400, f"{fmt(worst)}°/s ({where})", "at most 400°/s"))
    a, b = fr[0], fr[-1]
    gap = max(math.dist(a["joints"][k], b["joints"][k]) * 100 for k in a["joints"])
    out.append(("Loop closes (last frame meets the first, cm)", gap <= 0.2, fmt(gap), "at most 0.2"))
    return out


def check(path):
    with open(path) as f:
        d = json.load(f)
    meta, fr = d["meta"], d["frames"]
    META.clear()
    META.update(meta)
    res = [r(fr, meta) for r in RULES[meta["exercise"]]] + common(fr, meta)
    return meta, [{"rule": r[0], "pass": bool(r[1]), "got": r[2], "want": r[3]} for r in res]


def write_markdown(allres):
    """CHECKS.md: every rule for every clip, measured over every frame."""
    total = sum(len(v["rules"]) for v in allres.values())
    passed = sum(r["pass"] for v in allres.values() for r in v["rules"])
    lines = [
        "# Checks",
        "",
        "Generated by `python3 tools/checks.py` from `out/measures/*.json`, which `tools/build_clip.py` measures on the",
        "deformed, clothed meshes at every frame. Do not edit by hand.",
        "",
        f"**{passed} of {total} rules pass.** Every clip still needs coach review: passing these rules means the motion",
        "matches the written specs, not that a coach has approved it.",
        "",
        "Each clip lists the rules carried over from the 2D pilot's [checks](../exercise-animation-pilot/CHECKS.md) and",
        "[specs](../exercise-animation-pilot/specs) first, then the 3D-only ones: feet and hands staying put, the bar",
        "on the back or legs, knee tracking, grip width, then floor, smoothness and loop rules for every clip.",
        "",
    ]
    for clip, v in allres.items():
        ok = sum(r["pass"] for r in v["rules"])
        lines += [f"## {clip}", "", f"{ok} of {len(v['rules'])} pass. Status: {v['status']}.", "",
                  "| Rule | Result | Measured | Wanted |", "| --- | --- | --- | --- |"]
        for r in v["rules"]:
            lines.append(f"| {r['rule']} | {'pass' if r['pass'] else 'FAIL'} | {r['got']} | {r['want']} |")
        lines.append("")
    with open(os.path.join(ROOT, "CHECKS.md"), "w") as f:
        f.write("\n".join(lines))


def main():
    mdir = os.path.join(ROOT, "out", "measures")
    allres = {}
    failed = 0
    for fn in sorted(os.listdir(mdir)):
        if not fn.endswith(".json"):
            continue
        meta, res = check(os.path.join(mdir, fn))
        clip = fn[:-5]
        allres[clip] = {"status": meta["status"], "rules": res}
        bad = [r for r in res if not r["pass"]]
        failed += len(bad)
        print(f"{clip}: {len(res) - len(bad)}/{len(res)} pass")
        for r in res:
            mark = "ok  " if r["pass"] else "FAIL"
            print(f"  {mark} {r['rule']}: {r['got']} (want {r['want']})")
    with open(os.path.join(ROOT, "out", "checks.json"), "w") as f:
        json.dump(allres, f, indent=1)
    write_markdown(allres)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
