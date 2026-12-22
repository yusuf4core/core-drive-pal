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


if __name__ == "__main__":
    {"apply": apply}[sys.argv[1]]()
