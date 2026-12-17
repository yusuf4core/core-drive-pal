// How often the plan engine puts each library exercise in a plan. Used by tools/library_table.ts to order the work.
//
//   starter   the exercise is in the Starter plan: what a member gets who skips the goal and training days in
//             onboarding (More energy, 3 days, beginner, under-18 rules). "gym" is the plan as it comes when the kit
//             question is skipped too; "home" is the same plan for a member who said dumbbells or no kit.
//   plans     of the plans the engine builds for every ordinary answer, how many contain the exercise:
//             5 goals x 2 to 6 days x 3 levels of experience x 3 kinds of kit x under 18 and adult (450 plans),
//             plus every event plan at 3, 4 and 5 days in its first week and twelve weeks in (114 plans).
//
// There is no record in the repository of what members really log, so this is what the engine prescribes, not what
// people do. Run alone to print the top of the list: bun tools/library_usage.ts
import { EXERCISES } from "../../../packages/core/src/exercises.ts";
import { defaultSessionMinutes, STARTER_DAYS, STARTER_GOAL } from "../../../packages/core/src/onboarding-flow.ts";
import { buildEnginePlan, defaultPlanAnswers, EVENT_IDS, type PlanAnswers } from "../../../packages/core/src/plan-engine.ts";

const TODAY = "2026-12-14"; // a Monday, so week 1 is a whole week
const KITS = ["gym", "dumbbells", "bodyweight"] as const;
const LEVELS = ["beginner", "intermediate", "advanced"] as const;

function ids(a: PlanAnswers, today = TODAY): Set<string> {
  const out = new Set<string>();
  try {
    for (const d of buildEnginePlan(a, { today, startDate: TODAY }).programme.days) for (const e of d.exercises) out.add(e.id);
  } catch {
    // An answer the engine refuses (an event too near, say) adds nothing.
  }
  return out;
}

export type Usage = { starter: Map<string, "gym" | "home">; plans: Map<string, number>; total: number };

export function usage(): Usage {
  const base = defaultPlanAnswers();
  const starter = new Map<string, "gym" | "home">();
  const plans = new Map<string, number>();
  const add = (m: Map<string, number>, s: Set<string>) => s.forEach((id) => m.set(id, (m.get(id) ?? 0) + 1));
  for (const equipment of KITS) {
    const got = ids({ ...base, goal: STARTER_GOAL, days: STARTER_DAYS, age: 17, equipment, sessionMinutes: defaultSessionMinutes(STARTER_GOAL, 17), sessionMinutesChosen: false });
    for (const id of got) if (!starter.has(id)) starter.set(id, equipment === "gym" ? "gym" : "home");
  }
  let total = 0;
  for (const goal of ["build", "perform", "maintain", "lean", "lose"] as const) {
    for (let days = 2; days <= 6; days++) for (const experience of LEVELS) for (const equipment of KITS) for (const age of [17, 30]) {
      add(plans, ids({ ...base, goal, days, experience, equipment, age, sessionMinutes: defaultSessionMinutes(goal, age), sessionMinutesChosen: false }));
      total++;
    }
  }
  for (const id of EVENT_IDS) for (const days of [3, 4, 5]) for (const today of [TODAY, "2027-03-08"]) {
    add(plans, ids({ ...base, goal: "event", event: { id, date: "2027-06-06", level: {} }, days, experience: "intermediate" }, today));
    total++;
  }
  return { starter, plans, total };
}

/** Library ids, most used first: the Starter plan (gym, then home), then by how many plans use them, then the library's order. */
export function order(u: Usage = usage()): string[] {
  const at = new Map(EXERCISES.map((e, i) => [e.id, i]));
  return EXERCISES.map((e) => e.id).sort((a, b) =>
    tier(u, a) - tier(u, b) || (u.plans.get(b) ?? 0) - (u.plans.get(a) ?? 0) || at.get(a)! - at.get(b)!);
}

const tier = (u: Usage, id: string) => (u.starter.get(id) === "gym" ? 0 : u.starter.get(id) === "home" ? 1 : 2);

if (import.meta.main) {
  const u = usage();
  const names = new Map(EXERCISES.map((e) => [e.id, e.name]));
  console.log(`${u.total} plans`);
  for (const id of order(u).slice(0, 60)) console.log((u.starter.get(id) ?? "-").padEnd(5), String(u.plans.get(id) ?? 0).padStart(4), id, "|", names.get(id));
  const unknown = [...u.plans.keys()].filter((id) => !names.has(id));
  console.log("in plans but not in the library:", unknown.join(", ") || "none");
  console.log("library exercises in no plan:", EXERCISES.filter((e) => !u.plans.has(e.id) && !u.starter.has(e.id)).length);
}
