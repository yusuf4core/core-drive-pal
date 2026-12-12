// The Perspective card's artwork, from the retired web demo's share screen, on a 320 x 150 canvas. One drawing per comparison
// object: the Record makes a missing one a type error, so a card can never show a bus beside elephant text.
import type { ComparisonObject } from "@4core/core/share";
import type { Node } from "./scene";

export type ArtColours = { main: string; shade: string; cut: string; dark: string };

const rect = (x: number, y: number, w: number, h: number, r: number, fill: string): Node => ({ kind: "rect", x, y, w, h, r, fill });
const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string): Node => ({ kind: "ellipse", cx, cy, rx, ry, fill });
const path = (d: string, fill: string): Node => ({ kind: "path", d, fill });
const line = (d: string, stroke: string, strokeWidth: number): Node => ({ kind: "path", d, stroke, strokeWidth, round: true });
const wheel = (cx: number, cy: number, r: number, k: ArtColours): Node[] => [ellipse(cx, cy, r, r, k.dark), ellipse(cx, cy, r * 0.42, r * 0.42, k.cut)];

const ART: Record<ComparisonObject, (k: ArtColours) => Node[]> = {
  "football-pitch": (k) => [
    { kind: "rect", x: 20, y: 8, w: 280, h: 134, r: 6, stroke: k.main, strokeWidth: 4 },
    line("M160 8V142", k.main, 3),
    { kind: "ellipse", cx: 160, cy: 75, rx: 24, ry: 24, stroke: k.main, strokeWidth: 3 },
    ellipse(160, 75, 3, 3, k.main),
    { kind: "rect", x: 20, y: 40, w: 42, h: 70, stroke: k.main, strokeWidth: 3 },
    { kind: "rect", x: 258, y: 40, w: 42, h: 70, stroke: k.main, strokeWidth: 3 },
    { kind: "rect", x: 20, y: 57, w: 18, h: 36, stroke: k.main, strokeWidth: 3 },
    { kind: "rect", x: 282, y: 57, w: 18, h: 36, stroke: k.main, strokeWidth: 3 },
  ],
  "double-decker-bus": (k) => [
    rect(32, 6, 256, 122, 18, k.main),
    ...[48, 100, 152, 204].map((x) => rect(x, 20, 44, 30, 5, k.cut)),
    rect(256, 20, 20, 30, 5, k.cut),
    rect(32, 58, 256, 6, 0, k.shade),
    ...[48, 100].map((x) => rect(x, 74, 44, 28, 5, k.cut)),
    rect(156, 72, 32, 52, 5, k.cut),
    rect(171, 72, 3, 52, 0, k.main),
    rect(200, 74, 76, 28, 5, k.cut),
    ...wheel(88, 128, 18, k),
    ...wheel(236, 128, 18, k),
  ],
  motorbike: (k) => [
    { kind: "ellipse", cx: 76, cy: 104, rx: 32, ry: 32, stroke: k.dark, strokeWidth: 11 },
    { kind: "ellipse", cx: 246, cy: 104, rx: 32, ry: 32, stroke: k.dark, strokeWidth: 11 },
    ellipse(76, 104, 7, 7, k.main),
    ellipse(246, 104, 7, 7, k.main),
    line("M246 104L210 34", k.main, 8),
    line("M76 104L134 96L150 68", k.main, 9),
    path("M58 58C84 46 104 52 126 60H204L212 50C192 34 156 36 144 52L126 52C104 44 80 42 58 48Z", k.main),
    path("M138 62H202L218 84L188 110H140L122 84Z", k.shade),
    ellipse(162, 90, 15, 15, k.dark),
    line("M196 24L212 34L222 28", k.main, 7),
    path("M212 36C228 34 236 44 234 56L214 52Z", k.main),
    line("M88 118H150L172 108", k.dark, 8),
  ],
  "grand-piano": (k) => [
    path("M96 62L258 4C272 20 280 42 278 62Z", k.shade),
    line("M214 62L232 26", k.main, 4),
    path("M40 62H262C288 62 298 74 294 90C290 102 274 104 262 104H40Z", k.main),
    rect(30, 70, 54, 20, 4, k.cut),
    ...[36, 45, 54, 63, 72].map((x) => rect(x, 70, 4, 11, 0, k.dark)),
    rect(30, 88, 58, 10, 4, k.main),
    rect(52, 104, 11, 40, 3, k.main),
    rect(174, 104, 11, 40, 3, k.main),
    rect(258, 104, 11, 40, 3, k.main),
    line("M118 104V132M108 134H128", k.shade, 5),
  ],
  "small-car": (k) => [
    path("M34 104V82C34 70 42 66 54 64L88 60L122 26C126 22 132 20 138 20H208C216 20 222 22 228 28L258 60C278 62 290 70 290 86V104C290 110 286 112 280 112H44C38 112 34 110 34 104Z", k.main),
    path("M102 60L130 32H162V60Z", k.cut),
    path("M172 32H206C212 32 216 34 220 38L240 60H172Z", k.cut),
    rect(274, 74, 16, 12, 4, k.cut),
    rect(34, 78, 12, 10, 4, k.shade),
    rect(178, 72, 16, 5, 2, k.shade),
    ...wheel(92, 112, 24, k),
    ...wheel(234, 112, 24, k),
  ],
  "adult-elephant": (k) => [
    line("M52 70C42 80 42 94 46 102", k.main, 6),
    path("M48 74C48 38 88 20 136 22C156 22 172 24 186 30C196 14 222 8 244 18C268 28 276 50 276 72C276 92 282 106 296 106C302 106 304 98 304 92L314 94C314 112 306 122 292 122C270 122 260 104 256 86C248 92 240 94 232 94L230 144H202L200 112C180 118 150 118 130 114L128 144H100L96 112C92 110 88 108 86 106L84 144H58L56 108C50 98 48 88 48 74Z", k.main),
    path("M186 34C212 26 230 42 230 64C230 82 218 94 204 90C190 86 182 68 180 52C180 44 182 38 186 34Z", k.shade),
    ellipse(250, 46, 4, 4, k.cut),
    path("M258 84C266 94 274 98 286 94C278 104 262 104 252 92Z", k.cut),
  ],
};

export function comparisonArt(object: ComparisonObject, colours: ArtColours): Node[] {
  return ART[object](colours);
}
