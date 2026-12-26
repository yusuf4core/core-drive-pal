// Draws the streak flame (STREAK_FLAME_PATH) as a PNG: the path with lucide's 2-wide round stroke, and the inside when
// filled. It is slow on an engine with no JIT (Hermes), so it never runs on the phone: the generator script
// (bun run flame:png) writes the PNGs' bytes into streak-flame-png.generated.ts, and a test draws them again and fails
// unless they are the same bytes. The app only writes those bytes (lib/widget-flame.ts).
import { encodePng } from "./png.ts";
import { STREAK_FLAME_PATH, STREAK_FLAME_PX, STREAK_FLAME_STROKE, STREAK_FLAME_VIEWBOX, streakFlameFileName, type StreakFlameLook } from "./streak-flame.ts";

type Pt = readonly [number, number];
export type Subpath = { points: Pt[]; closed: boolean };

/** An SVG path's subpaths as straight lines, curves and arcs cut into `steps` pieces each. */
export function flattenSvgPath(d: string, steps = 24): Subpath[] {
  const tokens = d.match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? [];
  const out: Subpath[] = [];
  let i = 0;
  let cmd = "";
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let cur: Subpath | null = null;
  // The last control point, for S and T.
  let lastC: Pt | null = null;
  let lastQ: Pt | null = null;
  const isCmd = (t: string | undefined) => t !== undefined && /^[a-zA-Z]$/.test(t);
  const num = () => {
    const t = tokens[i++];
    if (t === undefined || isCmd(t)) throw new Error(`flattenSvgPath: number expected in “${d}”`);
    return Number(t);
  };
  // Arc flags may be written together (“011”): read one digit.
  const flag = () => {
    const t = tokens[i];
    if (t === undefined || isCmd(t)) throw new Error("flattenSvgPath: flag expected");
    if (t.length > 1 && (t[0] === "0" || t[0] === "1") && !t.includes(".")) {
      tokens[i] = t.slice(1);
      return t[0] === "1";
    }
    i++;
    return Number(t) !== 0;
  };
  const lineTo = (nx: number, ny: number) => {
    if (!cur) {
      cur = { points: [[x, y]], closed: false };
      out.push(cur);
    }
    cur.points.push([nx, ny]);
    x = nx;
    y = ny;
  };
  const cubic = (x1: number, y1: number, x2: number, y2: number, ex: number, ey: number) => {
    const x0 = x;
    const y0 = y;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      lineTo(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey);
    }
    lastC = [x2, y2];
  };
  const quad = (x1: number, y1: number, ex: number, ey: number) => {
    const x0 = x;
    const y0 = y;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      lineTo(u * u * x0 + 2 * u * t * x1 + t * t * ex, u * u * y0 + 2 * u * t * y1 + t * t * ey);
    }
    lastQ = [x1, y1];
  };
  // SVG arcs, endpoint to centre (SVG 1.1, F.6.5), radii scaled up when too small to reach.
  const arc = (rx0: number, ry0: number, rot: number, large: boolean, sweep: boolean, ex: number, ey: number) => {
    const x0 = x;
    const y0 = y;
    if (x0 === ex && y0 === ey) return;
    let rx = Math.abs(rx0);
    let ry = Math.abs(ry0);
    if (rx === 0 || ry === 0) return lineTo(ex, ey);
    const phi = (rot * Math.PI) / 180;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);
    const dx = (x0 - ex) / 2;
    const dy = (y0 - ey) / 2;
    const x1 = cos * dx + sin * dy;
    const y1 = -sin * dx + cos * dy;
    const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (lambda > 1) {
      rx *= Math.sqrt(lambda);
      ry *= Math.sqrt(lambda);
    }
    const num2 = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
    const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
    let k = Math.sqrt(Math.max(0, num2 / den));
    if (large === sweep) k = -k;
    const cx1 = (k * rx * y1) / ry;
    const cy1 = (-k * ry * x1) / rx;
    const cx = cos * cx1 - sin * cy1 + (x0 + ex) / 2;
    const cy = sin * cx1 + cos * cy1 + (y0 + ey) / 2;
    const angle = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
    let dt = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    const n = Math.max(steps, Math.ceil((Math.abs(dt) / (Math.PI / 2)) * steps));
    for (let s = 1; s <= n; s++) {
      const t = t1 + (dt * s) / n;
      if (s === n) lineTo(ex, ey);
      else lineTo(cos * rx * Math.cos(t) - sin * ry * Math.sin(t) + cx, sin * rx * Math.cos(t) + cos * ry * Math.sin(t) + cy);
    }
  };

  while (i < tokens.length) {
    if (isCmd(tokens[i])) cmd = tokens[i++]!;
    else if (!cmd) throw new Error("flattenSvgPath: path must start with a command");
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    const C = cmd.toUpperCase();
    const wasC = lastC as Pt | null;
    const wasQ = lastQ as Pt | null;
    lastC = null;
    lastQ = null;
    switch (C) {
      case "M": {
        const nx = ox + num();
        const ny = oy + num();
        cur = { points: [[nx, ny]], closed: false };
        out.push(cur);
        x = sx = nx;
        y = sy = ny;
        // Pairs after a moveto are lines.
        cmd = rel ? "l" : "L";
        break;
      }
      case "L": {
        const nx = ox + num();
        lineTo(nx, oy + num());
        break;
      }
      case "H":
        lineTo(ox + num(), y);
        break;
      case "V":
        lineTo(x, oy + num());
        break;
      case "C": {
        const a = [num(), num(), num(), num(), num(), num()];
        cubic(ox + a[0]!, oy + a[1]!, ox + a[2]!, oy + a[3]!, ox + a[4]!, oy + a[5]!);
        break;
      }
      case "S": {
        const a = [num(), num(), num(), num()];
        const r: Pt = wasC ? [2 * x - wasC[0], 2 * y - wasC[1]] : [x, y];
        cubic(r[0], r[1], ox + a[0]!, oy + a[1]!, ox + a[2]!, oy + a[3]!);
        break;
      }
      case "Q": {
        const a = [num(), num(), num(), num()];
        quad(ox + a[0]!, oy + a[1]!, ox + a[2]!, oy + a[3]!);
        break;
      }
      case "T": {
        const a = [num(), num()];
        const r: Pt = wasQ ? [2 * x - wasQ[0], 2 * y - wasQ[1]] : [x, y];
        quad(r[0], r[1], ox + a[0]!, oy + a[1]!);
        break;
      }
      case "A": {
        const rx = num();
        const ry = num();
        const rot = num();
        const large = flag();
        const sweep = flag();
        const ex = ox + num();
        arc(rx, ry, rot, large, sweep, ex, oy + num());
        break;
      }
      case "Z":
        if (cur) cur.closed = true;
        x = sx;
        y = sy;
        cur = null;
        break;
      default:
        throw new Error(`flattenSvgPath: “${cmd}” is not drawn`);
    }
  }
  return out;
}

