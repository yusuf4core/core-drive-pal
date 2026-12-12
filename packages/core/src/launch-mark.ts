// The launch drawing: the 4Core mark traced like a pen, then the same line carrying on round a hexagon. Pure maths
// on the real mark's outline (apps/site/public/favicon.svg), so nothing is redrawn by hand.

/** The 4Core mark: one closed outline round a thin band, in an 800 by 800 box from (20, 20). Filled, it is the logo. */
export const FOUR_PATH =
  "M619 722L744 628L746 627L747 625L752 597L757 570L757 568L756 567L653 645L550 723L549 723L549 722L579 544L610 366L608 364L607 363L545 410L482 456L470 466L458 475L458 477L458 478L494 478L530 478L530 480L529 482L521 531L512 580L511 581L511 582L327 582L144 582L144 581L144 580L451 350L757 119L758 119L758 120L727 299L696 477L696 478L696 478L735 478L774 478L777 459L780 440L780 439L780 438L762 438L745 438L745 436L745 434L780 229L816 24L816 24L815 24L421 321L26 618L25 619L24 621L25 622L25 624L275 624L524 624L524 627L523 630L508 721L492 812L491 815L491 818L492 817L494 817L619 722Z";

export type Point = readonly [number, number];

/** The corners of an outline made only of M, L and Z commands, without repeats. */
export function outlinePoints(d: string): Point[] {
  const points: Point[] = [];
  for (const m of d.matchAll(/[ML]\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/g)) {
    const p: Point = [Number(m[1]), Number(m[2])];
    const last = points[points.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) points.push(p);
  }
  const first = points[0];
  const last = points[points.length - 1];
  if (first && last && points.length > 1 && first[0] === last[0] && first[1] === last[1]) points.pop();
  return points;
}

/** Where the ink sits: the centre of the filled area, which is where the eye puts the middle of the mark. */
export function inkCentre(points: readonly Point[]): Point {
  let area = 0;
  let x = 0;
  let y = 0;
  points.forEach(([x0, y0], i) => {
    const [x1, y1] = points[(i + 1) % points.length]!;
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    x += (x0 + x1) * cross;
    y += (y0 + y1) * cross;
  });
  area /= 2;
  return [x / (6 * area), y / (6 * area)];
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const length = (points: readonly Point[]) => points.slice(1).reduce((n, p, i) => n + distance(points[i]!, p), 0);
const SQRT3 = Math.sqrt(3);

export type LaunchDrawing = {
  /** One continuous line: the mark's outline from its top tip, then on round the hexagon back to that tip. */
  path: string;
  /** How long the mark's part and the hexagon's part are, in the mark's units. */
  markLength: number;
  hexLength: number;
  total: number;
  /** A flat-top hexagon: centre, radius (centre to corner) and its six corners from the right, clockwise. */
  hex: { cx: number; cy: number; r: number; corners: Point[] };
  ink: Point;
  /** Where the pen starts, finishes the mark, and joins the hexagon: the mark's top tip. */
  tip: Point;
};

/**
 * Fits a flat-top hexagon round the mark and lays out the pen's path. The hexagon's centre is level with the ink
 * centre, and it is just large enough that the mark's two sharp tips (top and left) both touch it, so the line runs
 * from the top tip straight into the hexagon with no spur, and the hexagon closes where it joined the mark.
 */
export function launchDrawing(d: string = FOUR_PATH): LaunchDrawing {
  const points = outlinePoints(d);
  const ink = inkCentre(points);
  const cy = ink[1];
  // Top tip: highest corner (rightmost if tied). Left tip: leftmost corner (lowest if tied).
  const topIndex = points.reduce((best, p, i) => (p[1] < points[best]![1] || (p[1] === points[best]![1] && p[0] > points[best]![0]) ? i : best), 0);
  const left = points.reduce((best, p) => (p[0] < best[0] || (p[0] === best[0] && p[1] > best[1]) ? p : best), points[0]!);
  const top = points[topIndex]!;
  // On a flat-top hexagon's slanted edges, |dx| + |dy| / sqrt(3) equals the radius. Both tips on it fixes cx and r.
  const cx = (top[0] + left[0] + (Math.abs(top[1] - cy) - Math.abs(left[1] - cy)) / SQRT3) / 2;
  // Corners beside a tip can reach a hair further than the tip itself: the radius takes whichever reaches furthest.
  const r = Math.max(...points.map(([x, y]) => Math.max((2 * Math.abs(y - cy)) / SQRT3, Math.abs(x - cx) + Math.abs(y - cy) / SQRT3)));
  const h = (r * SQRT3) / 2;
  const corners: Point[] = [
    [cx + r, cy],
    [cx + r / 2, cy + h],
    [cx - r / 2, cy + h],
    [cx - r, cy],
    [cx - r / 2, cy - h],
    [cx + r / 2, cy - h],
  ];
  // The pen starts at the top tip and goes down the long diagonal first, as a 4 is written.
  const n = points.length;
  const forward = points[(topIndex + 1) % n]!;
  const backward = points[(topIndex - 1 + n) % n]!;
  const step = distance(top, forward) >= distance(top, backward) ? 1 : -1;
  const mark: Point[] = Array.from({ length: n + 1 }, (_, i) => points[(((topIndex + step * i) % n) + n) % n]!);
  // The tip sits on the upper-right edge (within a hair): the line steps onto it, goes down to the right corner,
  // round, and back up to the same point, where it closes.
  const along = (top[1] - corners[5]![1]) / (corners[0]![1] - corners[5]![1]);
  const join: Point = [corners[5]![0] + (corners[0]![0] - corners[5]![0]) * along, top[1]];
  const hexLoop: Point[] = [top, join, ...corners, join];
  const markLength = length(mark);
  const hexLength = length(hexLoop);
  const f = (v: number) => Number(v.toFixed(2));
  const path = [...mark, ...hexLoop.slice(1)].map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("");
  return { path, markLength, hexLength, total: markLength + hexLength, hex: { cx, cy, r, corners }, ink, tip: top };
}
