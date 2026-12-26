"""Contact and identity checks in world space (third-pass review, 22 December 2026, page 29: "Rope-head and bar-head
clearance, full foot/bench/pad support, sliders following heels, front foot stationary on reverse lunge, alternating
heel steps and pelvis clearance on walkout ... Use world-space landmarks, not rendered pixel distances.").

    ./py tools/contact_checks.py [exercise ...]

Reads out/measures/<ex>.<body>.json (every frame's joints and the numbers tools/contact.py records at build time) and
out/checks.json (the mesh pass-through rule). Writes out/contact-checks.json and CONTACT_CHECKS.md. Every rule is hard:
a fail keeps the exercise from done (tools/stills_status.py). Plain Python, no Blender.

The rules, per exercise, are in RULES below. Every clip also gets:
- Head clear of equipment: no head or hair point within HEAD_CLEAR cm of a bar, rope, cable, handle or plate, in any
  frame (pads, benches, seats and mats are supports and are left out).
- No mesh collisions: the build's pass-through rule (hands and arms inside the body, equipment inside the body, deeper
  than 1 cm) repeated here so the contact report is complete.
"""
import glob
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import integrity  # noqa: E402
import pose_frames  # noqa: E402

HEAD_CLEAR = 2.0     # cm, head to any non-support equipment
FIXED = 1.0          # cm, a planted foot's heel and toe may drift at most this far
FLAT = (-1.0, 1.5)   # cm, heel and forefoot to the surface under them: full foot contact
SLIDER = 3.0         # cm, heel's lowest point to the slider disc's centre, sideways and fore-aft
ALL = None

