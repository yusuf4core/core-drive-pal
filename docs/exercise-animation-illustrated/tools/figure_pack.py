"""Put a finished batch of figures where Yusuf's reviewers can open it.

    CLIP_SET=figure ./py tools/figure_pack.py <batch> [--draft <folder>]

Batches: tools/figure_batches.py. Writes to coach-review/<folder>: every WebP, a sheet per exercise (light on top, dark
below; man start, man end, woman start, woman end), all exercises on one light and one dark sheet, and the batch's own
part of each check report. --draft writes only the two overview sheets, to the folder given.
"""
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import toolenv  # noqa: E402
toolenv.require()
from PIL import Image, ImageChops, ImageDraw, ImageFont  # noqa: E402
import clip_set  # noqa: E402
from figure_batches import BATCHES, folder  # noqa: E402

ROOT = os.path.dirname(HERE)
BG = {"light": "#ffffff", "dark": "#151515"}


def still(ex, b, p, mode, size, bg):
    im = Image.open(os.path.join(clip_set.root(), "out", "stills", "png", f"{ex}-{b}-{p}-{mode}.png")).convert("RGBA")
    im = im.resize((size, size), Image.LANCZOS)
    t = Image.new("RGBA", im.size, bg)
    t.alpha_composite(im)
    return t.convert("RGB")


def shots(ex):
    """An exercise with a middle picture (the thruster's squat) shows all three."""
    mid = os.path.exists(os.path.join(clip_set.root(), "out", "stills", "png", f"{ex}-male-middle-light.png"))
    return [(b, p) for b in ("male", "female") for p in (("start", "middle", "end") if mid else ("start", "end"))]


def strip(ex, mode, k):
    """Every picture of an exercise side by side, 4k wide: three a body are cut narrower where the figure fits."""
    row, S = Image.new("RGB", (4 * k, k), BG[mode]), shots(ex)
    w = 4 * k // len(S)
    ims, cut = [still(ex, b, p, mode, k, BG[mode]) for b, p in S], (k - w) // 2
    # A lying figure or one with its arms out would lose its ends: those are drawn smaller and whole instead.
    blank = lambda im: ImageChops.difference(im, Image.new("RGB", im.size, BG[mode])).point(lambda v: 255 if v > 8 else 0).getbbox() is None
    fits = not cut or all(blank(im.crop((0, 0, cut, k))) and blank(im.crop((k - cut, 0, k, k))) for im in ims)
    for j, im in enumerate(ims):
        row.paste(im.crop((cut, 0, cut + w, k)) if fits else im.resize((w, w), Image.LANCZOS), (j * w, 0 if fits else (k - w) // 2))
    return row


def overview(batch, mode, path):
    exs, k, head = BATCHES[batch], 300, 26
    cols = 2 if len(exs) > 6 else 1
    rows = -(-len(exs) // cols)
    o = Image.new("RGB", (cols * 4 * k, rows * (k + head)), BG[mode])
    d, f = ImageDraw.Draw(o), ImageFont.load_default(18)
    for i, ex in enumerate(exs):
        x0, y0 = (i % cols) * 4 * k, (i // cols) * (k + head)
        d.text((x0 + 8, y0 + 3), ex, fill="#55555D" if mode == "light" else "#B8B8C0", font=f)
        o.paste(strip(ex, mode, k), (x0, y0 + head))
    o.save(path, optimize=True)


def part(src, dst, exs):
    """The report's heading, and only this batch's clips: sections (## clip) or table rows."""
    s = open(src).read()
    bits = re.split(r"(?m)^(?=## )", s)
    if len(bits) > 1:
        own = [b for b in bits[1:] if re.match(r"## `?([\w-]+)\.", b) and re.match(r"## `?([\w-]+)\.", b).group(1) in exs]
        head = re.sub(r"(?m)^\*\*\d+ of \d+ .*$", f"This batch only: {len(own)} clips (each exercise, man and woman).", bits[0])
        s = head + "".join(own)
    else:
        s = "\n".join(l for l in s.split("\n") if not re.match(r"\| [\w-]+ (fe)?male ", l) or l[2:].split(" ")[0] in exs)
        s = re.sub(r"(?m)^\d+ of \d+ pass\.$", "This batch only.", s)
    open(dst, "w").write(s)


def main():
    batch = sys.argv[1]
    exs = BATCHES[batch]
    if "--draft" in sys.argv:
        d = sys.argv[sys.argv.index("--draft") + 1]
        for m in BG:
            os.makedirs(d, exist_ok=True)
            overview(batch, m, os.path.join(d, f"all-{m}.png"))
        return
    out = os.path.join(ROOT, "coach-review", folder(batch))
    os.makedirs(out, exist_ok=True)
    name = "all-six" if batch == "pilot" else "all"
    for m in BG:
        overview(batch, m, os.path.join(out, f"{name}-{m}.png"))
    R = clip_set.root()
    for ex in exs:
        o = Image.new("RGB", (2400, 1200), "white")
        for r, m in enumerate(BG):
            o.paste(strip(ex, m, 600), (0, r * 600))
            for b, p in shots(ex):
                shutil.copy(os.path.join(R, "out", "stills", "webp", f"{ex}-{b}-{p}-{m}.webp"), out)
        o.save(os.path.join(out, f"{ex}-sheet.png"), optimize=True)
    for src in ("CHECKS.md", "POSE_CHECKS.md", "CONTACT_CHECKS.md", "FIGURE_CHECKS.md", "VIEW_CHECKS.md", "out/BALANCE_CHECKS.md"):
        part(os.path.join(R, src), os.path.join(out, os.path.basename(src)), exs)
    print("PACKED", batch, len(exs), "exercises to", os.path.relpath(out, ROOT))


if __name__ == "__main__":
    main()
