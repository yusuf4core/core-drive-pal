"""Light and dark contact sheets of every exercise's stills, as the app shows them: per row the exercise's name and
status, then the man's positions and the woman's (start, any middle, end), on the app's background.

    python3 tools/library_sheet.py <out dir>

Writes <out dir>/stills-<light|dark>-<n>.png, ten exercises a sheet, in plan order.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import stills_status  # noqa: E402

PNG = os.path.join(ROOT, "out", "stills", "png")
CELL, LABEL, PER = 200, 230, 10
BG = {"light": "#FFFFFF", "dark": "#0A0A0A"}
INK = {"light": "#1C1A1F", "dark": "#F2F2F4"}
MUTED = {"light": "#6B6B72", "dark": "#A0A0A8"}


def font(size):
    for f in ("/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/SFNS.ttf"):
        try:
            return ImageFont.truetype(f, size)
        except Exception:
            pass
    return ImageFont.load_default()


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    rows = stills_status.rows()
    big, small = font(20), font(15)
    for mode in ("light", "dark"):
        for n in range(0, len(rows), PER):
            chunk = rows[n:n + PER]
            im = Image.new("RGB", (LABEL + 6 * CELL, len(chunk) * CELL), BG[mode])
            d = ImageDraw.Draw(im)
            for i, r in enumerate(chunk):
                y = i * CELL
                d.text((12, y + 14), f"{n + i + 1}. {r['name']}", fill=INK[mode], font=big)
                d.text((12, y + 44), r["status"] + (f" ({r['review']})" if r["review"] else ""), fill=MUTED[mode], font=small)
                x = LABEL
                for body in ("male", "female"):
                    for pos in ("start", "middle", "end"):
                        f = os.path.join(PNG, f"{r['clip']}-{body}-{pos}-{mode}.png")
                        if not os.path.exists(f):
                            continue
                        a = Image.open(f).convert("RGBA").resize((CELL, CELL), Image.LANCZOS)
                        im.paste(a, (x, y), a)
                        d.text((x + 6, y + CELL - 20), f"{body[0].upper()} {pos}", fill=MUTED[mode], font=small)
                        x += CELL
                d.line([(0, y + CELL - 1), (im.width, y + CELL - 1)], fill=MUTED[mode], width=1)
            path = os.path.join(out, f"stills-{mode}-{n // PER + 1}.png")
            im.save(path, optimize=True)
            print("SHEET", path)


if __name__ == "__main__":
    main()
