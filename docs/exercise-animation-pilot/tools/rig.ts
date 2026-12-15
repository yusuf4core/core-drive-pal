// The 2D figure rig: joint angles in, joint positions out. Pure, no rendering.
//
// Model space: centimetres, x forward (the way the figure faces when standing), y up, floor at y = 0.
// Angles are degrees. Segment directions are standard maths angles (0 = +x, counter-clockwise positive).
//
// Joint-angle conventions (the keyframe format, shared with tools/video_to_keyframes.py):
//   trunk     lean of the hip-to-shoulder line from vertical. 0 upright, +90 bent forward flat (or prone),
//             -90 lying on the back with the head behind.
//   hip       hip flexion. 0 = thigh in line with the trunk, + = thigh forward.
//   knee      knee flexion. 0 = straight.
//   ankle     ankle dorsiflexion. 0 = foot at right angles to the shin, + = toes towards the shin.
//   shoulder  shoulder flexion. 0 = arm hanging along the trunk, + = arm forward and up, 180 = overhead.
//   elbow     elbow flexion. 0 = straight.
//   wrist     wrist flexion. 0 = neutral.
//   neck      neck flexion. 0 = head in line with the trunk, + = chin down, - = head back.
// Far-side limbs use the same names with a 2 (hip2, knee2, ...). They copy the near side unless set.

export type Angles = {
  trunk: number;
  hip: number;
  knee: number;
  ankle: number;
  shoulder: number;
  elbow: number;
  wrist: number;
  neck: number;
  hip2: number;
  knee2: number;
  ankle2: number;
  shoulder2: number;
  elbow2: number;
};

export const ANGLE_NAMES = ["trunk", "hip", "knee", "ankle", "shoulder", "elbow", "wrist", "neck", "hip2", "knee2", "ankle2", "shoulder2", "elbow2"] as const;
export type AngleName = (typeof ANGLE_NAMES)[number];

export type Pt = { x: number; y: number };

/** Segment lengths for a 180 cm figure, after Winter (2009) proportions, rounded. */
export const SEG = {
  trunk: 52, // hip joint to shoulder joint
  neck: 9, // shoulder joint to the base of the head
  headR: 10.5,
  thigh: 44,
  shank: 44,
  upper: 31,
  fore: 26,
  grip: 4, // wrist to the centre of the grip
  // The foot in its own frame (x along the foot, y up), from the ankle joint.
  heel: { x: -6, y: -7 },
  ball: { x: 14, y: -7 },
  toe: { x: 20, y: -7 },
  /** Toes, from the ball of the foot. They stay flat on the floor when the heel lifts. */
  toes: 6,
};

/** How long the arms look in a side view. Wide grips foreshorten them. */
export type ArmView = { upper: number; fore: number };
export const FULL_ARMS: ArmView = { upper: 1, fore: 1 };

export type Joints = {
  hip: Pt;
  shoulder: Pt;
  head: Pt;
  knee: Pt;
  ankle: Pt;
  heel: Pt;
  ball: Pt;
  toe: Pt;
  elbow: Pt;
  wrist: Pt;
  grip: Pt;
  knee2: Pt;
  ankle2: Pt;
  heel2: Pt;
  ball2: Pt;
  toe2: Pt;
  elbow2: Pt;
  wrist2: Pt;
  grip2: Pt;
  /** Absolute segment directions, degrees. */
  dir: Record<"trunk" | "head" | "thigh" | "shank" | "foot" | "toes" | "upper" | "fore" | "hand" | "thigh2" | "shank2" | "foot2" | "toes2" | "upper2" | "fore2" | "hand2", number>;
};

export type JointName = Exclude<keyof Joints, "dir">;

