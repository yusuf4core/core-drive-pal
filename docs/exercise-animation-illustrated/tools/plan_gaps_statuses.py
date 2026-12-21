"""Writes out/stills-statuses.json (library id -> stills status) for tools/plan_gaps.ts."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import stills_status  # noqa: E402

ROOT = stills_status.ROOT
lib = {o["clip"]: o["lib"] for o in json.load(open(os.path.join(ROOT, "tools", "stills_order.json")))}
out = {lib.get(r["clip"], r["clip"]): r["status"] for r in stills_status.rows()}
json.dump(out, open(os.path.join(ROOT, "out", "stills-statuses.json"), "w"), indent=1, sort_keys=True)
print(len(out), "statuses")
