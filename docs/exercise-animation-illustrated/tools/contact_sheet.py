"""Contact sheets for the stills: each exercise's start and end (and middle), male then female, light mode, with a
side-view stick figure from the measured joints beside each still and the measured angles under it.

    python3 tools/contact_sheet.py <out.png> <stills png dir> <title> <exercise> [<exercise> ...]
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pose_frames  # noqa: E402
import pose_metrics  # noqa: E402
import pose_checks  # noqa: E402

NEUTRAL = {b: pose_checks.neutral(b) for b in ("male", "female")}

IMG, STICK, GAP, ROW_HEAD, PAD = 300, 190, 10, 44, 24
INK, MUTED, NEAR, FAR, PURPLE = "#1C1A1F", "#6B6B72", "#1C1A1F", "#A0A0A8", "#5802AE"


def font(n, bold=False):
    return ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial%s.ttf" % (" Bold" if bold else ""), n)


def stick(clip, f, w, h, checks):
    """The body seen from its left side (facing right), near limbs dark, far limbs pale; angles under it."""
    im = Image.new("RGB", (w, h), "#F6F6F8")
    d = ImageDraw.Draw(im)
    j = dict(clip.frames[f]["joints"])
    m = clip.metrics(f)
    # Clips built by the pilot's own builder have no heel, head or neck joints: the ankle, the chin and the spine.
    for s in "lr":
        j.setdefault(f"heel_{s}", j[f"ankle_{s}"])
    j.setdefault("neck", j.get("sp_neck_01") or [(a + b) / 2 for a, b in zip(j["shoulder_l"], j["shoulder_r"])])
    j.setdefault("head", clip.frames[f].get("chin") or j["neck"])
    names = ["ankle", "knee", "hip", "shoulder", "elbow", "wrist", "heel", "toe"]
    pts = [j[f"{n}_{s}"] for n in names for s in "lr"] + [j["head"], j["neck"]]
    ys, zs = [-p[1] for p in pts], [p[2] for p in pts]
    span = max(max(ys) - min(ys), max(zs) - min(zs), 0.5)
    sc = (h - 78) / span if (max(zs) - min(zs)) >= (max(ys) - min(ys)) else (w - 20) / span
    sc = min(sc, (w - 20) / max(max(ys) - min(ys), 0.3), (h - 78) / max(max(zs) - min(zs), 0.3))
    cy, cz = (max(ys) + min(ys)) / 2, (max(zs) + min(zs)) / 2

    def P(p):
        return (w / 2 + (-p[1] - cy) * sc, (h - 70) / 2 + 4 - (p[2] - cz) * sc)

    for s, col, wd in (("r", FAR, 3), ("l", NEAR, 4)):
        chain = [j[f"toe_{s}"], j[f"heel_{s}"], j[f"ankle_{s}"], j[f"knee_{s}"], j[f"hip_{s}"]]
        d.line([P(p) for p in chain], fill=col, width=wd)
        d.line([P(j[f"toe_{s}"]), P(j[f"ankle_{s}"])], fill=col, width=wd)
        d.line([P(j[f"shoulder_{s}"]), P(j[f"elbow_{s}"]), P(j[f"wrist_{s}"])], fill=col, width=wd)
    hip = [(a + b) / 2 for a, b in zip(j["hip_l"], j["hip_r"])]
    sh = [(a + b) / 2 for a, b in zip(j["shoulder_l"], j["shoulder_r"])]
    d.line([P(hip), P(sh), P(j["neck"]), P(j["head"])], fill=NEAR, width=5)
    hx, hy = P(j["head"])
    d.ellipse([hx - 7, hy - 7, hx + 7, hy + 7], outline=NEAR, width=3)
    if "bar" in clip.frames[f] and abs(clip.frames[f].get("bar_fwd_cm", 0)) < 100:
        bx, by = P(clip.frames[f]["bar"])
        d.ellipse([bx - 5, by - 5, bx + 5, by + 5], fill=PURPLE)
    bad = {r[0].split(" (")[0].split(":")[0] for r in checks if not r[1]}
    rows = [(f"hip {m['hip_l']:.0f}/{m['hip_r']:.0f}", "Hip"), (f"knee {m['knee_l']:.0f}/{m['knee_r']:.0f}", "Knee"),
            (f"trunk {m['trunk']:.0f}", "Trunk from vertical"), (f"elbow {m['elbow_l']:.0f}/{m['elbow_r']:.0f}", "Elbow")]
    if "lumbar" in m:
        ref = NEUTRAL[clip.body]
        rows.append((f"spine {m['lumbar'] - ref[0]:+.0f}/{m['thoracic'] - ref[1]:+.0f}", "Neutral spine"))
    y = h - 72
    for i, (txt, rule) in enumerate(rows):
        col = "#C0001A" if rule in bad else INK
        d.text((5 + (i % 2) * 92, y + (i // 2) * 22), txt, fill=col, font=font(14))
    return im


def sheet(out, stills, title, exercises):
    pc_path = os.path.join(pose_frames.ROOT, "out", "pose-checks.json")
    pc = json.load(open(pc_path)) if os.path.exists(pc_path) else {}
    rows = []
    for ex in exercises:
        c0 = pose_metrics.Clip(ex, "male")
        fr = pose_frames.frames_for(ex, c0.meta)
        rows.append((ex, fr))
    ncol = max(len(fr) for _, fr in rows) * 2
    tile = IMG + STICK + GAP
    W = PAD * 2 + ncol * tile + GAP * 2
    H = PAD * 2 + 60 + len(rows) * (ROW_HEAD + IMG + GAP * 2)
    im = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(im)
    d.text((PAD, PAD), title, fill=INK, font=font(30, True))
    d.text((PAD, PAD + 38), "Light mode. Stick figure: the measured joints seen from the left side, near limbs dark. "
           "Angles are inside angles (180 straight), left/right; red marks a failed check.", fill=MUTED, font=font(17))
    y = PAD + 70
    for ex, fr in rows:
        rules = pose_frames.spec_rules(ex) or {}
        cam = rules.get("camera", {})
        status = []
        for body in ("male", "female"):
            e = pc.get(f"{ex}.{body}")
            status.append(f"{body} " + ("pass" if e and e["pass"] else "no rules" if e and not e["has_rules"]
                                        else f"{len(e['fails'])} failing" if e else "unchecked"))
        d.text((PAD, y + 10), ex, fill=INK, font=font(22, True))
        d.text((PAD + 20 + d.textlength(ex, font=font(22, True)), y + 14),
               f"camera: {cam.get('view', '?')}   checks: {', '.join(status)}", fill=MUTED, font=font(17))
        x = PAD
        for body in ("male", "female"):
            c = pose_metrics.Clip(ex, body)
            e = pc.get(f"{ex}.{body}", {})
            for pos, f in fr.items():
                p = os.path.join(stills, f"{ex}-{body}-{pos}-light.png")
                tile_im = Image.new("RGB", (IMG, IMG), "white")
                if os.path.exists(p):
                    s = Image.open(p).convert("RGBA").resize((IMG, IMG), Image.LANCZOS)
                    tile_im.paste(s, (0, 0), s)
                im.paste(tile_im, (x, y + ROW_HEAD))
                d.rectangle([x, y + ROW_HEAD, x + IMG - 1, y + ROW_HEAD + IMG - 1], outline="#E2E2E6")
                d.text((x + 6, y + ROW_HEAD + 4), f"{body} {pos}", fill=MUTED, font=font(15))
                checks = e.get("positions", {}).get(pos, {}).get("rules", [])
                im.paste(stick(c, f, STICK, IMG, checks), (x + IMG, y + ROW_HEAD))
                x += tile
            x += GAP * 2
        y += ROW_HEAD + IMG + GAP * 2
    im.save(out)
    return im.size


if __name__ == "__main__":
    print("SHEET", sys.argv[1], sheet(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]))
