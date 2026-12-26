"""Checks cannot stop silently.

Each build of a clip writes out/measures/<clip>.<body>.json. Its SHA-256 is the build's fingerprint. Every step after
the build stamps the fingerprint it ran on:

- tools/checks.py: each entry in out/checks.json carries "measures_sha". A crash in a check is caught, recorded for
  that clip as a failing "Checks ran" rule, and the run exits 2 after writing what it has.
- tools/pose_checks.py: each entry in out/pose-checks.json carries "measures_sha" and fails if the frame checks did
  not run on the same build. A crash exits 2.
- tools/render_stills.py: out/stills/stamps/<clip>-<body>.json carries the fingerprint the stills were drawn from.

`problems(root, clip, pose_checks)` lists everything that does not line up. tools/stills_status.py counts a clip as
done only when it lists nothing for both bodies.
"""
import hashlib
import json
import os
import sys
import traceback

BODIES = ("male", "female")
CRASH = 2   # exit code for a crashed run (1 is "ran, some checks fail")


def measures_path(root, clip, body):
    return os.path.join(root, "out", "measures", f"{clip}.{body}.json")


def stamp_path(root, clip, body):
    return os.path.join(root, "out", "stills", "stamps", f"{clip}-{body}.json")


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def crashed_rule(err):
    return {"rule": "Checks ran", "pass": False, "got": f"crashed: {err}", "want": "every check ran"}


def run_checks(mdir, check):
    """Runs check(path) -> (meta, rules) on every clip measure in mdir. Never raises for one clip: a crash is kept as
    that clip's failing "Checks ran" rule. Returns (results, crashed clip names)."""
    res, crashed = {}, []
    for fn in sorted(os.listdir(mdir)):
        if not fn.endswith(".json") or fn.endswith(".spine.json"):
            continue
        clip, path = fn[:-5], os.path.join(mdir, fn)
        try:
            meta, rules = check(path)
            entry = {"status": meta.get("status", ""), "rules": rules, "dropped": meta.get("dropped", [])}
        except Exception as e:  # noqa: BLE001  any crash fails the clip and the run
            traceback.print_exc()
            entry = {"status": "crashed", "rules": [crashed_rule(f"{type(e).__name__}: {e}")]}
            crashed.append(clip)
        entry["measures_sha"] = sha(path)
        res[clip] = entry
    return res, crashed


def shout(what, names):
    """Prints a crash so nobody can miss it, on stderr and stdout."""
    msg = f"\n!!! {what} CRASHED for {len(names)}: {', '.join(names)}. These clips are not done. !!!\n"
    print(msg, file=sys.stderr, flush=True)
    print(msg, flush=True)


def problems(root, clip, pose_checks):
    """Why this clip's result cannot be trusted, for both bodies; empty when every step ran on the current build."""
    out = []
    for body in BODIES:
        m = measures_path(root, clip, body)
        if not os.path.exists(m):
            out.append(f"{body}: not built")
            continue
        cur = sha(m)
        e = pose_checks.get(f"{clip}.{body}")
        if e is None:
            out.append(f"{body}: pose checks did not run")
        elif e.get("measures_sha") != cur:
            out.append(f"{body}: pose checks ran on an older build")
        elif e.get("checks_sha") != cur:
            out.append(f"{body}: frame checks did not run on this build")
        elif e.get("crashed"):
            out.append(f"{body}: a check crashed")
        s = stamp_path(root, clip, body)
        if not os.path.exists(s):
            out.append(f"{body}: stills not rendered")
        elif json.load(open(s)).get("measures_sha") != cur:
            out.append(f"{body}: stills drawn from an older build")
    return out


def write_stamp(root, clip, body):
    p = stamp_path(root, clip, body)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f:
        json.dump({"measures_sha": sha(measures_path(root, clip, body))}, f)
