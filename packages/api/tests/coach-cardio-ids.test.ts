// The database works out today's session for a coach push as weekSchedule does (private.coach_week_session), and a
// session's focus depends on which exercises are cardio. The database keeps its own list of them
// (private.coach_cardio_exercise_ids): this fails when it and core's exercise library differ, so a new cardio exercise
// in core needs a new migration with the list.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isCardioDay } from "@4core/core/cardio-entry";
import { EXERCISES } from "@4core/core/exercises";
import type { ProgrammeDay } from "@4core/core/programmes";

const dir = join(import.meta.dir, "../../../supabase/migrations");
const DEFINES = "function private.coach_cardio_exercise_ids()";

/** The ids in the latest migration that defines the list. */
function databaseList(): string[] {
  const file = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().filter((f) => readFileSync(join(dir, f), "utf8").includes(DEFINES)).at(-1);
  if (!file) throw new Error("no migration defines private.coach_cardio_exercise_ids");
  const sql = readFileSync(join(dir, file), "utf8");
  const body = sql.slice(sql.indexOf(DEFINES)).split("$$")[1]!;
  return [...body.matchAll(/'([^']+)'/g)].map((m) => m[1]!).sort();
}

describe("the database's cardio exercises", () => {
  it("are exactly core's", () => {
    const core = EXERCISES.map((e) => e.id).filter((id) => isCardioDay({ exercises: [{ id }] } as unknown as ProgrammeDay)).sort();
    expect(core.length).toBeGreaterThan(20);
    expect(databaseList()).toEqual(core);
  });
});
