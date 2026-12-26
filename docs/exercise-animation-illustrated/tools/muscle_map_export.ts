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

// The corrected woman's back (tools/map-proposal.json) is in the app through a patch on the package, on PR 74. Until
// that is merged this branch's package is unpatched, so the same six shapes are put in here. Afterwards this changes nothing.
const corrected = JSON.parse(readFileSync(join(HERE, "map-proposal.json"), "utf8")) as { changes: Array<{ view: string; part: string; side: string; index: number; d: string }> };
for (const c of corrected.changes) shapes[c.view]!.find((s) => s.part === c.part && s.side === c.side)!.d[c.index] = c.d;

const library = (JSON.parse(readFileSync(join(HERE, "muscle-weights.json"), "utf8")) as { _library: Record<string, string> })._library;
// Three exercises the app gains with its own branch (claude/exercise-stills-screen, PR 74), copied from exercises.ts
// there. Once that branch is merged the app's own entry is used and these are never read.
const PENDING: Record<string, { id: string; name: string; primaryMuscles: string[]; secondaryMuscles: string[] }> = {
  "prone-ytw-raise": { id: "prone-ytw-raise", name: "Prone Y-T-W raise", primaryMuscles: ["upper_back", "rear_delts"], secondaryMuscles: ["lower_back"] },
  "prone-back-extension": { id: "prone-back-extension", name: "Prone back extension", primaryMuscles: ["upper_back", "lower_back"], secondaryMuscles: ["glutes", "rear_delts"] },
  "reverse-snow-angel": { id: "reverse-snow-angel", name: "Reverse snow angel", primaryMuscles: ["upper_back", "rear_delts"], secondaryMuscles: ["lats", "lower_back"] },
};
// Exercises whose muscles change on the same branch (Yusuf, 26 December 2026): what they were, and what they are there.
// Once the app's own entry differs from `was` it is used as it is.
type Muscles = { primary: string[]; secondary: string[]; map: Record<string, number> };
const CHANGED: Record<string, { was: Muscles; now: Muscles }> = {
  "bb-shrug": {
    was: { primary: ["upper_back"], secondary: ["forearms"], map: { trapezius: 1, "upper-back": 1, forearm: 0.5 } },
    now: { primary: [], secondary: ["upper_back", "forearms"], map: { trapezius: 1, "upper-back": 0.5, forearm: 0.5 } },
  },
  "pike-push-up": {
    was: { primary: ["front_delts", "triceps"], secondary: ["upper_back"], map: { "front-deltoids": 1, triceps: 1, "upper-back": 0.5 } },
    now: { primary: ["front_delts"], secondary: ["triceps"], map: { "front-deltoids": 1, triceps: 0.5 } },
  },
  "face-pull": {
    was: { primary: ["rear_delts", "upper_back"], secondary: ["biceps"], map: { "back-deltoids": 1, "upper-back": 1, trapezius: 0.5, biceps: 0.5 } },
    now: { primary: ["rear_delts"], secondary: ["upper_back", "biceps"], map: { "back-deltoids": 1, "upper-back": 0.5, trapezius: 0.5, biceps: 0.5 } },
  },
  "reverse-curl": {
    was: { primary: ["forearms", "biceps"], secondary: [], map: { biceps: 1, forearm: 1 } },
    now: { primary: ["forearms"], secondary: ["biceps"], map: { biceps: 0.5, forearm: 1 } },
  },
  // Same movement, same muscles as the bodyweight version, which lists no calves (review of 26 December 2026).
  "single-leg-rdl": {
    was: { primary: ["hamstrings", "glutes"], secondary: ["abs", "calves"], map: { gluteal: 1, hamstring: 1, abs: 0.5, calves: 0.5 } },
    now: { primary: ["hamstrings", "glutes"], secondary: ["abs"], map: { gluteal: 1, hamstring: 1, abs: 0.5 } },
  },
  "bb-bicep-curl": {
    was: { primary: ["biceps"], secondary: ["forearms"], map: { biceps: 1, forearm: 0.5 } },
    now: { primary: ["biceps"], secondary: [], map: { biceps: 1 } },
  },
};
const exercises: Record<string, unknown> = {};
for (const [clip, id] of Object.entries(library)) {
  const ex = exerciseById(id) ?? (PENDING[id] as unknown as ReturnType<typeof exerciseById>);
  if (!ex) continue; // added on the app branch, not here yet
  // What the app's own map colours for it: 1 primary, 0.5 secondary, traps, inner thighs and outer hips included.
  const weights = Object.fromEntries(exerciseMuscleWeights(ex).map((w) => [w.region, w.weight]));
  // A muscle listed as primary that the map only counts as a helper is a helper here too (a shrug's upper back).
  const helps = ex.primaryMuscles.filter((z) => ZONE_REGIONS[z].every((r) => (weights[r] ?? 0) < 1));
  const own: Muscles = { primary: ex.primaryMuscles.filter((z) => !helps.includes(z)), secondary: [...helps, ...ex.secondaryMuscles], map: weights };
  const change = CHANGED[id];
  exercises[clip] = { id, name: ex.name, ...(change && JSON.stringify(own) === JSON.stringify(change.was) ? change.now : own) };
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
