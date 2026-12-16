# blender -b --factory-startup -P tools/composite.py -- <render_dir> <out_dir>
# Lays the ink lines over the fills, on transparency, twice: dark ink for light mode, light ink for dark mode.
#   <out_dir>/light/####.png and <out_dir>/dark/####.png, 8-bit RGBA, straight alpha.
import os
import sys

import numpy as np
import OpenImageIO as oiio

INK = {"light": "#1C1A1F", "dark": "#EEEBF2"}  # light mode gets dark lines; dark mode light lines


def read(path):
    i = oiio.ImageInput.open(path)
    px = i.read_image(format=oiio.FLOAT)
    i.close()
    return px


def write(path, px):
    h, w, _ = px.shape
    o = oiio.ImageOutput.create(path)
    o.open(path, oiio.ImageSpec(w, h, 4, oiio.UINT8))
    o.write_image(np.clip(px, 0, 1))
    o.close()


def rgb(hexstr):
    h = hexstr.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    src, dst = args
    names = sorted(f for f in os.listdir(os.path.join(src, "fill")) if f.endswith(".png"))
    for theme in INK:
        os.makedirs(os.path.join(dst, theme), exist_ok=True)
    for n in names:
        fill = read(os.path.join(src, "fill", n))
        la = read(os.path.join(src, "lines", n))[..., 3:4]
        fa = fill[..., 3:4]
        a = la + fa * (1 - la)
        for theme, ink in INK.items():
            c = rgb(ink)
            col = (c * la + fill[..., :3] * fa * (1 - la)) / np.maximum(a, 1e-6)
            write(os.path.join(dst, theme, n), np.concatenate([col, a], axis=-1))
    print("COMPOSITED", len(names), "frames to", dst)


main()
