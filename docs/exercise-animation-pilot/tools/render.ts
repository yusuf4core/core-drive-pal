// Scenes to SVG (one frame) and to Lottie (a whole clip).
import { decimate } from "./keyframes.ts";
import type { Layer, Shape } from "./scene.ts";

const n = (v: number) => Math.round(v * 100) / 100;

function shapeSvg(s: Shape): string {
  const op = "op" in s && s.op !== undefined ? ` fill-opacity="${s.op}"` : "";
  if (s.t === "rect") return `<rect x="${n(s.cx - s.w / 2)}" y="${n(s.cy - s.h / 2)}" width="${n(s.w)}" height="${n(s.h)}" rx="${n(s.r)}" fill="${s.fill}"${op}/>`;
  if (s.t === "ell") return `<ellipse cx="${n(s.cx)}" cy="${n(s.cy)}" rx="${n(s.rx)}" ry="${n(s.ry)}" fill="${s.fill}"${op}/>`;
  return `<circle cx="${n(s.cx)}" cy="${n(s.cy)}" r="${n(s.r)}" fill="none" stroke="${s.stroke}" stroke-width="${n(s.w)}"/>`;
}

export function layersSvg(layers: Layer[]): string {
  return layers
    .map((l) => `<g transform="translate(${n(l.x)} ${n(l.y)}) rotate(${n(l.rot)})${l.sx !== 1 ? ` scale(${n(l.sx)} 1)` : ""}">${l.shapes.map(shapeSvg).join("")}</g>`)
    .join("");
}

export function frameSvg(layers: Layer[], size: number, bg?: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ""}${layersSvg(layers)}</svg>`;
}

// -------------------------------------------------------------------------------------------------
// Lottie (Bodymovin 5.x JSON). One shape layer per scene layer; static shapes, animated transform.

const rgb = (hex: string) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => Math.round((parseInt(h.slice(i, i + 2), 16) / 255) * 1000) / 1000).concat(1);
};
const still = (k: unknown) => ({ a: 0, k });
const TR = { ty: "tr", p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100), sk: still(0), sa: still(0) };

function shapeLottie(s: Shape, i: number) {
  if (s.t === "rect")
    return { ty: "gr", nm: `s${i}`, it: [{ ty: "rc", d: 1, p: still([n(s.cx), n(s.cy)]), s: still([n(s.w), n(s.h)]), r: still(n(s.r)) }, { ty: "fl", c: still(rgb(s.fill)), o: still(Math.round((s.op ?? 1) * 100)), r: 1 }, TR] };
  if (s.t === "ell")
    return { ty: "gr", nm: `s${i}`, it: [{ ty: "el", d: 1, p: still([n(s.cx), n(s.cy)]), s: still([n(s.rx * 2), n(s.ry * 2)]) }, { ty: "fl", c: still(rgb(s.fill)), o: still(Math.round((s.op ?? 1) * 100)), r: 1 }, TR] };
  return { ty: "gr", nm: `s${i}`, it: [{ ty: "el", d: 1, p: still([n(s.cx), n(s.cy)]), s: still([n(s.r * 2), n(s.r * 2)]) }, { ty: "st", c: still(rgb(s.stroke)), o: still(100), w: still(n(s.w)), lc: 2, lj: 2 }, TR] };
}

/** A 1D animated property, keyed only where linear interpolation would miss by more than tol. */
function track(values: number[], tol: number, wrap?: (v: number) => unknown) {
  const w = wrap ?? ((v: number) => [v]);
  const first = values[0]!;
  if (values.every((v) => Math.abs(v - first) <= tol)) return { a: 0, k: wrap ? w(n(first)) : n(first) };
  const keep = decimate(
    values.map((v) => [v]),
    tol,
  );
  return {
    a: 1,
    k: keep.map((f, idx) =>
      idx === keep.length - 1 ? { t: f, s: w(n(values[f]!)) } : { t: f, s: w(n(values[f]!)), o: { x: [0], y: [0] }, i: { x: [1], y: [1] } },
    ),
  };
}

/** Unwrap a rotation sequence so it never jumps by a full turn between frames. */
function unwrap(v: number[]) {
  const out = [v[0]!];
  for (let i = 1; i < v.length; i++) {
    let d = v[i]! - v[i - 1]!;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    out.push(out[i - 1]! + d);
  }
  return out;
}

/** frames: the scene at every frame 0..N (N = the loop end, equal to frame 0). */
export function lottie(frames: Layer[][], opts: { name: string; size: number; fps: number; status: string }) {
  const N = frames.length - 1;
  const count = frames[0]!.length;
  const layers = [];
  for (let li = 0; li < count; li++) {
    const seq = frames.map((f) => f[li]!);
    const base = seq[0]!;
    const sxs = seq.map((l) => l.sx * 100);
    const scale =
      sxs.every((v) => Math.abs(v - 100) < 0.01)
        ? still([100, 100, 100])
        : (() => {
            const keep = decimate(
              sxs.map((v) => [v]),
              0.15,
            );
            return {
              a: 1,
              k: keep.map((f, idx) =>
                idx === keep.length - 1
                  ? { t: f, s: [n(sxs[f]!), 100, 100] }
                  : { t: f, s: [n(sxs[f]!), 100, 100], o: { x: [0, 0, 0], y: [0, 0, 0] }, i: { x: [1, 1, 1], y: [1, 1, 1] } },
              ),
            };
          })();
    layers.push({
      ddd: 0,
      ind: li + 1,
      ty: 4,
      nm: base.name,
      sr: 1,
      ks: {
        o: still(100),
        r: track(unwrap(seq.map((l) => l.rot)), 0.2),
        p: { s: true, x: track(seq.map((l) => l.x), 0.15), y: track(seq.map((l) => l.y), 0.15) },
        a: still([0, 0, 0]),
        s: scale,
      },
      ao: 0,
      // Inside a layer Lottie also draws the first shape on top.
      shapes: base.shapes.map(shapeLottie).reverse(),
      ip: 0,
      op: N,
      st: 0,
      bm: 0,
    });
  }
  return {
    v: "5.7.4",
    fr: opts.fps,
    ip: 0,
    op: N,
    w: opts.size,
    h: opts.size,
    nm: opts.name,
    ddd: 0,
    assets: [],
    // Lottie draws the first layer on top.
    layers: layers.reverse(),
    meta: { g: "4Core exercise animation pilot", d: opts.status },
  };
}
