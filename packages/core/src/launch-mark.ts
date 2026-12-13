// The launch mark: the 4Core 4 floating in a pointy-top hexagon, joined to it by one line, the 4's upright carried
// on past its tip to the middle of the hexagon's upper-right edge. Pure maths on the real mark's outline
// (apps/site/public/favicon.svg), so nothing is redrawn by hand. Used only by the launch animation.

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
const f = (v: number) => Number(v.toFixed(2));
const toPath = (points: readonly Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("");
const SQRT3 = Math.sqrt(3);

/** Corners of the 4's outline that the launch mark is built on. A test checks each is in FOUR_PATH. */
export const MARK_CORNERS = {
  /** The upright's outer (right) edge, from the top tip down. */
  uprightOuter: [[816, 24], [745, 434]] as const,
  /** The upright's inner (left) edge, from the top down. */
  uprightInner: [[758, 120], [696, 477]] as const,
  /** Where the pen starts and finishes the outline: the inside corner at the foot of the upright. */
  foot: [696, 478] as const,
  /** The middle of the foot's height, where the upright's centre line starts. */
  footMiddle: 458,
};

/** Every stroke of the 4 is this wide (measured from the outline, 40.6 to 41.1): the hexagon's line matches it. */
export const BAND = 41;

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

export type LaunchMark = {
  /** The 4's ink centre (centre of its filled area) and bounding-box centre, in the mark's units. */
  ink: Point;
  box: Point;
  /** The hexagon: pointy-top, centred on the ink, radius from centre to corner, corners from the top, clockwise. */
  hex: { cx: number; cy: number; r: number; corners: Point[] };
  /** Where the upright's line meets the hexagon: the middle of its upper-right edge. */
  join: Point;
  /** The pen's first part: the 4's outline, from the foot of the upright, round, and back to the foot. */
  outline: { path: string; length: number };
  /** The pen's second part, a full-width line: up the upright from its foot, out past the tip to the join, then
   * anticlockwise round the hexagon and back to the join. */
  line: { path: string; length: number };
  total: number;
  /** The 4's height as a share of the hexagon's height. */
  heightShare: number;
  /** The narrowest gap between the 4 (all but its upright) and the inside of the hexagon's line. */
  clearance: number;
};

/**
 * Lays out the launch mark. The upright's centre line, carried on past the top tip, meets the upper-right edge at
 * its middle for exactly one hexagon size, which puts the 4 at 57% of the hexagon's height: inside the 55 to 60%
 * brief, with no fiddling.
 */
export function launchMark(d: string = FOUR_PATH): LaunchMark {
  const points = outlinePoints(d);
  const ink = inkCentre(points);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const box: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const { uprightOuter, uprightInner, foot, footMiddle } = MARK_CORNERS;
  // The upright's centre line: halfway between its two parallel edges, pointing up.
  const m: Point = [(uprightOuter[0][0] + uprightInner[0][0]) / 2, (uprightOuter[0][1] + uprightInner[0][1]) / 2];
  const run = distance(uprightOuter[0], uprightOuter[1]);
  const up: Point = [(uprightOuter[0][0] - uprightOuter[1][0]) / run, (uprightOuter[0][1] - uprightOuter[1][1]) / run];
  // Middle of the upper-right edge, relative to the centre, for a hexagon of radius 1: apothem at -60 degrees.
  const v: Point = [(SQRT3 / 2) * 0.5, (SQRT3 / 2) * -(SQRT3 / 2)];
  // Solve m + t * up = ink + r * v for t and r.
  const px = m[0] - ink[0];
  const py = m[1] - ink[1];
  const det = up[0] * -v[1] - up[1] * -v[0];
  const r = (up[0] * -py - up[1] * -px) / det;
  const [cx, cy] = ink;
  const h = (r * SQRT3) / 2;
  const corners: Point[] = [
    [cx, cy - r],
    [cx + h, cy - r / 2],
    [cx + h, cy + r / 2],
    [cx, cy + r],
    [cx - h, cy + r / 2],
    [cx - h, cy - r / 2],
  ];
  const join: Point = [cx + r * v[0], cy + r * v[1]];
  // The pen's outline: from the foot of the upright, along the foot, up the upright, down the diagonal, round.
  const n = points.length;
  const start = points.findIndex((p) => p[0] === foot[0] && p[1] === foot[1]);
  const outline: Point[] = Array.from({ length: n + 1 }, (_, i) => points[(start + i) % n]!);
  // The full-width line: from the upright's foot (its centre line at the foot's middle height) to the join.
  const fromFoot = (footMiddle - m[1]) / -up[1];
  const base: Point = [m[0] - up[0] * fromFoot, footMiddle];
  const [top, upperRight, , bottom, lowerLeft, upperLeft] = corners;
  const line: Point[] = [base, join, top!, upperLeft!, lowerLeft!, bottom!, corners[2]!, upperRight!, join];
  // Clear space: every corner of the 4 except those of the upright (which is the joining stroke).
  const onUpright = (p: Point) => distanceToSegment(p, base, join) <= BAND / 2 + 1;
  const edges = corners.map((c, i) => [c, corners[(i + 1) % 6]!] as const);
  const clearance =
    Math.min(...points.filter((p) => !onUpright(p)).map((p) => Math.min(...edges.map(([a, b]) => distanceToSegment(p, a, b))))) - BAND / 2;
  const outlineLength = length(outline);
  const lineLength = length(line);
  return {
    ink,
    box,
    hex: { cx, cy, r, corners },
    join,
    outline: { path: toPath(outline), length: outlineLength },
    line: { path: toPath(line), length: lineLength },
    total: outlineLength + lineLength,
    heightShare: (Math.max(...ys) - Math.min(...ys)) / (2 * r),
    clearance,
  };
}
