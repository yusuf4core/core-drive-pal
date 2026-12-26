// Writes src/streak-flame-png.generated.ts: the streak flame's PNGs for the home-screen widgets, drawn from
// STREAK_FLAME_PATH. Run after changing the path or the drawing: bun run flame:png
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { streakFlamePngSource } from "../src/streak-flame-draw.ts";

writeFileSync(join(import.meta.dir, "../src/streak-flame-png.generated.ts"), streakFlamePngSource());
console.log("Wrote packages/core/src/streak-flame-png.generated.ts");
