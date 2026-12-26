# python3 tools/checks.py
# The 3D pilot's frame checks (../exercise-animation-3d-pilot/tools/checks.py) and this folder's rules for the other
# exercises (tools/library_checks.py), run on this folder's measures:
# out/measures/*.json in, out/checks.json and CHECKS.md out. Exits 1 on any failure.
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.normpath(os.path.join(HERE, "..", "..", "exercise-animation-3d-pilot", "tools")))
import checks  # noqa: E402
import library_checks  # noqa: E402

checks.RULES.update(library_checks.rules(checks))
for _rules in checks.RULES.values():
    _rules.append(library_checks.no_jumps)
_check = checks.check


def check(path):
    # Rules that give one row each, and the pass-through rule, which gives two.
    meta, res = _check(path)
    import json
    with open(path) as f:
        d = json.load(f)
    res += [{"rule": r[0], "pass": bool(r[1]), "got": r[2], "want": r[3]} for r in library_checks.no_pass_through(d["frames"], d["meta"])]
    return meta, coach_marks(meta, res)


def coach_marks(meta, res):
    """The spec's "frame_warnings" and "frame_dropped" (coach review, 21 December 2026, by the start of a rule's name):
    a warning rule is measured and kept, marked "warning" when outside its range, and never fails; a dropped rule is
    left out and named in meta["dropped"]."""
    import pose_frames
    spec = pose_frames.spec_rules(meta["exercise"]) or {}
    warns, drops = spec.get("frame_warnings", []), spec.get("frame_dropped", [])
    out, dropped = [], []
    for r in res:
        if any(r["rule"].startswith(n) for n in drops):
            dropped.append(r["rule"])
            continue
        if any(r["rule"].startswith(n) for n in warns):
            r["advisory"] = "advisory" if r["pass"] else "warning"
            r["pass"] = True
        out.append(r)
    meta["dropped"] = dropped
    return out


checks.check = check

import clip_set  # noqa: E402
import integrity  # noqa: E402

checks.ROOT = clip_set.root()  # CLIP_SET names another set of bodies (tools/clip_set.py)


def main():
    """Every clip is checked; a crash in one is recorded as its failing "Checks ran" rule, every result is written,
    and the run exits 2 (tools/integrity.py). Before December 2026 one crash stopped the run and left the previous
    out/checks.json in place, so stale results counted for two days."""
    import json
    res, crashed = integrity.run_checks(os.path.join(checks.ROOT, "out", "measures"), checks.check)
    failed = 0
    for clip, v in res.items():
        bad = [r for r in v["rules"] if not r["pass"]]
        failed += len(bad)
        print(f"{clip}: {len(v['rules']) - len(bad)}/{len(v['rules'])} pass")
        for r in v["rules"]:
            print(f"  {'ok  ' if r['pass'] else 'FAIL'} {r['rule']}: {r['got']} (want {r['want']})")
    with open(os.path.join(checks.ROOT, "out", "checks.json"), "w") as f:
        json.dump(res, f, indent=1)
    checks.write_markdown(res)
    if crashed:
        integrity.shout("FRAME CHECKS", crashed)
        sys.exit(integrity.CRASH)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
