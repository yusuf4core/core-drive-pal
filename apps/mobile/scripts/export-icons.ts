// Exports the tab and + Log icons from assets/icons/*.svg to PNG template images at 1x, 2x and 3x. The PNGs are
// black on transparent: iOS tints them as template images and Android tints them through the tab bar, so the same
// files serve both. Re-run after editing an SVG:
//
//   bun scripts/export-icons.ts
import sharp from "sharp";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";

const dir = new URL("../assets/icons", import.meta.url).pathname;
const out = resolve(dir, "png");
mkdirSync(out, { recursive: true });

// Points per icon: tab bar icons sit at 25 pt, the floating + at 28 pt.
const POINTS: Record<string, number> = { plus: 28 };

for (const file of readdirSync(dir).filter((f) => f.endsWith(".svg"))) {
  const name = basename(file, ".svg");
  const pt = POINTS[name] ?? 25;
  const svg = readFileSync(resolve(dir, file));
  for (const scale of [1, 2, 3]) {
    const px = pt * scale;
    const suffix = scale === 1 ? "" : `@${scale}x`;
    await sharp(svg, { density: (72 * px) / 24 }).resize(px, px).png().toFile(resolve(out, `${name}${suffix}.png`));
  }
  console.log(`${name}: ${pt} pt`);
}
