// Build everything in docs/exercise-animation-pilot from the exercise definitions:
//   keyframes/<id>.json, CHECKS.md, out/mp4, out/lottie, out/review (stills), out/review-grid-*.mp4, out/sizes.json
// Usage (from docs/exercise-animation-pilot): bun tools/build.ts [--only <id>] [--no-video]
//   bun tools/build.ts --keyframes path/to/capture.json --as back-squat   renders a captured clip with that exercise's props
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { Resvg } from "@resvg/resvg-js";
import { fk } from "./rig.ts";
import { EXERCISES, type Exercise } from "./exercises.ts";
import { anglesAt, bake, type KeyframeFile } from "./keyframes.ts";
import { checkClip } from "./checks.ts";
import { buildScene, cameraFor, THEMES, type Camera, type Layer, type Theme } from "./scene.ts";
import { frameSvg, layersSvg, lottie } from "./render.ts";

const ROOT = resolve(import.meta.dir, "..");
const OUT = join(ROOT, "out");
const SIZE = 540; // MP4 and Lottie canvas, px
const STATUS = "Needs coach review";
const args = process.argv.slice(2);
const arg = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const only = arg("--only");
const noVideo = args.includes("--no-video");
const tmp = join(process.env.TMPDIR ?? "/tmp", "exercise-animation-pilot");

for (const d of ["keyframes", "out/mp4", "out/lottie", "out/review"]) mkdirSync(join(ROOT, d), { recursive: true });

const png = (svg: string, width: number) => new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: true, defaultFontFamily: "Helvetica" } }).render().asPng();

function ffmpeg(dir: string, out: string, extra: string[] = []) {
  const r = spawnSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-framerate", "30", "-i", join(dir, "%04d.png"), "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", "-metadata", `comment=${STATUS}`, ...extra, out],
    { stdio: "inherit" },
  );
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${out}`);
}

type Clip = { ex: Exercise; kf: KeyframeFile; cam: Camera; scenes: Record<"light" | "dark", Layer[][]> };

function clipFor(ex: Exercise, kf: KeyframeFile): Clip {
  const joints = [];
  for (let f = 0; f <= kf.frames; f++) joints.push(fk(anglesAt(kf, f), kf.anchor, kf.arms));
  const cam = cameraFor(joints, ex.props, SIZE);
  const scenes = { light: [] as Layer[][], dark: [] as Layer[][] };
  for (const th of [THEMES.light, THEMES.dark]) for (const j of joints) scenes[th.name].push(buildScene({ ...ex, arms: kf.arms }, j, cam, th));
  return { ex, kf, cam, scenes };
}

const kb = (bytes: number) => Math.round(bytes / 102.4) / 10;

// -------------------------------------------------------------------------------------------------

const captured = arg("--keyframes");
const list = captured ? EXERCISES.filter((e) => e.id === arg("--as")) : only ? EXERCISES.filter((e) => e.id === only) : EXERCISES;
if (!list.length) throw new Error("No exercise matched");

const clips: Clip[] = [];
const checkLines: string[] = [];
let failures = 0;
const sizes: Record<string, Record<string, number>> = {};

for (const ex of list) {
  const kf: KeyframeFile = captured ? JSON.parse(readFileSync(captured, "utf8")) : bake(ex);
  if (!captured) writeFileSync(join(ROOT, "keyframes", `${ex.id}.json`), JSON.stringify(kf) + "\n");
  const results = checkClip(kf, ex);
  const bad = results.filter((r) => !r.pass);
  failures += bad.length;
  checkLines.push(`## ${ex.name}\n`, `${kf.frames} frames at ${kf.fps} fps, ${kf.keys.length} keyframes. ${bad.length ? `**${bad.length} failing**` : "All rules pass."} Status: ${STATUS.toLowerCase()}.\n`);
  checkLines.push("| Rule | Measured | Allowed | |", "| --- | --- | --- | --- |");
  for (const r of results) checkLines.push(`| ${r.rule} | ${r.got} | ${r.want} | ${r.pass ? "pass" : "**fail**"} |`);
  checkLines.push("");
  console.log(`${ex.id}: ${results.length - bad.length}/${results.length} rules pass`);
  for (const r of bad) console.log(`  FAIL ${r.rule}: ${r.got} (want ${r.want})`);

  const clip = clipFor(ex, kf);
  clips.push(clip);
  const tag = captured ? `${ex.id}-capture` : ex.id;
  sizes[ex.id] = { keyframes: statSync(captured ?? join(ROOT, "keyframes", `${ex.id}.json`)).size };

  for (const th of [THEMES.light, THEMES.dark]) {
    const scenes = clip.scenes[th.name];
    const lot = JSON.stringify(lottie(scenes, { name: `${ex.name} (${th.name})`, size: SIZE, fps: kf.fps, status: STATUS }));
    const lotPath = join(OUT, "lottie", `${tag}-${th.name}.json`);
    writeFileSync(lotPath, lot);
    sizes[ex.id]![`lottie_${th.name}`] = lot.length;
    sizes[ex.id]![`lottie_${th.name}_gzip`] = gzipSync(lot).length;

    // Review still: the middle of each phase, side by side.
    const picks = ex.phases.map((p) => Math.round(((p.from + p.to) / 2) * kf.fps));
    const tiles = (picks.length > 1 ? picks : [0, Math.round(kf.frames / 2)]).map((f) => scenes[f]!);
    const w = 270;
    const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * tiles.length}" height="${w}"><rect width="100%" height="100%" fill="${th.bg}"/>${tiles
      .map((t, i) => `<g transform="translate(${i * w} 0) scale(${w / SIZE})">${layersSvg(t)}</g>`)
      .join("")}</svg>`;
    writeFileSync(join(OUT, "review", `${tag}-${th.name}.png`), png(sheet, w * tiles.length));

    const mp4 = join(OUT, "mp4", `${tag}-${th.name}.mp4`);
    if (noVideo) {
      if (existsSync(mp4)) sizes[ex.id]![`mp4_${th.name}`] = statSync(mp4).size;
      continue;
    }
    const dir = join(tmp, `${tag}-${th.name}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    // Frames 0..N-1: frame N is frame 0 again, so the loop has no repeated frame.
    for (let f = 0; f < kf.frames; f++) writeFileSync(join(dir, `${String(f).padStart(4, "0")}.png`), png(frameSvg(scenes[f]!, SIZE, th.bg), SIZE));
    ffmpeg(dir, mp4);
    sizes[ex.id]![`mp4_${th.name}`] = statSync(mp4).size;
  }
}

