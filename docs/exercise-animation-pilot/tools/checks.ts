// Every frame of every clip, checked against the angle and path rules in its spec (specs/<id>.md, "Checks").
// Positions are centimetres, angles degrees, all measured from the keyframes as the renderer draws them.
import { angleOf, dist, fk, sub, SEG, type Angles, type Joints, type Pt } from "./rig.ts";
import { barOf, chinOf, EXERCISES, legGap, ROW_TOUCH, midfoot, trunkFront, type Exercise, type Phase } from "./exercises.ts";
import { anglesAt, type KeyframeFile } from "./keyframes.ts";

export type Frame = { f: number; t: number; a: Angles; j: Joints };
export type RuleResult = { rule: string; pass: boolean; got: string; want: string };
type Rule = (fr: Frame[], ex: Exercise) => RuleResult;

const fmt = (v: number) => (Math.abs(v) < 10 ? v.toFixed(1) : v.toFixed(0));
const inPhase = (fr: Frame[], ex: Exercise, name: string) => {
  const p = ex.phases.find((x) => x.name === name)!;
  return fr.filter((x) => x.t >= p.from - 1e-9 && x.t <= p.to + 1e-9);
};
/** The frame in the middle of a named phase. */
const at = (fr: Frame[], ex: Exercise, name: string) => {
  const ps = inPhase(fr, ex, name);
  return ps[Math.floor(ps.length / 2)]!;
};

/** A value must stay in [min, max] on every frame. */
const every = (rule: string, fn: (x: Frame) => number, min: number, max: number): Rule => (fr) => {
  const v = fr.map(fn);
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  return { rule, pass: lo >= min && hi <= max, got: `${fmt(lo)} to ${fmt(hi)}`, want: `${min} to ${max}, every frame` };
};
/** A value in the middle of a phase (a key position) must be in [min, max]. */
const key = (rule: string, phase: string, fn: (x: Frame) => number, min: number, max: number): Rule => (fr, ex) => {
  const v = fn(at(fr, ex, phase));
  return { rule, pass: v >= min && v <= max, got: fmt(v), want: `${min} to ${max} at ${phase}` };
};
/** Peak (max) over the clip. */
const peak = (rule: string, fn: (x: Frame) => number, min: number, max: number): Rule => (fr) => {
  const v = Math.max(...fr.map(fn));
  return { rule, pass: v >= min && v <= max, got: fmt(v), want: `peak ${min} to ${max}` };
};
const trough = (rule: string, fn: (x: Frame) => number, min: number, max: number): Rule => (fr) => {
  const v = Math.min(...fr.map(fn));
  return { rule, pass: v >= min && v <= max, got: fmt(v), want: `lowest ${min} to ${max}` };
};
/** How much a value changes over the clip. */
const spread = (rule: string, fn: (x: Frame) => number, max: number, min = 0): Rule => (fr) => {
  const v = fr.map(fn);
  const s = Math.max(...v) - Math.min(...v);
  return { rule, pass: s <= max && s >= min, got: fmt(s), want: min > 0 ? `${min} to ${max}` : `at most ${max}` };
};
/** Lowering takes at least as long as lifting. */
const slowerDown: Rule = (_fr, ex) => {
  const ecc = ex.phases.filter((p) => p.kind === "eccentric").reduce((s, p) => s + p.to - p.from, 0);
  const con = ex.phases.filter((p) => p.kind === "concentric").reduce((s, p) => s + p.to - p.from, 0);
  return { rule: "Lowering is slower than lifting", pass: ecc >= con, got: `${ecc.toFixed(1)} s down, ${con.toFixed(1)} s up`, want: "down at least as long as up" };
};

