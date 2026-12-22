"""Write each independent review (<dir>/<clip>.md, from a reviewer who saw only the sources and the rendered stills,
never the spec) into specs/<clip>.md under "## Independent review", replacing what was there.

    ./py tools/review_merge.py [--coach-note] <review dir> [clip ...]

--coach-note: the reviewer was also given the coach's correction note for the exercise (from 22 December 2026).
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INTRO = ("Reviewed by a separate agent that had not seen this spec: it was given only the source links and the "
         "rendered start and end stills (both bodies, light).")


COACH_INTRO = ("Reviewed by a separate agent that had not seen this spec: it was given only the source links, the "
               "coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).")


def merge(clip, text, intro=INTRO):
    path = os.path.join(ROOT, "specs", f"{clip}.md")
    s = open(path).read()
    text = text.strip().strip("`").strip()
    block = f"## Independent review\n\n{intro}\n\n{text}\n\n"
    if "## Independent review" not in s:
        s = s.rstrip("\n") + "\n\n## Independent review\n"
    s = re.sub(r"## Independent review\n.*?(?=\n## |\Z)", lambda m: block.rstrip("\n") + "\n", s, count=1, flags=re.S)
    open(path, "w").write(s)
    return True


if __name__ == "__main__":
    a = sys.argv[1:]
    coach = "--coach-note" in a
    a = [x for x in a if x != "--coach-note"]
    d = a[0]
    clips = a[1:] or [f[:-3] for f in sorted(os.listdir(d)) if f.endswith(".md")]
    for c in clips:
        f = os.path.join(d, f"{c}.md")
        if os.path.exists(f) and merge(c, open(f).read(), COACH_INTRO if coach else INTRO):
            print("REVIEW", c, re.search(r"Verdict: (\w+)", open(f).read()).group(1))
