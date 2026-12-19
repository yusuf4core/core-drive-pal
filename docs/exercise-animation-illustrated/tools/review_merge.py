"""Write each independent review (<dir>/<clip>.md, from a reviewer who saw only the sources and the rendered stills,
never the spec) into specs/<clip>.md under "## Independent review", replacing what was there.

    python3 tools/review_merge.py <review dir> [clip ...]
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INTRO = ("Reviewed by a separate agent that had not seen this spec: it was given only the source links and the "
         "rendered start and end stills (both bodies, light).")


def merge(clip, text):
    path = os.path.join(ROOT, "specs", f"{clip}.md")
    s = open(path).read()
    text = text.strip().strip("`").strip()
    block = f"## Independent review\n\n{INTRO}\n\n{text}\n\n"
    if "## Independent review" not in s:
        return False
    s = re.sub(r"## Independent review\n.*?(?=\n## )", lambda m: block.rstrip("\n") + "\n", s, count=1, flags=re.S)
    open(path, "w").write(s)
    return True


if __name__ == "__main__":
    d = sys.argv[1]
    clips = sys.argv[2:] or [f[:-3] for f in sorted(os.listdir(d)) if f.endswith(".md")]
    for c in clips:
        f = os.path.join(d, f"{c}.md")
        if os.path.exists(f) and merge(c, open(f).read()):
            print("REVIEW", c, re.search(r"Verdict: (\w+)", open(f).read()).group(1))
