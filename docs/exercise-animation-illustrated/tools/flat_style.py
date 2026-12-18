"""The flat-figure style for the exercise stills: colours, outline and highlight. Plain Python, shared by the
renderer (tools/flat_stills.py) and the README."""

# Light mode: a dark figure for light screens. Dark mode: a light figure for dark screens.
STYLE = {
    "light": {"body": "#3A3A3E", "top": "#57575F", "shorts": "#26262A", "shoes": "#5E5E66", "socks": "#3A3A3E",
              "outline": "#141417", "kit": "#A9A9B0", "kit_dark": "#8C8C94", "kit_outline": "#66666E"},
    "dark": {"body": "#D8D8DC", "top": "#BCBCC4", "shorts": "#EFEFF2", "shoes": "#ABABB3", "socks": "#D8D8DC",
             "outline": "#86868E", "kit": "#64646B", "kit_dark": "#55555C", "kit_outline": "#9A9AA2"},
}
HIGHLIGHT = "#5802AE"
HIGHLIGHT_AMOUNT = 0.6   # the highlight colour over the body or clothes
LINE_PX = 2.0            # outline width at 1024 px
SIZE = 1024
WEBP_SIZE = 512
MARGIN = 1.08            # the frame is this much wider than the poses together

# Spec muscle names -> the body's muscle groups (the app's muscle map regions).
MUSCLES = {
    "quadriceps": ["quadriceps"], "quads": ["quadriceps"],
    "glutes": ["gluteal"], "gluteus maximus": ["gluteal"], "gluteal": ["gluteal"],
    "hamstrings": ["hamstring"], "hamstring": ["hamstring"],
    "pectorals": ["chest"], "chest": ["chest"], "pectoralis major": ["chest"], "upper chest": ["chest"],
    "anterior deltoid": ["front-deltoids"], "front deltoids": ["front-deltoids"],
    "lateral deltoid": ["front-deltoids", "back-deltoids"], "deltoids": ["front-deltoids", "back-deltoids"],
    "rear deltoid": ["back-deltoids"], "posterior deltoid": ["back-deltoids"], "rear deltoids": ["back-deltoids"],
    "triceps": ["triceps"], "biceps": ["biceps"], "brachialis": ["biceps"],
    "lats": ["upper-back"], "latissimus dorsi": ["upper-back"], "upper back": ["upper-back"],
    "rhomboids": ["upper-back"], "middle trapezius": ["upper-back"],
    "trapezius": ["trapezius"], "upper trapezius": ["trapezius"], "traps": ["trapezius"],
    "calves": ["calves"], "gastrocnemius": ["calves"], "soleus": ["calves"],
    "abdominals": ["abs"], "abs": ["abs"], "rectus abdominis": ["abs"], "core": ["abs"],
    "obliques": ["obliques"], "hip abductors": ["abductors"], "gluteus medius": ["abductors"],
    "abductors": ["abductors"], "adductors": ["adductor"], "forearms": ["forearm"], "forearm": ["forearm"],
    "brachioradialis": ["forearm"], "erector spinae": ["lower-back"], "lower back": ["lower-back"],
}


def regions(muscles):
    out, unknown = [], []
    for m in muscles:
        r = MUSCLES.get(m.lower().strip())
        if r is None:
            unknown.append(m)
        else:
            out += [x for x in r if x not in out]
    return out, unknown


def rgb(hexstr):
    """sRGB hex to linear RGB."""
    h = hexstr.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def highlighted(hexstr, amount=None):
    """The highlight laid over a colour at HIGHLIGHT_AMOUNT, mixed as the eye sees it (in sRGB, not linear light),
    as sRGB hex."""
    a = HIGHLIGHT_AMOUNT if amount is None else amount
    c = [int(hexstr.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    h = [int(HIGHLIGHT.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    return "#" + "".join("%02X" % round(x * (1 - a) + y * a) for x, y in zip(c, h))
