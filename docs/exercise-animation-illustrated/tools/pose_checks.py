"""Start, middle and end checks for the stills. Plain Python (no Blender).

    python3 tools/pose_checks.py [exercise ...]

For each clip and body, the still frames (tools/pose_frames.py) must pass:
1. The clip's existing frame checks (out/checks.json), unchanged. Four of them judge motion between frames, not a
   frame (joint jumps, bone turn speed, loop closing, lowering slower than lifting): they are reported, marked as
   motion checks, and do not decide a still.
2. The positions in the spec's `pose-rules` block. `"standing": true` adds the house rule for a standing start or
   lockout: knee and hip at least 170, trunk within 5 of vertical (unless the spec gives its own trunk), neutral
   spine, and load over the midfoot (-5 to 5 cm) where there is a bar or weights to measure.
3. Neutral spine (unless the spec says "flexed"): the lumbar and thoracic curves within SPINE_TOL degrees of the
   body's own neutral, the curve the solver gives an unbent trunk (the median over every clip's start).
4. Left and right within SYMMETRY_TOL degrees at knee, hip, elbow, ankle and shoulder, where the spec says the
   exercise is symmetrical (a spec may give a joint its own tolerance in "symmetry_tol").

Warnings (coach review, 21 December 2026): a phase's "advisory" list, the spec's "frame_warnings" (marked by
tools/checks.py) and "symmetry_advisory" phases are ranges the review calls advisory, descriptive or geometry only.
They are measured and reported as "warning" when outside, and never fail a still.

Writes out/pose-checks.json and POSE_CHECKS.md.
"""
import glob
import json
import os
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import integrity  # noqa: E402
import pose_frames  # noqa: E402
import pose_metrics  # noqa: E402

ROOT = pose_frames.ROOT
SPINE_TOL = 10.0     # degrees from the neutral curve (coach to check)
SYMMETRY_TOL = 5.0   # degrees between left and right
MOTION = ("No joint jumps", "Smooth:", "Loop closes", "Lowering is slower")
NAMES = {"knee": "Knee (inside angle)", "hip": "Hip (inside angle, trunk to thigh)", "trunk": "Trunk from vertical",
         "elbow": "Elbow (inside angle)", "shoulder": "Shoulder (upper arm to trunk)", "ankle": "Ankle (shin from vertical)",
         "load_fwd_cm": "Load over the midfoot (cm, + forward)"}
COM_NAME = "Lifter and load together over the midfoot (cm, + forward; the load is held against the body)"


def neutral(body):
    vals = []
    for f in glob.glob(os.path.join(pose_frames.DATA, "out", "measures", f"*.{body}.json")):
        ex = os.path.basename(f).split(".")[0]
        m = pose_metrics.Clip(ex, body).metrics(0)
        if "lumbar" in m:
            vals.append((m["lumbar"], m["thoracic"]))
    return statistics.median(v[0] for v in vals), statistics.median(v[1] for v in vals)


def position_rules(r):
    r = dict(r)
    if r.get("standing"):
        # The house rule for a standing start or lockout: a spec may narrow the knee and hip, never loosen them below
        # 170 (only the trunk may differ by spec).
        for k in ("knee", "hip"):
            lo, hi = r.get(k, [170, 180])
            r[k] = [max(lo, 170), max(hi, 170)]
        r.setdefault("trunk", [-5, 5])
        r.setdefault("spine", "neutral")
        lo, hi = r.get("load_fwd_cm", [-5, 5])
        r["load_fwd_cm"] = [max(lo, -5), min(hi, 5)]
    r.setdefault("spine", "neutral")
    return r


LEG = ("knee", "hip", "ankle")
ARM = ("elbow", "shoulder")