// Measures
const footFlat = (x: Frame) => Math.max(Math.abs(x.j.heel.y), Math.abs(x.j.ball.y));
const barToMidfoot = (x: Frame) => barOf(x.j).x - midfoot(x.j).x;
const segFromVertical = (p: Pt, q: Pt) => {
  // 0 = vertical (either way up), 90 = horizontal.
  const d = Math.abs(angleOf(sub(q, p)));
  return Math.min(Math.abs(d - 90), Math.abs(d + 90 - 360), Math.abs(270 - d));
};
const lineAngle = (a: Pt, b: Pt, c: Pt) => {
  // Angle at b in the path a-b-c, 180 = straight.
  const v1 = sub(a, b);
  const v2 = sub(c, b);
  const d = Math.abs(angleOf(v1) - angleOf(v2));
  return d > 180 ? 360 - d : d;
};

const RULES: Record<string, Rule[]> = {
  "back-squat": [
    every("Bar stays over the midfoot (cm, + is forward)", barToMidfoot, -5, 5),
    every("Heels stay down, foot flat (cm off the floor)", footFlat, 0, 0.6),
    peak("Knee flexion at the bottom", (x) => x.a.knee, 110, 130),
    peak("Hip flexion at the bottom (thigh level + trunk lean)", (x) => x.a.hip, 115, 135),
    peak("Ankle dorsiflexion at the bottom", (x) => x.a.ankle, 20, 38),
    every("Trunk lean never past 50°", (x) => x.a.trunk, -5, 50),
    key("Hip crease at or below the top of the knee at the bottom (cm)", "bottom", (x) => x.j.knee.y - x.j.hip.y, 0, 12),
    key("Standing tall at the top: knee", "top", (x) => x.a.knee, -5, 5),
    slowerDown,
  ],
  "romanian-deadlift": [
    every("Bar stays over the midfoot (cm)", barToMidfoot, -4, 8),
    every("Heels stay down, foot flat (cm)", footFlat, 0, 0.6),
    every("Knees soft and nearly fixed: knee flexion", (x) => x.a.knee, 10, 35),
    spread("Knee angle changes little (no squatting the weight)", (x) => x.a.knee, 12),
    peak("Hip flexion at the bottom (Lee 2018: 80 ± 16)", (x) => x.a.hip, 64, 100),
    peak("Trunk lean at the bottom", (x) => x.a.trunk, 55, 80),
    key("Bar reaches between mid-shin and just above the knee (cm above the knee)", "bottom", (x) => barOf(x.j).y - x.j.knee.y, -22, 6),
    every("Arms straight: elbow", (x) => x.a.elbow, 0, 5),
    every("Arms close to vertical (° from vertical)", (x) => segFromVertical(x.j.shoulder, x.j.wrist), 0, 30),
    every("Bar slides down the legs (cm gap to thigh or shin)", (x) => legGap(x.j), -0.5, 4),
    slowerDown,
  ],
  "bench-press": [
    key("Bar touches the chest at the bottom (cm above the chest)", "touch", (x) => barOf(x.j).y - (x.j.shoulder.y + 11) - 1.5, 0, 3),
    key("Touch point on the lower chest (cm from shoulder towards hips)", "touch", (x) => barOf(x.j).x - x.j.shoulder.x, 6, 18),
    key("Lockout over the shoulder joint (cm)", "lockout", (x) => barOf(x.j).x - x.j.shoulder.x, -4, 4),
    key("Elbows straight at lockout", "lockout", (x) => x.a.elbow, 0, 12),
    every("Bar never drifts over the face (cm from shoulder)", (x) => barOf(x.j).x - x.j.shoulder.x, -3, 18),
    key("Forearm near vertical at the bottom (° from vertical)", "touch", (x) => segFromVertical(x.j.elbow, x.j.wrist), 0, 20),
    every("Hips stay on the bench (cm above the pad line)", (x) => x.j.hip.y - 56, -0.5, 0.5),
    every("Feet flat on the floor (cm)", footFlat, 0, 0.6),
    slowerDown,
  ],
  "overhead-press": [
    every("Bar stays over the midfoot (cm)", barToMidfoot, -6, 7),
    key("Bar starts on the front of the shoulders (cm in front)", "rack", (x) => barOf(x.j).x - x.j.shoulder.x, 3, 12),
    key("Lockout: bar over the shoulder joint (cm)", "lockout", (x) => barOf(x.j).x - x.j.shoulder.x, -5, 5),
    key("Lockout: elbows straight", "lockout", (x) => x.a.elbow, 0, 10),
    every("Bar clears the head (cm gap)", (x) => dist(barOf(x.j), x.j.head) - SEG.headR - 1.5, 0.5, 999),
    every("No big lean back: trunk", (x) => x.a.trunk, -10, 3),
    every("Strict: no knee dip", (x) => x.a.knee, 0, 5),
    every("Feet flat (cm)", footFlat, 0, 0.6),
  ],
  "barbell-row": [
    every("Trunk lean (torso a little above parallel)", (x) => x.a.trunk, 60, 80),
    spread("Torso still: no swinging", (x) => x.a.trunk, 3),
    every("Knees soft", (x) => x.a.knee, 15, 35),
    key("Arms straight at the bottom: elbow", "hang", (x) => x.a.elbow, 0, 12),
    key("Bar reaches the lower ribs (cm from the torso)", "squeeze", (x) => dist(barOf(x.j), trunkFront(x.j, ROW_TOUCH, 12)) - 1.5, 0, 3),
    every("Bar stays close to the midfoot (cm, drifts back to the ribs)", barToMidfoot, -18, 6),
    every("Feet flat (cm)", footFlat, 0, 0.6),
    every("Neck neutral with the trunk", (x) => x.a.neck, 0, 30),
    slowerDown,
  ],
  "pull-up": [
    key("Full hang at the bottom: elbow (side view)", "hang", (x) => x.a.elbow, 0, 15),
    key("Chin clears the bar at the top (cm)", "top", (x) => chinOf(x.j).y - 228, 0.5, 12),
    spread("Elbow range of motion (side view)", (x) => x.a.elbow, 160, 90),
    spread("No kipping: hip angle change", (x) => x.a.hip, 10),
    spread("No swinging: trunk angle change", (x) => x.a.trunk, 15),
    every("Head stays clear of the bar (cm)", (x) => dist(x.j.head, { x: 0, y: 228 }) - SEG.headR - 2.2, 0.5, 999),
    every("Feet off the floor (cm)", (x) => Math.min(x.j.toe.y, x.j.heel.y), 5, 999),
    slowerDown,
  ],
  lunge: [
    every("Front foot flat (cm)", footFlat, 0, 0.6),
    every("Back foot stays put: ball of foot drift (cm)", (x) => Math.hypot(x.j.ball2.x + 68, x.j.ball2.y), 0, 1),
    peak("Front knee flexion at the bottom (Comfort 2015: 117 ± 6)", (x) => x.a.knee, 105, 125),
    peak("Front hip flexion at the bottom (Comfort 2015: 93 ± 7)", (x) => x.a.hip, 75, 105),
    peak("Front ankle dorsiflexion (Comfort 2015: 25 ± 4)", (x) => x.a.ankle, 16, 33),
    every("Trunk upright", (x) => x.a.trunk, 0, 15),
    key("Back knee just off the floor at the bottom (cm)", "bottom", (x) => x.j.knee2.y - 6, 1, 10),
    every("Front knee no more than 6 cm past the toes (cm)", (x) => x.j.knee.x - x.j.toe.x, -999, 6),
    slowerDown,
  ],
  "dumbbell-curl": [
    every("Body still: trunk", (x) => x.a.trunk, -3, 3),
    every("Upper arm stays by the side: shoulder flexion", (x) => x.a.shoulder, -5, 15),
    spread("Elbow stays in place (cm it moves forward)", (x) => x.j.elbow.x, 5),
    key("Full extension at the bottom: elbow", "bottom", (x) => x.a.elbow, 0, 15),
    peak("Elbow flexion at the top", (x) => x.a.elbow, 120, 150),
    every("Wrist neutral", (x) => Math.abs(x.a.wrist), 0, 10),
    slowerDown,
  ],
  "cable-triceps-pushdown": [
    key("Start with forearms at or above level: elbow", "top", (x) => x.a.elbow, 85, 110),
    key("Elbows straight at the bottom", "lockout", (x) => x.a.elbow, 0, 10),
    every("Upper arms pinned: shoulder flexion", (x) => x.a.shoulder, -5, 20),
    spread("Elbows stay at the sides (cm the elbow moves)", (x) => Math.hypot(x.j.elbow.x, x.j.elbow.y), 3),
    every("Slight forward lean, held", (x) => x.a.trunk, 5, 25),
    spread("Torso still", (x) => x.a.trunk, 2),
    every("Feet flat (cm)", footFlat, 0, 0.6),
    slowerDown,
  ],
  plank: [
    every("Straight line shoulder, hip, ankle (180 = straight)", (x) => lineAngle(x.j.shoulder, x.j.hip, x.j.ankle), 170, 180),
    every("Hips not sagging: hip angle", (x) => x.a.hip, -5, 10),
    every("Knees straight", (x) => x.a.knee, 0, 5),
    every("Elbows under the shoulders (cm)", (x) => x.j.elbow.x - x.j.shoulder.x, -5, 5),
    every("Forearms flat on the floor (cm)", (x) => Math.abs(x.j.wrist.y - x.j.elbow.y), 0, 1),
    every("Toes on the floor (cm)", (x) => Math.abs(x.j.ball.y), 0, 0.6),
    every("Neck neutral", (x) => x.a.neck, -10, 15),
  ],
};

