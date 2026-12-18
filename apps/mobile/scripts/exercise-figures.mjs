// Writes src/lib/exercise-figure-images.ts: one static require per still in assets/exercise-figures, so Metro bundles
// them. Run after adding or removing stills: node scripts/exercise-figures.mjs
import { readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, "..", "assets", "exercise-figures");
const files = readdirSync(dir).filter((f) => f.endsWith(".webp")).sort();
const lines = files.map((f) => `  "${f.replace(/\.webp$/, "")}": require("../../assets/exercise-figures/${f}"),`);
writeFileSync(
  join(here, "..", "src", "lib", "exercise-figure-images.ts"),
  `// Written by scripts/exercise-figures.mjs. Do not edit by hand.\n/* eslint-disable @typescript-eslint/no-require-imports */\nexport const FIGURE_IMAGES: Record<string, number> = {\n${lines.join("\n")}\n};\n`,
);
console.log(`${files.length} stills`);
