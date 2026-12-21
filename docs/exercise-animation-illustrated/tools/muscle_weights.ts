// bun tools/muscle_weights.ts
// Writes tools/muscle-weights.json: for each exercise the pipeline animates, the app's muscle regions it works and
// their weights (1 primary, 0.5 secondary), straight from packages/core, so the tint matches the app's muscle map.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { exerciseById } from "../../../packages/core/src/exercises.ts";
import { exerciseMuscleWeights, MUSCLE_REGIONS } from "../../../packages/core/src/muscle-regions.ts";

// Pipeline exercise -> library exercise. There is no plain pull-up in the library: the weighted pull-up has the
// same muscles (lats and upper back primary, biceps and forearms secondary).
const LIBRARY: Record<string, string> = {
  "back-squat": "back-squat",
  "romanian-deadlift": "rdl",
  "pull-up": "weighted-pull-up",
  "bench-press": "bench-press",
  "overhead-press": "ohp",
  "barbell-row": "barbell-row",
  "push-up": "push-up",
  // No forward lunge in the library: the bodyweight reverse lunge is the same position and muscles.
  "forward-lunge": "bw-reverse-lunge",
  plank: "front-plank",
  "dumbbell-curl": "db-bicep-curl",
  "hip-thrust": "hip-thrust",
  "lat-pulldown": "lat-pulldown",
  "bodyweight-squat": "bodyweight-squat",
  "barbell-curl": "bb-bicep-curl",
  "close-grip-bench": "close-grip-bench",
  deadlift: "conv-deadlift",
  "hammer-curl": "hammer-curl",
  "goblet-squat": "goblet-squat",
  "lateral-raise": "lateral-raise",
  "chin-up": "chin-up",
  "dead-bug": "dead-bug",
  "dumbbell-row": "db-bent-over-row",
  "dumbbell-rdl": "db-rdl",
  "calf-raise": "calf-raise",
  "incline-dumbbell-press": "incline-db",
  "neutral-grip-pull-up": "neutral-pullup",
  "single-leg-bridge": "single-leg-bridge",
  "hanging-knee-raise": "hanging-knee-raise",
  "hanging-leg-raise": "hanging-leg-raise",
  "reverse-curl": "reverse-curl",
  "barbell-shrug": "bb-shrug",
  "incline-push-up": "incline-push-up",
  "decline-push-up": "decline-push-up",
  "diamond-push-up": "diamond-push-up",
  "lying-triceps-extension": "skullcrusher",
  "glute-bridge": "glute-bridge",
  "seated-dumbbell-press": "seated-db-press",
  "front-raise": "front-raise-db",
  "dumbbell-bench-press": "db-bench-press",
  "cable-crunch": "cable-crunch",
  "overhead-cable-ext": "overhead-cable-ext",
  "face-pull": "face-pull",
  "hack-squat": "hack-squat",
  "hip-abduction": "hip-abduction",
  "single-arm-db-row": "single-arm-db-row",
  "door-frame-row": "door-frame-row",
  // Added 21 December 2026 on the PR 74 branch (packages/core there); written into the JSON by hand until it merges.
  "prone-ytw-raise": "prone-ytw-raise",
  "prone-back-extension": "prone-back-extension",
  "reverse-snow-angel": "reverse-snow-angel",
  "pike-push-up": "pike-push-up",
  "bw-single-leg-rdl": "bw-single-leg-rdl",
  "single-leg-db-calf-raise": "single-leg-db-calf-raise",
  "table-row": "table-row",
  "db-overhead-tricep": "db-overhead-tricep",
  "single-leg-rdl": "single-leg-rdl",
  "rear-delt-fly": "rear-delt-fly",
  "sissy-squat": "sissy-squat",
  "hamstring-walkout": "hamstring-walkout",
  "curtsy-lunge": "curtsy-lunge",
  "thruster-db": "thruster-db",
  "split-squat": "split-squat",
  "chest-supported-row": "chest-supported-row",
  "cable-chest-fly": "cable-chest-fly",
  "db-pullover": "db-pullover",
  "reverse-lunge": "reverse-lunge",
  "sliding-leg-curl": "sliding-leg-curl",
  "lying-leg-curl": "lying-leg-curl",
  "chair-split-squat": "chair-split-squat",
  "pec-deck-fly": "pec-deck-fly",
  "leg-extension": "leg-extension",
  "leg-curl": "leg-curl",
  "db-chest-fly": "db-chest-fly",
  "incline-db-curl": "incline-db-curl",
  "pallof-press": "pallof-press",
  "trap-bar-deadlift": "trap-bar-deadlift",
  "cable-seated-row": "cable-seated-row",
  "bench-dip": "bench-dip",
};

const out: Record<string, unknown> = { _regions: MUSCLE_REGIONS, _library: LIBRARY };
for (const [clip, id] of Object.entries(LIBRARY)) {
  const ex = exerciseById(id);
  if (!ex) throw new Error(`not in the library: ${id}`);
  out[clip] = Object.fromEntries(exerciseMuscleWeights(ex).map((w) => [w.region, w.weight]));
}
writeFileSync(join(import.meta.dir, "muscle-weights.json"), `${JSON.stringify(out, null, 1)}\n`);
console.log(out);
