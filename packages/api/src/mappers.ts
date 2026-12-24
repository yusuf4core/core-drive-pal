// Pure conversions between packages/core types and database rows. No network here, so they are unit tested.
import type { LogEntry, SavedMeal, SavedMealItem } from "@4core/core/log";
import { currentExerciseName } from "@4core/core/exercises";
import { sentenceCase } from "@4core/core/exercise-names";
import { currentSavedText } from "@4core/core/i18n";
import { emptyNutrients, type FoodItem, type Nutrients } from "@4core/core/foods";
import type { ExerciseTemplate, Programme, ProgrammeDay, WorkoutEntry, LoggedExercise } from "@4core/core/programmes";
import type { TailoredPlan } from "@4core/core/training-plan";
import type { CardioSummary } from "@4core/core/tracking";
import type { Json } from "./database.types";
import type { Tables, TablesInsert } from "./client";

// Ids made on the phone are UUIDs, so a write can be queued offline and replayed without duplicating.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NUTRIENT_KEYS = ["kcal", "protein", "carbs", "sugar", "fat", "fibre", "sodium", "potassium", "caffeine", "creatine"] as const;

export function foodLogToRow(entry: LogEntry, userId: string): TablesInsert<"food_logs"> {
  const n = entry.nutrients;
  return {
    user_id: userId,
    logged_on: entry.date,
    logged_time: entry.time,
    meal: entry.meal,
    kind: entry.kind,
    sku: entry.sku ?? null,
    name: entry.name,
    brand: entry.brand ?? null,
    serving_label: entry.servingLabel,
    qty: entry.qty,
    ...Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, n[k]])),
    sat_fat: n.satFat,
    source: entry.source,
    points: entry.pts,
    edited: entry.edited ?? false,
    food_id: entry.foodId ?? null,
    unit: entry.unit ?? "serving",
    amount: entry.amount ?? null,
    serving_grams: entry.servingGrams && entry.servingGrams > 0 ? entry.servingGrams : null,
    ...(entry.id && UUID.test(entry.id) ? { id: entry.id } : {}),
  };
}

export function rowToFoodLog(row: Tables<"food_logs">): LogEntry {
  const nutrients = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, Number(row[k])])) as Omit<Nutrients, "satFat">;
  return {
    id: row.id,
    date: row.logged_on,
    time: row.logged_time.slice(0, 5),
    meal: row.meal,
    kind: row.kind,
    ...(row.sku ? { sku: row.sku } : {}),
    name: row.name,
    ...(row.brand ? { brand: row.brand } : {}),
    servingLabel: row.serving_label,
    qty: Number(row.qty),
    nutrients: { ...nutrients, satFat: Number(row.sat_fat) },
    source: row.source,
    pts: row.points,
    ...(row.edited ? { edited: true } : {}),
    ...(row.food_id ? { foodId: row.food_id } : {}),
    unit: row.unit as LogEntry["unit"] & string,
    ...(row.amount !== null ? { amount: Number(row.amount) } : {}),
    ...(row.serving_grams !== null ? { servingGrams: Number(row.serving_grams) } : {}),
    ...(row.created_at ? { addedAt: row.created_at } : {}),
  };
}

