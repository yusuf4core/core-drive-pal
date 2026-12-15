// Which base movement each library exercise would be animated from, and how much work each one is.
// Usage: bun tools/coverage.ts   (writes out/coverage.json and prints a summary)
//
// A base movement is one set of joint-angle keyframes. An exercise uses it in one of three ways:
//   same      the same keyframes, other kit or grip (dumbbells for a barbell, a rope for a bar)
//   reanchor  the same joint keys with the body turned or supported differently (incline bench, seated, machine)
//   tweak     the base keys with a few changes (front squat: trunk more upright; sumo: wider stance)
// `front` marks movements that happen side to side: a side view cannot show them, they need a front view.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { EXERCISES } from "../../../packages/core/src/exercises.ts";

type Use = "base" | "same" | "reanchor" | "tweak";
type Entry = [base: string, use: Use, front?: true];

const PILOTED = ["squat", "hinge", "lying press", "vertical press", "bent row", "hanging pull", "split stance", "curl", "pushdown", "prone hold"];

const MAP: Record<string, Entry> = {
  // Piloted bases
  "back-squat": ["squat", "base"],
  "front-squat": ["squat", "tweak"],
  "goblet-squat": ["squat", "tweak"],
  "kb-goblet-squat": ["squat", "tweak"],
  "hack-squat": ["squat", "reanchor"],
  "leg-press": ["squat", "reanchor"],
  "pendulum-squat": ["squat", "reanchor"],
  "bodyweight-squat": ["squat", "same"],
  "box-squat": ["squat", "tweak"],
  rdl: ["hinge", "base"],
  "db-rdl": ["hinge", "same"],
  "conv-deadlift": ["hinge", "tweak"],
  "trap-bar-deadlift": ["hinge", "tweak"],
  "sumo-deadlift": ["hinge", "tweak", true],
  "back-extension": ["hinge", "reanchor"],
  "cable-pull-through": ["hinge", "same"],
  "bench-press": ["lying press", "base"],
  "incline-db": ["lying press", "reanchor"],
  "db-bench-press": ["lying press", "same"],
  "incline-bb-press": ["lying press", "reanchor"],
  "decline-bb-press": ["lying press", "reanchor"],
  "machine-chest-press": ["lying press", "reanchor"],
  "incline-machine-press": ["lying press", "reanchor"],
  "floor-press-db": ["lying press", "tweak"],
  "kb-floor-press": ["lying press", "tweak"],
  "close-grip-bench": ["lying press", "same"],
  "band-chest-press": ["lying press", "reanchor"],
  ohp: ["vertical press", "base"],
  "seated-db-press": ["vertical press", "reanchor"],
  "machine-shoulder-press": ["vertical press", "reanchor"],
  "kb-overhead-press": ["vertical press", "same"],
  "push-press": ["vertical press", "tweak"],
  "arnold-press": ["vertical press", "tweak", true],
  "landmine-press": ["vertical press", "tweak"],
  "barbell-row": ["bent row", "base"],
  "pendlay-row": ["bent row", "tweak"],
  "db-bent-over-row": ["bent row", "same"],
  "single-arm-db-row": ["bent row", "tweak"],
  "kb-gorilla-row": ["bent row", "tweak"],
  "t-bar-row": ["bent row", "same"],
  "meadows-row": ["bent row", "tweak"],
  "seal-row": ["bent row", "reanchor"],
  "chest-supported-row": ["bent row", "reanchor"],
  "weighted-pull-up": ["hanging pull", "base"],
  "neutral-pullup": ["hanging pull", "same"],
  "chin-up": ["hanging pull", "same"],
  "assisted-pullup": ["hanging pull", "reanchor"],
  "lat-pulldown": ["hanging pull", "reanchor"],
  "band-pulldown": ["hanging pull", "reanchor"],
  "split-squat": ["split stance", "reanchor"],
  "bw-split-squat": ["split stance", "base"],
  "chair-split-squat": ["split stance", "reanchor"],
  "walking-lunge": ["split stance", "tweak"],
  "reverse-lunge": ["split stance", "tweak"],
  "bw-reverse-lunge": ["split stance", "tweak"],
  "sandbag-lunge": ["split stance", "tweak"],
  "lunge-distance": ["split stance", "tweak"],
  "curtsy-lunge": ["split stance", "tweak", true],
  "db-bicep-curl": ["curl", "base"],
  "bb-bicep-curl": ["curl", "same"],
  "ez-bar-curl": ["curl", "same"],
  "hammer-curl": ["curl", "same"],
  "cable-bicep-curl": ["curl", "same"],
  "band-bicep-curl": ["curl", "same"],
  "reverse-curl": ["curl", "same"],
  "incline-db-curl": ["curl", "reanchor"],
  "preacher-curl": ["curl", "reanchor"],
  "concentration-curl": ["curl", "reanchor"],
  "cable-tricep-pushdown": ["pushdown", "base"],
  "rope-tricep-pushdown": ["pushdown", "same"],
  "band-tricep-pushdown": ["pushdown", "same"],
  "front-plank": ["prone hold", "base"],

  // Bases not yet animated
  "push-up": ["push-up", "base"],
  "incline-push-up": ["push-up", "reanchor"],
  "decline-push-up": ["push-up", "reanchor"],
  "weighted-push-up": ["push-up", "same"],
  "diamond-push-up": ["push-up", "same"],
  "plyo-push-up": ["push-up", "tweak"],
  "pike-push-up": ["push-up", "tweak"],
  "chest-dip": ["dip", "base"],
  "bench-dip": ["dip", "reanchor"],
  "cable-chest-fly": ["chest fly", "base", true],
  "low-to-high-fly": ["chest fly", "tweak", true],
  "high-to-low-fly": ["chest fly", "tweak", true],
  "pec-deck-fly": ["chest fly", "reanchor", true],
  "db-chest-fly": ["chest fly", "reanchor", true],
  "db-pullover": ["pullover", "base"],
  "lateral-raise": ["lateral raise", "base", true],
  "cable-lateral-raise": ["lateral raise", "same", true],
  "machine-lateral-raise": ["lateral raise", "reanchor", true],
  "band-lateral-raise": ["lateral raise", "same", true],
  "rear-delt-fly": ["rear delt fly", "base", true],
  "reverse-pec-deck": ["rear delt fly", "reanchor", true],
  "band-pull-apart": ["rear delt fly", "tweak", true],
  "face-pull": ["rear delt fly", "tweak", true],
  "upright-row-cable": ["upright row", "base"],
  "front-raise-db": ["front raise", "base"],
  "bb-shrug": ["shrug", "base", true],
  "cable-seated-row": ["seated row", "base"],
  "machine-row": ["seated row", "reanchor"],
  "band-row": ["seated row", "same"],
  "inverted-row": ["inverted row", "base"],
  "table-row": ["inverted row", "same"],
  "towel-door-row": ["inverted row", "tweak"],
  "door-frame-row": ["inverted row", "tweak"],
  "straight-arm-pulldown": ["straight-arm pulldown", "base"],
  "overhead-cable-ext": ["overhead extension", "same"],
  "db-overhead-tricep": ["overhead extension", "base"],
  skullcrusher: ["overhead extension", "reanchor"],
  "wrist-curl": ["wrist curl", "base"],
  "leg-extension": ["leg extension", "base"],
  "leg-curl": ["leg curl", "base"],
  "lying-leg-curl": ["leg curl", "reanchor"],
  "nordic-negative": ["nordic curl", "base"],
  "nordic-curl": ["nordic curl", "same"],
  "sissy-squat": ["sissy squat", "base"],
  "step-up": ["step-up", "base"],
  "single-leg-rdl": ["single-leg hinge", "base"],
  "bw-single-leg-rdl": ["single-leg hinge", "same"],
  "hip-thrust": ["bridge", "reanchor"],
  "glute-bridge": ["bridge", "base"],
  "single-leg-bridge": ["bridge", "tweak"],
  "hamstring-walkout": ["bridge", "tweak"],
  "sliding-leg-curl": ["bridge", "tweak"],
  "kb-swing": ["swing", "base"],
  "cable-glute-kickback": ["kickback", "base"],
  "hip-abduction": ["hip abduction", "base", true],
  "banded-lateral-walk": ["hip abduction", "tweak", true],
  "calf-raise": ["calf raise", "base"],
  "seated-calf-raise": ["calf raise", "reanchor"],
  "single-leg-db-calf-raise": ["calf raise", "same"],
  "leg-press-calf-raise": ["calf raise", "reanchor"],
  "side-plank": ["side plank", "base", true],
  "mountain-climber": ["mountain climber", "base"],
  "ab-wheel-rollout": ["rollout", "base"],
  "dead-bug": ["supine core", "base"],
  "hollow-body-hold": ["supine core", "tweak"],
  "bicycle-crunch": ["supine core", "tweak", true],
  "hanging-knee-raise": ["hanging raise", "base"],
  "hanging-leg-raise": ["hanging raise", "tweak"],
  "toes-to-bar": ["hanging raise", "tweak"],
  "cable-crunch": ["kneeling crunch", "base"],
  "pallof-press": ["rotation", "tweak", true],
  "band-pallof-press": ["rotation", "tweak", true],
  "cable-woodchop": ["rotation", "base", true],
  "russian-twist": ["rotation", "tweak", true],
  "med-ball-rotation": ["rotation", "tweak", true],
  "med-ball-slam": ["slam", "base"],
  "farmers-carry": ["loaded walk", "base"],
  "farmers-carry-distance": ["loaded walk", "same"],
  "suitcase-carry": ["loaded walk", "same", true],
  "overhead-carry": ["loaded walk", "tweak"],
  "backpack-carry": ["loaded walk", "same"],
  "sled-push": ["sled push", "base"],
  "sled-push-distance": ["sled push", "same"],
  "sled-pull-distance": ["sled pull", "base"],
  "power-clean": ["clean", "base"],
  "kb-clean-press": ["clean", "tweak"],
  "db-snatch": ["snatch", "base"],
  "thruster-db": ["thruster", "base"],
  "wall-ball": ["thruster", "tweak"],
  "bench-thruster-8": ["thruster", "same"],
  "jump-squat": ["jump", "tweak"],
  "box-jump": ["jump", "base"],
  "box-jump-over": ["jump", "tweak"],
  "broad-jump": ["jump", "tweak"],
  "skipping-rope": ["skipping", "base"],
  burpee: ["burpee", "base"],
  "burpee-reps": ["burpee", "same"],
  "burpee-broad-jump": ["burpee", "tweak"],
  "wall-walk": ["handstand", "tweak"],
  "handstand-hold": ["handstand", "base"],
  "run-thresh": ["run", "same"],
  "run-z2": ["run", "base"],
  "tempo-run": ["run", "same"],
  "hill-sprints": ["run", "tweak"],
  "run-distance": ["run", "same"],
  "run-minutes": ["run", "same"],
  "shuttle-run": ["run", "tweak"],
  "sport-run": ["run", "same"],
  "walk-minutes": ["walk", "base"],
  "hike-minutes": ["walk", "same"],
  "sport-walk": ["walk", "same"],
  "zone2-bike": ["cycle", "base"],
  "assault-bike-intervals": ["cycle", "tweak"],
  "bike-calories": ["cycle", "tweak"],
  "ride-minutes": ["cycle", "same"],
  "sport-ride": ["cycle", "same"],
  "bench-bike-5": ["cycle", "tweak"],
  "rowing-erg": ["rowing erg", "base"],
  "row-distance": ["rowing erg", "same"],
  "row-calories": ["rowing erg", "same"],
  "row-minutes": ["rowing erg", "same"],
  "bench-row-10": ["rowing erg", "same"],
  "ski-erg": ["ski erg", "base"],
  "ski-distance": ["ski erg", "same"],
  "swim-minutes": ["swim", "base"],
  "sport-swim": ["swim", "same"],
  "worlds-greatest-stretch": ["world’s greatest stretch", "base"],
  "cat-cow": ["cat-cow", "base"],
  "90-90-hip-switch": ["90/90 hip switch", "base", true],
  "couch-stretch": ["couch stretch", "base"],
  "thoracic-open-book": ["open book", "base", true],
  "band-shoulder-dislocate": ["shoulder pass-through", "base", true],
  "ankle-knee-to-wall": ["knee to wall", "base"],
  "pigeon-stretch": ["pigeon stretch", "base"],
  "downward-dog": ["downward dog", "base"],
  "childs-pose-lat": ["child’s pose", "base"],
  "sport-boxing": ["boxing", "base", true],
};