// Rules for every clip.
const COMMON: Rule[] = [
  (fr) => {
    const v = Math.max(...fr.map((x) => Math.min(x.j.heel.y, x.j.toe.y, x.j.heel2.y, x.j.toe2.y, x.j.knee.y - 6, x.j.knee2.y - 6, x.j.wrist.y - 3)));
    const low = Math.min(...fr.map((x) => Math.min(x.j.heel.y, x.j.toe.y, x.j.heel2.y, x.j.toe2.y, x.j.knee.y - 6, x.j.knee2.y - 6, x.j.wrist.y - 3.5, x.j.elbow.y - 4)));
    void v;
    return { rule: "Nothing goes through the floor (cm)", pass: low >= -0.6, got: fmt(low), want: "lowest point at or above -0.6" };
  },
  (fr, _ex) => {
    let worst = 0;
    for (let i = 1; i < fr.length; i++) {
      const dt = fr[i]!.t - fr[i - 1]!.t;
      for (const c of Object.keys(fr[i]!.a) as Array<keyof Angles>) worst = Math.max(worst, Math.abs(fr[i]!.a[c] - fr[i - 1]!.a[c]) / dt);
    }
    return { rule: "Smooth: no joint faster than 400°/s", pass: worst <= 400, got: `${fmt(worst)}°/s`, want: "at most 400°/s" };
  },
];