// -------------------------------------------------------------------------------------------------
// The review grid: all clips side by side, each looping at its own length, light and dark.

function gridFrame(th: Theme, f: number, tile: number, cols: number) {
  const label = 34;
  const rows = Math.ceil(clips.length / cols);
  const W = tile * cols;
  const H = (tile + label) * rows;
  const parts = clips.map((c, i) => {
    const x = (i % cols) * tile;
    const y = Math.floor(i / cols) * (tile + label);
    const scene = c.scenes[th.name][f % c.kf.frames]!;
    return `<g transform="translate(${x} ${y}) scale(${tile / SIZE})">${layersSvg(scene)}</g>
      <text x="${x + 12}" y="${y + tile + 15}" font-family="Helvetica" font-size="14" font-weight="700" fill="${th.body}">${c.ex.name}</text>
      <text x="${x + 12}" y="${y + tile + 30}" font-family="Helvetica" font-size="11" fill="${th.muscle}">${STATUS}</text>`;
  });
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="${th.bg}"/>${parts.join("")}</svg>`, W };
}

if (!captured && !only && !noVideo) {
  for (const th of [THEMES.light, THEMES.dark]) {
    const dir = join(tmp, `grid-${th.name}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const total = 8 * 30;
    for (let f = 0; f < total; f++) {
      const g = gridFrame(th, f, 300, 5);
      writeFileSync(join(dir, `${String(f).padStart(4, "0")}.png`), png(g.svg, g.W));
    }
    ffmpeg(dir, join(OUT, `review-grid-${th.name}.mp4`));
    const still = gridFrame(th, 60, 300, 5);
    writeFileSync(join(OUT, `review-grid-${th.name}.png`), png(still.svg, still.W));
  }
}

if (!captured && !only) {
  writeFileSync(
    join(ROOT, "CHECKS.md"),
    [
      "# Automatic checks",
      "",
      "Generated by `bun tools/build.ts` from `tools/checks.ts`. Every frame of every clip is measured from its keyframes,",
      "exactly as it is drawn. Rules come from each spec's Checks section. All clips: needs coach review.",
      "",
      ...checkLines,
    ].join("\n"),
  );
  writeFileSync(join(OUT, "sizes.json"), JSON.stringify(sizes, null, 2) + "\n");
  console.log("\nSizes (KB):");
  for (const [id, s] of Object.entries(sizes))
    console.log(
      `${id.padEnd(24)} mp4 ${kb(s.mp4_light ?? 0)}/${kb(s.mp4_dark ?? 0)}  lottie ${kb(s.lottie_light!)} (gzip ${kb(s.lottie_light_gzip!)})  keyframes ${kb(s.keyframes!)}`,
    );
}
if (failures) {
  console.error(`\n${failures} rule(s) failing`);
  process.exit(1);
}