// Entries that are not one movement: a class, a mixed round, a team sport. They need an icon, not a clip.
const NOT_ONE_MOVEMENT = new Set(["mobility-flow", "conditioning-round", "bench-rounds-12", "sport-class", "sport-team", "sport-other"]);

export function coverage() {
  const missing = EXERCISES.filter((e) => !MAP[e.id] && !NOT_ONE_MOVEMENT.has(e.id)).map((e) => e.id);
  const bases: Record<string, { piloted: boolean; front: boolean; exercises: Record<Use, string[]> }> = {};
  for (const e of EXERCISES) {
    const m = MAP[e.id];
    if (!m) continue;
    const [base, use, front] = m;
    const b = (bases[base] ??= { piloted: PILOTED.includes(base), front: false, exercises: { base: [], same: [], reanchor: [], tweak: [] } });
    b.exercises[use].push(e.id);
    if (front && use === "base") b.front = true;
  }
  const rows = Object.entries(bases)
    .map(([name, b]) => {
      const all = Object.values(b.exercises).flat();
      return { name, piloted: b.piloted, front: b.front, total: all.length, ...Object.fromEntries(Object.entries(b.exercises).map(([k, v]) => [k, v.length])) } as {
        name: string;
        piloted: boolean;
        front: boolean;
        total: number;
        base: number;
        same: number;
        reanchor: number;
        tweak: number;
      };
    })
    .sort((a, b) => b.total - a.total);
  const frontOnly = EXERCISES.filter((e) => MAP[e.id]?.[2]).map((e) => e.id);
  return { library: EXERCISES.length, notOneMovement: [...NOT_ONE_MOVEMENT], missing, bases: rows, frontView: frontOnly };
}

if (import.meta.main) {
  const c = coverage();
  writeFileSync(join(import.meta.dir, "..", "out", "coverage.json"), JSON.stringify(c, null, 2) + "\n");
  const covered = c.bases.reduce((s, b) => s + b.total, 0);
  const pilot = c.bases.filter((b) => b.piloted);
  console.log(`${c.library} exercises, ${covered} mapped to ${c.bases.length} base movements, ${c.notOneMovement.length} not one movement.`);
  if (c.missing.length) console.log("Unmapped:", c.missing.join(", "));
  console.log(`Piloted bases cover ${pilot.reduce((s, b) => s + b.total, 0)} exercises.`);
  console.log(`Need a front view: ${c.frontView.length}`);
  for (const b of c.bases) console.log(`${b.piloted ? "*" : " "} ${b.name.padEnd(26)} ${String(b.total).padStart(3)}  same ${b.same} reanchor ${b.reanchor} tweak ${b.tweak}${b.front ? "  front view" : ""}`);
}
