"""The flat-figure stills' status table, in plan order: spec confidence, independent review verdict, checks, blocked
reasons. Written into LIBRARY.md between the STILLS markers, and printed.

    python3 tools/stills_status.py

Status:
- done: checks pass for both bodies and the independent review passed it (PASS or MINOR)
- blocked: tools/stills_blocked.json gives the reason (rule query, or three failed attempts)
- review: checks pass, the review found a fault (FAIL) or has not run
- failing: checks fail and no attempt is recorded yet
- coach to check: shown as a flag on top of the status, from the spec's coach_to_check list
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import pose_frames  # noqa: E402

ORDER = os.environ.get("STILLS_ORDER", "/private/tmp/claude-501/s/500045922421/scratchpad/pc/order.json")


def order():
    p = os.path.join(ROOT, "tools", "stills_order.json")
    return json.load(open(p))


def verdict(clip):
    s = open(os.path.join(ROOT, "specs", f"{clip}.md")).read()
    m = re.search(r"## Independent review\n+(?:.*?\n)*?Verdict: (PASS|MINOR|FAIL)", s)
    return m.group(1) if m else None


def rows():
    checks = json.load(open(os.path.join(ROOT, "out", "pose-checks.json")))
    blocked = json.load(open(os.path.join(ROOT, "tools", "stills_blocked.json")))
    out = []
    for e in order():
        c = e["clip"]
        r = pose_frames.spec_rules(c) or {}
        fails = [f for b in ("male", "female") for f in checks.get(f"{c}.{b}", {}).get("fails", [])]
        v = verdict(c)
        if c in blocked:
            st, why = "blocked", blocked[c]
        elif fails:
            st, why = "failing", "; ".join(sorted({f[0] if isinstance(f, list) else str(f) for f in fails}))[:220]
        elif v in ("PASS", "MINOR"):
            st, why = "done", ""
        else:
            st, why = "review", "review " + (v or "not run")
        out.append({"name": e["name"], "lib": e["lib"], "clip": c, "status": st, "review": v or "", "why": why,
                    "confidence": r.get("confidence", ""), "coach": len(r.get("coach_to_check", []))})
    return out


def table(rs):
    lines = ["| # | Exercise | Clip | Status | Review | Confidence | Coach to check | Notes |",
             "| --- | --- | --- | --- | --- | --- | --- | --- |"]
    for i, r in enumerate(rs, 1):
        lines.append(f"| {i} | {r['name']} | `{r['clip']}` | {r['status']} | {r['review']} | {r['confidence']} | "
                     f"{r['coach']} | {r['why']} |")
    return "\n".join(lines)


if __name__ == "__main__":
    rs = rows()
    t = table(rs)
    counts = {}
    for r in rs:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    head = ("## Flat-figure stills (December 2026)\n\nWritten by `python3 tools/stills_status.py`. In plan order. "
            + ", ".join(f"{v} {k}" for k, v in sorted(counts.items())) + ".\n\n")
    block = "<!-- STILLS -->\n" + head + t + "\n<!-- /STILLS -->"
    p = os.path.join(ROOT, "LIBRARY.md")
    s = open(p).read()
    if "<!-- STILLS -->" in s:
        s = re.sub(r"<!-- STILLS -->.*?<!-- /STILLS -->", lambda m: block, s, flags=re.S)
    else:
        s = s.replace("\n## The order", "\n" + block + "\n\n## The order", 1)
    open(p, "w").write(s)
    print(head + t)
