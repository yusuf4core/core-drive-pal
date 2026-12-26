"""Which frames of a clip become the stills, and the rules each still must meet. Plain Python (no Blender).

A clip's phases come from its measures (`meta.phases`: name, start s, end s, kind). The start still is frame 0 (every
clip begins in its start position). The end still is the middle of the first hold after the first movement (the
bottom of a squat, the top of a pull-up). A spec can name other frames, and a middle frame, in its `pose-rules` block.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import clip_set  # noqa: E402
DATA = clip_set.root()   # where this set of clips keeps its build/ and out/ (the specs are always in ROOT)


def phase_frames(meta):
    """Frame numbers worth measuring: 0, and the start, middle and end of every phase."""
    fps = meta["fps"]
    out = {0}
    for _, a, b, _ in meta["phases"]:
        for t in (a, (a + b) / 2, b):
            out.add(min(int(round(t * fps)), meta["frames"]))
    return sorted(out)


def default_frames(meta):
    fps = meta["fps"]
    ph = meta["phases"]
    end = None
    for i, (name, a, b, kind) in enumerate(ph):
        if i > 0 and kind == "hold":
            end = int(round((a + b) / 2 * fps))
            break
    if end is None:  # no hold: the end of the first movement
        end = int(round(ph[0][2] * fps))
    return {"start": 0, "end": end}


def spec_rules(ex_id):
    """The `pose-rules` JSON block of specs/<ex_id>.md, or None."""
    path = os.path.join(ROOT, "specs", f"{ex_id}.md")
    if not os.path.exists(path):
        return None
    m = re.search(r"```pose-rules\n(.*?)\n```", open(path).read(), re.S)
    r = json.loads(m.group(1)) if m else None
    if r and os.environ.get("CLIP_SET") == "figure":     # ranges changed for the figures only (COACH_REVIEW.md, "Rule changes")
        for pos, new in r.get("figure", {}).items():
            r[pos] = {**r.get(pos, {}), **new}
    return r


def frames_for(ex_id, meta):
    f = default_frames(meta)
    r = spec_rules(ex_id) or {}
    for k in ("start", "middle", "end"):
        if k in r.get("frames", {}):
            f[k] = r["frames"][k]
    if os.environ.get("CLIP_SET") == "figure":       # a still only the muscle-map figures have
        f.update(r.get("figure_frames", {}))
    return f
