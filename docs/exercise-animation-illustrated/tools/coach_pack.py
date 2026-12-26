"""The pack for the reviewer of 4Core_Exercise_Form_Review.pdf: only the changed exercises, before and after.

    ./py tools/coach_pack.py            # writes coach-review/dec21/ and coach-review-dec21.zip

Before is the picture the reviewer saw (coach-review/<clip>.png at commit f563822, from before the review); after is
the current light-mode stills (man on top, woman below). Exercises not in the first review have no before and are
marked so. Not a sign-off of any kind.
"""
import io
import os
import re
import subprocess
import sys
import zipfile

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import coach_dec21  # noqa: E402
import coach_review  # noqa: E402
import stills_status  # noqa: E402

OUT = os.path.join(ROOT, "coach-review", "dec21")
ZIP = os.path.join(ROOT, "coach-review-dec21.zip")
BEFORE_COMMIT = "f563822"
REL = "docs/exercise-animation-illustrated/coach-review"
GAP = 40

# Changed since the reviewer saw them: the redraws and safety changes of the first pass, then the second pass
# (21 December 2026, Yusuf's follow-up).
CHANGED = [
    "bench-press", "face-pull", "glute-bridge", "dumbbell-bench-press", "door-frame-row", "table-row",
    "single-leg-bridge", "lat-pulldown", "chair-split-squat", "trap-bar-deadlift", "bench-dip", "hack-squat",
    "pike-push-up", "forward-lunge", "hamstring-walkout", "lying-triceps-extension",
    "dumbbell-curl", "hip-abduction", "sliding-leg-curl", "hanging-leg-raise",
]
# Not in the first review: drawn since, with the same pipeline and checks.
NEW = ["prone-ytw-raise", "reverse-snow-angel", "prone-back-extension", "barbell-row", "overhead-press"]
# What the second pass did, for the README.
SECOND = {
    "face-pull": "Second pass: the hands 1.5 cm higher, so the woman's end shoulder is in range.",
    "lat-pulldown": "Second pass: the woman's grip back to 1.9 shoulder widths and her elbows to 40 inside, so the bar clears the chin.",
    "hack-squat": "Second pass: the feet a little further back on the platform (bottom knee 103 to 106), so the top hip opens to 160 or more on both.",
    "glute-bridge": "Second pass: re-checked against your new ranges (start knee about 65 to 100, start hip descriptive). Not redrawn: see Still open.",
    "single-leg-bridge": "Second pass: re-checked against your new ranges (start knee about 65 to 100, start hip descriptive). Not redrawn: see Still open.",
    "dumbbell-curl": "Redrawn: one arm curls while the other hangs, then the other arm.",
    "hip-abduction": "Redrawn: pads run from the outer knee up the thigh, feet on raised supported plates.",
    "sliding-leg-curl": "Redrawn: legs nearly straight with the pelvis off the floor at the start, thicker sliders.",
    "hanging-leg-raise": ("New camera (front three-quarter), the only view changed for launch: the upright no longer hides the "
                          "body. The independent reviewer read it as a rear view; it is the front (face, chest, legs coming "
                          "towards you). The two purple columns are the abdominals and obliques, which as flat shapes can "
                          "look like the lower back: worth your eye."),
}


def after(clip):
    pos = [p for p in ("start", "middle", "end")
           if os.path.exists(os.path.join(coach_review.PNG, f"{clip}-male-{p}-light.png"))]
    cell = coach_review.CELL
    im = Image.new("RGB", (len(pos) * cell, 2 * cell + 30), "white")
    d = ImageDraw.Draw(im)
    f = coach_review.font(18)
    for j, p in enumerate(pos):
        d.text((j * cell + 8, 6), p.upper(), fill="#1C1A1F", font=f)
        for i, body in enumerate(("male", "female")):
            a = Image.open(os.path.join(coach_review.PNG, f"{clip}-{body}-{p}-light.png")).convert("RGBA")
            a = a.resize((cell, cell), Image.LANCZOS)
            im.paste(a, (j * cell, 30 + i * cell), a)
    return im


