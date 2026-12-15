// The 10 pilot exercises. Each one is keyed from its form spec in ../specs, with constraints solved every frame
// (a planted foot stays planted, the bar stays over the midfoot, hands stay on the bar). The solved angles are what
// gets exported as keyframes; the renderer and the checks only ever read those keyframes.
import {
  add,
  along,
  ankleFor,
  bisect,
  dirv,
  fk,
  ik2,
  mul,
  sampleKeys,
  SEG,
  solveArm,
  solveLeg,
  withDefaults,
  wrap,
  type Anchor,
  type Angles,
  type ArmView,
  type Joints,
  type Key,
  type Pt,
} from "./rig.ts";

export type MuscleKey =
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "chest"
  | "abs"
  | "obliques"
  | "lats"
  | "upperBack"
  | "lowerBack"
  | "frontDelt"
  | "rearDelt"
  | "biceps"
  | "triceps"
  | "forearm";

export type Prop =
  | { kind: "barbell" }
  | { kind: "dumbbells" }
  | { kind: "bench"; top: number; from: number; to: number }
  | { kind: "pullupBar"; at: Pt }
  | { kind: "cable"; pulley: Pt; towerX: number; handle: "bar" }
  | { kind: "floor" };

/** Where the bar (or the handle) is, from the joints. */
export const barOf = (j: Joints) => j.grip;
export const midfoot = (j: Joints): Pt => ({ x: (j.heel.x + j.ball.x) / 2, y: 0 });
export const chinOf = (j: Joints): Pt => add(along(j.head, j.dir.head, -SEG.headR * 0.75), mul(dirv(j.dir.head - 90), 3.5));
/** A point on the front surface of the trunk, u from 0 (hip) to 1 (shoulder). */
export const trunkFront = (j: Joints, u: number, out = 12): Pt => along(along(j.hip, j.dir.trunk, SEG.trunk * u), j.dir.trunk - 90, out);

/** Gap from the bar to the front of the nearest leg segment (thigh or shin), allowing for limb and bar thickness. */
export const legGap = (j: Joints) => {
  const b = barOf(j);
  const segDist = (p: Pt, q: Pt) => {
    const v = { x: q.x - p.x, y: q.y - p.y };
    const u = Math.max(0, Math.min(1, ((b.x - p.x) * v.x + (b.y - p.y) * v.y) / (v.x * v.x + v.y * v.y)));
    return Math.hypot(b.x - (p.x + v.x * u), b.y - (p.y + v.y * u));
  };
  return Math.min(segDist(j.hip, j.knee) - 7.5, segDist(j.knee, j.ankle) - 5.5) - 1.5;
};

export type Phase = { name: string; from: number; to: number; kind: "concentric" | "eccentric" | "hold" };

export type Exercise = {
  id: string;
  name: string;
  libraryId: string;
  duration: number; // seconds, one loop
  phases: Phase[];
  anchor: Anchor;
  arms: ArmView;
  props: Prop[];
  muscles: { primary: MuscleKey[]; secondary: MuscleKey[] };
  /** Authored pose at time t, with constraints solved. */
  pose: (t: number) => Angles;
  /** Which joint angles are drawn from a projection (wide grips) and are not true sagittal angles. */
  projected?: string[];
};

const FPS_DEFAULT = 30;
export const FPS = FPS_DEFAULT;

// Floor contact: the ankle joint sits SEG.heel.y above the floor with the foot flat.
const ANKLE_AT: Pt = { x: 0, y: -SEG.heel.y };

/** Foot flat for a shank tilted forward by `lean` degrees. */
const flatFootAnkle = (lean: number) => lean;

// -------------------------------------------------------------------------------------------------
// Back squat (high bar)

const squatBar = (j: Joints) => add(along(j.shoulder, j.dir.trunk + 90, 6), mul(dirv(j.dir.trunk), -2));
const SQUAT_ARMS: ArmView = { upper: 0.55, fore: 0.6 };

