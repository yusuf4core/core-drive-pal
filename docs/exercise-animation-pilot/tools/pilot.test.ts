import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { add, along, ANGLE_NAMES, fk, measure, wrap, type Pt } from "./rig.ts";
import { EXERCISES } from "./exercises.ts";
import { anglesAt, bake, type KeyframeFile } from "./keyframes.ts";
import { checkClip } from "./checks.ts";

const ROOT = join(import.meta.dir, "..");

describe("exercise animation pilot", () => {
  for (const ex of EXERCISES) {
    test(`${ex.name}: every frame passes its spec's rules`, () => {
      const failing = checkClip(bake(ex), ex).filter((r) => !r.pass);
      expect(failing.map((r) => `${r.rule}: ${r.got} (want ${r.want})`)).toEqual([]);
    });

    test(`${ex.name}: committed keyframes match the definition`, () => {
      const onDisk = JSON.parse(readFileSync(join(ROOT, "keyframes", `${ex.id}.json`), "utf8")) as KeyframeFile;
      expect(onDisk).toEqual(JSON.parse(JSON.stringify(bake(ex))));
      expect(onDisk.status).toBe("needs coach review");
    });
  }

  test("measure() reads back the angles fk() was given", () => {
    for (const ex of EXERCISES) {
      const kf = bake(ex);
      for (const f of [0, Math.floor(kf.frames / 2)]) {
        const a = anglesAt(kf, f);
        const m = measure(fk(a, kf.anchor, kf.arms));
        // Toes and the foot only part company when the heel lifts; trunk, hips, knees and arms must match exactly.
        for (const c of ["trunk", "hip", "knee", "shoulder", "elbow", "neck", "hip2", "knee2"] as const) expect(Math.abs(wrap(m[c] - a[c]))).toBeLessThan(0.01);
      }
    }
  });

  // Synthetic MediaPipe landmarks drawn from the rig, filmed facing left, through the Python script and back.
  const python = spawnSync("python3", ["--version"]).status === 0;
  test.skipIf(!python)("video_to_keyframes.py recovers the angles of a known squat", () => {
    const ex = EXERCISES.find((e) => e.id === "back-squat")!;
    const kf = bake(ex);
    const W = 1080;
    const H = 1920;
    const px = (p: Pt): [number, number] => [(700 - p.x * 4) / W, (1500 - p.y * 4) / H]; // mirrored: faces left
    let seed = 7;
    const noise = () => {
      seed = (seed * 16807) % 2147483647;
      return ((seed / 2147483647) - 0.5) * 0.0006;
    };
    const frames = [];
    for (let f = 0; f <= kf.frames; f++) {
      const j = fk(anglesAt(kf, f), kf.anchor, kf.arms);
      const lm: number[][] = Array.from({ length: 33 }, () => [0, 0, 0.1]);
      const put = (i: number, p: Pt, v: number) => {
        const [x, y] = px(p);
        lm[i] = [x + noise(), y + noise(), v];
      };
      // Near side is the figure's left (the odd MediaPipe indices).
      put(0, add(j.head, along({ x: 0, y: 0 }, j.dir.head - 90, 8)), 0.99);
      put(7, j.head, 0.99);
      put(11, j.shoulder, 0.99);
      put(12, j.shoulder, 0.6);
      put(13, j.elbow, 0.99);
      put(14, j.elbow2, 0.6);
      put(15, j.wrist, 0.99);
      put(16, j.wrist2, 0.6);
      put(19, j.grip, 0.99);
      put(20, j.grip2, 0.6);
      put(23, j.hip, 0.99);
      put(24, j.hip, 0.6);
      put(25, j.knee, 0.99);
      put(26, j.knee2, 0.6);
      put(27, j.ankle, 0.99);
      put(28, j.ankle2, 0.6);
      put(29, j.heel, 0.99);
      put(30, j.heel2, 0.6);
      put(31, j.ball, 0.99);
      put(32, j.ball2, 0.6);
      frames.push({ t: f / kf.fps, lm });
    }
    const dir = mkdtempSync(join(tmpdir(), "pilot-"));
    const lmPath = join(dir, "landmarks.json");
    const outPath = join(dir, "kf.json");
    writeFileSync(lmPath, JSON.stringify({ video: "synthetic", fps: kf.fps, width: W, height: H, frames }));
    const r = spawnSync("python3", [join(import.meta.dir, "video_to_keyframes.py"), "angles", lmPath, outPath, "--id", "back-squat", "--cutoff", "6"], { encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(existsSync(outPath)).toBe(true);
    const got = JSON.parse(readFileSync(outPath, "utf8")) as KeyframeFile;
    expect(got.channels).toEqual([...ANGLE_NAMES]);
    let worst = 0;
    for (let f = 0; f <= kf.frames; f++) {
      const a = anglesAt(kf, f);
      const b = anglesAt(got, f);
      for (const c of ["trunk", "hip", "knee", "ankle"] as const) worst = Math.max(worst, Math.abs(wrap(a[c] - b[c])));
    }
    console.log(`video round trip: worst error ${worst.toFixed(2)}°`);
    expect(worst).toBeLessThan(3);
    // And the captured clip passes the same rules as the authored one.
    const failing = checkClip(got, ex).filter((x) => !x.pass && !x.rule.startsWith("Loop"));
    expect(failing.map((x) => `${x.rule}: ${x.got}`)).toEqual([]);
  });
});
