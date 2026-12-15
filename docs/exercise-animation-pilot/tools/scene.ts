// The look: a flat figure of rounded limbs, neutral body, working muscles in the Performance colour.
// A frame is a list of layers, each a fixed set of shapes moved by a position, rotation and x-scale. The SVG frames
// (for MP4) and the Lottie file are both drawn from it, so they match.
import { SEG, type Joints, type Pt } from "./rig.ts";
import type { Exercise, MuscleKey, Prop } from "./exercises.ts";

export type Theme = {
  name: "light" | "dark";
  bg: string;
  body: string;
  /** The near arm: a step lighter than the body so it reads where it crosses the trunk. */
  arm: string;
  far: string;
  muscle: string;
  muscleFar: string;
  equipment: string;
  equipmentSoft: string;
  floor: string;
};

// Performance is the 4 Cores' purple (apps/mobile/src/ui/tokens.ts). Backgrounds are the app's card surface.
export const THEMES: Record<"light" | "dark", Theme> = {
  light: {
    name: "light",
    bg: "#FFFFFF",
    body: "#2A2E35",
    arm: "#59606B",
    far: "#A6ABB3",
    muscle: "#8E2DE2",
    muscleFar: "#C9A5EF",
    equipment: "#7C828B",
    equipmentSoft: "#DADDE1",
    floor: "#DADDE1",
  },
  dark: {
    name: "dark",
    bg: "#151515",
    body: "#E8EAED",
    arm: "#B4BAC2",
    far: "#6A7079",
    muscle: "#BF5AF2",
    muscleFar: "#7A3F99",
    equipment: "#9BA1A9",
    equipmentSoft: "#34383E",
    floor: "#34383E",
  },
};

export type Shape =
  | { t: "rect"; cx: number; cy: number; w: number; h: number; r: number; fill: string; op?: number }
  | { t: "ell"; cx: number; cy: number; rx: number; ry: number; fill: string; op?: number }
  | { t: "ring"; cx: number; cy: number; r: number; w: number; stroke: string };

/** Screen space: pixels, y down, rotation in degrees clockwise. */
export type Layer = { name: string; x: number; y: number; rot: number; sx: number; shapes: Shape[] };

export type Camera = { cx: number; cy: number; k: number; size: number };

/** A capsule along the layer's x axis, from u0 to u1 (centre line), offset w across it, in cm. */
const cap = (u0: number, u1: number, width: number, fill: string, w = 0): Shape => ({
  t: "rect",
  cx: (u0 + u1) / 2,
  cy: w,
  w: u1 - u0 + width,
  h: width,
  r: width / 2,
  fill,
});
const ell = (cx: number, cy: number, rx: number, ry: number, fill: string, op?: number): Shape => ({ t: "ell", cx, cy, rx, ry, fill, op });

const W = { trunk: 22, neck: 8.5, thigh: 15, shank: 11, foot: 7, toes: 6, upper: 10, fore: 8.5, hand: 4.6 };

type Seg = "trunk" | "thigh" | "shank" | "upper" | "fore";
// In a layer's own frame (screen space, y down), the front of the body is +y on the trunk and -y on the limbs.
const FRONT: Record<Seg, number> = { trunk: 1, thigh: -1, shank: -1, upper: -1, fore: -1 };
const LEN: Record<Seg, number> = { trunk: SEG.trunk, thigh: SEG.thigh, shank: SEG.shank, upper: SEG.upper, fore: SEG.fore };

/** Where each muscle sits: segment, distance along it (fraction or cm), offset to the front (cm), size. */
const MUSCLES: Record<MuscleKey, { seg: Seg; u: number; front: number; rx: number; ry: number }> = {
  quads: { seg: "thigh", u: 0.52, front: 2.7, rx: 0.36, ry: 4.4 },
  hamstrings: { seg: "thigh", u: 0.52, front: -2.7, rx: 0.36, ry: 4.4 },
  glutes: { seg: "trunk", u: 0.0, front: -4.6, rx: 6.2, ry: 6.2 },
  calves: { seg: "shank", u: 0.3, front: -2.0, rx: 0.22, ry: 3.2 },
  chest: { seg: "trunk", u: 0.8, front: 6.5, rx: 8, ry: 4.6 },
  abs: { seg: "trunk", u: 0.42, front: 7.4, rx: 11, ry: 3.6 },
  obliques: { seg: "trunk", u: 0.4, front: 0.5, rx: 9, ry: 4.6 },
  lats: { seg: "trunk", u: 0.6, front: -6, rx: 11, ry: 5 },
  upperBack: { seg: "trunk", u: 0.88, front: -5.6, rx: 7, ry: 5.4 },
  lowerBack: { seg: "trunk", u: 0.25, front: -7.4, rx: 9, ry: 3.6 },
  frontDelt: { seg: "upper", u: 2.5, front: 1.6, rx: 5.5, ry: 3.2 },
  rearDelt: { seg: "upper", u: 2.5, front: -1.6, rx: 5.5, ry: 3.2 },
  biceps: { seg: "upper", u: 0.56, front: 1.8, rx: 0.3, ry: 3 },
  triceps: { seg: "upper", u: 0.5, front: -1.8, rx: 0.32, ry: 3 },
  forearm: { seg: "fore", u: 0.35, front: 0, rx: 0.3, ry: 3 },
};