def check_position(m, r, ref, sides=None):
    """sides: the working leg and arm of a one-sided exercise ({"leg": "l", "arm": "r"}); its ranges are checked on
    those limbs only (a spec may give the other limbs their own ranges as "<joint>_other", checked as their own row).
    Joints in r["advisory"] give warning rows: (name, True, got, want, "warning" or "advisory")."""
    out = []
    sides = sides or {}
    adv = set(r.get("advisory", []))

    def row(k, name, ok, got, want):
        if k in adv:
            out.append((name, True, got, want, "advisory" if ok else "warning"))
        else:
            out.append((name, ok, got, want))

    for k in ("knee", "hip", "trunk", "elbow", "shoulder", "ankle", "load_fwd_cm"):
        if k not in r:
            continue
        lo, hi = r[k]
        if k == "load_fwd_cm":
            v = m.get(k)
            if v is None or abs(v) > 100:  # no load measured (bodyweight clips carry a placeholder bar far away)
                continue
            if m.get("load_held"):
                # Load held against the body (decided December 2026): the lifter and load together over the midfoot.
                # A spec's load range says where the bar is; lifter and bar together must be over the midfoot, so
                # the combined check takes the part of that range within 5 cm of the midfoot, or the 5 cm itself
                # where the range lies wholly in front (a curl at the top: the bar 10 to 30 cm out).
                c = m["com_fwd_cm"]
                clo, chi = max(lo, -5), min(hi, 5)
                if clo > chi:
                    clo, chi = -5, 5
                row(k, COM_NAME, clo <= c <= chi, f"{c:.1f} (load alone {v:.1f})", f"{clo} to {chi}")
                continue
            row(k, NAMES[k], lo <= v <= hi, f"{v:.1f}", f"{lo} to {hi}")
            continue
        if k in ("knee", "hip", "elbow", "ankle", "shoulder"):
            side = sides.get("leg" if k in LEG else "arm")
            vs = [m[f"{k}_l"], m[f"{k}_r"]]
            if side:
                ok = lo <= m[f"{k}_{side}"] <= hi
                got = f"{m[f'{k}_{side}']:.0f} ({'left' if side == 'l' else 'right'}, working)"
                row(k, NAMES[k], ok, got, f"{lo} to {hi}")
                other = r.get(f"{k}_other")
                if other:
                    o = "r" if side == "l" else "l"
                    v = m[f"{k}_{o}"]
                    row(f"{k}_other", NAMES[k] + ", other side", other[0] <= v <= other[1],
                        f"{v:.0f} ({'left' if o == 'l' else 'right'})", f"{other[0]} to {other[1]}")
                continue
            ok = all(lo <= v <= hi for v in vs)
            got = f"{vs[0]:.0f} / {vs[1]:.0f}"
        else:
            v = m[k]
            ok, got = lo <= v <= hi, f"{v:.0f}"
        row(k, NAMES[k], ok, got, f"{lo} to {hi}")
    if r.get("spine") == "neutral" and "lumbar" in m:
        dl, dt = m["lumbar"] - ref[0], m["thoracic"] - ref[1]
        out.append(("Neutral spine: lumbar and thoracic curve against neutral (deg, + rounds)",
                    abs(dl) <= SPINE_TOL and abs(dt) <= SPINE_TOL, f"{dl:+.0f} / {dt:+.0f}",
                    f"within {SPINE_TOL:.0f} of neutral"))
    return out


def check_symmetry(m, which=True, tol=None, advisory=False):
    """which: True for the whole body, "legs" or "arms" where only those move as a pair (an assisted sissy squat
    holds the support with one hand). tol: a spec's own tolerance per joint ({"ankle": 10}). advisory: a warning row."""
    tol = tol or {}
    worst, where, ok = 0.0, "", True
    joints = LEG if which == "legs" else ARM if which == "arms" else LEG + ARM
    for k in joints:
        d = abs(m[f"{k}_l"] - m[f"{k}_r"])
        ok = ok and d <= tol.get(k, SYMMETRY_TOL)
        if d > worst:
            worst, where = d, k
    want = f"at most {SYMMETRY_TOL:.0f}" + "".join(f", {k} at most {v}" for k, v in tol.items())
    name = "Left and right alike (largest difference, deg)"
    if advisory:
        return (name, True, f"{worst:.0f} ({where})", want, "advisory" if ok else "warning")
    return (name, ok, f"{worst:.0f} ({where})", want)


def run(only=None):
    existing = json.load(open(os.path.join(pose_frames.DATA, "out", "checks.json")))
    refs = {b: neutral(b) for b in ("male", "female")}
    res = {}
    if only:   # keep every other clip's last result: a partial run must not drop them from the status table
        prev = os.path.join(pose_frames.DATA, "out", "pose-checks.json")
        if os.path.exists(prev):
            res = {k: v for k, v in json.load(open(prev)).items() if k.split(".")[0] not in only}
    for f in sorted(glob.glob(os.path.join(pose_frames.DATA, "out", "measures", "*.male.json"))):
        ex = os.path.basename(f).split(".")[0]
        if only and ex not in only:
            continue
        for body in ("male", "female"):
            try:
                res[f"{ex}.{body}"] = one(ex, body, existing, refs)
            except Exception as e:  # noqa: BLE001  a crash fails the clip and the run (tools/integrity.py)
                import traceback
                traceback.print_exc()
                CRASHED.append(f"{ex}.{body}")
                row = ("Pose checks ran", False, f"crashed: {type(e).__name__}: {e}", "every check ran")
                res[f"{ex}.{body}"] = {"frames": {}, "positions": {}, "existing": [row], "motion": [], "has_rules": True,
                                       "fails": [row], "pass": False, "crashed": True,
                                       "measures_sha": integrity.sha(integrity.measures_path(pose_frames.DATA, ex, body))}
    return res, refs


CRASHED = []


