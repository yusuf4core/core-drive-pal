"""Rewrite sections 3 and 4 of the morning report at the top of WAITING_FOR_YUSUF.md from the stills status and the
disagreements list (tools/stills_disagreements.md).

    python3 tools/morning_report.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import stills_status  # noqa: E402


def main():
    rs = stills_status.rows()
    n = {}
    for r in rs:
        n[r["status"]] = n.get(r["status"], 0) + 1
    coach = sum(1 for r in rs if r["coach"])
    lines = [
        "### 3. Exercises",
        "",
        f"74 exercises (the 73 with clips, plus hack squat), in plan order: **{n.get('done', 0)} done**, "
        f"**{n.get('blocked', 0)} blocked**, **{n.get('failing', 0)} not finished** (checks still failing, not yet "
        f"fixed), {coach} with points marked coach to check. All 74 are rendered (both bodies, light and dark). The other "
        "141 library entries are not started (cardio, mobility, and lifts with no clip). Full table with reasons: the "
        "STILLS section of `LIBRARY.md`. Done means every check passes for both bodies and the independent review gave "
        "PASS or MINOR; MINOR notes are in each spec.",
        "",
        "| # | Exercise | Status | Review | Coach to check | Why |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for i, r in enumerate(rs, 1):
        why = r["why"] if len(r["why"]) < 160 else r["why"][:157] + "..."
        lines.append(f"| {i} | {r['name']} | {r['status']} | {r['review']} | {r['coach'] or ''} | {why} |")
    lines += ["", "### 4. Sources that disagreed", "",
              "Every spec lists its disagreements under \"Where sources disagree\". What was chosen, in one line each:",
              ""]
    lines += [l for l in open(os.path.join(ROOT, "tools", "stills_disagreements.md")).read().splitlines()
              if l.startswith("- ")]
    block = "\n".join(lines) + "\n\n"
    p = os.path.join(ROOT, "WAITING_FOR_YUSUF.md")
    s = open(p).read()
    s = re.sub(r"### 3\. Exercises\n.*?(?=### 5\. App screen PR)", lambda m: block, s, count=1, flags=re.S)
    open(p, "w").write(s)


if __name__ == "__main__":
    main()
