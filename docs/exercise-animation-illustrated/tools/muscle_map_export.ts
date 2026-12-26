// bun tools/muscle_map_export.ts [--check]
// The one source for the figures' muscle regions: everything here is read from the app, nothing is retyped.
//   regions, names, zones      packages/core/src/muscle-regions.ts and exercises.ts (MuscleZone)
//   colours                    packages/core/src/muscle-colours.ts
//   shapes                     react-native-body-highlighter, the package the app's map draws (MIT, in
//                              apps/mobile/THIRD_PARTY_NOTICES.md), whose files are read from node_modules
//   primary and secondary      packages/core/src/exercises.ts, through exerciseMuscleWeights as the map uses it
// Writes tools/muscle-map.json. --check compares instead, and exits 1 when the file no longer matches the app.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { exerciseById, MUSCLE_LABELS } from "../../../packages/core/src/exercises.ts";
import { MUSCLE_SHADES } from "../../../packages/core/src/muscle-colours.ts";
import { partForRegion } from "../../../packages/core/src/muscle-map.ts";
import { exerciseMuscleWeights, MUSCLE_REGIONS, REGION_LABELS, ZONE_REGIONS } from "../../../packages/core/src/muscle-regions.ts";

const HERE = import.meta.dir;
const OUT = join(HERE, "muscle-map.json");
const mobile = join(HERE, "../../../apps/mobile/package.json");
const pkg = dirname(Bun.resolveSync("react-native-body-highlighter/package.json", dirname(mobile)));
const VIEWS = { "male-front": "bodyFront", "male-back": "bodyBack", "female-front": "bodyFemaleFront", "female-back": "bodyFemaleBack" };

type Part = { slug: string; path?: Record<string, string[]> };
const shapes: Record<string, Array<{ part: string; side: string; d: string[] }>> = {};
for (const [view, file] of Object.entries(VIEWS)) {
  const m = (await import(join(pkg, "dist/assets", `${file}.js`))) as Record<string, unknown>;
  const list = (Object.values((m.default as object) ?? m).find(Array.isArray) ?? m[file]) as Part[];
  shapes[view] = list.flatMap((p) => Object.entries(p.path ?? {}).filter(([, d]) => d.length).map(([side, d]) => ({ part: p.slug, side, d })));
}

const library = (JSON.parse(readFileSync(join(HERE, "muscle-weights.json"), "utf8")) as { _library: Record<string, string> })._library;
// Three exercises the app gains with its own branch (claude/exercise-stills-screen, PR 74), copied from exercises.ts
// there. Once that branch is merged the app's own entry is used and these are never read.
const PENDING: Record<string, { id: string; name: string; primaryMuscles: string[]; secondaryMuscles: string[] }> = {
  "prone-ytw-raise": { id: "prone-ytw-raise", name: "Prone Y-T-W raise", primaryMuscles: ["upper_back", "rear_delts"], secondaryMuscles: ["lower_back"] },
  "prone-back-extension": { id: "prone-back-extension", name: "Prone back extension", primaryMuscles: ["upper_back", "lower_back"], secondaryMuscles: ["glutes", "rear_delts"] },
  "reverse-snow-angel": { id: "reverse-snow-angel", name: "Reverse snow angel", primaryMuscles: ["upper_back", "rear_delts"], secondaryMuscles: ["lats", "lower_back"] },
};
const exercises: Record<string, unknown> = {};
for (const [clip, id] of Object.entries(library)) {
  const ex = exerciseById(id) ?? (PENDING[id] as unknown as ReturnType<typeof exerciseById>);
  if (!ex) continue; // added on the app branch, not here yet
  exercises[clip] = {
    id,
    name: ex.name,
    primary: ex.primaryMuscles,
    secondary: ex.secondaryMuscles,
    // What the app's own map colours for it: 1 primary, 0.5 secondary, traps, inner thighs and outer hips included.
    map: Object.fromEntries(exerciseMuscleWeights(ex).map((w) => [w.region, w.weight])),
  };
}

const map = {
  package: `react-native-body-highlighter ${JSON.parse(readFileSync(join(pkg, "package.json"), "utf8")).version}`,
  zones: Object.fromEntries(Object.entries(ZONE_REGIONS).map(([z, regions]) => [z, { name: MUSCLE_LABELS[z as keyof typeof MUSCLE_LABELS], regions }])),
  regions: Object.fromEntries(MUSCLE_REGIONS.map((r) => [r, { name: REGION_LABELS[r], drawn: partForRegion(r) }])),
  shades: MUSCLE_SHADES,
  shapes,
};
const sha = createHash("sha256").update(JSON.stringify(map)).digest("hex");
const text = `${JSON.stringify({ sha, ...map, exercises }, null, 1)}\n`;
if (process.argv.includes("--check")) {
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== text) {
    console.error("muscle-map.json no longer matches the app's muscle map: run bun tools/muscle_map_export.ts, then draw the figures again");
    process.exit(1);
  }
  console.log("muscle-map.json matches the app's muscle map", sha.slice(0, 12));
} else {
  writeFileSync(OUT, text);
  console.log("wrote muscle-map.json", sha.slice(0, 12), Object.keys(exercises).length, "exercises");
}
