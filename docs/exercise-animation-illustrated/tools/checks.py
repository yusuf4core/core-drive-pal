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
    return meta, res


checks.check = check

# out/measures also holds <clip>.<body>.spine.json (tools/spine_probe.py, read by pose_metrics): not clips. Without
# this the run stopped on the first of them (KeyError: 'meta') and left the last good out/checks.json in place.
_listdir = checks.os.listdir


def _clips_only(path):
    names = _listdir(path)
    return [n for n in names if not n.endswith(".spine.json")] if path.endswith("measures") else names


checks.os = type(checks.os)("os_view")
checks.os.__dict__.update({k: getattr(os, k) for k in dir(os) if not k.startswith("__")})
checks.os.listdir = _clips_only
import clip_set  # noqa: E402

checks.ROOT = clip_set.root()  # CLIP_SET names another set of bodies (tools/clip_set.py)
checks.main()