function squatPose(t: number): Angles {
  const k = sampleKeys<"knee" | "lean">(
    [
      { t: 0, v: { knee: 0, lean: 0 } },
      { t: 2.0, v: { knee: 124, lean: 33 } },
      { t: 2.3, v: { knee: 124, lean: 33 } },
      { t: 3.5, v: { knee: 0, lean: 0 } },
      { t: 4.1, v: { knee: 0, lean: 0 } },
    ],
    t,
  );
  const knee = k.knee!;
  const lean = k.lean!;
  const tShank = 270 - lean;
  const tThigh = tShank + knee;
  const anchor = { joint: "ankle" as const, at: ANKLE_AT };
  const build = (trunk: number) => {
    const tT = 90 - trunk;
    return withDefaults({ trunk, hip: tThigh - tT - 180, knee, ankle: flatFootAnkle(lean) });
  };
  const trunk = bisect((tr) => {
    const j = fk(build(tr), anchor, SQUAT_ARMS);
    return squatBar(j).x - midfoot(j).x;
  }, -20, 80);
  let a = build(trunk);
  const j = fk(a, anchor, SQUAT_ARMS);
  // Hands wide on the bar: in a side view the arm folds behind the shoulder, so the elbow bends the other way.
  const { d1, d2 } = ik2Arm(j, squatBar(j), SQUAT_ARMS, -1);
  a = { ...a, shoulder: d1, elbow: d2, shoulder2: d1, elbow2: d2, neck: -5 };
  return a;
}

function ik2Arm(j: Joints, target: Pt, arms: ArmView, bend: 1 | -1) {
  const { d1, d2 } = ik2(j.shoulder, target, SEG.upper * arms.upper, SEG.fore * arms.fore + SEG.grip, bend);
  return { d1: wrap(d1 - j.dir.trunk - 180), d2: wrap(d2 - d1) };
}

// -------------------------------------------------------------------------------------------------
// Romanian deadlift

function rdlPose(t: number): Angles {
  const k = sampleKeys<"trunk" | "knee">(
    [
      { t: 0, v: { trunk: 2, knee: 15 } },
      { t: 2.5, v: { trunk: 74, knee: 22 } },
      { t: 2.8, v: { trunk: 74, knee: 22 } },
      { t: 4.3, v: { trunk: 2, knee: 15 } },
      { t: 4.8, v: { trunk: 2, knee: 15 } },
    ],
    t,
  );
  const anchor = { joint: "ankle" as const, at: ANKLE_AT };
  // Shins stay nearly vertical; the hips go back.
  const lean = 2;
  const tShank = 270 - lean;
  const tThigh = tShank + k.knee!;
  const tT = 90 - k.trunk!;
  const build = (shoulder: number) =>
    withDefaults({ trunk: k.trunk!, hip: tThigh - tT - 180, knee: k.knee!, ankle: flatFootAnkle(lean), shoulder, elbow: 0, neck: k.trunk! * 0.15 });
  // Straight arms, swung just enough to keep the bar over the midfoot, against the legs.
  let shoulder = bisect((s) => {
    const j = fk(build(s), anchor);
    return barOf(j).x - midfoot(j).x;
  }, k.trunk! - 45, k.trunk! + 20);
  // Where the thighs are in the way, the bar rides on them instead.
  if (legGap(fk(build(shoulder), anchor)) < 0.5) shoulder = bisect((s) => legGap(fk(build(s), anchor)) - 0.5, shoulder, k.trunk! + 30);
  return build(shoulder);
}

// -------------------------------------------------------------------------------------------------
// Bench press

const BENCH_TOP = 45;
const BENCH_HIP: Pt = { x: 0, y: BENCH_TOP + 11 };
const BENCH_ARMS: ArmView = { upper: 0.8, fore: 1 };

function benchPose(t: number): Angles {
  const sx = -SEG.trunk;
  const k = sampleKeys<"bx" | "by">(
    [
      { t: 0, v: { bx: sx, by: BENCH_HIP.y + 54.7 } },
      { t: 1.0, v: { bx: sx + 5, by: BENCH_HIP.y + 37 } },
      { t: 2.0, v: { bx: sx + 12, by: BENCH_HIP.y + 13.5 } },
      { t: 2.25, v: { bx: sx + 12, by: BENCH_HIP.y + 13.5 } },
      { t: 2.9, v: { bx: sx + 6, by: BENCH_HIP.y + 31 } },
      { t: 3.5, v: { bx: sx, by: BENCH_HIP.y + 54.7 } },
      { t: 4.0, v: { bx: sx, by: BENCH_HIP.y + 54.7 } },
    ],
    t,
  );
  const anchor = { joint: "hip" as const, at: BENCH_HIP };
  let a = withDefaults({ trunk: -90 });
  let j = fk(a, anchor, BENCH_ARMS);
  a = { ...a, ...solveLeg(j, { x: 40, y: -SEG.heel.y }), neck: 0 };
  j = fk(a, anchor, BENCH_ARMS);
  a = { ...a, ankle: ankleFor(j.dir.shank, 0) };
  a = { ...a, hip2: a.hip, knee2: a.knee, ankle2: a.ankle };
  j = fk(a, anchor, BENCH_ARMS);
  const arm = solveArm(a, j, { x: k.bx!, y: k.by! }, BENCH_ARMS);
  return { ...a, ...arm, shoulder2: arm.shoulder!, elbow2: arm.elbow! };
}