def one(ex, body, existing, refs):
    """One clip and body: its entry, stamped with the build it ran on and the build the frame checks ran on."""
    rules = pose_frames.spec_rules(ex)
    c = pose_metrics.Clip(ex, body)
    frames = pose_frames.frames_for(ex, c.meta)
    entry = {"frames": frames, "positions": {}, "existing": [], "motion": [], "has_rules": bool(rules)}
    cur = integrity.sha(integrity.measures_path(pose_frames.DATA, ex, body))
    ex_entry = existing.get(f"{ex}.{body}")
    entry["measures_sha"] = cur
    entry["checks_sha"] = ex_entry.get("measures_sha") if ex_entry else None
    if not ex_entry:
        entry["existing"].append(("Frame checks ran", False, "no result in out/checks.json", "ran on this build"))
    elif ex_entry.get("measures_sha") != cur:
        entry["existing"].append(("Frame checks ran", False, "result is from an older build", "ran on this build"))
    for r in (ex_entry or {}).get("rules", []):
        row = (r["rule"], r["pass"], r["got"], r["want"]) + ((r["advisory"],) if r.get("advisory") else ())
        (entry["motion"] if r["rule"].startswith(MOTION) else entry["existing"]).append(row)
    entry["dropped"] = (ex_entry or {}).get("dropped", [])
    for pos, fr in frames.items():
        m = c.metrics(fr)
        rows = []
        if rules and isinstance(rules.get(pos), dict):
            rows += check_position(m, position_rules(rules[pos]), refs[body], rules.get("sides"))
        elif "lumbar" in m:
            rows += check_position(m, {"spine": "neutral"}, refs[body])
        if rules and rules.get("symmetric"):
            rows.append(check_symmetry(m, rules["symmetric"], rules.get("symmetry_tol"),
                                       pos in rules.get("symmetry_advisory", [])))
        entry["positions"][pos] = {"frame": fr, "metrics": {k: round(v, 1) for k, v in m.items()},
                                   "rules": rows}
    fails = [r for r in entry["existing"] if not r[1]]
    fails += [(f"{p}: {r[0]}",) + tuple(r[1:]) for p, v in entry["positions"].items() for r in v["rules"]
              if not r[1]]
    entry["fails"] = fails
    entry["warnings"] = [r for r in entry["existing"] if len(r) > 4 and r[4] == "warning"]
    entry["warnings"] += [(f"{p}: {r[0]}",) + tuple(r[1:]) for p, v in entry["positions"].items() for r in v["rules"]
                          if len(r) > 4 and r[4] == "warning"]
    entry["pass"] = not fails and bool(rules)
    return entry


def result(r):
    """pass, FAIL, or for an advisory row "warning" (outside its range) or "pass (advisory)"."""
    if len(r) > 4:
        return "warning" if r[4] == "warning" else "pass (advisory)"
    return "pass" if r[1] else "FAIL"


def write(res, refs):
    with open(os.path.join(pose_frames.DATA, "out", "pose-checks.json"), "w") as fh:
        json.dump(res, fh, indent=1)
    n = len(res)
    ok = sum(1 for v in res.values() if v["pass"])
    lines = ["# Still pose checks", "",
             "Generated by `python3 tools/pose_checks.py` from `out/measures`, `out/checks.json` and each spec’s "
             "`pose-rules` block. Do not edit by hand.", "",
             f"**{ok} of {n} clip and body pairs pass.** Neutral spine reference (lumbar, thoracic, deg): male "
             f"{refs['male'][0]:.1f}, {refs['male'][1]:.1f}; female {refs['female'][0]:.1f}, {refs['female'][1]:.1f}.",
             ""]
    for k, v in res.items():
        warn = f" {len(v.get('warnings', []))} warning(s)." if v.get("warnings") else ""
        lines += [f"## {k}", "", ("Pass." if v["pass"] else ("No pose rules in the spec yet." if not v["has_rules"]
                                                              else f"{len(v['fails'])} failing.")) + warn, ""]
        lines += ["| Still | Rule | Result | Measured | Wanted |", "| --- | --- | --- | --- | --- |"]
        for p, pv in v["positions"].items():
            for r in pv["rules"]:
                lines.append(f"| {p} (frame {pv['frame']}) | {r[0]} | {result(r)} | {r[2]} | {r[3]} |")
        for r in v["existing"]:
            if not r[1] or len(r) > 4:
                lines.append(f"| clip | {r[0]} | {result(r)} | {r[2]} | {r[3]} |")
        for name in v.get("dropped", []):
            lines.append(f"| clip | {name} | dropped (coach review) | | |")
        for r in v["motion"]:
            if not r[1]:
                lines.append(f"| motion check, not a still | {r[0]} | fail | {r[2]} | {r[3]} |")
        lines.append("")
    with open(os.path.join(pose_frames.DATA, "POSE_CHECKS.md"), "w") as fh:
        fh.write("\n".join(lines))
    return ok, n


if __name__ == "__main__":
    res, refs = run(sys.argv[1:] or None)
    ok, n = write(res, refs)
    if CRASHED:
        integrity.shout("POSE CHECKS", CRASHED)
    print(f"POSE CHECKS {ok} of {n} pass; neutral male {refs['male']}, female {refs['female']}")
    for k, v in res.items():
        if not v["pass"]:
            print(" ", k, "no rules" if not v["has_rules"] else "; ".join(f"{r[0]} {r[2]} (want {r[3]})" for r in v["fails"]))
    if CRASHED:
        sys.exit(integrity.CRASH)
