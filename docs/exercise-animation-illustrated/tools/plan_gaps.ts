// bun tools/plan_gaps.ts <core checkout> <statuses.json>
// Plan gaps with the exercises that are not done taken out of plans and swaps (21 December 2026).
// Gap rule from 22 December 2026 (Yusuf, after the third-pass review): a gap is a pattern missing from a week that the
// member's own kit could fill from the library. A pattern no library exercise for that kit trains (a vertical pull with
// dumbbells only, any pull with bodyweight only) is accepted, not a gap. Bodyweight plans are run without and with the
// optional resistance band.
//
// For every plan the engine builds (5 goals x 2 to 6 days x 3 kinds of kit x 3 levels x adult and under 18), this
// takes out every library exercise whose stills are not done (coach to check, blocked, not for launch: statuses.json
// maps library id to status) and asks which movement patterns the week still trains: vertical pull, horizontal
// pull, hinge, squat and push. Plans are grouped by kit and split (the strength days in the week). For each pattern
// missing anywhere it lists what would fill it from the done exercises the kit allows.
//
// Run against the PR 74 checkout, whose core keeps the door and table rows out of plans.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const core = process.argv[2];
const statuses: Record<string, string> = JSON.parse(readFileSync(process.argv[3], "utf8"));
const { EXERCISES, NOT_IN_PLANS_OR_SWAPS } = await import(join(core, "packages/core/src/exercises.ts"));
const { buildEnginePlan, defaultPlanAnswers } = await import(join(core, "packages/core/src/plan-engine.ts"));
const { allowedPlanExercise } = await import(join(core, "packages/core/src/training-plan.ts"));

const out = Object.entries(statuses).filter(([, s]) => s !== "done").map(([id]) => id);
const ALWAYS_OUT = new Set(NOT_IN_PLANS_OR_SWAPS as Set<string>);

type Pattern = "vertical pull" | "horizontal pull" | "hinge" | "squat" | "push";
const PATTERNS: Pattern[] = ["vertical pull", "horizontal pull", "hinge", "squat", "push"];
const byId = new Map(EXERCISES.map((e: any) => [e.id, e]));
function pattern(e: any): Pattern | null {
  if (e.movementPattern === "pull") {
    if (e.pose === "pulldown" || e.pose === "pullup") return "vertical pull";
    if (e.pose === "row") return "horizontal pull";
    return null; // curls, shrugs, Y-T-W, snow angels: counted below as upper-back work, not a row
  }
  if (e.movementPattern === "hinge") return "hinge";
  if (e.movementPattern === "squat" || e.movementPattern === "lunge") return "squat";
  if (e.movementPattern === "push") return "push";
  return null;
}
const UPPER_BACK = (e: any) => e.muscleGroup === "back" && e.movementPattern === "pull" && pattern(e) === null;