export const rad = (d: number) => (d * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
export const dirv = (d: number): Pt => ({ x: Math.cos(rad(d)), y: Math.sin(rad(d)) });
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
export const along = (a: Pt, d: number, len: number): Pt => add(a, mul(dirv(d), len));
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const angleOf = (v: Pt) => deg(Math.atan2(v.y, v.x));
/** Wrap to (-180, 180]. */
export const wrap = (d: number) => {
  let x = ((d + 180) % 360 + 360) % 360 - 180;
  if (x === -180) x = 180;
  return x;
};
const local = (origin: Pt, d: number, p: Pt): Pt => {
  const c = Math.cos(rad(d));
  const s = Math.sin(rad(d));
  return { x: origin.x + p.x * c - p.y * s, y: origin.y + p.x * s + p.y * c };
};

export function withDefaults(a: Partial<Angles>): Angles {
  const n = (v: number | undefined, d: number) => (v === undefined || Number.isNaN(v) ? d : v);
  const hip = n(a.hip, 0);
  const knee = n(a.knee, 0);
  const ankle = n(a.ankle, 0);
  const shoulder = n(a.shoulder, 0);
  const elbow = n(a.elbow, 0);
  return {
    trunk: n(a.trunk, 0),
    hip,
    knee,
    ankle,
    shoulder,
    elbow,
    wrist: n(a.wrist, 0),
    neck: n(a.neck, 0),
    hip2: n(a.hip2, hip),
    knee2: n(a.knee2, knee),
    ankle2: n(a.ankle2, ankle),
    shoulder2: n(a.shoulder2, shoulder),
    elbow2: n(a.elbow2, elbow),
  };
}

/** Forward kinematics with the hip joint at the origin. */
function fkRaw(a: Angles, arms: ArmView): Joints {
  const hip = { x: 0, y: 0 };
  const tT = 90 - a.trunk;
  const shoulder = along(hip, tT, SEG.trunk);
  const tHead = tT - a.neck;
  const head = along(shoulder, tHead, SEG.neck + SEG.headR);

  const leg = (h: number, k: number, an: number) => {
    const tThigh = tT + 180 + h;
    const knee = along(hip, tThigh, SEG.thigh);
    const tShank = tThigh - k;
    const ankle = along(knee, tShank, SEG.shank);
    const tFoot = tShank + 90 + an;
    return { knee, ankle, heel: local(ankle, tFoot, SEG.heel), ball: local(ankle, tFoot, SEG.ball), toe: local(ankle, tFoot, SEG.toe), tThigh, tShank, tFoot };
  };
  const arm = (s: number, e: number) => {
    const tUpper = tT + 180 + s;
    const elbow = along(shoulder, tUpper, SEG.upper * arms.upper);
    const tFore = tUpper + e;
    const wrist = along(elbow, tFore, SEG.fore * arms.fore);
    const tHand = tFore + a.wrist;
    return { elbow, wrist, grip: along(wrist, tHand, SEG.grip), tUpper, tFore, tHand };
  };
  const L1 = leg(a.hip, a.knee, a.ankle);
  const L2 = leg(a.hip2, a.knee2, a.ankle2);
  const A1 = arm(a.shoulder, a.elbow);
  const A2 = arm(a.shoulder2, a.elbow2);
  return {
    hip,
    shoulder,
    head,
    knee: L1.knee,
    ankle: L1.ankle,
    heel: L1.heel,
    ball: L1.ball,
    toe: L1.toe,
    elbow: A1.elbow,
    wrist: A1.wrist,
    grip: A1.grip,
    knee2: L2.knee,
    ankle2: L2.ankle,
    heel2: L2.heel,
    ball2: L2.ball,
    toe2: L2.toe,
    elbow2: A2.elbow,
    wrist2: A2.wrist,
    grip2: A2.grip,
    dir: {
      trunk: tT,
      head: tHead,
      thigh: L1.tThigh,
      shank: L1.tShank,
      foot: L1.tFoot,
      toes: L1.tFoot,
      upper: A1.tUpper,
      fore: A1.tFore,
      hand: A1.tHand,
      thigh2: L2.tThigh,
      shank2: L2.tShank,
      foot2: L2.tFoot,
      toes2: L2.tFoot,
      upper2: A2.tUpper,
      fore2: A2.tFore,
      hand2: A2.tHand,
    },
  };
}

export type Anchor = { joint: JointName; at: Pt };

/** Forward kinematics, moved so the anchor joint sits at its fixed point (a planted foot, a hand on a bar). */
export function fk(a: Angles, anchor: Anchor, arms: ArmView = FULL_ARMS): Joints {
  const j = fkRaw(a, arms);
  const off = sub(anchor.at, j[anchor.joint]);
  const out = { dir: j.dir } as Joints;
  for (const k of Object.keys(j) as Array<keyof Joints>) {
    if (k === "dir") continue;
    (out as Record<string, Pt>)[k] = add(j[k] as Pt, off);
  }
  // Toes bend at the ball of the foot: on the floor they lie flat, in the air they follow the foot.
  for (const s of ["", "2"] as const) {
    const ball = out[`ball${s}`];
    const footDir = out.dir[`foot${s}`];
    const d = ball.y < 1 ? 0 : footDir;
    out.dir[`toes${s}`] = d;
    out[`toe${s}`] = along(ball, d, SEG.toes);
  }
  return out;
}

/**
 * Two-link inverse kinematics. Returns absolute directions of both links so the end reaches the target
 * (or points at it, fully straight, when out of reach). bend +1 puts the middle joint clockwise of the
 * root-to-target line, -1 counter-clockwise.
 */
export function ik2(root: Pt, target: Pt, l1: number, l2: number, bend: 1 | -1): { d1: number; d2: number; reached: boolean } {
  const v = sub(target, root);
  let d = Math.hypot(v.x, v.y);
  const reached = d <= l1 + l2 && d >= Math.abs(l1 - l2);
  d = Math.min(l1 + l2 - 1e-6, Math.max(Math.abs(l1 - l2) + 1e-6, d));
  const base = angleOf(v);
  const a1 = deg(Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const d1 = base - bend * a1;
  const m = along(root, d1, l1);
  const d2 = angleOf(sub(along(root, base, d), m));
  return { d1, d2, reached };
}

/** Arm angles that put the grip on a target. Elbow flexion comes out positive. */
export function solveArm(a: Angles, j: Joints, target: Pt, arms: ArmView, side: 1 | 2 = 1): Partial<Angles> {
  const l1 = SEG.upper * arms.upper;
  const l2 = SEG.fore * arms.fore + SEG.grip;
  // Elbow flexion positive means the forearm turns counter-clockwise from the upper arm: middle joint clockwise.
  const { d1, d2 } = ik2(j.shoulder, target, l1, l2, 1);
  const tT = j.dir.trunk;
  const shoulder = wrap(d1 - tT - 180);
  const elbow = wrap(d2 - d1);
  return side === 1 ? { shoulder, elbow, wrist: 0 } : { shoulder2: shoulder, elbow2: elbow };
}

/** Leg angles that put the ankle on a target, knee forward. */
export function solveLeg(j: Joints, target: Pt, side: 1 | 2 = 1): Partial<Angles> {
  // Knee flexion positive means the shank turns clockwise from the thigh: middle joint counter-clockwise.
  const { d1, d2 } = ik2(j.hip, target, SEG.thigh, SEG.shank, -1);
  const hip = wrap(d1 - j.dir.trunk - 180);
  const knee = wrap(d1 - d2);
  return side === 1 ? { hip, knee } : { hip2: hip, knee2: knee };
}

/** Ankle angle that sets the foot to an absolute direction (0 = flat, pointing forward). */
export function ankleFor(shankDir: number, footDir: number) {
  return wrap(footDir - shankDir - 90);
}

/** Bisection on a monotonic function. */
export function bisect(f: (x: number) => number, lo: number, hi: number, iters = 60) {
  let flo = f(lo);
  for (let i = 0; i < iters; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Relative joint angles measured from positions, the same way the video script measures them. */
export function measure(j: Joints): Angles {
  const tT = j.dir.trunk;
  const seg = (a: Pt, b: Pt) => angleOf(sub(b, a));
  const tThigh = seg(j.hip, j.knee);
  const tShank = seg(j.knee, j.ankle);
  const tFoot = seg(j.heel, j.ball);
  const tUpper = seg(j.shoulder, j.elbow);
  const tFore = seg(j.elbow, j.wrist);
  const tThigh2 = seg(j.hip, j.knee2);
  const tShank2 = seg(j.knee2, j.ankle2);
  const tFoot2 = seg(j.heel2, j.ball2);
  const tUpper2 = seg(j.shoulder, j.elbow2);
  const tFore2 = seg(j.elbow2, j.wrist2);
  return {
    trunk: wrap(90 - tT),
    hip: wrap(tThigh - tT - 180),
    knee: wrap(tThigh - tShank),
    ankle: wrap(tFoot - tShank - 90),
    shoulder: wrap(tUpper - tT - 180),
    elbow: wrap(tFore - tUpper),
    wrist: wrap(seg(j.wrist, j.grip) - tFore),
    neck: wrap(tT - seg(j.shoulder, j.head)),
    hip2: wrap(tThigh2 - tT - 180),
    knee2: wrap(tThigh2 - tShank2),
    ankle2: wrap(tFoot2 - tShank2 - 90),
    shoulder2: wrap(tUpper2 - tT - 180),
    elbow2: wrap(tFore2 - tUpper2),
  };
}

// ---------------------------------------------------------------------------------------------
// Timing

export type Ease = "inOut" | "linear" | "in" | "out";
export const ease = (e: Ease, t: number) => {
  if (e === "linear") return t;
  if (e === "in") return 1 - Math.cos((t * Math.PI) / 2);
  if (e === "out") return Math.sin((t * Math.PI) / 2);
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
};

/** A key: a time in seconds and some channel values. Channels missing from a key hold their last value. */
export type Key<C extends string> = { t: number; v: Partial<Record<C, number>>; ease?: Ease };

/** Sample keyed channels at time t (seconds). Each channel interpolates between the keys that set it. */
export function sampleKeys<C extends string>(keys: Key<C>[], t: number): Partial<Record<C, number>> {
  const out: Partial<Record<C, number>> = {};
  const names = new Set<C>();
  for (const k of keys) for (const n of Object.keys(k.v) as C[]) names.add(n);
  for (const n of names) {
    const ks = keys.filter((k) => k.v[n] !== undefined);
    if (t <= ks[0]!.t) {
      out[n] = ks[0]!.v[n]!;
      continue;
    }
    const last = ks[ks.length - 1]!;
    if (t >= last.t) {
      out[n] = last.v[n]!;
      continue;
    }
    for (let i = 0; i < ks.length - 1; i++) {
      const a = ks[i]!;
      const b = ks[i + 1]!;
      if (t >= a.t && t <= b.t) {
        const u = b.t === a.t ? 1 : ease(b.ease ?? "inOut", (t - a.t) / (b.t - a.t));
        out[n] = a.v[n]! + (b.v[n]! - a.v[n]!) * u;
        break;
      }
    }
  }
  return out;
}