const asNutrients = (v: Json | null | undefined): Nutrients => ({ ...emptyNutrients(), ...((v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Partial<Nutrients>) });

/** A saved_foods row as a FoodItem. Its id is "saved:<uuid>", so logs can tell the member's own foods apart. */
export function rowToSavedFood(row: Tables<"saved_foods">): FoodItem {
  return {
    id: `saved:${row.id}`,
    name: row.name,
    ...(row.brand ? { brand: row.brand } : {}),
    ...(row.barcode ? { barcode: row.barcode } : {}),
    servingLabel: row.serving_label,
    servingGrams: Number(row.serving_grams),
    per100g: asNutrients(row.per_100g),
    ...(row.per_serving ? { perServing: asNutrients(row.per_serving) } : {}),
  };
}

export function foodItemToSavedRow(food: FoodItem & { basedOn?: string }, userId: string): TablesInsert<"saved_foods"> {
  return {
    user_id: userId,
    name: food.name,
    brand: food.brand ?? null,
    barcode: food.barcode ?? null,
    serving_label: food.servingLabel,
    serving_grams: food.servingGrams,
    per_100g: food.per100g as unknown as NonNullable<Json>,
    per_serving: (food.perServing ?? null) as unknown as Json,
    based_on: food.basedOn ?? null,
  };
}

export function rowToCatalogueFood(row: Tables<"foods">): FoodItem {
  return {
    id: row.id,
    name: row.name,
    ...(row.brand ? { brand: row.brand } : {}),
    ...(row.barcode ? { barcode: row.barcode } : {}),
    servingLabel: row.serving_label,
    servingGrams: Number(row.serving_grams),
    per100g: asNutrients(row.per_100g),
  };
}

export function rowToSavedMeal(row: Tables<"saved_meals">): SavedMeal {
  return {
    id: row.id,
    name: row.name,
    ...(row.meal ? { meal: row.meal } : {}),
    items: (Array.isArray(row.items) ? row.items : []) as unknown as SavedMealItem[],
  };
}

export function savedMealToRow(meal: Omit<SavedMeal, "id"> & { id?: string }, userId: string): TablesInsert<"saved_meals"> {
  return { ...(meal.id ? { id: meal.id } : {}), user_id: userId, name: meal.name, meal: meal.meal ?? null, items: meal.items as unknown as NonNullable<Json> };
}

export type PlanRows = {
  plan: TablesInsert<"plans">;
  sessions: Array<{ row: TablesInsert<"plan_sessions">; exercises: Array<TablesInsert<"plan_exercises">> }>;
};

/** A core Programme (or TailoredPlan) as plan, session and exercise rows. Ids are generated here so children can point at parents. */
export function programmeToRows(programme: Programme | TailoredPlan, userId: string, opts: { source: TablesInsert<"plans">["source"]; version: number; active: boolean; newId?: () => string }): PlanRows {
  const newId = opts.newId ?? (() => crypto.randomUUID());
  const planId = newId();
  const tailored = "preferences" in programme ? programme : null;
  const details: Json | null = tailored
    ? { muscleSets: tailored.muscleSets, targetBand: tailored.targetBand, issues: tailored.issues, feasible: tailored.feasible, age: tailored.age, frequencies: tailored.frequencies }
    : null;
  return {
    plan: {
      id: planId,
      user_id: userId,
      source: opts.source,
      version: opts.version,
      is_active: opts.active,
      programme_id: programme.id,
      name: programme.name,
      goal: programme.goal,
      split: tailored?.preferences.split ?? null,
      days_per_week: programme.daysPerWeek,
      deload_every: programme.deloadEvery,
      summary: programme.summary,
      preferences: tailored ? (tailored.preferences as unknown as Json) : null,
      details,
    },
    sessions: programme.days.map((day, position) => {
      const sessionId = newId();
      return {
        row: { id: sessionId, user_id: userId, plan_id: planId, position, day_id: day.id, day_label: day.dayLabel, title: day.title, est_minutes: day.estMinutes, load: day.load },
        exercises: day.exercises.map((e, i) => ({
          user_id: userId,
          session_id: sessionId,
          position: i,
          exercise_id: e.id,
          name: e.name,
          sets: e.sets,
          reps: e.reps,
          target_rpe: e.targetRpe,
          rest_sec: e.restSec,
          is_lower: e.isLower,
          alternatives: e.alternatives,
        })),
      };
    }),
  };
}

export function rowsToProgramme(plan: Tables<"plans">, sessions: Array<Tables<"plan_sessions"> & { plan_exercises: Array<Tables<"plan_exercises">> }>): Programme {
  const days: ProgrammeDay[] = [...sessions]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({
      id: s.day_id,
      dayLabel: s.day_label,
      title: currentSavedText(s.title),
      estMinutes: s.est_minutes,
      load: s.load,
      exercises: [...s.plan_exercises]
        .sort((a, b) => a.position - b.position)
        .map((e): ExerciseTemplate => ({ id: e.exercise_id, name: currentExerciseName(e.exercise_id, e.name), sets: e.sets, reps: e.reps, targetRpe: Number(e.target_rpe), restSec: e.rest_sec, isLower: e.is_lower, alternatives: e.alternatives })),
    }));
  // Plans lift by the gym goals: Lose fat lifts as More energy (plan-engine.ts gymGoal), so a plan never holds it.
  return { id: plan.programme_id, goal: plan.goal === "lose" ? "maintain" : plan.goal, name: currentSavedText(plan.name), daysPerWeek: plan.days_per_week, deloadEvery: plan.deload_every, summary: plan.summary, days };
}

