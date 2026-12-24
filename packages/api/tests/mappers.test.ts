import { describe, expect, it } from "bun:test";
import { demoJakePlan } from "@4core/core/training-plan";
import { seedJakeWorkouts } from "@4core/core/programmes";
import type { LogEntry } from "@4core/core/log";
import { foodItemToSavedRow, foodLogToRow, programmeToRows, rowToSavedFood, rowToSavedMeal, savedMealToRow, rowToFoodLog, rowsToProgramme, rowsToWorkout, workoutToRows } from "../src/mappers";
import type { Tables } from "../src/client";

const userId = "00000000-0000-4000-8000-000000000001";
const stamps = { created_at: "2026-12-03T00:00:00Z", updated_at: "2026-12-03T00:00:00Z" };
let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

describe("api mappers", () => {
  it("round-trips a food log entry", () => {
    const entry: LogEntry = {
      id: "local-1", date: "2026-12-03", time: "08:15", meal: "breakfast", kind: "food", name: "Porridge", servingLabel: "1 bowl", qty: 1.5, source: "search", pts: 0,
      nutrients: { kcal: 350, protein: 12, carbs: 55, sugar: 8, fat: 7, satFat: 1.5, fibre: 6, sodium: 120, potassium: 300, caffeine: 0, creatine: 0 },
    };
    const row = { ...foodLogToRow(entry, userId), id: "db-1", ...stamps, logged_time: "08:15:00" } as Tables<"food_logs">;
    // The row's created_at comes back as addedAt (read only, for Fuel past day), and is never sent on a write.
    expect(rowToFoodLog(row)).toEqual({ ...entry, id: "db-1", unit: "serving", addedAt: stamps.created_at });
    expect(foodLogToRow({ ...entry, addedAt: "2026-12-04T01:30:00Z" }, userId)).toEqual(foodLogToRow(entry, userId));
  });

  it("keeps the portion, source and edited flag, and sends a phone-made UUID as the row id", () => {
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const entry: LogEntry = {
      id, date: "2026-12-10", time: "07:40", meal: "breakfast", kind: "food", name: "Oats, my version", servingLabel: "60 g", qty: 1, source: "copy", pts: 0,
      edited: true, foodId: "uk-porridge-oats", unit: "g", amount: 60, servingGrams: 80,
      nutrients: { kcal: 225, protein: 6.6, carbs: 36, sugar: 0.7, fat: 4.8, satFat: 0.9, fibre: 5.4, sodium: 3, potassium: 216, caffeine: 0, creatine: 0 },
    };
    const insert = foodLogToRow(entry, userId);
    expect(insert).toMatchObject({ id, source: "copy", edited: true, food_id: "uk-porridge-oats", unit: "g", amount: 60, serving_grams: 80 });
    expect(foodLogToRow({ ...entry, id: "local-2" }, userId).id).toBeUndefined();
    const row = { ...insert, ...stamps, logged_time: "07:40:00" } as Tables<"food_logs">;
    expect(rowToFoodLog(row)).toEqual({ ...entry, addedAt: stamps.created_at });
  });

  it("maps the member's own foods with a saved: id and keeps what they were based on", () => {
    const per100g = { kcal: 89, protein: 1.1, carbs: 22.8, sugar: 12.2, fat: 0.3, satFat: 0.1, fibre: 2.6, sodium: 1, potassium: 358, caffeine: 0, creatine: 0 };
    const insert = foodItemToSavedRow({ id: "", name: "Banana, large", servingLabel: "1 large", servingGrams: 150, per100g, basedOn: "uk-banana" }, userId);
    expect(insert).toMatchObject({ user_id: userId, based_on: "uk-banana", barcode: null, per_serving: null });
    const food = rowToSavedFood({ ...insert, id: "abc", ...stamps } as Tables<"saved_foods">);
    expect(food).toEqual({ id: "saved:abc", name: "Banana, large", servingLabel: "1 large", servingGrams: 150, per100g });
  });

  it("round-trips a saved meal", () => {
    const meal = { name: "Usual breakfast", meal: "breakfast" as const, items: [{ kind: "food" as const, name: "Oats", servingLabel: "60 g", qty: 1, nutrients: { kcal: 225, protein: 6.6, carbs: 36, sugar: 0.7, fat: 4.8, satFat: 0.9, fibre: 5.4, sodium: 3, potassium: 216, caffeine: 0, creatine: 0 } }] };
    const row = { ...savedMealToRow(meal, userId), id: "m1", ...stamps } as Tables<"saved_meals">;
    expect(rowToSavedMeal(row)).toEqual({ id: "m1", ...meal });
  });

  it("round-trips the demo Upper/Lower plan through plan, session and exercise rows", () => {
    const plan = demoJakePlan();
    const rows = programmeToRows(plan, userId, { source: "generated", version: 1, active: true, newId });
    expect(rows.plan.split).toBe("upper-lower");
    expect(rows.sessions.every((s) => s.row.plan_id === rows.plan.id && s.exercises.every((e) => e.session_id === s.row.id))).toBe(true);
    const planRow = { ...rows.plan, ...stamps } as Tables<"plans">;
    const sessionRows = rows.sessions.map((s) => ({ ...s.row, ...stamps, plan_exercises: s.exercises.map((e, i) => ({ ...e, id: `e${i}`, ...stamps })) })) as Array<Tables<"plan_sessions"> & { plan_exercises: Array<Tables<"plan_exercises">> }>;
    const back = rowsToProgramme(planRow, sessionRows.reverse());
    expect(back).toEqual({ id: plan.id, goal: plan.goal, name: plan.name, daysPerWeek: plan.daysPerWeek, deloadEvery: plan.deloadEvery, summary: plan.summary, days: plan.days });
  });

  it("round-trips logged workouts, sets in order and cardio included", () => {
    const workouts = seedJakeWorkouts(new Date("2026-12-03T12:00:00Z"));
    expect(workouts.length).toBeGreaterThan(5);
    for (const entry of workouts) {
      const rows = workoutToRows(entry, userId, { id: "w-db" });
      expect(rows.sets.every((s) => s.workout_id === "w-db")).toBe(true);
      const sets = rows.sets.map((s, i) => ({ ...s, id: `s${i}`, ...stamps })) as Array<Tables<"workout_sets">>;
      const cardio = rows.cardio ? ({ ...rows.cardio, id: "c1", ...stamps } as Tables<"cardio_sessions">) : null;
      const back = rowsToWorkout({ ...rows.workout, ...stamps } as Tables<"workouts">, sets.reverse(), cardio);
      const normalise = (w: typeof entry) => ({ ...w, id: "w-db", week: Math.max(1, w.week), durationMin: Math.round(w.durationMin), exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, rpe: s.rpe >= 1 && s.rpe <= 10 ? s.rpe : 0, setType: s.setType ?? "working" })) })) });
      expect(JSON.parse(JSON.stringify(back))).toEqual(JSON.parse(JSON.stringify(normalise(entry))));
    }
  });

  it("keeps set timing, warm-ups, live and auto-finished workouts", () => {
    const t = Date.parse("2026-12-10T09:00:00Z");
    const entry = {
      id: "6f1c2a8e-4b9d-4c3e-9a51-2d7e8f0b1c34", date: "2026-12-10", week: 2, programmeId: "p", dayId: "d", title: "Upper A", durationMin: 41, volumeKg: 1280, prs: [],
      startedAt: t, finishedAt: t + 41 * 60_000, autoFinished: true,
      exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, restSec: 150, sets: [
        { weightKg: 40, reps: 10, rpe: 5, done: true, setType: "warmup" as const, completedAt: t + 60_000 },
        { weightKg: 80, reps: 8, rpe: 8, done: true, setType: "working" as const, startedAt: t + 240_000, completedAt: t + 280_000, restSeconds: 180 },
      ] }],
    };
    const rows = workoutToRows(entry, userId);
    expect(rows.workout).toMatchObject({ id: entry.id, started_at: "2026-12-10T09:00:00.000Z", finished_at: "2026-12-10T09:41:00.000Z", auto_finished: true });
    expect(rows.sets[0]).toMatchObject({ set_type: "warmup", started_at: null, rest_seconds: null, completed_at: "2026-12-10T09:01:00.000Z" });
    expect(rows.sets[1]).toMatchObject({ started_at: "2026-12-10T09:04:00.000Z", completed_at: "2026-12-10T09:04:40.000Z", rest_seconds: 180 });
    const back = rowsToWorkout({ ...rows.workout, ...stamps } as Tables<"workouts">, rows.sets.map((s, i) => ({ ...s, id: `s${i}`, is_warmup: s.set_type === "warmup", ...stamps })) as Array<Tables<"workout_sets">>, null);
    expect(back).toMatchObject({ startedAt: entry.startedAt, finishedAt: entry.finishedAt, autoFinished: true });
    expect(back.exercises[0]?.sets).toEqual(entry.exercises[0]!.sets);
    const live = workoutToRows(entry, userId, { live: true }).workout;
    expect(live.finished_at).toBeNull();
    expect(live.auto_finished).toBe(false);
    // An older entry with no finish time leaves finished_at to the database.
    expect("finished_at" in workoutToRows({ ...entry, finishedAt: undefined }, userId).workout).toBe(false);
  });
});
