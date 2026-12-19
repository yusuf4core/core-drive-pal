"""COACH_REVIEW.md: everything a qualified coach needs to review in one sitting.

    python3 tools/coach_review.py

Part 1, decisions: every exercise held as "coach to check" or blocked on a rule query (tools/stills_blocked.json), with
the question, the spec's ranges for each position, its sources, the measured angles for both bodies and a light-mode
picture of the man and the woman at start and end (coach-review/<clip>.png).
Part 2, the points each spec itself marks "coach to check" (its pose-rules block), for every exercise, with the
measured angles and the same picture.
"""
import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import pose_frames  # noqa: E402
import stills_status  # noqa: E402

PNG = os.path.join(ROOT, "out", "stills", "png")
IMG = os.path.join(ROOT, "coach-review")
JOINTS = ("knee", "hip", "trunk", "elbow", "shoulder", "ankle")
NAMES = {"knee": "Knee", "hip": "Hip", "trunk": "Trunk from vertical", "elbow": "Elbow", "shoulder": "Upper arm to trunk",
         "ankle": "Shin from vertical", "load_fwd_cm": "Load over midfoot (cm)"}
CELL = 300
# Decided by Yusuf on 19 December 2026 (decision 1: keep the spec's elbow ranges, re-place the poses): work to do, not
# questions for the coach, until the re-placing has been tried.
DECIDED = {"bench-press", "incline-dumbbell-press", "dumbbell-bench-press", "decline-push-up", "incline-push-up"}


def font(size):
    for f in ("/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/SFNS.ttf"):
        try:
            return ImageFont.truetype(f, size)
        except Exception:
            pass
    return ImageFont.load_default()


def picture(clip, positions):
    """Man on the top row, woman below; one column per position; light mode."""
    im = Image.new("RGB", (len(positions) * CELL, 2 * CELL + 30), "white")
    d = ImageDraw.Draw(im)
    f = font(18)
    for j, pos in enumerate(positions):
        d.text((j * CELL + 8, 6), pos.upper(), fill="#1C1A1F", font=f)
        for i, body in enumerate(("male", "female")):
            p = os.path.join(PNG, f"{clip}-{body}-{pos}-light.png")
            if os.path.exists(p):
                a = Image.open(p).convert("RGBA").resize((CELL, CELL), Image.LANCZOS)
                im.paste(a, (j * CELL, 30 + i * CELL), a)
    os.makedirs(IMG, exist_ok=True)
    im.save(os.path.join(IMG, f"{clip}.png"), optimize=True)
    return f"coach-review/{clip}.png"


def section(spec, title):
    m = re.search(rf"## {title}\n(.*?)(?=\n## |\Z)", spec, re.S)
    return m.group(1).strip() if m else ""


def measured(pc, clip, pos, k):
    out = []
    for body in ("male", "female"):
        m = pc.get(f"{clip}.{body}", {}).get("positions", {}).get(pos, {}).get("metrics", {})
        if k in ("trunk", "load_fwd_cm"):
            v = m.get(k)
            out.append("" if v is None or abs(v) > 100 else f"{v:.0f}")
        else:
            l, r = m.get(f"{k}_l"), m.get(f"{k}_r")
            out.append("" if l is None else (f"{l:.0f}" if abs(l - r) < 1.5 else f"{l:.0f} / {r:.0f}"))
    return out


def ranges_table(pc, clip, rules):
    rows = ["| Position | Joint | Spec | Man | Woman |", "| --- | --- | --- | --- | --- |"]
    for pos in ("start", "middle", "end"):
        r = rules.get(pos)
        if not isinstance(r, dict):
            continue
        for k in JOINTS + ("load_fwd_cm",):
            if k in r:
                man, woman = measured(pc, clip, pos, k)
                rows.append(f"| {pos} | {NAMES[k]} | {r[k][0]} to {r[k][1]} | {man} | {woman} |")
    rows.append("")
    rows.append("Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they "
                "differ. Measured on the stills shown.")
    return rows


def entry(pc, row, question=None):
    clip = row["clip"]
    spec = open(os.path.join(ROOT, "specs", f"{clip}.md")).read()
    rules = pose_frames.spec_rules(clip) or {}
    positions = [p for p in ("start", "middle", "end")
                 if os.path.exists(os.path.join(PNG, f"{clip}-male-{p}-light.png"))]
    lines = [f"### {row['name']} (`{clip}`)", ""]
    if question:
        lines += [f"**Question.** {question}", ""]
    if rules.get("coach_to_check"):
        lines += ["**Points the spec marks coach to check:** " + "; ".join(rules["coach_to_check"]) + ".", ""]
    lines += ["**Spec.**", ""]
    for t in ("Start position", "End position"):
        s = section(spec, t)
        if s:
            lines += [f"- {t}: {' '.join(s.split())}"]
    lines += [""] + ranges_table(pc, clip, rules) + [""]
    src = section(spec, "Sources")
    if src:
        lines += ["**Sources.**", "", src, ""]
    dis = section(spec, "Where sources disagree")
    if dis:
        lines += ["**Where the sources disagree.**", "", dis, ""]
    if positions:
        lines += [f"![{row['name']}: man top, woman bottom]({picture(clip, positions)})", ""]
    return lines


def main():
    pc = json.load(open(os.path.join(ROOT, "out", "pose-checks.json")))
    blocked = json.load(open(os.path.join(ROOT, "tools", "stills_blocked.json")))
    rows = stills_status.rows()
    held = [r for r in rows if r["clip"] not in DECIDED and (r["status"] == "coach to check"
            or (r["status"] == "blocked" and "rule query" in blocked.get(r["clip"], "")))]
    rest = [r for r in rows if r["status"] == "done" and (pose_frames.spec_rules(r["clip"]) or {}).get("coach_to_check")]
    L = ["# Coach review: exercise stills", "",
         "For a qualified strength and conditioning coach. Each exercise is shown as two flat figures, a man (top row) "
         "and a woman (bottom row), at the start and end of the movement (and the middle where there is one). "
         "The app crossfades between them; the purple shapes mark the working muscles.", "",
         "Every pose is checked against a written spec built from at least three cited sources, and an independent "
         "reviewer compared the pictures with those sources. What is left needs a coach's judgement:", "",
         f"1. **Decisions** ({len(held)} exercises): two limits that cannot both hold on these bodies, or a choice "
         "between versions of the exercise. Each says what was tried and proposes an answer; please confirm or correct it.",
         f"2. **Spec points to confirm** ({len(rest)} exercises): ranges the spec derived rather than took from a "
         "source. The figures pass them; please say if any range is wrong.", "",
         "Please answer per exercise: agree, or the range you would use and why.", "",
         "## 1. Decisions", ""]
    for r in held:
        q = re.sub(r"^(coach to check|not for launch):\s*", "", blocked[r["clip"]])
        q = re.sub(r"^decided 19 December 2026; details in COACH_REVIEW.md\.\s*", "", q)
        q = q[:1].upper() + q[1:]
        L += entry(pc, r, q)
    L += ["## 2. Spec points to confirm", ""]
    for r in rest:
        L += entry(pc, r)
    with open(os.path.join(ROOT, "COACH_REVIEW.md"), "w") as f:
        f.write("\n".join(L) + "\n")
    print(f"COACH_REVIEW.md: {len(held)} decisions, {len(rest)} spec points, pictures in coach-review/")


if __name__ == "__main__":
    main()
