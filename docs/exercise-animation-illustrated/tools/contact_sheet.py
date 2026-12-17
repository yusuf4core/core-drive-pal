# blender -b --factory-startup -P tools/contact_sheet.py -- <out.png> <cell px> <columns> <light|dark> <frame.png>...
# A contact sheet from transparent frames: every frame cropped to the same box (the union of what is drawn in any of
# them, so the figure keeps its place from cell to cell), on the theme's background. Blender only for its Python,
# which has numpy and OpenImageIO. With `light:each` or `dark:each` every frame is cropped to its own figure instead:
# for sheets of unrelated poses, where each should fill its cell.
import sys

import numpy as np
import OpenImageIO as oiio

BG = {"light": (1.0, 1.0, 1.0), "dark": (0.075, 0.07, 0.085)}


def read(path):
    i = oiio.ImageInput.open(path)
    px = i.read_image(format=oiio.FLOAT)
    i.close()
    return px


def resize(img, size):
    """A square image to size x size: nearest-neighbour to a whole multiple of the size, then a box filter."""
    n = img.shape[0]
    k = max(1, round(n / size))
    idx = (np.arange(size * k) * n / (size * k)).astype(int)
    big = img[idx][:, idx]
    return big.reshape(size, k, size, k, img.shape[2]).mean((1, 3))


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    out, cell, cols, theme, files = a[0], int(a[1]), int(a[2]), a[3], a[4:]
    theme, each = theme.split(":")[0], theme.endswith(":each")
    frames = [read(f) for f in files]

    def box_of(alpha):
        ys, xs = np.nonzero(alpha)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        return int(max(y1 - y0, x1 - x0) * 1.08), (y0 + y1) // 2, (x0 + x1) // 2

    side, cy, cx = box_of(np.max([f[..., 3] for f in frames], axis=0) > 0.02)
    h, w = frames[0].shape[:2]
    rows = -(-len(frames) // cols)
    sheet = np.ones((rows * cell, cols * cell, 3), dtype=np.float32) * np.array(BG[theme], dtype=np.float32)
    for k, f in enumerate(frames):
        if each:
            side, cy, cx = box_of(f[..., 3] > 0.02)
        box = np.zeros((side, side, 4), dtype=np.float32)
        sy0, sx0 = cy - side // 2, cx - side // 2
        ay0, ax0 = max(sy0, 0), max(sx0, 0)
        ay1, ax1 = min(sy0 + side, h), min(sx0 + side, w)
        box[ay0 - sy0:ay1 - sy0, ax0 - sx0:ax1 - sx0] = f[ay0:ay1, ax0:ax1]
        pm = np.concatenate([box[..., :3] * box[..., 3:4], box[..., 3:4]], -1)
        small = resize(pm, cell)
        r, c = divmod(k, cols)
        tile = sheet[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell]
        tile[:] = small[..., :3] + tile * (1 - small[..., 3:4])
    o = oiio.ImageOutput.create(out)
    o.open(out, oiio.ImageSpec(sheet.shape[1], sheet.shape[0], 3, oiio.UINT8))
    o.write_image(np.clip(sheet, 0, 1))
    o.close()
    print("SHEET", out, len(frames), "frames")


main()