export type WorkoutRows = {
  workout: TablesInsert<"workouts">;
  sets: Array<TablesInsert<"workout_sets">>;
  cardio: TablesInsert<"cardio_sessions"> | null;
};

export function cardioToRow(c: CardioSummary, userId: string, performedOn: string, workoutId: string | null, activity = "run"): TablesInsert<"cardio_sessions"> {
  return {
    user_id: userId,
    workout_id: workoutId,
    activity: c.activity ?? activity,
    performed_on: performedOn,
    tracking_type: c.trackingType,
    distance_km: c.distanceKm,
    duration_sec: Math.round(c.durationSec),
    avg_pace_sec_km: Math.round(c.avgPaceSecKm),
    avg_hr: Math.round(c.avgHr),
    max_hr: Math.round(c.maxHr),
    heart_rate_zones: c.heartRateZones.map(Math.round),
    steps: Math.round(c.steps),
    calories: Math.round(c.calories),
    splits: c.splits as unknown as Json[],
    route: c.route as unknown as Json[],
    source: c.source,
    ...(c.elevationGainM !== undefined ? { elevation_gain_m: Math.round(c.elevationGainM) } : {}),
  };
}

const iso = (ms: number | undefined) => (ms === undefined ? null : new Date(ms).toISOString());
const ms = (value: string | null) => (value === null ? undefined : Date.parse(value));

/**
 * A logged workout as rows: one per set, plus cardio when present. live: true saves it unfinished (no finished_at),
 * so the sets ticked so far are kept while it is still going.
 */
export function workoutToRows(entry: WorkoutEntry, userId: string, opts: { id?: string; planId?: string | null; planSessionId?: string | null; live?: boolean } = {}): WorkoutRows {
  const id = opts.id ?? (UUID.test(entry.id) ? entry.id : crypto.randomUUID());
  return {
    workout: {
      id,
      user_id: userId,
      plan_id: opts.planId ?? null,
      ...(opts.planSessionId ? { plan_session_id: opts.planSessionId } : {}),
      programme_id: entry.programmeId,
      day_id: entry.dayId,
      title: entry.title,
      performed_on: entry.date,
      week: Math.max(1, entry.week),
      duration_min: Math.round(entry.durationMin),
      volume_kg: entry.volumeKg,
      prs: entry.prs,
      started_at: iso(entry.startedAt),
      // Left out for an older entry with no finish time, so the database stamps it now.
      ...(opts.live ? { finished_at: null } : entry.finishedAt !== undefined ? { finished_at: iso(entry.finishedAt) } : {}),
      auto_finished: !opts.live && entry.autoFinished === true,
      planned_sets: entry.plannedSets ?? null,
      target_share: entry.targetShare ?? null,
    },
    sets: entry.exercises.flatMap((ex, exercisePosition) =>
      ex.sets.map((s, setPosition) => ({
        user_id: userId,
        workout_id: id,
        exercise_position: exercisePosition,
        set_position: setPosition,
        exercise_id: ex.exerciseId,
        exercise_name: ex.name,
        is_lower: ex.isLower,
        weight_kg: s.weightKg,
        reps: s.reps,
        rpe: s.rpe >= 1 && s.rpe <= 10 ? s.rpe : null,
        done: s.done,
        set_type: s.setType ?? "working",
        rest_sec: ex.restSec ?? null,
        // The exercise note rides on its first set.
        note: setPosition === 0 ? (ex.note ?? null) : null,
        started_at: iso(s.startedAt),
        completed_at: iso(s.completedAt),
        rest_seconds: s.restSeconds === undefined ? null : Math.round(s.restSeconds),
      })),
    ),
    cardio: entry.cardio ? cardioToRow(entry.cardio, userId, entry.date, id) : null,
  };
}

