// Built-in muscle weights live in packages/core (builtInMuscleRows) and are seeded into exercise_muscles by
// migrations. This replays every migration's built-in rows, in order, and checks they are exactly core's, for every
// exercise, so a new exercise in core without a migration fails here and not only on the live workouts suite.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { builtInMuscleRows } from "@4core/core/muscle-regions";

const migrations = join(import.meta.dir, "..", "..", "..", "supabase", "migrations");
const INSERT = /insert into public\.exercise_muscles \(exercise_id, region, weight\) values([\s\S]*?);/gi;
const ROW = /\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*([0-9.]+)\s*\)/g;
const DELETE = /delete from public\.exercise_muscles where exercise_id = '([^']+)' and user_id is null;/gi;

/** The built-in rows the migrations leave, keyed "exercise/region". Inserts keep the first row (on conflict do nothing). */
function seededRows(): Map<string, number> {
  const rows = new Map<string, number>();
  for (const file of readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(join(migrations, file), "utf8");
    const steps: Array<{ at: number; run: () => void }> = [];
    for (const m of sql.matchAll(INSERT)) {
      const body = m[1]!;
      steps.push({ at: m.index!, run: () => {
        for (const r of body.matchAll(ROW)) {
          const key = `${r[1]}/${r[2]}`;
          if (!rows.has(key)) rows.set(key, Number(r[3]));
        }
      } });
    }
    for (const m of sql.matchAll(DELETE)) {
      const id = m[1]!;
      steps.push({ at: m.index!, run: () => { for (const key of [...rows.keys()]) if (key.startsWith(`${id}/`)) rows.delete(key); } });
    }
    for (const s of steps.sort((a, b) => a.at - b.at)) s.run();
  }
  return rows;
}

describe("exercise_muscles migrations", () => {
  const seeded = seededRows();
  const core = new Map(builtInMuscleRows().map((r) => [`${r.exercise_id}/${r.region}`, r.weight]));

  test("every built-in row in core is seeded by a migration, with the same weight", () => {
    const missing = [...core].filter(([key, weight]) => seeded.get(key) !== weight).map(([key, weight]) => `${key} ${weight} (database: ${seeded.get(key) ?? "none"})`);
    expect(missing).toEqual([]);
  });

  test("no migration seeds a built-in row that core does not have", () => {
    expect([...seeded.keys()].filter((key) => !core.has(key))).toEqual([]);
  });

  test("the replay found the rows (the patterns still match the migrations)", () => {
    expect(seeded.size).toBeGreaterThan(400);
  });
});
