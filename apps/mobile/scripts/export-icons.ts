// Exports the tab icons from assets/icons/*.svg (drawn by scripts/draw-icons.ts) to PNGs at 1x, 2x and 3x, 25 pt.
// Inactive icons are black on transparent, tinted as template images on iOS and through the tab bar on Android.
// Selected icons keep their own colours (a purple hexagon, white glyph), with a light and a dark version.
//
//   bun scripts/export-icons.ts
import sharp from "sharp";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";

const dir = new URL("../assets/icons", import.meta.url).pathname;
const out = resolve(dir, "png");
mkdirSync(out, { recursive: true });

// Tab bar icons sit at 25 pt.
const POINTS: Record<string, number> = {};

for (const file of readdirSync(dir).filter((f) => f.endsWith(".svg"))) {
  const name = basename(file, ".svg");
  const pt = POINTS[name] ?? 25;
  const svg = readFileSync(resolve(dir, file));
  for (const scale of [1, 2, 3]) {
    const px = pt * scale;
    const suffix = scale === 1 ? "" : `@${scale}x`;
    // The hexagon is taller than wide (179.8 x 205.39): fix the height and keep the shape.
    await sharp(svg, { density: (72 * px) / 205.39 }).resize({ height: px }).png().toFile(resolve(out, `${name}${suffix}.png`));
  }
  console.log(`${name}: ${pt} pt`);
}
