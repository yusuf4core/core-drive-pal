"""Colours of the muscle-map figures. The muscle colours are not written here: they are the app's own
(packages/core/src/muscle-colours.ts, through tools/muscle-map.json). Plain Python."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
MAP = json.load(open(os.path.join(HERE, "muscle-map.json")))
# The map's rule: the strongest level stands furthest from the card. Primary is its third level (the strong purple),
# secondary its first (the light one); a muscle the exercise does not work is the map's "empty".
PRIMARY, SECONDARY = 2, 0
# What the map has no colour for: the lines between muscles, the outline, plain skin, hair, shoes and equipment.
OWN = {
    "light": {"line": "#9A9AA4", "skin": "#D3D3D8", "hair": "#6C6C74", "shoes": "#8B8B93", "outline": "#7A7A83",
              "kit": "#55555D", "kit_dark": "#3A3A41", "kit_outline": "#26262B", "mat": "#DEDEE5", "sole": "#D9D9DF", "kit_face": "#4A4A52"},
    "dark": {"line": "#5E5E67", "skin": "#4A4A50", "hair": "#8E8E97", "shoes": "#77777F", "outline": "#8D8D96",
             "kit": "#A6A6AE", "kit_dark": "#7C7C85", "kit_outline": "#D0D0D6", "mat": "#27272C", "sole": "#C4C4CC", "kit_face": "#8F8F98"},
}


def colours(mode):
    s = MAP["shades"][mode]
    return {**OWN[mode], "neutral": s["empty"], "primary": s["levels"][PRIMARY], "secondary": s["levels"][SECONDARY]}


def role(label, clip):
    """How strongly a label's muscle works in a clip: "primary", "secondary" or "neutral" ("line", "skin")."""
    if label["part"] in ("line", "skin"):
        return label["part"]
    ex = MAP["exercises"][clip]
    zones = label.get("zones", [])
    if any(z in ex["primary"] for z in zones):
        return "primary"
    if any(z in ex["secondary"] for z in zones):
        return "secondary"
    # Traps and inner thighs have no zone of their own: the app's map weighs them by exercise.
    region = {"trapezius": "trapezius", "adductors": "adductor"}.get(label["part"])
    w = ex["map"].get(region, 0) if region else 0
    return "primary" if w >= 1 else "secondary" if w > 0 else "neutral"


def palette(labels, clip, mode):
    """Label number -> #rrggbb."""
    c = colours(mode)
    return {int(k): c[role(v, clip)] for k, v in labels.items()}