export function framesOf(kf: KeyframeFile, withEnd = false): Frame[] {
  const out: Frame[] = [];
  const last = withEnd ? kf.frames : kf.frames - 1;
  for (let f = 0; f <= last; f++) {
    const a = anglesAt(kf, f);
    out.push({ f, t: f / kf.fps, a, j: fk(a, kf.anchor, kf.arms) });
  }
  return out;
}

export function loopCloses(kf: KeyframeFile): RuleResult {
  const a = kf.keys[0]!;
  const b = kf.keys[kf.keys.length - 1]!;
  const gap = Math.max(...a.slice(1).map((v, i) => Math.abs(v - b[i + 1]!)));
  return { rule: "Loop closes (last frame meets the first)", pass: b[0] === kf.frames && gap <= 0.2, got: `${fmt(gap)}°`, want: "at most 0.2°" };
}

export function checkClip(kf: KeyframeFile, ex: Exercise = EXERCISES.find((e) => e.id === kf.id)!): RuleResult[] {
  const fr = framesOf(kf, true);
  return [...(RULES[ex.id] ?? []).map((r) => r(fr, ex)), ...COMMON.map((r) => r(fr, ex)), loopCloses(kf)];
}

export const rulesFor = (id: string) => RULES[id]?.length ?? 0;
export type { Phase };