# side: "l", "r", "both" or "stance" (the foot that moves least: the working foot of a one-legged exercise, the front
# foot of a reverse lunge). what: "fixed" (heel and toe stay put), "fixed_fore" (the toe and ball stay put, the heel
# may rise: calf raises, the sissy squat), "flat" (heel and forefoot on the surface), "fore" (forefoot on the surface,
# heel free: a calf raise or a rear foot on its toes).
# touch: [(body part, kit name prefix, cm)]: that part within cm of that kit in every frame, measured to the nearest
# surface (for supports that are not level: a foot plate at 70 degrees, the hack squat's sled plate, a knee pad).
STAND = {"feet": [("both", ("fixed", "flat"), ALL)]}
SEATED = {"feet": [("both", ("fixed", "flat"), ALL)]}
ON_BENCH = {"feet": [("both", ("fixed", "flat"), ALL)]}
PUSH = {"feet": [("both", ("fixed", "fore"), ALL)], "hands_fixed": ALL}
HANG = {"feet_clear": (5.0, ALL)}
FLOOR = {}
RULES = {
    # standing, both feet down throughout
    **{e: STAND for e in (
        "lateral-raise", "dumbbell-curl", "back-squat", "dumbbell-rdl", "romanian-deadlift", "barbell-row",
        "deadlift", "trap-bar-deadlift", "bodyweight-squat", "goblet-squat", "overhead-press", "front-raise",
        "barbell-curl", "hammer-curl", "reverse-curl", "barbell-shrug", "rear-delt-fly", "dumbbell-row",
        "thruster-db", "pallof-press", "rope-tricep-pushdown", "face-pull", "overhead-cable-ext",
        "db-overhead-tricep")},
    # 22 December 2026, after the first run: these first rules did not describe the exercise. Calf raises stand on
    # the balls of the feet on a platform or step, the heels free to drop below it and rise (ACE, NASM); the sissy
    # squat rises onto the balls of the feet (BarBend, Rehab Hero); the split squats' front foot is the left (spec
    # sides), the rear foot on the bench; the single-leg calf raise works the left foot.
    "calf-raise": {"feet": [("both", ("fixed_fore", "fore"), ALL)]},
    "single-leg-db-calf-raise": {"feet": [("l", ("fixed_fore", "fore"), ALL)], "touch": [("foot", "step", 1.0)]},
    "split-squat": {"feet": [("l", ("fixed", "flat"), ALL), ("r", ("fixed",), ALL)], "touch": [("foot", "bench_pad", 1.0)]},
    "chair-split-squat": {"feet": [("l", ("fixed", "flat"), ALL), ("r", ("fixed",), ALL)], "touch": [("foot", "bench_pad", 1.0)]},
    "sissy-squat": {"feet": [("both", ("fixed_fore", "fore"), ALL)]},
    # Staggered stance (ACE): the left foot forward and flat, the right behind on its ball.
    "cable-chest-fly": {"feet": [("l", ("fixed", "flat"), ALL), ("r", ("fixed_fore", "fore"), ALL)]},
    "reverse-lunge": {"feet": [("stance", ("fixed", "flat"), ALL)], "rear_ball_down": ["bottom"]},
    "bw-reverse-lunge": {"feet": [("stance", ("fixed", "flat"), ALL)], "rear_ball_down": ["bottom"]},
    "forward-lunge": {"feet": [("stance", ("fixed",), ALL)]},
    "curtsy-lunge": {"feet": [("stance", ("fixed", "flat"), ALL)]},
    "single-leg-rdl": {"feet": [("stance", ("fixed", "flat"), ALL)]},
    "bw-single-leg-rdl": {"feet": [("stance", ("fixed", "flat"), ALL)]},
    "single-arm-db-row": {"feet": [("stance", ("fixed", "flat"), ALL)]},
    "cable-crunch": FLOOR,
    # Sitting on the floor, heels down, the band behind the soles (its own frame check measures the gap).
    "band-row": {"feet": [("both", ("fixed",), ALL)]},
    "band-pull-apart": STAND,
    # seated or lying on a bench, feet on the floor or a footplate
    **{e: SEATED for e in (
        "seated-dumbbell-press", "lat-pulldown", "pec-deck-fly", "incline-db-curl", "incline-dumbbell-press")},
    # Machines whose foot supports are not level, or move with the legs: contact measured to the nearest surface.
    "cable-seated-row": {"feet": [("both", ("fixed",), ALL)], "touch": [("foot", "row_foot", 1.0)]},
    "hack-squat": {"feet": [("both", ("fixed",), ALL)], "touch": [("foot", "hack_plate", 1.0)]},
    "hip-abduction": {"touch": [("foot", "abd_foot_rest", 1.0), ("leg", "abd_knee_pad", 1.0)]},
    "leg-curl": {"touch": [("leg", "roller", 1.0)]},
    # Straight legs on the toes, pressed into the floor (BarBend).
    "chest-supported-row": {"feet": [("both", ("fixed", "fore"), ALL)]},
    **{e: ON_BENCH for e in (
        "bench-press", "dumbbell-bench-press", "close-grip-bench", "lying-triceps-extension", "db-pullover",
        "db-chest-fly")},
    "leg-extension": FLOOR,
    "lying-leg-curl": FLOOR,
    "bench-dip": {"feet": [("both", ("fixed", "flat"), ALL)]},
    "hip-thrust": {"feet": [("both", ("fixed", "flat"), ALL)]},
    "glute-bridge": {"feet": [("both", ("fixed", "flat"), ALL)], "pelvis": (3.0, ["top"])},
    "single-leg-bridge": {"feet": [("stance", ("fixed", "flat"), ALL)], "pelvis": (3.0, ["top"])},
    # floor
    **{e: PUSH for e in ("push-up", "incline-push-up", "decline-push-up", "diamond-push-up", "plank")},
    "pike-push-up": {**PUSH, "head_floor": (4.0, ALL)},
    "hamstring-walkout": {"pelvis": (4.0, ALL), "heels_alternate": True},
    "sliding-leg-curl": {"pelvis": (4.0, ALL), "sliders": True},
    "dead-bug": FLOOR, "prone-ytw-raise": FLOOR, "reverse-snow-angel": FLOOR, "prone-back-extension": FLOOR,
    "door-frame-row": STAND, "table-row": FLOOR,
    # hanging
    **{e: HANG for e in ("pull-up", "weighted-pull-up", "chin-up", "neutral-grip-pull-up", "hanging-knee-raise", "hanging-leg-raise")},
}


def phase_frames(meta, phases):
    n = meta["frames"]
    if phases is None:
        return list(range(n))
    out = []
    for name, t0, t1, _ in meta["phases"]:
        if name in phases:
            out += [f for f in range(n) if t0 - 1e-6 <= f / meta["fps"] <= t1 + 1e-6]
    return sorted(set(out))


# The pilot's three clips (back squat, Romanian deadlift, pull-up) measure no heel: the ankle stands in.
STAND_IN = {"heel_l": "ankle_l", "heel_r": "ankle_r"}


def J(f, n):
    j = f["joints"]
    return j[n] if n in j else j[STAND_IN[n]]


def drift(fr, sel, names):
    worst = 0.0
    for n in names:
        p0 = J(fr[sel[0]], n)
        worst = max(worst, max(math.dist(p0, J(fr[f], n)) for f in sel) * 100)
    return worst


