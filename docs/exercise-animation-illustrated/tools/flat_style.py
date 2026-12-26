"""The flat-figure style for the exercise stills: colours, outline and highlight. Plain Python, shared by the
renderer (tools/flat_stills.py) and the README."""

# Light mode: a dark figure for light screens. Dark mode: a light figure for dark screens.
# The shorts are the darkest garment in both (Yusuf, December 2026: not near-white in dark mode).
STYLE = {
    "light": {"body": "#3A3A3E", "top": "#57575F", "shorts": "#26262A", "shoes": "#5E5E66", "socks": "#3A3A3E",
              "outline": "#141417", "kit": "#A9A9B0", "kit_dark": "#8C8C94", "kit_outline": "#66666E"},
    "dark": {"body": "#D8D8DC", "top": "#BCBCC4", "shorts": "#9C9CA4", "shoes": "#ABABB3", "socks": "#D8D8DC",
             "outline": "#86868E", "kit": "#64646B", "kit_dark": "#55555C", "kit_outline": "#9A9AA2"},
}
HIGHLIGHT = "#5802AE"
HIGHLIGHT_AMOUNT = 0.6   # the highlight colour over the body or clothes
LINE_PX = 2.0            # outline width at 1024 px
SIZE = 1024
WEBP_SIZE = 512
MARGIN = 1.08            # the frame is this much wider than the poses together
FIGURE_SPAN = 1.16       # at least this many body heights across, so the figure is about the same size in every still
FOCUS_SPAN = 0.62        # the same, framing the upper body for a small movement
HELD_M = 0.30            # equipment this close to a hand is framed (what the hands hold); the rest may be cropped
HOLD_M = 0.08            # a hand this close to equipment is holding the load (the visibility check)
HAIR_VOXEL_M = 0.02     # the hair remeshed this fine, then smoothed: one clean shape, no strands
HAIR_SMOOTH_ITERS = 16
HAIR_MIN_ISLAND = 400     # loose hair pieces smaller than this (vertices) are dropped
LONG_HAIR_M = 0.30        # hair taller than this (a ponytail) is remeshed coarser into one shape
SHORT_HAIR_VOXEL_M = 0.005
GARMENT_SMOOTH_ITERS = 6
GARMENT_OFFSET_M = {"shorts": 0.003, "top": 0.006}   # the top over the shorts, both just off the skin
VIS_SIZE = 256           # the visibility pass's render size
VIS_MAX_COVER = 0.15     # equipment may cover at most this much of the figure
ARROW = HIGHLIGHT       # the direction arrow for a small movement, brand purple
ARROW_LEN, ARROW_W, ARROW_HEAD, ARROW_GAP = 0.11, 0.008, 0.028, 0.03   # of the image's width
SMALL_CHANGE = 0.12      # start and end outlines differ by less than this (of the figure): a small movement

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


def rgb_255(h):
    """#RRGGBB as 0 to 255 (for drawing on the stills)."""
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