function musclesOn(seg: Seg, ex: Exercise, colour: string, len: number): Shape[] {
  const out: Shape[] = [];
  for (const [list, op] of [
    [ex.muscles.secondary, 0.45],
    [ex.muscles.primary, 1],
  ] as const) {
    for (const m of list) {
      const d = MUSCLES[m];
      if (d.seg !== seg) continue;
      const u = d.u <= 1 && d.u > 0 ? d.u * len : d.u;
      const rx = d.rx <= 1 ? d.rx * len : d.rx;
      out.push(ell(u, FRONT[seg] * d.front, rx, d.ry, colour, op < 1 ? op : undefined));
    }
  }
  return out;
}

/** Fit every frame of a clip, plus its props, at one scale shared by all clips. */
export function cameraFor(frames: Joints[], props: Prop[], size: number, view = 228): Camera {
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  const take = (p: Pt, r = 0) => {
    x0 = Math.min(x0, p.x - r);
    x1 = Math.max(x1, p.x + r);
    y0 = Math.min(y0, p.y - r);
    y1 = Math.max(y1, p.y + r);
  };
  for (const j of frames) {
    for (const [k, v] of Object.entries(j)) if (k !== "dir") take(v as Pt, k === "head" ? SEG.headR : 8);
    if (props.some((p) => p.kind === "barbell")) take(j.grip, 22.5);
  }
  for (const p of props) {
    if (p.kind === "bench") {
      take({ x: p.from, y: 0 });
      take({ x: p.to, y: p.top });
    }
    if (p.kind === "cable") take({ x: p.towerX + 12, y: p.pulley.y + 10 });
    if (p.kind === "pullupBar") take({ x: p.at.x, y: p.at.y + 14 });
  }
  if (props.some((p) => p.kind === "floor")) y0 = Math.min(y0, 0);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: size / view, size };
}

