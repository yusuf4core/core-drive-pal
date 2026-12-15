// The keyframe format: joint angles at a few frames, linear in between. Authored clips and video captures both
// end up in it, and the renderer and the checks read nothing else.
import { ANGLE_NAMES, withDefaults, type Anchor, type Angles, type ArmView } from "./rig.ts";
import { frameCount, FPS, type Exercise } from "./exercises.ts";

export type KeyframeFile = {
  id: string;
  name: string;
  status: "needs coach review" | "signed off";
  source: string;
  fps: number;
  frames: number;
  loop: boolean;
  anchor: Anchor;
  arms: ArmView;
  channels: readonly string[];
  /** [frame, ...one value per channel], degrees to 0.1. */
  keys: number[][];
};

/** Greedy decimation: keep the fewest frames whose straight-line interpolation stays within tol degrees. */
export function decimate(rows: number[][], tol: number): number[] {
  const keep = [0];
  let start = 0;
  while (start < rows.length - 1) {
    let end = start + 1;
    for (let cand = start + 2; cand < rows.length; cand++) {
      let ok = true;
      for (let f = start + 1; f < cand && ok; f++) {
        const u = (f - start) / (cand - start);
        for (let c = 0; c < rows[0]!.length; c++) {
          const v = rows[start]![c]! + (rows[cand]![c]! - rows[start]![c]!) * u;
          if (Math.abs(v - rows[f]![c]!) > tol) {
            ok = false;
            break;
          }
        }
      }
      if (!ok) break;
      end = cand;
    }
    keep.push(end);
    start = end;
  }
  return keep;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Bake an authored exercise to keyframes. Frame `frames` (the loop end) is kept so the loop closes exactly. */
export function bake(ex: Exercise, tol = 0.3, fps = FPS): KeyframeFile {
  const n = frameCount(ex, fps);
  const rows: number[][] = [];
  for (let f = 0; f <= n; f++) {
    const a = ex.pose(f / fps);
    rows.push(ANGLE_NAMES.map((c) => a[c]));
  }
  const keep = decimate(rows, tol);
  return {
    id: ex.id,
    name: ex.name,
    status: "needs coach review",
    source: `authored from specs/${ex.id}.md`,
    fps,
    frames: n,
    loop: true,
    anchor: ex.anchor,
    arms: ex.arms,
    channels: ANGLE_NAMES,
    keys: keep.map((f) => [f, ...rows[f]!.map(round1)]),
  };
}

/** Joint angles at a frame, interpolated linearly between keys. */
export function anglesAt(kf: KeyframeFile, frame: number): Angles {
  const keys = kf.keys;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1]![0]! <= frame) i++;
  const a = keys[i]!;
  const b = keys[Math.min(i + 1, keys.length - 1)]!;
  const u = b[0]! === a[0]! ? 0 : Math.min(1, Math.max(0, (frame - a[0]!) / (b[0]! - a[0]!)));
  const out: Record<string, number> = {};
  kf.channels.forEach((c, k) => {
    out[c] = a[k + 1]! + (b[k + 1]! - a[k + 1]!) * u;
  });
  return withDefaults(out as Partial<Angles>);
}