// -------------------------------------------------------------------------------------------------
// Overhead press (standing, strict)

const OHP_ARMS: ArmView = { upper: 0.92, fore: 1 };

function ohpPose(t: number): Angles {
  const k = sampleKeys<"bx" | "by" | "trunk" | "neck">(
    [
      { t: 0, v: { bx: 8, by: 149, trunk: 0, neck: 0 } },
      { t: 0.5, v: { bx: 7, by: 171, trunk: -6, neck: -14 } },
      { t: 1.2, v: { bx: 2, by: 205.4, trunk: 0, neck: 0 } },
      { t: 1.6, v: { bx: 2, by: 205.4, trunk: 0, neck: 0 } },
      { t: 2.4, v: { bx: 7, by: 171, trunk: -6, neck: -14 } },
      { t: 3.2, v: { bx: 8, by: 149, trunk: 0, neck: 0 } },
      { t: 3.6, v: { bx: 8, by: 149, trunk: 0, neck: 0 } },
    ],
    t,
  );
  const anchor = { joint: "ankle" as const, at: ANKLE_AT };
  // Legs straight and vertical; the lean back comes from the hips.
  let a = withDefaults({ trunk: k.trunk!, hip: k.trunk!, knee: 0, ankle: 0, neck: k.neck! });
  const j = fk(a, anchor, OHP_ARMS);
  const arm = solveArm(a, j, { x: k.bx!, y: k.by! }, OHP_ARMS);
  a = { ...a, ...arm, shoulder2: arm.shoulder!, elbow2: arm.elbow! };
  return a;
}

// -------------------------------------------------------------------------------------------------
// Barbell row (bent over)

const ROW_TRUNK = 70;
const ROW_KNEE = 25;
/** Where the bar touches: lower chest, 62% of the way from hip to shoulder. */
export const ROW_TOUCH = 0.62;

function rowBody(): { a: Angles; j: Joints } {
  const anchor = { joint: "ankle" as const, at: ANKLE_AT };
  const build = (lean: number) => {
    const tShank = 270 - lean;
    const tThigh = tShank + ROW_KNEE;
    const tT = 90 - ROW_TRUNK;
    return withDefaults({ trunk: ROW_TRUNK, hip: tThigh - tT - 180, knee: ROW_KNEE, ankle: flatFootAnkle(lean), shoulder: ROW_TRUNK, elbow: 3, neck: 25 });
  };
  const lean = bisect((l) => {
    const j = fk(build(l), anchor);
    return barOf(j).x - midfoot(j).x;
  }, -25, 30);
  const a = build(lean);
  return { a, j: fk(a, anchor) };
}

function rowPose(t: number): Angles {
  const { a, j } = rowBody();
  const bottom = barOf(j);
  const top = trunkFront(j, ROW_TOUCH, 12 + 2.5);
  const k = sampleKeys<"u">(
    [
      { t: 0, v: { u: 0 } },
      { t: 0.9, v: { u: 1 } },
      { t: 1.2, v: { u: 1 } },
      { t: 2.6, v: { u: 0 } },
      { t: 3.0, v: { u: 0 } },
    ],
    t,
  );
  const u = k.u!;
  const target = { x: bottom.x + (top.x - bottom.x) * u, y: bottom.y + (top.y - bottom.y) * u };
  const arm = solveArm(a, j, target, { upper: 1, fore: 1 });
  return { ...a, ...arm, shoulder2: arm.shoulder!, elbow2: arm.elbow! };
}

// -------------------------------------------------------------------------------------------------
// Pull-up (pronated, about shoulder width)

const BAR_AT: Pt = { x: 0, y: 228 };
const PULLUP_ARMS: ArmView = { upper: 0.75, fore: 0.9 };