def check(ex, body):
    d = json.load(open(os.path.join(pose_frames.DATA, "out", "measures", f"{ex}.{body}.json")))
    fr, meta = d["frames"], d["meta"]
    rows = []
    if "contact" not in fr[0]:
        return [("Contact measured", False, "no contact numbers: rebuild the clip", "measured on this build")]
    r = RULES.get(ex, {})
    every = list(range(len(fr)))
    # which foot is the stance foot: the one that moves least
    move = {s: drift(fr, every, [f"heel_{s}", f"toe_{s}"]) for s in "lr"}
    stance = min(move, key=move.get)
    for side, what, phases in r.get("feet", []):
        sides = "lr" if side == "both" else stance if side == "stance" else side
        sel = phase_frames(meta, phases)
        where = "" if phases is None else f" ({', '.join(phases)})"
        for s in sides:
            nm = {"l": "left", "r": "right"}[s] + (" (stance)" if side == "stance" else "")
            if "fixed" in what:
                v = drift(fr, sel, [f"heel_{s}", f"toe_{s}"])
                rows.append((f"Foot stays put, {nm}{where}: heel and toe drift (cm)", v <= FIXED, f"{v:.1f}",
                             f"at most {FIXED}"))
            if "fixed_fore" in what:
                v = drift(fr, sel, [f"toe_{s}", f"ball_{s}"])
                rows.append((f"Ball of the foot stays put, {nm}{where}: toe and ball drift (cm)", v <= FIXED,
                             f"{v:.1f}", f"at most {FIXED}"))
            for part in (("heel", "fore") if "flat" in what else ("fore",) if "fore" in what else ()):
                vs = [fr[f]["contact"].get(f"sole_{s}_{part}") for f in sel]
                vs = [v for v in vs if v is not None]
                if not vs:
                    continue
                lo, hi = min(vs), max(vs)
                on = fr[sel[0]]["contact"].get(f"sole_{s}_{part}_on", "")
                label = "heel" if part == "heel" else "forefoot"
                rows.append((f"Full foot contact, {nm} {label}{where}: gap to the {on} (cm)",
                             FLAT[0] <= lo and hi <= FLAT[1], f"{lo:.1f} to {hi:.1f}", f"{FLAT[0]} to {FLAT[1]}"))
    if "rear_ball_down" in r:
        rear = "r" if stance == "l" else "l"
        sel = phase_frames(meta, r["rear_ball_down"])
        vs = [fr[f]["contact"][f"sole_{rear}_fore"] for f in sel]
        rows.append((f"Rear ball of the foot on the floor ({', '.join(r['rear_ball_down'])}) (cm)",
                     max(vs) <= FLAT[1] and min(vs) >= FLAT[0], f"{min(vs):.1f} to {max(vs):.1f}",
                     f"{FLAT[0]} to {FLAT[1]}"))
    for part, prefix, most in r.get("touch", []):
        vs = []
        for x in fr:
            near = x["contact"].get("near", {})
            d = [v for k, v in near.items() if k.startswith(f"{part}>{prefix}")]
            vs.append(min(d) if d else 999.0)
        what = {"foot": "Feet", "leg": "Legs"}.get(part, part)
        rows.append((f"{what} on the {prefix.replace('_', ' ').strip()} every frame: nearest gap (cm)", max(vs) <= most,
                     f"{min(vs):.1f} to {max(vs):.1f}", f"at most {most}"))
    if "hands_fixed" in r:
        sel = phase_frames(meta, r["hands_fixed"])
        v = drift(fr, sel, ["wrist_l", "wrist_r"])
        rows.append(("Hands stay put: wrist drift (cm)", v <= FIXED, f"{v:.1f}", f"at most {FIXED}"))
    if "pelvis" in r:
        lo_ok, phases = r["pelvis"]
        sel = phase_frames(meta, phases)
        vs = [fr[f]["contact"]["pelvis_clear"] for f in sel]
        where = "every frame" if phases is None else ", ".join(phases)
        rows.append((f"Pelvis clear of the mat ({where}) (cm)", min(vs) >= lo_ok, f"{min(vs):.1f}",
                     f"at least {lo_ok}"))
    if "head_floor" in r:
        lo_ok, phases = r["head_floor"]
        sel = phase_frames(meta, phases)
        v = min(fr[f]["x"]["low_head_cm"] for f in sel)
        rows.append(("Head clear of the floor (cm)", v >= lo_ok, f"{v:.1f}", f"at least {lo_ok}"))
    if "feet_clear" in r:
        lo_ok, phases = r["feet_clear"]
        sel = phase_frames(meta, phases)
        v = min(min(fr[f]["contact"][f"sole_{s}_{p}"] for s in "lr" for p in ("heel", "fore")) for f in sel)
        rows.append(("Clear gap beneath the feet (cm)", v >= lo_ok, f"{v:.1f}", f"at least {lo_ok}"))
    if r.get("sliders"):
        for s in "lr":
            vs = [x["contact"].get(f"heel_slider_{s}", 999) for x in fr]
            on = sum(1 for x in fr if str(x["contact"].get(f"sole_{s}_heel_on", "")).startswith("slider_"))
            nm = {"l": "left", "r": "right"}[s]
            rows.append((f"Slider under the {nm} heel, every frame: heel to disc centre (cm)", max(vs) <= SLIDER,
                         f"{min(vs):.1f} to {max(vs):.1f}", f"at most {SLIDER}"))
            rows.append((f"The {nm} heel rests on its slider, every frame (frames)", on == len(fr), f"{on} of {len(fr)}",
                         f"{len(fr)} of {len(fr)}"))
    if r.get("heels_alternate"):
        # One heel steps while the other stays: in no frame do both heels move more than 2 mm.
        both, sep = 0, 0.0
        for f in range(1, len(fr)):
            mv = [math.dist(J(fr[f], f"heel_{s}"), J(fr[f - 1], f"heel_{s}")) * 1000 for s in "lr"]
            both += all(m > 2.0 for m in mv)
            sep = max(sep, abs(J(fr[f], "heel_l")[1] - J(fr[f], "heel_r")[1]) * 100)
        rows.append(("Heels step one at a time (frames where both move)", both == 0, str(both), "0"))
        rows.append(("One heel clearly ahead of the other mid-walk (cm, fore-aft)", sep >= 8.0, f"{sep:.1f}",
                     "at least 8"))
    if r.get("head_clear", True):
        vs = [(x["contact"].get("head_kit", 99900.0), x["contact"].get("head_kit_on", ""), x["f"]) for x in fr]
        v, on, f = min(vs)
        got = "no equipment near" if v > 900 else f"{v:.1f} ({on}, frame {f})"
        rows.append(("Head clear of bars, ropes, cables, handles and plates (cm)", v >= HEAD_CLEAR, got,
                     f"at least {HEAD_CLEAR}"))
    return rows