const KITS: Record<string, { equipment: string; bands?: boolean }> = { gym: { equipment: "gym" }, dumbbells: { equipment: "dumbbells" }, bodyweight: { equipment: "bodyweight" }, "bodyweight + band": { equipment: "bodyweight", bands: true } };
const kitOk = (kit: string, e: any) => allowedPlanExercise(e, { split: "auto", experience: "intermediate", equipment: KITS[kit]!.equipment, bands: KITS[kit]!.bands, minutes: 60, injuries: [] }, 30);
const TODAY = "2026-12-14";
type Group = { plans: number; missing: Record<string, number>; seen: Record<Pattern, Set<string>>; upperBack: Set<string> };
function run(remove: boolean): Map<string, Group> {
const set = NOT_IN_PLANS_OR_SWAPS as Set<string>;
set.clear();
for (const id of ALWAYS_OUT) set.add(id);
if (remove) for (const id of out) set.add(id);
const groups = new Map<string, Group>();
for (const kitName of Object.keys(KITS))
  for (const goal of ["build", "perform", "maintain", "lose", "lean"])
    for (const days of [2, 3, 4, 5, 6])
      for (const experience of ["beginner", "intermediate", "advanced"])
        for (const age of [30, 17]) {
          let p: any;
          try {
            p = buildEnginePlan({ ...defaultPlanAnswers(), goal, days, equipment: KITS[kitName]!.equipment, bands: KITS[kitName]!.bands, experience, age }, { today: TODAY, startDate: TODAY });
          } catch {
            continue;
          }
          const strength = p.programme.days.filter((d: any) => d.exercises.some((x: any) => byId.get(x.id)?.type === "strength"));
          const split = strength.map((d: any) => String(d.title).replace(/ \+ .*/, "")).filter((t: string) => /full|upper|lower|push|pull|legs/i.test(t)).join(", ");
          const key = `${kitName} | ${split}`;
          const g = groups.get(key) ?? { plans: 0, missing: {}, seen: Object.fromEntries(PATTERNS.map((x) => [x, new Set()])) as any, upperBack: new Set() };
          g.plans++;
          const ids = strength.flatMap((d: any) => d.exercises.map((x: any) => x.id));
          for (const id of ids) {
            const e = byId.get(id);
            if (!e) continue;
            const pt = pattern(e);
            if (pt) g.seen[pt].add(id);
            if (UPPER_BACK(e)) g.upperBack.add(id);
            if (remove && pattern(e) === "horizontal pull") rowsSeen.add(id);
          }
          for (const pt of PATTERNS) if (!ids.some((id: string) => pattern(byId.get(id)) === pt)) g.missing[pt] = (g.missing[pt] ?? 0) + 1;
          groups.set(key, g);
        }
return groups;
}
const rowsSeen = new Set<string>();
const before = run(false);
const groups = run(true);

const done = (id: string) => statuses[id] === "done";
const fill = (kit: string, pt: Pattern) =>
  EXERCISES.filter((e: any) => e.type === "strength" && !e.event && pattern(e) === pt && kitOk(kit, e) && !(NOT_IN_PLANS_OR_SWAPS as Set<string>).has(e.id))
    .map((e: any) => `${e.id}${done(e.id) ? "" : statuses[e.id] ? ` (${statuses[e.id]})` : " (no stills yet)"}`);

const L: string[] = ["| Kit | Strength days | Plans | Missing (plans) | Gap: the kit could fill it | Accepted: nothing for this kit | Upper-back work | What could fill it (done unless marked) |", "| --- | --- | --- | --- | --- | --- | --- | --- |"];
const gaps: string[] = [];
for (const [key, g] of [...groups].sort()) {
  const [kit, split] = key.split(" | ");
  const miss = Object.entries(g.missing).map(([pt, n]) => `${pt} (${n} of ${g.plans})`);
  const fills = Object.keys(g.missing).map((pt) => {
    const f = fill(kit!, pt as Pattern);
    return `${pt}: ${f.length ? f.slice(0, 6).join(", ") : "nothing in the library for this kit"}`;
  });
  const gapPts = Object.keys(g.missing).filter((pt) => fill(kit!, pt as Pattern).length > 0);
  const accepted = Object.keys(g.missing).filter((pt) => !gapPts.includes(pt));
  if (gapPts.length) gaps.push(key);
  L.push(`| ${kit} | ${split} | ${g.plans} | ${miss.join("; ") || "none"} | ${gapPts.join(", ") || "none"} | ${accepted.join(", ") || ""} | ${[...g.upperBack].join(", ") || ""} | ${fills.join("; ")} |`);
}
L.push("", `Patterns: vertical pull is a pulldown or pull-up, horizontal pull a row, squat includes lunges. Y-T-W raises, snow angels, face pulls and shrugs are upper-back work, not a row.`, "", `Taken out of plans and swaps for this run (${out.length}): ${out.sort().join(", ")}.`);
L.push(`Groups with a gap: ${gaps.length} of ${groups.size}.`);
const md = L.join("\n") + "\n";
if (process.argv[4]) writeFileSync(process.argv[4], md);
console.log(md);
