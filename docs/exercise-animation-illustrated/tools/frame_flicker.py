# blender -b --factory-startup -P tools/frame_flicker.py -- <out.json> <frames dir> [<frames dir> ...]
# Looks for pops in rendered frames, which the bone checks cannot see: a hand or a strand of hair that jumps, an
# outline that flickers, a patch of colour that changes from one frame to the next.
# For each pair of frames in a row (the last pairs with the first: the clip loops) it measures
#   shape:  the part of the picture that is drawn in one frame and not the other, as a share of the figure
#   colour: the mean change in colour where both frames are drawn
# A smooth clip changes by about the same amount from each frame to the next. A frame is reported when its change is
# more than SPIKE times the usual change around it (the median of the three pairs before and after) and above a
# floor, so slow and fast parts of a lift both pass. Tested by putting a wrong frame into a clip: it is reported.
# Blender only for its Python, which has numpy and OpenImageIO.
import json
import os
import sys

import numpy as np
import OpenImageIO as oiio

SPIKE = 2.5
FLOOR = {"shape": 0.012, "colour": 0.010}
STEP = 2  # every second pixel each way: fast, and fine for 1024 px frames


def read(path):
    i = oiio.ImageInput.open(path)
    px = i.read_image(format=oiio.FLOAT)
    i.close()
    return px[::STEP, ::STEP]


def measure(folder):
    files = sorted(f for f in os.listdir(folder) if f.endswith(".png"))
    frames = [read(os.path.join(folder, f)) for f in files]
    n = len(frames)
    shape, colour = [], []
    for k in range(n):
        a, b = frames[k], frames[(k + 1) % n]
        ma, mb = a[..., 3] > 0.5, b[..., 3] > 0.5
        both = ma & mb
        area = max(1, int(ma.sum() + mb.sum()) // 2)
        shape.append(float((ma ^ mb).sum()) / area)
        colour.append(float(np.abs(a[..., :3] - b[..., :3])[both].mean()) if both.any() else 0.0)
    spikes = []
    for name, series in (("shape", shape), ("colour", colour)):
        for k in range(n):
            # One bad frame makes two large changes in a row (into it and out of it), so compare with the middle
            # value of the three pairs on each side, not with the nearest neighbours.
            around = float(np.median([series[(k + d) % n] for d in (-3, -2, -1, 1, 2, 3)]))
            if series[k] > FLOOR[name] and series[k] > SPIKE * around:
                spikes.append({"kind": name, "frame": k, "value": round(series[k], 4), "neighbours": round(around, 4)})
    return {"frames": n, "shape_max": round(max(shape), 4), "colour_max": round(max(colour), 4), "spikes": spikes}


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    out, folders = a[0], a[1:]
    result = {}
    for folder in folders:
        clip = os.path.basename(os.path.dirname(folder.rstrip("/"))) + "-" + os.path.basename(folder.rstrip("/"))
        result[clip] = measure(folder)
        r = result[clip]
        print("FLICKER", clip, "frames", r["frames"], "shape max", r["shape_max"], "colour max", r["colour_max"],
              "spikes", [(s["kind"], s["frame"], s["value"]) for s in r["spikes"]] or "none")
    with open(out, "w") as f:
        json.dump(result, f, indent=1)


main()