function pullupPose(t: number): Angles {
  const k = sampleKeys<"sx" | "sy" | "trunk" | "neck" | "hip" | "knee">(
    [
      { t: 0, v: { sx: -1, sy: -50.45, trunk: 0, neck: 0, hip: 4, knee: 8 } },
      { t: 1.2, v: { sx: -11, sy: -9, trunk: -10, neck: -15, hip: 10, knee: 12 } },
      { t: 1.5, v: { sx: -11, sy: -9, trunk: -10, neck: -15, hip: 10, knee: 12 } },
      { t: 3.3, v: { sx: -1, sy: -50.45, trunk: 0, neck: 0, hip: 4, knee: 8 } },
      { t: 3.8, v: { sx: -1, sy: -50.45, trunk: 0, neck: 0, hip: 4, knee: 8 } },
    ],
    t,
  );
  let a = withDefaults({ trunk: k.trunk!, neck: k.neck!, hip: k.hip!, knee: k.knee!, ankle: -25 });
  const shoulderAt = add(BAR_AT, { x: k.sx!, y: k.sy! });
  const j = fk(a, { joint: "shoulder", at: shoulderAt }, PULLUP_ARMS);
  const arm = solveArm(a, j, BAR_AT, PULLUP_ARMS);
  a = { ...a, ...arm, shoulder2: arm.shoulder!, elbow2: arm.elbow! };
  return a;
}

// -------------------------------------------------------------------------------------------------
// Lunge (stationary split stance, front leg nearest the camera)

const BACK_BALL: Pt = { x: -68, y: 0 };

function lungePose(t: number): Angles {
  const k = sampleKeys<"hx" | "hy" | "trunk" | "foot">(
    [
      { t: 0, v: { hx: -30, hy: 89, trunk: 4, foot: -36 } },
      { t: 1.8, v: { hx: -24, hy: 52, trunk: 8, foot: -60 } },
      { t: 2.1, v: { hx: -24, hy: 52, trunk: 8, foot: -60 } },
      { t: 3.2, v: { hx: -30, hy: 89, trunk: 4, foot: -36 } },
      { t: 3.7, v: { hx: -30, hy: 89, trunk: 4, foot: -36 } },
    ],
    t,
  );
  const hipAt = { x: k.hx!, y: k.hy! };
  const foot = k.foot!;
  // Back ankle from the fixed ball of the foot and the foot angle.
  const c = Math.cos((foot * Math.PI) / 180);
  const s = Math.sin((foot * Math.PI) / 180);
  const ballLocal = SEG.ball;
  const back = { x: BACK_BALL.x - (ballLocal.x * c - ballLocal.y * s), y: BACK_BALL.y - (ballLocal.x * s + ballLocal.y * c) };
  let a = withDefaults({ trunk: k.trunk!, shoulder: k.trunk!, elbow: 4, neck: 0 });
  let j = fk(a, { joint: "hip", at: hipAt });
  a = { ...a, ...solveLeg(j, ANKLE_AT, 1), ...solveLeg(j, back, 2) };
  j = fk(a, { joint: "hip", at: hipAt });
  a = { ...a, ankle: ankleFor(j.dir.shank, 0), ankle2: ankleFor(j.dir.shank2, foot), shoulder2: k.trunk!, elbow2: 4 };
  return a;
}

// -------------------------------------------------------------------------------------------------
// Dumbbell curl (both arms)

function curlPose(t: number): Angles {
  const k = sampleKeys<"elbow" | "shoulder">(
    [
      { t: 0, v: { elbow: 8, shoulder: 0 } },
      { t: 1.0, v: { elbow: 138, shoulder: 8 } },
      { t: 1.3, v: { elbow: 138, shoulder: 8 } },
      { t: 3.3, v: { elbow: 8, shoulder: 0 } },
      { t: 3.6, v: { elbow: 8, shoulder: 0 } },
    ],
    t,
  );
  return withDefaults({ trunk: 0, hip: 2, knee: 2, ankle: 0, shoulder: k.shoulder!, elbow: k.elbow!, neck: 0 });
}

// -------------------------------------------------------------------------------------------------
// Cable triceps pushdown (straight bar, high pulley)

const PULLEY: Pt = { x: 42, y: 214 };

