"""The flat-figure stills' status table, in plan order: spec confidence, independent review verdict, checks, blocked
reasons. Written into LIBRARY.md between the STILLS markers, and printed.

    python3 tools/stills_status.py

Status:
- done (new definition, 22 December 2026): every check passes for both bodies, the contact checks included
  (tools/contact_checks.py), the independent review passed it (PASS or MINOR), and the latest coach review
  (tools/review_dec22.json) has not marked it VERIFY / FIX, REDRAW or a missing redraw, or that fix is recorded as made
- to fix: the latest coach review marked it VERIFY / FIX, REDRAW or a missing redraw and the fix is not recorded yet
- reviewer to see: fixed and every check passes, kept out of the app until the reviewer has seen it
- contact: the pose and frame checks pass, a contact check fails
- blocked: tools/stills_blocked.json gives the reason (rule query, or three failed attempts)
- review: checks pass, the review found a fault (FAIL) or has not run
- unchecked: a check or the stills did not run on the current build (tools/integrity.py)
- not for launch, coach to check: held, with the reason in tools/stills_blocked.json
- failing: checks fail and no attempt is recorded yet
- coach to check: shown as a flag on top of the status, from the spec's coach_to_check list
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import integrity  # noqa: E402
import pose_frames  # noqa: E402

ORDER = os.environ.get("STILLS_ORDER", "/private/tmp/claude-501/s/500045922421/scratchpad/pc/order.json")


def order():
    p = os.path.join(ROOT, "tools", "stills_order.json")
    return json.load(open(p))


def verdict(clip):
    s = open(os.path.join(ROOT, "specs", f"{clip}.md")).read()
    m = re.search(r"## Independent review\n+(?:.*?\n)*?Verdict: (PASS|MINOR|FAIL)", s)
    return m.group(1) if m else None


# Reasons in tools/stills_blocked.json that start with one of these (and a colon) give that status instead of blocked.
HELD = ("not for launch", "coach to check")


OPEN = ("VERIFY / FIX", "REDRAW", "MISSING REDRAW")


def review_open(c, marks):
    m = marks.get(c)
    return bool(m and m.get("verdict") in OPEN and not m.get("fixed"))


def rows():
    checks = json.load(open(os.path.join(pose_frames.DATA, "out", "pose-checks.json")))
    cpath = os.path.join(pose_frames.DATA, "out", "contact-checks.json")
    contact = json.load(open(cpath)) if os.path.exists(cpath) else {}
    marks = json.load(open(os.path.join(ROOT, "tools", "review_dec22.json")))
    blocked = json.load(open(os.path.join(ROOT, "tools", "stills_blocked.json")))
    out = []
    for e in order():
        c = e["clip"]
        r = pose_frames.spec_rules(c) or {}
        fails = [f for b in ("male", "female") for f in checks.get(f"{c}.{b}", {}).get("fails", [])]
        v = verdict(c)
        gaps = integrity.problems(pose_frames.DATA, c, checks)
        if c in blocked:
            why = blocked[c]
            st = next((k for k in HELD if why.startswith(k + ":")), "blocked")
        elif gaps:   # a step did not run on the current build: never done, whatever else says
            st, why = "unchecked", "; ".join(gaps)
        elif fails:
            st, why = "failing", "; ".join(sorted({f[0] if isinstance(f, list) else str(f) for f in fails}))[:220]
        elif any(f"{c}.{b}" not in contact or contact[f"{c}.{b}"].get("measures_sha") !=
                 integrity.sha(integrity.measures_path(pose_frames.DATA, c, b)) for b in ("male", "female")):
            st, why = "unchecked", "contact checks did not run on this build"
        elif not all(contact[f"{c}.{b}"]["pass"] for b in ("male", "female")):
            st, why = "contact", "; ".join(sorted({r[0] for b in ("male", "female") for r in contact[f"{c}.{b}"]["rules"]
                                                    if not r[1]}))[:220]
        elif review_open(c, marks):
            m = marks[c]
            st, why = "to fix", f"{m['verdict']} (22 December review, page {m['page']}): {m.get('fix', '')}"
        elif marks.get(c, {}).get("reviewer"):
            st, why = "reviewer to see", "fixed; stays out of the app until the reviewer has seen it (Yusuf, 22 December 2026)"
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
    p = os.path.join(pose_frames.DATA, "LIBRARY.md")
    s = open(p).read()
    if "<!-- STILLS -->" in s:
        s = re.sub(r"<!-- STILLS -->.*?<!-- /STILLS -->", lambda m: block, s, flags=re.S)
    else:
        s = s.replace("\n## The order", "\n" + block + "\n\n## The order", 1)
    open(p, "w").write(s)
    print(head + t)