/** Distance from (px, py) to the segment a-b. */
function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len = vx * vx + vy * vy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len));
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return Math.sqrt(dx * dx + dy * dy);
}

type Seg = [number, number, number, number];

/**
 * How much of each pixel the flame covers, 0 to 255, row by row, on a `px` x `px` square: the path with lucide's
 * 2-wide round stroke, and for "filled" also its inside (non-zero), as the app draws Flame with a fill.
 */
export function streakFlameMask(look: StreakFlameLook, px = STREAK_FLAME_PX, path = STREAK_FLAME_PATH): Uint8Array {
  const subpaths = flattenSvgPath(path);
  const stroke: Seg[] = [];
  const edge: Seg[] = [];
  for (const sp of subpaths) {
    const p = sp.points;
    const segs: Seg[] = [];
    for (let k = 1; k < p.length; k++) segs.push([p[k - 1]![0], p[k - 1]![1], p[k]![0], p[k]![1]]);
    const first = p[0]!;
    const last = p[p.length - 1]!;
    const closing: Seg = [last[0], last[1], first[0], first[1]];
    stroke.push(...segs, ...(sp.closed ? [closing] : []));
    // A fill closes every subpath.
    edge.push(...segs, closing);
  }
  const half = STREAK_FLAME_STROKE / 2;
  const unit = STREAK_FLAME_VIEWBOX / px;
  const reach = unit * Math.SQRT1_2;
  const fill = look === "filled";
  const winding = (x: number, y: number) => {
    let w = 0;
    for (const [ax, ay, bx, by] of edge) {
      if (ay <= y) {
        if (by > y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) > 0) w++;
      } else if (by <= y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) < 0) w--;
    }
    return w;
  };
  const minDistance = (x: number, y: number, segs: Seg[]) => {
    let d = Infinity;
    for (const s of segs) d = Math.min(d, segmentDistance(x, y, s[0], s[1], s[2], s[3]));
    return d;
  };
  const covered = (x: number, y: number) => minDistance(x, y, stroke) <= half || (fill && winding(x, y) !== 0);
  const N = 5;
  const out = new Uint8Array(px * px);
  for (let row = 0; row < px; row++) {
    for (let col = 0; col < px; col++) {
      const cx = (col + 0.5) * unit;
      const cy = (row + 0.5) * unit;
      const ds = minDistance(cx, cy, stroke);
      const de = fill ? minDistance(cx, cy, edge) : Infinity;
      // Far from every edge, the whole pixel is the same as its centre.
      if (Math.abs(ds - half) > reach && de > reach) {
        out[row * px + col] = covered(cx, cy) ? 255 : 0;
        continue;
      }
      let hits = 0;
      for (let a = 0; a < N; a++) {
        for (let b = 0; b < N; b++) if (covered((col + (b + 0.5) / N) * unit, (row + (a + 0.5) / N) * unit)) hits++;
      }
      out[row * px + col] = Math.round((hits * 255) / (N * N));
    }
  }
  return out;
}