function pushdownPose(t: number): Angles {
  const k = sampleKeys<"elbow">(
    [
      { t: 0, v: { elbow: 100 } },
      { t: 0.9, v: { elbow: 5 } },
      { t: 1.2, v: { elbow: 5 } },
      { t: 2.7, v: { elbow: 100 } },
      { t: 3.0, v: { elbow: 100 } },
    ],
    t,
  );
  return withDefaults({ trunk: 12, hip: 16, knee: 8, ankle: 4, shoulder: 8, elbow: k.elbow!, neck: 5 });
}

// -------------------------------------------------------------------------------------------------
// Forearm plank (a hold, with a slow breath)

const PLANK_ELBOW: Pt = { x: 0, y: 4.2 };

function plankPose(t: number): Angles {
  const k = sampleKeys<"hip">(
    [
      { t: 0, v: { hip: 0 } },
      { t: 1.5, v: { hip: -2 } },
      { t: 3.0, v: { hip: 0 } },
    ],
    t,
  );
  const anchor = { joint: "elbow" as const, at: PLANK_ELBOW };
  const build = (trunk: number) => withDefaults({ trunk, hip: k.hip!, knee: 0, ankle: 8, shoulder: trunk, elbow: 90, neck: 0 });
  const trunk = bisect((tr) => fk(build(tr), anchor).ball.y, 60, 89);
  return build(trunk);
}

// -------------------------------------------------------------------------------------------------

const ankleAnchor = { joint: "ankle" as const, at: ANKLE_AT };
const floor: Prop = { kind: "floor" };