def before(clip):
    try:
        raw = subprocess.run(["git", "show", f"{BEFORE_COMMIT}:{REL}/{clip}.png"], cwd=ROOT, capture_output=True,
                             check=True).stdout
    except subprocess.CalledProcessError:
        return None
    return Image.open(io.BytesIO(raw)).convert("RGB")


def side_by_side(b, a):
    f = coach_review.font(20)
    h = max(b.height, a.height) + 34
    im = Image.new("RGB", (b.width + GAP + a.width, h), "white")
    d = ImageDraw.Draw(im)
    d.text((8, 4), "BEFORE (what you reviewed)", fill="#1C1A1F", font=f)
    d.text((b.width + GAP + 8, 4), "AFTER", fill="#1C1A1F", font=f)
    im.paste(b, (0, 34))
    im.paste(a, (b.width + GAP, 34))
    d.line([(b.width + GAP // 2, 34), (b.width + GAP // 2, h)], fill="#C8C4CC", width=2)
    return im


def review(clip):
    s = open(os.path.join(ROOT, "specs", f"{clip}.md")).read()
    m = re.search(r"## Independent review\n\n.*?\n\n(Verdict:.*?)(?=\n## |\Z)", s, re.S)
    return m.group(1).strip() if m else ""


def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        os.remove(os.path.join(OUT, f))
    rows = {r["clip"]: r for r in stills_status.rows()}
    blocked = coach_review.json.load(open(os.path.join(ROOT, "tools", "stills_blocked.json")))
    table, body = [], []
    for clip in CHANGED + NEW:
        r, e = rows[clip], coach_dec21.C.get(clip)
        a = after(clip)
        b = before(clip) if clip not in NEW else None
        (side_by_side(b, a) if b else a).save(os.path.join(OUT, f"{clip}.png"), optimize=True)
        verdict = review(clip).splitlines()[0].replace("Verdict:", "").strip() if review(clip) else ""
        page = e["page"] if e else ""
        yours = e["verdict"] if e else "not in the first review"
        table.append(f"| [`{clip}`]({clip}.png) | {page} | {yours} | {r['status']} | {verdict} |")
        title = f"## {r['name']} (`{clip}`" + (f", page {page})" if e else ", not in the first review)")
        body += [title, "", f"![{clip}]({clip}.png)", ""]
        if e:
            body += ["What changed, from your correction:", ""] + [f"- {c}" for c in e["cues"]] + [""]
        else:
            body += ["Not in the first review: drawn since with the same pipeline and checks, for you to check from "
                     "scratch. There is no before picture.", ""]
        if clip in SECOND:
            body += [SECOND[clip], ""]
        if clip in blocked:
            body += [f"Still open: {blocked[clip]}", ""]
        if review(clip):
            body += ["Independent review of the new stills:", "", "```", review(clip), "```", ""]
    readme = ["# Coach review corrections, 21 December 2026: the changed exercises", "",
              "For the reviewer of `4Core_Exercise_Form_Review.pdf`, to check the corrections. Not a sign-off of any "
              "kind. Each picture shows the stills you reviewed (left) and the redrawn ones (right): man on top, woman "
              "below. Exercises marked \"not in the first review\" are new to you and have only the new stills.", "",
              "Also changed without a picture: the towel door row is not for launch (the same risk as the door frame "
              "row: pulling on a door or its handle). Bodyweight plans get floor back work instead: the prone Y-T-W "
              "raise, prone back extension and reverse snow angel below.", "",
              "| Exercise | Page | Your verdict | Status now | Independent review |", "| --- | --- | --- | --- | --- |"]
    readme += table + [""] + body
    open(os.path.join(OUT, "README.md"), "w").write("\n".join(readme).rstrip() + "\n")
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(os.listdir(OUT)):
            z.write(os.path.join(OUT, f), os.path.join("dec21", f))
    print(f"{len(CHANGED)} changed, {len(NEW)} new: {ZIP}")


if __name__ == "__main__":
    main()