/** The flame as a PNG: black, its alpha the coverage. The widgets colour it (template on iPhone, tint on Android). */
export function streakFlamePng(look: StreakFlameLook, px = STREAK_FLAME_PX): Uint8Array {
  const mask = streakFlameMask(look, px);
  const rgba = new Uint8Array(px * px * 4);
  for (let k = 0; k < mask.length; k++) rgba[k * 4 + 3] = mask[k]!;
  return encodePng(px, px, rgba);
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Bytes as base64, with padding. */
export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    s += B64[(n >>> 18) & 63]! + B64[(n >>> 12) & 63]! + (b === undefined ? "=" : B64[(n >>> 6) & 63]!) + (c === undefined ? "=" : B64[n & 63]!);
  }
  return s;
}

/** The whole text of streak-flame-png.generated.ts, drawn from STREAK_FLAME_PATH now. */
export function streakFlamePngSource(): string {
  const entries = (["filled", "outline"] as const).map((look) => {
    const bytes = streakFlamePng(look);
    const name = JSON.stringify(streakFlameFileName(look, bytes));
    return [`  ${look}: {`, `    name: ${name},`, `    size: ${bytes.length},`, "    base64:", `      ${JSON.stringify(toBase64(bytes))},`, "  },"].join("\n");
  });
  return [
    "// Generated by `bun run flame:png` (packages/core/scripts/streak-flame-png.ts) from STREAK_FLAME_PATH. Do not edit.",
    "// The streak flame’s PNGs for the home-screen widgets, drawn by streak-flame-draw.ts. A test draws them again and",
    "// fails unless they are these bytes exactly: after changing the path or the drawing, run the script again.",
    `import type { StreakFlameFile, StreakFlameLook } from ${JSON.stringify("./streak-flame.ts")};`,
    "",
    "export const STREAK_FLAME_PNG: Record<StreakFlameLook, StreakFlameFile> = {",
    ...entries,
    "};",
    "",
  ].join("\n");
}
