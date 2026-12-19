"""Put a researched form spec into specs/<clip>.md: the research (sources, positions, camera, faults, muscles,
confidence and the `pose-rules` block) first, then the independent review, then the earlier clip spec kept below
for its build notes (not re-checked).

    python3 tools/spec_merge.py <research dir> [clip ...]
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EARLIER = "## Earlier clip spec (before the December 2026 re-research, not re-checked)"
REVIEW = "## Independent review"


def merge(research_path):
    clip = os.path.splitext(os.path.basename(research_path))[0]
    new = open(research_path).read().strip() + "\n"
    path = os.path.join(ROOT, "specs", f"{clip}.md")
    old = open(path).read() if os.path.exists(path) else ""
    review = ""
    if EARLIER in old:  # merged before: keep the review and the earlier spec, replace the research
        head, earlier = old.split(EARLIER, 1)
        m = re.search(re.escape(REVIEW) + r"\n(.*)", head, re.S)
        review = m.group(1).strip() if m else ""
        earlier = earlier.strip()
    else:
        earlier = re.sub(r"^# .*\n", "", old).strip()
        earlier = re.sub(r"^#", "##", earlier, flags=re.M)  # demote its headings under ours
    out = new + "\n" + REVIEW + "\n\n" + (review or "Not reviewed yet.") + "\n"
    if earlier:
        out += "\n" + EARLIER + "\n\n" + earlier + "\n"
    open(path, "w").write(out)
    return clip


if __name__ == "__main__":
    src = sys.argv[1]
    only = set(sys.argv[2:])
    for f in sorted(glob.glob(os.path.join(src, "*.md"))):
        c = os.path.splitext(os.path.basename(f))[0]
        if only and c not in only:
            continue
        print("MERGED", merge(f))