export function buildScene(ex: Exercise, j: Joints, cam: Camera, th: Theme): Layer[] {
  const S = (p: Pt) => ({ x: (p.x - cam.cx) * cam.k + cam.size / 2, y: (cam.cy - p.y) * cam.k + cam.size / 2 });
  const layer = (name: string, at: Pt, dirDeg: number, shapes: Shape[], sx = 1): Layer => {
    const p = S(at);
    return { name, x: p.x, y: p.y, rot: -dirDeg, sx, shapes: shapes.map((s) => scaleShape(s, cam.k)) };
  };
  const has = (k: Prop["kind"]) => ex.props.some((p) => p.kind === k);
  const L: Layer[] = [];

  // Floor and props behind the figure.
  if (has("floor")) {
    const y = S({ x: 0, y: 0 }).y;
    L.push({ name: "floor", x: cam.size / 2, y: y + 1, rot: 0, sx: 1, shapes: [{ t: "rect", cx: 0, cy: 0, w: cam.size, h: 2, r: 0, fill: th.floor }] });
  }
  for (const p of ex.props) {
    if (p.kind === "bench") {
      const pad: Shape = { t: "rect", cx: (p.from + p.to) / 2, cy: 0, w: p.to - p.from, h: 6, r: 3, fill: th.equipmentSoft };
      L.push(layer("bench-pad", { x: 0, y: p.top - 3 }, 0, [pad]));
      const legs = [p.from + 14, p.to - 12].map((x): Shape => ({ t: "rect", cx: x, cy: 0, w: 4, h: p.top - 6, r: 1.5, fill: th.equipmentSoft }));
      L.push(layer("bench-legs", { x: 0, y: (p.top - 6) / 2 }, 0, legs));
    }
    if (p.kind === "cable") {
      const towerH = p.pulley.y + 8;
      L.push(layer("cable-tower", { x: p.towerX + 6, y: towerH / 2 }, 0, [{ t: "rect", cx: 0, cy: 0, w: 12, h: towerH, r: 3, fill: th.equipmentSoft }]));
      L.push(layer("pulley", p.pulley, 0, [{ t: "ring", cx: 0, cy: 0, r: 3.6, w: 2, stroke: th.equipment }]));
    }
    if (p.kind === "pullupBar") {
      L.push(layer("bar-mount", { x: p.at.x, y: p.at.y + 7 }, 0, [{ t: "rect", cx: 0, cy: 0, w: 2.4, h: 14, r: 1.2, fill: th.equipmentSoft }]));
    }
  }

  const limbSet = (side: "" | "2", body: string, armColour: string, mus: string) => {
    const k = (n: string) => `${n}${side}` as keyof Joints;
    const pt = (n: string) => j[k(n)] as Pt;
    const d = (n: string) => j.dir[`${n}${side}` as keyof Joints["dir"]];
    const arm = [
      layer(`upper${side}`, j.shoulder, d("upper"), [
        ell(0, 0, 6.2, 6.2, armColour),
        cap(0, SEG.upper * ex.arms.upper, W.upper, armColour),
        ...musclesOn("upper", ex, mus, SEG.upper * ex.arms.upper),
      ]),
      layer(`fore${side}`, pt("elbow"), d("fore"), [cap(0, SEG.fore * ex.arms.fore, W.fore, armColour), ...musclesOn("fore", ex, mus, SEG.fore * ex.arms.fore)]),
      layer(`hand${side}`, pt("grip"), 0, [ell(0, 0, W.hand, W.hand, armColour)]),
    ];
    const leg = [
      layer(`thigh${side}`, j.hip, d("thigh"), [cap(0, SEG.thigh, W.thigh, body), ...musclesOn("thigh", ex, mus, SEG.thigh)]),
      layer(`shank${side}`, pt("knee"), d("shank"), [cap(0, SEG.shank, W.shank, body), ...musclesOn("shank", ex, mus, SEG.shank)]),
      // Foot from heel to ball, sole 7 cm below the ankle; toes hinge at the ball.
      layer(`foot${side}`, pt("ankle"), d("foot"), [cap(-2.5, 12.5, W.foot, body, 3.5)]),
      layer(`toes${side}`, pt("ball"), d("toes"), [cap(0, 3, W.toes, body, -3)]),
    ];
    return { arm, leg };
  };

  const far = limbSet("2", th.far, th.far, th.muscleFar);
  const near = limbSet("", th.body, th.arm, th.muscle);
  const bell = (name: string, at: Pt, colour: string, r: number, w: number, hub: number): Layer =>
    layer(name, at, 0, [{ t: "ring", cx: 0, cy: 0, r, w, stroke: colour }, ell(0, 0, hub, hub, colour)]);

  L.push(...far.arm);
  if (has("dumbbells")) L.push(bell("dumbbell2", j.grip2, th.far, 6.6, 2.6, 2.2));
  L.push(...far.leg);

  // Trunk: pelvis, torso, neck, head.
  L.push(
    layer("trunk", j.hip, j.dir.trunk, [
      ell(0, 0, 12, 12, th.body),
      cap(0, SEG.trunk, W.trunk, th.body),
      ...musclesOn("trunk", ex, th.muscle, SEG.trunk),
    ]),
  );
  L.push(layer("head", j.shoulder, j.dir.head, [cap(0, SEG.neck, W.neck, th.body), ell(SEG.neck + SEG.headR, 0, SEG.headR, SEG.headR, th.body)]));

  L.push(...near.leg);
  const cable = ex.props.find((p) => p.kind === "cable");
  if (cable && cable.kind === "cable") {
    const v = { x: j.grip.x - cable.pulley.x, y: j.grip.y - cable.pulley.y };
    const len = Math.hypot(v.x, v.y);
    const dir = (Math.atan2(v.y, v.x) * 180) / Math.PI;
    // A 100 cm line, stretched to length with x-scale so its thickness stays put.
    L.push(layer("cable", cable.pulley, dir, [{ t: "rect", cx: 50, cy: 0, w: 100, h: 0.9, r: 0, fill: th.equipment }], len / 100));
  }
  L.push(...near.arm);
  if (has("dumbbells")) L.push(bell("dumbbell", j.grip, th.equipment, 6.6, 2.6, 2.2));
  // A barbell seen end-on: the near plate as a ring, so the figure shows through.
  if (has("barbell")) L.push(bell("barbell", j.grip, th.equipment, 22.5, 3.2, 2.6));
  if (cable) L.push(layer("handle", j.grip, 0, [ell(0, 0, 2.2, 2.2, th.equipment)]));
  const bar = ex.props.find((p) => p.kind === "pullupBar");
  if (bar && bar.kind === "pullupBar") L.push(layer("bar", bar.at, 0, [ell(0, 0, 2.4, 2.4, th.equipment)]));
  return L;
}

function scaleShape(s: Shape, k: number): Shape {
  if (s.t === "rect") return { ...s, cx: s.cx * k, cy: s.cy * k, w: s.w * k, h: s.h * k, r: s.r * k };
  if (s.t === "ell") return { ...s, cx: s.cx * k, cy: s.cy * k, rx: s.rx * k, ry: s.ry * k };
  return { ...s, cx: s.cx * k, cy: s.cy * k, r: s.r * k, w: s.w * k };
}
