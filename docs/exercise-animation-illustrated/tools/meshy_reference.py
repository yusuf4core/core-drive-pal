# Crops the panels the Meshy fitting needs out of the 4K reference sheets, each with a silhouette mask.
#
#   blender -b --factory-startup -P tools/meshy_reference.py
#
# Reads reference/<body>_character_reference_4K.png and writes reference/panels/<body>/<panel>.png (the crop) and
# <panel>.mask.png (white figure on black). The boxes below are rough, in the 4096 x 2731 sheet; each crop is then
# trimmed to the figure. The mask is everything that the page's white cannot reach from the box's edge, so white
# shoes and socks inside their outlines count as figure.
import os
import sys

import numpy as np
import OpenImageIO as oiio

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
K = 4096 / 2000  # the boxes were read off a 2000 px wide copy

# name: (x0, y0, x1, y1) at 2000 px. Side views face left on both sheets.
BOXES = {
    "female": {
        "rest-front": (345, 47, 508, 492), "rest-side": (700, 45, 815, 492), "rest-back": (1160, 47, 1325, 492),
        "tpose-front": (25, 578, 348, 908), "tpose-side": (630, 578, 708, 908), "tpose-back": (942, 578, 1167, 908),
        "up-front": (1232, 572, 1352, 908), "up-side": (1556, 572, 1634, 908), "up-back": (1842, 572, 1940, 908),
        "hands": (415, 1005, 755, 1280),
    },
    "male": {
        "rest-front": (215, 2, 400, 482), "rest-side": (625, 2, 730, 482), "rest-back": (1120, 2, 1305, 482),
        "tpose-front": (20, 585, 308, 892), "tpose-side": (555, 585, 625, 892), "tpose-back": (835, 585, 1112, 892),
        "up-front": (1180, 565, 1295, 908), "up-side": (1520, 565, 1590, 908), "up-back": (1830, 565, 1940, 908),
        "hands": (420, 995, 785, 1290),
    },
}
WHITE = 232  # a pixel this light or lighter in every channel is page


def load(path):
    i = oiio.ImageInput.open(path)
    px = i.read_image(format=oiio.UINT8)
    i.close()
    return px[..., :3]


def save(path, px):
    o = oiio.ImageOutput.create(path)
    if px.ndim == 2:
        px = px[..., None]
    o.open(path, oiio.ImageSpec(px.shape[1], px.shape[0], px.shape[2], oiio.UINT8))
    o.write_image(np.ascontiguousarray(px))
    o.close()


def figure_mask(px):
    """True where the page's white, spreading in from the edges, does not reach."""
    white = px.min(2) >= WHITE
    reach = np.zeros_like(white)
    reach[0], reach[-1], reach[:, 0], reach[:, -1] = white[0], white[-1], white[:, 0], white[:, -1]
    while True:
        grow = reach.copy()
        grow[1:] |= reach[:-1]
        grow[:-1] |= reach[1:]
        grow[:, 1:] |= reach[:, :-1]
        grow[:, :-1] |= reach[:, 1:]
        # Sweep along rows and columns in one go: a white run touched anywhere is reached to its ends.
        grow &= white
        if (grow == reach).all():
            break
        reach = grow
    return ~reach


def despeckle(mask, keep=0.004):
    """Drop specks (text, panel rules): keep 4-connected parts with at least `keep` of the figure's pixels."""
    h, w = mask.shape
    label = np.zeros((h, w), dtype=np.int32)
    n = 0
    sizes = [0]
    for y, x in zip(*np.nonzero(mask)):
        if label[y, x]:
            continue
        n += 1
        stack = [(y, x)]
        label[y, x] = n
        size = 0
        while stack:
            cy, cx = stack.pop()
            size += 1
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not label[ny, nx]:
                    label[ny, nx] = n
                    stack.append((ny, nx))
        sizes.append(size)
    sizes = np.array(sizes)
    good = sizes >= keep * mask.sum()
    return good[label] & mask


def main():
    for body, boxes in BOXES.items():
        sheet = load(os.path.join(ROOT, "reference", f"{body}_character_reference_4K.png"))
        out = os.path.join(ROOT, "reference", "panels", body)
        os.makedirs(out, exist_ok=True)
        for name, (x0, y0, x1, y1) in boxes.items():
            crop = sheet[int(y0 * K):int(y1 * K), int(x0 * K):int(x1 * K)]
            mask = figure_mask(crop)
            if name != "hands":
                mask = despeckle(mask)
                ys, xs = np.nonzero(mask)
                crop = crop[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
                mask = mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            save(os.path.join(out, f"{name}.png"), np.ascontiguousarray(crop))
            save(os.path.join(out, f"{name}.mask.png"), (mask * 255).astype(np.uint8))
            print("PANEL", body, name, crop.shape[1], "x", crop.shape[0], "figure %.0f%%" % (100 * mask.mean()))


main()
