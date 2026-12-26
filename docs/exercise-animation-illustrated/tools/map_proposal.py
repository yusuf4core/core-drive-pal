"""The correction to the female back of the app's muscle map (approved by Yusuf, 26 December 2026; in the app on PR 74).

    ./py tools/map_proposal.py            writes tools/map-proposal.json (the before-and-after picture was
                                          made when tools/muscle-map.json still had the package's own shapes)

In react-native-body-highlighter the two back drawings disagree. On the man the lats lie down the sides, with the lower
trapezius and the lower back between them. On the woman the lats run in to the spine, and the trapezius and lower back
are cut short to make room, so the same exercise colours far more of her back than of his. Anatomically the man's is
right: the lat's muscle is at the side, and the middle of the lower back is the trapezius's lower tip, then the
erectors under a broad sheet of tendon.

Six shapes change (trapezius, lat, lower back, left and right). Their outer edges stay where the package drew them.
The app draws them through patches/react-native-body-highlighter@3.2.0.patch, and tools/muscle-map.json has them too.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import toolenv  # noqa: E402
toolenv.require()
from PIL import Image, ImageDraw, ImageFont  # noqa: E402
import svg_shapes  # noqa: E402

VIEW, CENTRE = "female-back", 1142.6
RIGHT = {
    ("trapezius", 0): "m 1207.43,323.66 c -6.47,16.09 -12.05,33.31 -20.26,48.12 C 1174,397 1160,424 1151.5,444.5 "
                      "q -2.2,3.5 -3.1,-0.9 C 1147.0,410 1147.3,370 1148.2,307.2 c 0.05,-2.69 0.7,-4.25 2.8,-6.09 q 6.04,-5.32 "
                      "13.64,-8.64 c 21.78,-9.51 47.77,-13.62 71.23,-12.54 4.41,0.2 9.17,0.92 13.49,2.46 q 1.76,0.62 -0.05,1.06 "
                      "c -2.97,0.73 -5.89,1.25 -8.8,2.31 -17.14,6.22 -26.43,21.36 -33.07,37.88 z",
    ("upper-back", 1): "m 1238.86,382.59 c -6.36,21.96 -12.97,44.37 -18.07,65.96 q -10.8,45.75 -14.79,91.85 C 1192,512 1176,478 "
                       "1161.5,447 q -2,-5 0.8,-9.5 C 1174,418 1186,396 1200.49,379.14 q 0.64,-0.67 1.43,-0.19 9.01,5.38 "
                       "20.51,4.24 7.75,-0.76 15.78,-1.39 z",
    ("lower-back", 0): "m 1199.62,562.36 c -10.91,16.62 -23.7,30.13 -37.46,44.84 q -3.74,4 -7.34,8.9 -0.68,0.93 -0.82,-0.22 "
                       "C 1151,590 1150.6,520 1151.3,463 q 0.6,-5.5 3.2,-1 C 1167,488 1184,522 1202.9,555.5 q 0.5,1 -3.28,6.86 z",
}


def closed(points):
    return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in points) + " Z"


def changes():
    out = []
    for (part, i), d in RIGHT.items():
        p = svg_shapes.polygons(d)[0]
        out.append({"view": VIEW, "part": part, "side": "right", "index": i, "d": closed(p)})
        out.append({"view": VIEW, "part": part, "side": "left", "index": i, "d": closed([(2 * CENTRE - x, y) for x, y in p])})
    return out


def apply(shapes, prop=None):
    """The map's shapes with the proposal's in place of the ones they change."""
    prop = prop if prop is not None else json.load(open(os.path.join(HERE, "map-proposal.json")))["changes"]
    new = {v: [{**s, "d": list(s["d"])} for s in l] for v, l in shapes.items()}
    for c in prop:
        s = next(s for s in new[c["view"]] if s["part"] == c["part"] and s["side"] == c["side"])
        s["d"][c["index"]] = c["d"]
    return new


def picture(sets, path):
    """Back views side by side, lats and lower back coloured."""
    k, w, h = 1.5, 520, 640
    im = Image.new("RGB", (w * len(sets), h + 40), "#ffffff")
    d = ImageDraw.Draw(im)
    font = ImageFont.load_default(20)
    col = {"trapezius": "#8FB4E8", "lower-back": "#8CC8A0"}
    for j, (title, shapes, c) in enumerate(sets):
        for s in shapes:
            for q in s["d"]:
                for p in svg_shapes.polygons(q):
                    ys = [y for _, y in p]
                    f = "#5802ae" if s["part"] == "upper-back" and max(ys) - min(ys) > 130 else col.get(s["part"], "#DEDEE2")
                    pts = [((x - c) * k + w / 2 + j * w, (y - 255) * k + 40) for x, y in p]
                    if all(j * w < x < (j + 1) * w and y > 40 for x, y in pts):
                        d.polygon(pts, fill=f)
        d.text((j * w + 16, 8), title, fill="#333338", font=font)
    im.save(path, optimize=True)


def main():
    M = json.load(open(os.path.join(HERE, "muscle-map.json")))
    ch = changes()
    json.dump({"status": "proposed, not in the app", "map_sha": M["sha"], "changes": ch},
              open(os.path.join(HERE, "map-proposal.json"), "w"), indent=1)
    out = os.path.join(os.path.dirname(HERE), "coach-review", "muscle-map")
    os.makedirs(out, exist_ok=True)
    picture([("Man, in the app", M["shapes"]["male-back"], 1085), ("Woman, in the app", M["shapes"][VIEW], CENTRE),
             ("Woman, proposed", apply(M["shapes"], ch)[VIEW], CENTRE)], os.path.join(out, "lats-proposal.png"))


if __name__ == "__main__":
    main()
