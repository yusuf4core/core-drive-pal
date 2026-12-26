"""Colours of the muscle-map figures. The muscle colours are not written here: they are the app's own
(packages/core/src/muscle-colours.ts, through tools/muscle-map.json). Plain Python."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
MAP = json.load(open(os.path.join(HERE, "muscle-map.json")))
# Primary is the map's "trained" purple, the strongest, most saturated colour it has in each theme. Secondary is the map's
# light lilac in that theme, softened towards a resting muscle, so it is always the paler and quieter of the two. A muscle
# the exercise does not work is the map's "empty". (Yusuf, December 2026: the two must mean the same in light and dark.
# The map's levels run the other way in dark mode, so taking both by level number had swapped them.)
LIGHT = {"light": 0, "dark": 2}     # which of the map's levels is the light lilac
SOFTEN = {"light": 0.50, "dark": 0.35}   # as soft as it goes while still lighter than the primary (tests/test_figure_colours.py)


def mix(a, b, t):
    ch = lambda s: [int(s[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join("%02x" % round(x * (1 - t) + y * t) for x, y in zip(ch(a), ch(b)))


# What the map has no colour for: the lines between muscles, the outline, hair, shoes and equipment.
OWN = {
    "light": {"line": "#9A9AA4", "hair": "#ACACB6", "shoes": "#8B8B93", "outline": "#7A7A83",
              "kit": "#55555D", "kit_dark": "#3A3A41", "kit_outline": "#26262B", "mat": "#DEDEE5", "sole": "#D9D9DF", "kit_face": "#4A4A52"},
    "dark": {"line": "#5E5E67", "hair": "#55555F", "shoes": "#77777F", "outline": "#8D8D96",
             "kit": "#A6A6AE", "kit_dark": "#7C7C85", "kit_outline": "#D0D0D6", "mat": "#27272C", "sole": "#C4C4CC", "kit_face": "#8F8F98"},
}


def colours(mode):
    s = MAP["shades"][mode]
    return {**OWN[mode], "neutral": s["empty"], "skin": s["empty"], "primary": s["week"]["trained"],
            "secondary": mix(s["levels"][LIGHT[mode]], s["empty"], SOFTEN[mode])}


# Parts of the texture <body>.sides.png (tools/figure_regions.py), added together.
RIGHT, LOWER, LOWEST = 1, 2, 4      # the body's right side; below the upper trapezius; below the middle trapezius
# Only working limbs are tinted (developer notes, 26 December 2026): the limb that is free, by side. Lunges and split
# squats are not here, because the rear leg pushes too.
FREE = {"single-leg-db-calf-raise": ("r", "leg"), "single-leg-rdl": ("r", "leg"), "bw-single-leg-rdl": ("r", "leg"),
        "single-leg-bridge": ("l", "leg"), "single-arm-db-row": ("r", "arm")}
LIMB = {"leg": {"quadriceps", "hamstring", "calves", "tibialis", "adductors", "gluteal"},
        "arm": {"biceps", "triceps", "forearm", "deltoids"}}
# The app's map draws the trapezius as one shape. Where its parts do different work (same notes): (upper, middle, lower).
TRAPS = {"barbell-shrug": ("primary", "neutral", "neutral"), "face-pull": ("neutral", "secondary", "neutral")}


def role(label, clip, part=0):
    """How strongly a label's muscle works in a clip: "primary", "secondary" or "neutral" ("line", "skin").
    part: which side and which part of the trapezius, RIGHT, LOWER and LOWEST added together."""
    if label["part"] in ("line", "skin", "hair"):
        return label["part"]
    if clip in FREE:
        side, limb = FREE[clip]
        if label["part"] in LIMB[limb] and (side == "r") == bool(part & RIGHT):
            return "neutral"
    if clip in TRAPS and label["part"] == "trapezius":
        return TRAPS[clip][bool(part & LOWER) + bool(part & LOWEST)]
    ex = MAP["exercises"][clip]
    zones = label.get("zones", [])
    if any(z in ex["primary"] for z in zones):
        return "primary"
    if any(z in ex["secondary"] for z in zones):
        return "secondary"
    # Traps and inner thighs have no zone of their own, so no exercise lists them: drawn only where the app's map gives
    # them full weight. As helpers they put more light colour on a squat than its primary muscles had.
    region = {"trapezius": "trapezius", "adductors": "adductor"}.get(label["part"])
    w = ex["map"].get(region, 0) if region else 0
    return "primary" if w >= 1 else "neutral"


def palette(labels, clip, mode, part=0):
    """Label number -> #rrggbb."""
    c = colours(mode)
    return {int(k): mix(c["skin"], c["hair"], v["mix"]) if "mix" in v else c[role(v, clip, part)] for k, v in labels.items()}