export const EXERCISES: Exercise[] = [
  {
    id: "back-squat",
    name: "Back squat",
    libraryId: "back-squat",
    duration: 4.1,
    phases: [
      { name: "descent", from: 0, to: 2.0, kind: "eccentric" },
      { name: "bottom", from: 2.0, to: 2.3, kind: "hold" },
      { name: "ascent", from: 2.3, to: 3.5, kind: "concentric" },
      { name: "top", from: 3.5, to: 4.1, kind: "hold" },
    ],
    anchor: ankleAnchor,
    arms: SQUAT_ARMS,
    props: [floor, { kind: "barbell" }],
    muscles: { primary: ["quads", "glutes"], secondary: ["hamstrings", "lowerBack"] },
    pose: squatPose,
    projected: ["shoulder", "elbow"],
  },
  {
    id: "romanian-deadlift",
    name: "Romanian deadlift",
    libraryId: "rdl",
    duration: 4.8,
    phases: [
      { name: "descent", from: 0, to: 2.5, kind: "eccentric" },
      { name: "bottom", from: 2.5, to: 2.8, kind: "hold" },
      { name: "ascent", from: 2.8, to: 4.3, kind: "concentric" },
      { name: "top", from: 4.3, to: 4.8, kind: "hold" },
    ],
    anchor: ankleAnchor,
    arms: { upper: 1, fore: 1 },
    props: [floor, { kind: "barbell" }],
    muscles: { primary: ["hamstrings", "glutes"], secondary: ["lowerBack", "forearm"] },
    pose: rdlPose,
  },
  {
    id: "bench-press",
    name: "Bench press",
    libraryId: "bench-press",
    duration: 4.0,
    phases: [
      { name: "descent", from: 0, to: 2.0, kind: "eccentric" },
      { name: "touch", from: 2.0, to: 2.25, kind: "hold" },
      { name: "press", from: 2.25, to: 3.5, kind: "concentric" },
      { name: "lockout", from: 3.5, to: 4.0, kind: "hold" },
    ],
    anchor: { joint: "hip", at: BENCH_HIP },
    arms: BENCH_ARMS,
    props: [floor, { kind: "bench", top: BENCH_TOP, from: -95, to: 22 }, { kind: "barbell" }],
    muscles: { primary: ["chest", "frontDelt", "triceps"], secondary: [] },
    pose: benchPose,
    projected: ["shoulder"],
  },
  {
    id: "overhead-press",
    name: "Overhead press",
    libraryId: "ohp",
    duration: 3.6,
    phases: [
      { name: "press", from: 0, to: 1.2, kind: "concentric" },
      { name: "lockout", from: 1.2, to: 1.6, kind: "hold" },
      { name: "lower", from: 1.6, to: 3.2, kind: "eccentric" },
      { name: "rack", from: 3.2, to: 3.6, kind: "hold" },
    ],
    anchor: ankleAnchor,
    arms: OHP_ARMS,
    props: [floor, { kind: "barbell" }],
    muscles: { primary: ["frontDelt", "triceps"], secondary: ["chest", "abs"] },
    pose: ohpPose,
  },
  {
    id: "barbell-row",
    name: "Barbell row",
    libraryId: "barbell-row",
    duration: 3.0,
    phases: [
      { name: "pull", from: 0, to: 0.9, kind: "concentric" },
      { name: "squeeze", from: 0.9, to: 1.2, kind: "hold" },
      { name: "lower", from: 1.2, to: 2.6, kind: "eccentric" },
      { name: "hang", from: 2.6, to: 3.0, kind: "hold" },
    ],
    anchor: ankleAnchor,
    arms: { upper: 1, fore: 1 },
    props: [floor, { kind: "barbell" }],
    muscles: { primary: ["lats", "upperBack"], secondary: ["rearDelt", "biceps", "lowerBack"] },
    pose: rowPose,
  },
  {
    id: "pull-up",
    name: "Pull-up",
    libraryId: "weighted-pull-up",
    duration: 3.8,
    phases: [
      { name: "pull", from: 0, to: 1.2, kind: "concentric" },
      { name: "top", from: 1.2, to: 1.5, kind: "hold" },
      { name: "lower", from: 1.5, to: 3.3, kind: "eccentric" },
      { name: "hang", from: 3.3, to: 3.8, kind: "hold" },
    ],
    anchor: { joint: "grip", at: BAR_AT },
    arms: PULLUP_ARMS,
    props: [{ kind: "pullupBar", at: BAR_AT }],
    muscles: { primary: ["lats"], secondary: ["biceps", "upperBack", "rearDelt"] },
    pose: pullupPose,
    projected: ["shoulder", "elbow"],
  },
  {
    id: "lunge",
    name: "Lunge",
    libraryId: "bw-split-squat",
    duration: 3.7,
    phases: [
      { name: "descent", from: 0, to: 1.8, kind: "eccentric" },
      { name: "bottom", from: 1.8, to: 2.1, kind: "hold" },
      { name: "ascent", from: 2.1, to: 3.2, kind: "concentric" },
      { name: "top", from: 3.2, to: 3.7, kind: "hold" },
    ],
    anchor: ankleAnchor,
    arms: { upper: 1, fore: 1 },
    props: [floor, { kind: "dumbbells" }],
    muscles: { primary: ["quads", "glutes"], secondary: ["hamstrings"] },
    pose: lungePose,
  },
  {
    id: "dumbbell-curl",
    name: "Dumbbell curl",
    libraryId: "db-bicep-curl",
    duration: 3.6,
    phases: [
      { name: "curl", from: 0, to: 1.0, kind: "concentric" },
      { name: "top", from: 1.0, to: 1.3, kind: "hold" },
      { name: "lower", from: 1.3, to: 3.3, kind: "eccentric" },
      { name: "bottom", from: 3.3, to: 3.6, kind: "hold" },
    ],
    anchor: ankleAnchor,
    arms: { upper: 1, fore: 1 },
    props: [floor, { kind: "dumbbells" }],
    muscles: { primary: ["biceps"], secondary: ["forearm"] },
    pose: curlPose,
  },
  {
    id: "cable-triceps-pushdown",
    name: "Cable triceps pushdown",
    libraryId: "cable-tricep-pushdown",
    duration: 3.0,
    phases: [
      { name: "push", from: 0, to: 0.9, kind: "concentric" },
      { name: "lockout", from: 0.9, to: 1.2, kind: "hold" },
      { name: "return", from: 1.2, to: 2.7, kind: "eccentric" },
      { name: "top", from: 2.7, to: 3.0, kind: "hold" },
    ],
    anchor: ankleAnchor,
    arms: { upper: 1, fore: 1 },
    props: [floor, { kind: "cable", pulley: PULLEY, towerX: 50, handle: "bar" }],
    muscles: { primary: ["triceps"], secondary: [] },
    pose: pushdownPose,
  },
  {
    id: "plank",
    name: "Plank",
    libraryId: "front-plank",
    duration: 3.0,
    phases: [{ name: "hold", from: 0, to: 3.0, kind: "hold" }],
    anchor: { joint: "elbow", at: PLANK_ELBOW },
    arms: { upper: 1, fore: 1 },
    props: [floor],
    muscles: { primary: ["abs", "obliques"], secondary: ["frontDelt", "quads"] },
    pose: plankPose,
  },
];

export const frameCount = (ex: Exercise, fps = FPS) => Math.round(ex.duration * fps);