def collisions(ex, body, checks):
    e = checks.get(f"{ex}.{body}", {})
    out = []
    for r in e.get("rules", []):
        if r["rule"].startswith(("Hands and arms never pass", "Equipment never passes")):
            out.append(("No mesh collisions: " + r["rule"], r["pass"], r["got"], r["want"]))
    if not out:
        out.append(("No mesh collisions", False, "no pass-through result for this build", "measured"))
    return out


def run(only=None):
    checks = json.load(open(os.path.join(pose_frames.DATA, "out", "checks.json")))
    prev = os.path.join(pose_frames.DATA, "out", "contact-checks.json")
    res = json.load(open(prev)) if (only and os.path.exists(prev)) else {}
    for f in sorted(glob.glob(os.path.join(pose_frames.DATA, "out", "measures", "*.male.json"))):
        ex = os.path.basename(f).split(".")[0]
        if only and ex not in only:
            continue
        for body in ("male", "female"):
            if not os.path.exists(os.path.join(pose_frames.DATA, "out", "measures", f"{ex}.{body}.json")):
                continue
            rows = check(ex, body) + collisions(ex, body, checks)
            res[f"{ex}.{body}"] = {"rules": rows, "pass": all(r[1] for r in rows),
                                   "measures_sha": integrity.sha(integrity.measures_path(pose_frames.DATA, ex, body))}
    return res


def write(res):
    json.dump(res, open(os.path.join(pose_frames.DATA, "out", "contact-checks.json"), "w"), indent=1)
    ok = sum(v["pass"] for v in res.values())
    lines = ["# Contact checks", "",
             "Generated by `./py tools/contact_checks.py` from `out/measures` (world-space joints and the contact numbers "
             "`tools/contact.py` records at build time). Do not edit by hand. Third-pass review, 22 December 2026, "
             "page 29.", "", f"**{ok} of {len(res)} clip and body pairs pass.**", ""]
    for k, v in sorted(res.items()):
        lines += [f"## {k}", "", "Pass." if v["pass"] else f"{sum(not r[1] for r in v['rules'])} failing.", "",
                  "| Rule | Result | Measured | Wanted |", "| --- | --- | --- | --- |"]
        lines += [f"| {r[0]} | {'pass' if r[1] else 'FAIL'} | {r[2]} | {r[3]} |" for r in v["rules"]]
        lines.append("")
    open(os.path.join(pose_frames.DATA, "CONTACT_CHECKS.md"), "w").write("\n".join(lines))
    return ok


if __name__ == "__main__":
    res = run(sys.argv[1:] or None)
    ok = write(res)
    print(f"CONTACT CHECKS {ok} of {len(res)} pass")
    for k, v in sorted(res.items()):
        if not v["pass"]:
            print(" ", k, "; ".join(f"{r[0]} {r[2]} (want {r[3]})" for r in v["rules"] if not r[1]))
