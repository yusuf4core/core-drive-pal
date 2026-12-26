"""Pack rendered stills: the 1024 px master as an indexed PNG (flat colours quantise without visible loss) and a
512 px WebP, both with transparency. Reports sizes against the 40 KB target.

    python3 tools/flat_pack.py <render dir> <out dir>
"""
import glob
import os
import sys

from PIL import Image

TARGET_KB = 40


def pack(src, out_dir):
    name = os.path.splitext(os.path.basename(src))[0]
    im = Image.open(src).convert("RGBA")
    png = os.path.join(out_dir, "png", name + ".png")
    webp = os.path.join(out_dir, "webp", name + ".webp")
    os.makedirs(os.path.dirname(png), exist_ok=True)
    os.makedirs(os.path.dirname(webp), exist_ok=True)
    im.quantize(colors=48, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(png, optimize=True)
    small = im.resize((512, 512), Image.LANCZOS)
    for q in (88, 80, 70, 60):
        small.save(webp, "WEBP", quality=q, method=6, alpha_quality=90)
        if os.path.getsize(webp) <= TARGET_KB * 1024:
            break
    return os.path.getsize(png) / 1024, os.path.getsize(webp) / 1024


if __name__ == "__main__":
    src, out = sys.argv[1], sys.argv[2]
    over = []
    sizes = []
    for f in sorted(glob.glob(os.path.join(src, "*.png"))):
        p, w = pack(f, out)
        sizes.append((p, w))
        if p > TARGET_KB or w > TARGET_KB:
            over.append((os.path.basename(f), round(p, 1), round(w, 1)))
    if sizes:
        print("PACK %d stills: PNG %.1f KB mean, %.1f max; WebP %.1f KB mean, %.1f max; over %d KB: %s" % (
            len(sizes), sum(s[0] for s in sizes) / len(sizes), max(s[0] for s in sizes),
            sum(s[1] for s in sizes) / len(sizes), max(s[1] for s in sizes), TARGET_KB, over))
