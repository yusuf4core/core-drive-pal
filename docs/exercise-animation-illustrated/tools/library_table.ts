// bun tools/library_table.ts
// Writes LIBRARY.md: every exercise in the app's library (packages/core), and where its animation stands.
//   done         a clip exists for both bodies and every frame check passes (out/checks.json)
//   failed       a clip exists and a check fails; the reason is the failing rule
//   not started  no clip yet; the last column says which finished clip it could be built from
// A clip counts for a library exercise only where tools/muscle-weights.json maps it (`_library`).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EXERCISES, type Exercise } from "../../../packages/core/src/exercises.ts";
import { order, usage } from "./library_usage.ts";

const root = join(import.meta.dir, "..");
const library: Record<string, string> = JSON.parse(readFileSync(join(root, "tools", "muscle-weights.json"), "utf8"))._library;
const checksPath = join(root, "out", "checks.json");
type Check = { rule: string; pass: boolean; got: string; want: string };
const checks: Record<string, { rules: Check[] }> = existsSync(checksPath)
  ? JSON.parse(readFileSync(checksPath, "utf8"))
  : {};
const clipOf = new Map(Object.entries(library).map(([clip, id]) => [id, clip]));

// How a finished clip stands in for a library exercise that is not quite the same.
const NOTES: Record<string, string> = {
  "weighted-pull-up": "Shown without the added weight. The library has no plain pull-up.",
  "bw-reverse-lunge": "The clip steps forward, not back: the same bottom position and muscles. The library has no forward lunge.",
  "conv-deadlift": "Short arms make the start flatter-backed and deeper-kneed than on a real lifter: see the spec.",
};

// What is modelled so far, and the finished clip each pose family could start from.
const BASE: Record<string, string> = {
  bench: "bench-press", press: "overhead-press", pushup: "push-up", row: "barbell-row", pulldown: "lat-pulldown",
  pullup: "pull-up", curl: "dumbbell-curl", squat: "back-squat", hinge: "romanian-deadlift", lunge: "forward-lunge",
  plank: "plank", crunch: "cable-crunch", tricep: "overhead-cable-ext", leg_ext: "hip-abduction",
};
// Clips stopped on a rule I think is wrong: the rule stays as it is until Yusuf decides (see the clip's spec).
const BLOCKED: Record<string, string> = {
  "hack-squat": "The knee tracking rule cannot pass at a shoulder-width stance with the legs nearly straight; see specs/hack-squat.md.",
};
// Exercises not animated yet because what to show is Yusuf's call, not a rule's.
const HELD: Record<string, string> = {
  "conditioning-round":
    "held: cardio entry. The app’s cue says to use a bike, rower, rope or shuttles, so there is no single movement to " +
    "draw. Needs the same decision as the other cardio entries: what, if anything, to show.",
  "towel-door-row":
    "not for launch: Yusuf, 21 December 2026. The same risk as the door frame row: pulling on a door or its handle, " +
    "which can give way. Not drawn, and kept out of plans and swaps; bodyweight plans get floor back work instead " +
    "(prone Y-T-W raise, prone back extension, reverse snow angel).",
};
const MODELLED = new Set(["barbell", "dumbbell", "bodyweight", "cable"]);

function results(clip: string, body: string): Check[] | null {
  return checks[`${clip}.${body}`]?.rules ?? null;
}

function status(ex: Exercise): [string, string] {
  const clip = clipOf.get(ex.id);
  if (clip) {
    const failed: string[] = [];
    let seen = 0;
    for (const body of ["male", "female"]) {
      const r = results(clip, body);
      if (!r) continue;
      seen += 1;
      for (const c of r) if (!c.pass) failed.push(`${body}: ${c.rule} (${c.got}, must be ${c.want})`);
    }
    if (seen < 2) return ["not started", `Clip \`${clip}\` is mapped but has not been built for both bodies.`];
    if (failed.length && BLOCKED[ex.id]) return ["failed", `blocked: rule query. ${BLOCKED[ex.id]} Failing: ${failed.join("; ")}`];
    if (failed.length) return ["failed", failed.join("; ")];
    return ["done", `Clip \`${clip}\`. ${NOTES[ex.id] ?? ""}`.trim()];
  }
  if (HELD[ex.id]) return ["not started", HELD[ex.id]];
  if (ex.type !== "strength") return ["not started", "Cardio, sport or mobility entry: no lift to animate. Needs a decision on what, if anything, to show."];
  const base = BASE[ex.pose];
  const kit = MODELLED.has(ex.equipment) ? "" : ` Needs ${ex.equipment === "other" ? "its own" : `a ${ex.equipment}`} kit modelled.`;
  if (!base) return ["not started", `No finished clip in this family (${ex.pose}) to start from.${kit}`];
  return ["not started", `Could start from \`${base}\`.${kit}`];
}

const u = usage();
const byId = new Map(EXERCISES.map((e) => [e.id, e]));
const rows = order(u).map((id) => ({ ex: byId.get(id)!, s: status(byId.get(id)!) }));
const count = (s: string) => rows.filter((r) => r.s[0] === s).length;
const lifts = rows.filter((r) => r.ex.type === "strength");
const todo = lifts.filter((r) => r.s[0] !== "done");
let n = 0;
const place = new Map(todo.map((r) => [r.ex.id, ++n]));
const lines = [
  "# Exercise library: animation status",
  "",
  "Written by `bun tools/library_table.ts` from the app’s library (`packages/core/src/exercises.ts`), the clip map in",
  "`tools/muscle-weights.json`, the frame checks in `out/checks.json` and the plan engine (`tools/library_usage.ts`).",
  "Every clip is still marked needs coach review.",
  "",
  `${rows.length} exercises: ${count("done")} done, ${count("failed")} failed, ${count("not started")} not started.`,
  "",
  "The figures being redrawn as the muscle map are not counted here. They wait for approval: see `COACH_REVIEW.md`,",
  "“The rest of the library”.",
  "",
  "## The order",
  "",
  "Most used first, by what the plan engine prescribes. There is no record in the repository of what members really",
  "log, so this is the engine’s choice, not people’s.",
  "",
  "- **Starter** first: the exercises in the Starter plan (More energy, 3 days, beginner, under-18 rules). “gym” is the",
  "  plan as it comes when nothing is answered. “home” is the same plan for a member with dumbbells or no kit.",
  `- Then by **Plans**: of ${u.total} plans the engine builds (5 goals, 2 to 6 days, 3 levels of experience, 3 kinds of`,
  "  kit, under 18 and adult, plus every event plan at 3, 4 and 5 days, early and twelve weeks in), how many contain it.",
  "- Then the library’s own order.",
  "",
  "**Next** numbers the exercises still to do, in the order they will be done. Cardio, sport and mobility entries have",
  `no lift to animate and are not numbered. ${todo.length} lifts are left; ${todo.filter((r) => u.plans.has(r.ex.id) || u.starter.has(r.ex.id)).length} of them are in at least one plan.`,
  "",
  "| Next | Exercise | Library id | Kit | Starter | Plans | Status | Notes |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...rows.map(({ ex, s }) => `| ${place.get(ex.id) ?? ""} | ${ex.name} | \`${ex.id}\` | ${ex.equipment} | ${u.starter.get(ex.id) ?? ""} | ${u.plans.get(ex.id) ?? 0} | ${s[0]} | ${s[1]} |`),
  "",
];
writeFileSync(join(root, "LIBRARY.md"), lines.join("\n"));
console.log(`${rows.length} exercises: ${count("done")} done, ${count("failed")} failed, ${count("not started")} not started`);
