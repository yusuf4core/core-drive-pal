"""The reviewer's pack after the third-pass review of 22 December 2026: every exercise that is in the app, plus the ones
waiting for the reviewer, not only the changed ones, so nothing passes because it was not pictured.

    ./py tools/coach_pack22.py          # writes coach-review/dec22/ and coach-review-dec22.zip

Exercises the review marked show the picture the reviewer last saw (coach-review/dec21/<clip>.png, the right-hand side)
beside the new stills. Verdicts are the PDF's, copied. Not a sign-off of any kind.
"""
import json
import os
import shutil
import sys
import zipfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import coach_pack as cp  # noqa: E402
import stills_status  # noqa: E402

OUT = os.path.join(ROOT, "coach-review", "dec22")
ZIP = os.path.join(ROOT, "coach-review-dec22.zip")
# Clips replaced since the last pack: new clip, the one the reviewer saw.
WAS = {"bw-reverse-lunge": "forward-lunge", "weighted-pull-up": "pull-up"}


def before(clip):
    """What the reviewer last saw: the right-hand side of the 21 December pack, else the earlier review picture."""
    old = WAS.get(clip, clip)
    p = os.path.join(ROOT, "coach-review", "dec21", f"{old}.png")
    if os.path.exists(p):
        im = Image.open(p).convert("RGB")
        if old in cp.NEW:
            return im
        b = cp.before(old)
        x = b.width + cp.GAP if b else 0
        return im.crop((x, 34 if b else 0, im.width, im.height))
    return cp.before(old)


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    marks = json.load(open(os.path.join(ROOT, "tools", "review_dec22.json")))
    rows = [r for r in stills_status.rows() if r["status"] in ("done", "reviewer to see")
            or (marks.get(r["clip"], {}).get("did") and r["status"] != "done")]
    held = json.load(open(os.path.join(ROOT, "tools", "stills_blocked.json")))
    rows.sort(key=lambda r: (r["status"] == "done", r["clip"] not in marks))
    table, body = [], []
    for r in rows:
        clip, m = r["clip"], marks.get(r["clip"])
        a = cp.after(clip)
        b = before(clip) if m else None
        im = cp.side_by_side(b, a) if b else a
        im.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(
            os.path.join(OUT, f"{clip}.png"), optimize=True)
        yours = f"{m['verdict']} (page {m['page']})" if m else "not marked"
        app = "in the app" if r["status"] == "done" else "held out until you have seen it"
        table.append(f"| [{r['name']}]({clip}.png) | {yours} | {app} | {r['review']} |")
        body += [f"## {r['name']} (`{clip}`)", "", f"![{r['name']}]({clip}.png)", ""]
        if m and m.get("fix"):
            body += [f"You asked for: {m['fix']}.", ""]
        if clip in held:
            body += [f"Question for you: {held[clip].split(': ', 1)[1]}", ""]
        if m and m.get("did"):
            body += [f"What changed: {m['did']}", ""]
        rev = cp.review(clip)
        if rev:
            body += ["Independent review (a separate agent that saw only the sources, your note and the stills):", "",
                     "```", rev, "```", ""]
    readme = ["# Exercise stills for review, 22 December 2026: every exercise in the app", "",
              "For the reviewer of `4Core_Exercise_Correction_Review_22_December_2026.pdf`. This pack has every exercise "
              "in the app, not only the changed ones, and the ones held out until you have seen them (first in the "
              "list). Not a sign-off of any kind.", "",
              "Man on top, woman below. Where you marked an exercise, the picture you last saw is on the left.", "",
              f"{sum(r['status'] == 'done' for r in rows)} in the app, "
              f"{sum(r['status'] != 'done' for r in rows)} held for you.", "",
              "| Exercise | Your verdict, 22 December | Now | Independent review |", "| --- | --- | --- | --- |"]
    open(os.path.join(OUT, "README.md"), "w").write("\n".join(readme + table + [""] + body).rstrip() + "\n")
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(os.listdir(OUT)):
            z.write(os.path.join(OUT, f), f"dec22/{f}")
    print("PACK", len(rows), "exercises,", round(os.path.getsize(ZIP) / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
