"""My integration choices on top of the researched pose-rules (the research agents could not see the clips): which
limbs work in a one-sided exercise, and anything else recorded here with its reason. Applied to specs/<clip>.md and
noted in the spec under "Integration notes".

    python3 tools/spec_integrate.py
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# clip -> (changes to the pose-rules, the note recorded in the spec)
CHANGES = {
    "bw-single-leg-rdl": ({"sides": {"leg": "l"}}, "The clip stands on the left leg: leg ranges are for the left."),
    "single-leg-rdl": ({"sides": {"leg": "l"}}, "The clip stands on the left leg: leg ranges are for the left."),
    "curtsy-lunge": ({"sides": {"leg": "l"}}, "The left leg is the front leg: leg ranges are for the left."),
    "forward-lunge": ({"sides": {"leg": "l"}}, "The left leg is the front leg: leg ranges are for the left."),
    "reverse-lunge": ({"sides": {"leg": "l"}}, "The left leg is the front leg: leg ranges are for the left."),
    "split-squat": ({"sides": {"leg": "l"}}, "The left leg is the front leg: leg ranges are for the left."),
    "chair-split-squat": ({"sides": {"leg": "l"}}, "The left leg is the front leg: leg ranges are for the left."),
    "dead-bug": ({"sides": {"leg": "l", "arm": "r"}},
                 "The clip reaches the left leg and the right arm: ranges are for those limbs."),
    "single-arm-db-row": ({"sides": {"leg": "r", "arm": "l"}},
                          "The left arm rows; the right knee is on the bench (the knee range is for it)."),
    "single-leg-bridge": ({"sides": {"leg": "r"}}, "The right leg works; the left is held straight."),
    "single-leg-db-calf-raise": ({"sides": {"leg": "l", "arm": "l"}},
                                 "The left leg works and the left hand holds the dumbbell; the right hand holds a "
                                 "support and the right foot is off the floor."),
    "overhead-cable-ext": ("swap", "The clip starts at the lockout; the spec's start (elbows bent) is the clip's end hold, "
                                   "so the two stills are swapped."),
    "sliding-leg-curl": ("swap", "The clip starts curled in; the spec's start (legs straight) is the clip's end hold, so "
                                 "the two stills are swapped."),
    "db-chest-fly": ({"camera": {"view": "from the feet, raised", "azimuth": 0, "elevation": 35,
                                 "why": "Both arms open to the sides in view. From the spec's raised side camera the far "
                                        "arm projected up and the near one below the bench: the independent review "
                                        "read it as one arm up and one hanging (FAIL)."}},
                     "Camera moved to the feet end, raised 35 degrees, after the independent review (FAIL)."),
    "trap-bar-deadlift": ({"camera": {"view": "front three-quarter", "azimuth": 50, "elevation": 10,
                                      "why": "From the pure side the near plate hid both legs at the start: the "
                                             "independent review saw no legs (FAIL). Turned 40 degrees so the legs "
                                             "show past the plate; hip and trunk angles still read."}},
                          "Camera turned to a front three-quarter after the independent review (FAIL: legs hidden "
                          "behind the plate)."),
    "curtsy-lunge": ({"camera": {"view": "front three-quarter, raised", "azimuth": -35, "elevation": 25,
                                 "why": "From the working leg's side and raised, the rear leg reads as crossing behind "
                                        "the front one. From azimuth 30 the independent review read it as a plain "
                                        "lunge out to the side (FAIL)."}},
                     "Camera moved after the independent review (FAIL: rear leg not seen crossing behind)."),
    "sissy-squat": ({"symmetric": "legs"}, "One hand holds the support, so only the legs are checked as a pair."),
    "thruster-db": ({"frames": {"start": 0, "middle": 44, "end": 90},
                     "middle": {"knee": [50, 95], "hip": [40, 85], "trunk": [15, 45], "ankle": [20, 45],
                                "spine": "neutral"}},
                    "Three stills (Yusuf, December 2026): standing with the dumbbells at the shoulders, the bottom of "
                    "the squat, and the dumbbells overhead at lockout. The middle rules are the spec's own bottom-position words as "
                    "ranges."),
    "barbell-shrug": ({"camera": {"view": "back three-quarter, upper body", "azimuth": 150, "elevation": 5, "focus": "upper",
                                  "arrow": "up",
                                  "why": "A small movement: from the whole figure the shoulders rise too little to see. "
                                         "Framed from the hips up, with a direction arrow on the end still. From behind, "
                                         "as the trapezius (the only muscle) is on the back: from the front only the "
                                         "shirt's shoulder seam covers it."}},
                      "Closer camera and a direction arrow (Yusuf, December 2026: small movements)."),
    "calf-raise": ({"camera": {"view": "side, lower legs", "azimuth": 90, "elevation": 0, "focus": "lower", "arrow": "up",
                               "arrow_at": "ankle",
                               "why": "A small movement (Yusuf, December 2026): framed from mid-thigh down, side on (the "
                                      "heel drop and rise read only from the side), with a direction arrow on the end still."}},
                   "Closer camera and a direction arrow (small movement)."),
    "single-leg-db-calf-raise": ({"sides": {"leg": "l", "arm": "l"},
                                  "camera": {"view": "side, lower legs", "azimuth": 90, "elevation": 0, "focus": "lower",
                                             "arrow": "up", "arrow_at": "ankle",
                                             "why": "A small movement (Yusuf, December 2026): framed from mid-thigh down, "
                                                    "side on, with a direction arrow on the end still."}},
                                 "The left leg works and the left hand holds the dumbbell; the right hand holds a "
                                 "support and the right foot is off the floor. Closer camera and a direction arrow."),
    "deadlift": ({"camera": {"view": "front three-quarter", "azimuth": 50, "elevation": 10,
                             "why": "From the pure side the near plates covered about a quarter of the figure (the "
                                    "visibility check allows 15). Turned 40 degrees, as for the trap bar."}},
                 "Camera turned to a front three-quarter (visibility check: plates covered 24% of the figure)."),
}


def apply(clip, change, note):
    path = os.path.join(ROOT, "specs", f"{clip}.md")
    s = open(path).read()
    m = re.search(r"```pose-rules\n(.*?)\n```", s, re.S)
    rules = json.loads(m.group(1))
    if change == "swap":
        import sys
        sys.path.insert(0, os.path.join(ROOT, "tools"))
        import pose_frames
        meta = json.load(open(os.path.join(ROOT, "out", "measures", f"{clip}.male.json")))["meta"]
        d = pose_frames.default_frames(meta)
        change = {"frames": {"start": d["end"], "end": d["start"]}}
    rules.update(change)
    s = s[:m.start(1)] + json.dumps(rules, indent=2) + s[m.end(1):]
    head = "## Integration notes"
    line = f"- {note}"
    if head not in s:
        s = s.replace("## Independent review", f"{head}\n\n{line}\n\n## Independent review", 1)
    elif line not in s:
        s = s.replace(head + "\n\n", f"{head}\n\n{line}\n", 1)
    open(path, "w").write(s)


if __name__ == "__main__":
    for clip, (change, note) in CHANGES.items():
        if os.path.exists(os.path.join(ROOT, "specs", f"{clip}.md")):
            apply(clip, change, note)
            print("INTEGRATED", clip)
