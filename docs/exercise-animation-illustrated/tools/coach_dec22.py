"""The third-pass review of 22 December 2026 (4Core_Exercise_Correction_Review_22_December_2026.pdf, 29 pages), page 29
("Validator decisions for the next build"), as data.

    ./py tools/coach_dec22.py apply

Edits each named spec's pose-rules in place (never from an older base, unlike tools/coach_dec21.py, which must not be
rerun) and writes or replaces its "Third-pass review, 22 December 2026" section. Verdicts are the PDF's, copied, never
changed. The PDF is an internal production review, not a clinical or professional sign-off.

Each entry: page, verdict, set ("phase.joint": [lo, hi]), warn (ranges the review calls warnings or advisory),
frame_warn and frame_drop (frame checks by the start of their name), cues.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATE = "22 December 2026"
PDF = "4Core_Exercise_Correction_Review_22_December_2026.pdf"

C = {}
BRIDGE = ["Start knee 45 to 100 inside is advisory (not 65 to 100); top knee 65 to 100 and a near-vertical shin are advisory.",
          "Feet fixed through the rep, full sole contact; pelvis level; ribs controlled, no excessive arch.",
          "No hard cap on the arm angle; hip and pelvis position measured on their own."]
C["glute-bridge"] = dict(page=5, verdict="ACCEPT / SPEC", set={"start.knee": [45, 100], "end.knee": [65, 100]},
                         warn=["start.knee", "end.knee", "start.shoulder", "end.shoulder"],
                         frame_warn=["Shins upright at the top"], cues=BRIDGE)
C["single-leg-bridge"] = dict(page=9, verdict="ACCEPT / SPEC", set={"start.knee": [45, 100], "end.knee": [65, 100]},
                              warn=["start.knee", "end.knee"], frame_warn=["Working shin upright at the top"],
                              cues=BRIDGE + ["Apply to the stance leg only; the free leg unsupported throughout."])
C["bench-dip"] = dict(page=13, verdict="ACCEPT / SPEC",
                      set={"start.hip": [75, 120], "end.hip": [60, 105], "start.shoulder": [0, 35],
                           "end.elbow": [90, 130], "end.shoulder": [30, 60]},
                      warn=["start.hip", "end.hip", "start.shoulder", "end.elbow", "end.shoulder"],
                      frame_warn=["Elbows about 90 degrees at the bottom"],
                      cues=["Keep only as a comfortable, shallow variation: stable bench, palms supported, hips near the edge.",
                            "Do not deepen to force a 90 degree elbow; no forced shoulder extension.",
                            "Offer the close-grip incline push-up as the alternative."])
C["lat-pulldown"] = dict(page=10, verdict="VERIFY / FIX", set={"end.elbow": [40, 100]}, warn=["end.elbow"],
                         frame_drop=["Bar finishes under the chin"],
                         cues=["The bar travels in front of the face and chest with no collision; no fixed chin distance.",
                               "No forced chest touch, backward lean or wrist folding."])
C["hack-squat"] = dict(page=14, verdict="VERIFY / FIX",
                       set={"start.hip": [150, 180], "start.knee": [165, 180], "end.knee": [60, 110]},
                       warn=["start.hip", "start.knee", "end.knee"],
                       frame_warn=["Knees near a right angle at the bottom"],
                       frame_drop=["Knees no more than a little past the toes"],
                       cues=["Top hip 150 to 180 and bottom knee 60 to 110 are warnings; no forced lockout or deep squat.",
                             "Knees track the feet while bent; full foot contact on the plate; back and head on the pad."])
C["barbell-row"] = dict(page=26, verdict="VERIFY / FIX",
                        set={"end.elbow": [50, 110], "end.shoulder": [0, 50], "start.trunk": [60, 80], "end.trunk": [60, 80]},
                        warn=["end.elbow", "end.shoulder", "start.trunk", "end.trunk", "start.load_fwd_cm", "end.load_fwd_cm"],
                        frame_warn=["Bar near the midfoot", "Elbows bend past a right angle at the top"],
                        frame_drop=["Bar touches the torso at the top"],
                        cues=["Bar approaches the abdomen as is comfortable; no forced touch, no overshooting elbow travel.",
                              "Close bar path with no thigh collision, balanced stance, braced spine, neutral head.",
                              "Trunk about 60 to 80 from vertical is descriptive."])
C["overhead-press"] = dict(page=27, verdict="VERIFY / FIX", set={"start.elbow": [20, 80]}, warn=["start.elbow"],
                           frame_warn=["Hands just outside the shoulders"],
                           cues=["Grip slightly outside the actual shoulders, wrists over elbows from the front; no 1.5 times cap.",
                                 "Bar rests near the collarbone and front delts; no leg drive or excess arch; full equipment in frame."])


def rules_block(text):
    m = re.search(r"```pose-rules\n(.*?)\n```", text, re.S)
    return m, json.loads(m.group(1))


def dump(r):
    lines = ["{"]
    items = list(r.items())
    for i, (k, v) in enumerate(items):
        lines.append(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" + ("," if i < len(items) - 1 else ""))
    return "\n".join(lines + ["}"])


def apply():
    for clip, e in C.items():
        p = os.path.join(ROOT, "specs", f"{clip}.md")
        text = open(p).read()
        m, r = rules_block(text)
        for k, v in e.get("set", {}).items():
            ph, j = k.split(".")
            r.setdefault(ph, {})[j] = v
        for k in e.get("warn", []):
            ph, j = k.split(".")
            adv = r.setdefault(ph, {}).setdefault("advisory", [])
            if j not in adv:
                adv.append(j)
        for key, add in (("frame_warnings", e.get("frame_warn", [])), ("frame_dropped", e.get("frame_drop", []))):
            if add:
                r[key] = sorted(set(r.get(key, [])) | set(add))
        r["coach_review_dec22"] = {"date": DATE, "file": PDF, "page": e["page"], "verdict": e["verdict"],
                                   "note": "internal production review, not a clinical or professional sign-off"}
        text = text[:m.start(1)] + dump(r) + text[m.end(1):]
        sec = [f"## Third-pass review, {DATE} (page {e['page']} and page 29, {e['verdict']})", "",
               f"From `{PDF}`, an internal production review: not a clinical or professional sign-off. Where this "
               "section differs from the sections above, this section applies. Ranges marked advisory are warnings.", ""]
        sec += [f"- {c}" for c in e["cues"]] + [""]
        text = re.sub(r"## Third-pass review, 22 December 2026.*?(?=\n## |\Z)", "", text, flags=re.S)
        text = text.replace("\n## Independent review", "\n" + "\n".join(sec) + "\n## Independent review", 1) \
            if "\n## Independent review" in text else text.rstrip() + "\n\n" + "\n".join(sec)
        open(p, "w").write(text)
        print("applied", clip)


# The first full run of the contact checks with the rules described correctly, part-way through the redraws (the forward-lunge clip then stood for the
# bodyweight reverse lunge). Rules of mine that misdescribed an exercise are not listed.
FIRST = {
    "back-squat": "shaft 1.0 to 1.2 cm from the back of the head",
    "cable-crunch": "rope and its clip 0.5 to 1.9 cm from the head",
    "chair-split-squat": "rear foot 1 mm off the chair (woman)",
    "forward-lunge": "front foot moves 18 cm (used then for the bodyweight reverse lunge)",
    "hack-squat": "feet 9 to 10 cm off the plate",
    "hip-abduction": "knee up to 1.7 cm off the pad (man)",
    "leg-curl": "shin 1.5 cm off the roller (man)",
    "overhead-cable-ext": "cable 1.0 to 1.4 cm from the head",
    "overhead-press": "shaft 1.6 cm from the face (woman)",
    "sliding-leg-curl": "heel up to 5.8 cm from the middle of the disc",
    "split-squat": "rear foot 1 mm off the bench (woman)",
}


def report():
    """The third-pass section of COACH_REVIEW.md."""
    import stills_status
    marks = json.load(open(os.path.join(ROOT, "tools", "review_dec22.json")))
    con = json.load(open(os.path.join(ROOT, "out", "contact-checks.json")))
    rows = {r["clip"]: r for r in stills_status.rows()}
    used = [f"{c}.{b}" for c in rows for b in ("male", "female")]
    ok = [k for k in used if con.get(k, {}).get("pass")]
    L = [f"## Third-pass review, {DATE}", "",
         f"From `{PDF}` (29 pages), an internal production review: not a clinical or professional sign-off. Its verdicts are copied, never changed.", "",
         "**Done now means** every check passes, the contact checks included, a separate independent review gives PASS or MINOR, "
         "and the review above has not left it marked VERIFY / FIX or REDRAW. The barbell row and overhead press also wait until the reviewer has seen them.", "",
         "### Contact checks (page 29)", "",
         "New world-space checks on every frame of the clip: feet that should be still stay still, soles, benches and pads are "
         "touched, sliders stay under the heels, the pelvis clears the mat, bars, ropes and cables clear the head, and no mesh passes "
         "into another. Results: `CONTACT_CHECKS.md`.", "",
         "In the first full run with every rule described correctly (22 December, part-way through the redraws), these failed:", "", "| Exercise | What was wrong | Now |", "| --- | --- | --- |"]
    for c, why in FIRST.items():
        now = "pass" if all(con.get(f"{c}.{b}", {}).get("pass") for b in ("male", "female")) else "still fails"
        L.append(f"| `{c}` | {why} | {'no longer used' if c == 'forward-lunge' else now} |")
    L += ["", f"Now: {len(ok)} of {len(used)} exercise and body pairs in the list pass.", ""]
    bad = [k for k in used if k not in ok]
    if bad:
        L += ["Still failing: " + ", ".join(f"`{k}`" for k in bad) + ".", ""]
    L += ["### New ranges (page 29)", "", "| Exercise | Page | Now | Warnings only | No longer checked |", "| --- | --- | --- | --- | --- |"]
    for c, e in C.items():
        rng = "; ".join(f"{k.replace('.', ' ')} {v[0]} to {v[1]}" for k, v in e.get("set", {}).items())
        warn = "; ".join([k.replace(".", " ") for k in e.get("warn", [])] + e.get("frame_warn", []))
        L.append(f"| `{c}` | {e['page']} | {rng} | {warn} | {'; '.join(e.get('frame_drop', []))} |")
    L += ["", "### What you marked, and what changed", "", "| Exercise | Verdict | Page | What was done | Status |", "| --- | --- | --- | --- | --- |"]
    for c, m in marks.items():
        if c.startswith("_"):
            continue
        r = rows.get(c)
        st = r["status"] if r else "not in the list"
        L.append(f"| {r['name'] if r else c} | {m['verdict']} | {m['page']} | {m.get('did', '')} | {st} |")
    L += ["", "### Meshy credits", "", "| Date | What | Why | Credits |", "| --- | --- | --- | --- |",
          f"| {DATE} | nothing bought | see below | 0 |", "",
          "0 of the 850 allowed were spent; the balance is still 935. The faults the review marked were in poses, cameras and "
          "equipment sizes, which a new mesh would not fix. The equipment is built from simple solid shapes because the contact "
          "checks need exact surfaces: a generated bench or sled has uneven ones, and new body meshes would have meant "
          "re-rigging and re-checking every exercise.", ""]
    return "\n".join(L)


if __name__ == "__main__":
    {"apply": apply, "report": lambda: print(report())}[sys.argv[1]]()