export function rowsToWorkout(workout: Tables<"workouts">, sets: Array<Tables<"workout_sets">>, cardio: Tables<"cardio_sessions"> | null): WorkoutEntry {
  const exercises = new Map<number, LoggedExercise>();
  for (const s of [...sets].sort((a, b) => a.exercise_position - b.exercise_position || a.set_position - b.set_position)) {
    const ex = exercises.get(s.exercise_position) ?? { exerciseId: s.exercise_id, name: currentExerciseName(s.exercise_id, s.exercise_name), isLower: s.is_lower, sets: [], ...(s.rest_sec !== null ? { restSec: s.rest_sec } : {}) };
    if (s.note) ex.note = s.note;
    ex.sets.push({
      weightKg: Number(s.weight_kg),
      reps: s.reps,
      rpe: s.rpe === null ? 0 : Number(s.rpe),
      done: s.done,
      setType: s.set_type,
      ...(s.started_at ? { startedAt: ms(s.started_at) } : {}),
      ...(s.completed_at ? { completedAt: ms(s.completed_at) } : {}),
      ...(s.rest_seconds !== null ? { restSeconds: s.rest_seconds } : {}),
    });
    exercises.set(s.exercise_position, ex);
  }
  return {
    id: workout.id,
    date: workout.performed_on,
    week: workout.week,
    programmeId: workout.programme_id,
    dayId: workout.day_id,
    title: currentSavedText(workout.title),
    durationMin: workout.duration_min,
    volumeKg: Number(workout.volume_kg),
    // Saved before exercise names moved to sentence case: "Barbell bench press 80 kg × 8".
    prs: workout.prs.map(sentenceCase),
    exercises: [...exercises.values()],
    ...(workout.started_at ? { startedAt: ms(workout.started_at) } : {}),
    ...(workout.finished_at ? { finishedAt: ms(workout.finished_at) } : {}),
    ...(workout.auto_finished ? { autoFinished: true } : {}),
    ...(workout.planned_sets !== null && workout.planned_sets !== undefined ? { plannedSets: workout.planned_sets } : {}),
    ...(workout.target_share !== null && workout.target_share !== undefined ? { targetShare: Number(workout.target_share) } : {}),
    ...(cardio
      ? {
          cardio: {
            trackingType: cardio.tracking_type,
            distanceKm: Number(cardio.distance_km),
            durationSec: cardio.duration_sec,
            avgPaceSecKm: cardio.avg_pace_sec_km,
            avgHr: cardio.avg_hr,
            maxHr: cardio.max_hr,
            heartRateZones: cardio.heart_rate_zones,
            steps: cardio.steps,
            calories: cardio.calories,
            splits: cardio.splits as unknown as CardioSummary["splits"],
            route: cardio.route as unknown as CardioSummary["route"],
            source: cardio.source,
            ...(cardio.source === "GPS" || cardio.source === "Manual" ? { activity: cardio.activity } : {}),
            ...(cardio.elevation_gain_m !== null && cardio.elevation_gain_m !== undefined ? { elevationGainM: cardio.elevation_gain_m } : {}),
          },
        }
      : {}),
  };
}
