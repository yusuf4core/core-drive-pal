// Custom exercises and workout templates. Both are private to the member (row level security).
import { customExerciseFromRow, customExerciseRow, customRowId, type CustomExerciseInput } from "@4core/core/custom-exercises";
import { currentExerciseName, type Exercise } from "@4core/core/exercises";
import { MUSCLE_REGIONS, type MuscleWeight } from "@4core/core/muscle-regions";
import type { ExerciseTemplate } from "@4core/core/programmes";
import { cleanTemplateExercises, type WorkoutTemplate } from "@4core/core/workout-templates";
import { currentUserId, unwrap, unwrapMaybe, type Db } from "./client";
import type { Json } from "./database.types";

export async function listCustomExercises(db: Db): Promise<Exercise[]> {
  const rows = unwrap(await db.from("custom_exercises").select("id, name, primary_muscles, secondary_muscles, equipment, kind, cues").order("name"));
  return rows.map(customExerciseFromRow);
}

/** Saves a new custom exercise, or changes one when `exerciseId` ("custom-<id>") is given. */
export async function saveCustomExercise(db: Db, input: CustomExerciseInput, exerciseId?: string): Promise<Exercise> {
  const row = customExerciseRow(input);
  const id = exerciseId ? customRowId(exerciseId) : null;
  if (id) {
    const saved = unwrap(await db.from("custom_exercises").update(row).eq("id", id).select("id, name, primary_muscles, secondary_muscles, equipment, kind, cues").single());
    return customExerciseFromRow(saved);
  }
  const userId = await currentUserId(db);
  const saved = unwrap(await db.from("custom_exercises").insert({ ...row, user_id: userId }).select("id, name, primary_muscles, secondary_muscles, equipment, kind, cues").single());
  return customExerciseFromRow(saved);
}

/** Deletes a custom exercise. Workouts that used it keep their sets under its name. */
export async function deleteCustomExercise(db: Db, exerciseId: string): Promise<void> {
  const id = customRowId(exerciseId);
  if (id) unwrapMaybe(await db.from("custom_exercises").delete().eq("id", id));
}

export async function listTemplates(db: Db): Promise<WorkoutTemplate[]> {
  const rows = unwrap(await db.from("workout_templates").select("id, name, exercises, updated_at").order("updated_at", { ascending: false }));
  return rows.map((r) => ({ id: r.id, name: r.name, exercises: cleanTemplateExercises(r.exercises).map((e) => ({ ...e, name: currentExerciseName(e.id, e.name) })), updatedAt: r.updated_at }));
}

/** Saves a template; with an id, replaces that one's name and exercises. */
export async function saveTemplate(db: Db, t: { id?: string; name: string; exercises: ExerciseTemplate[] }): Promise<WorkoutTemplate> {
  const exercises = cleanTemplateExercises(t.exercises) as unknown as NonNullable<Json>;
  const name = t.name.trim();
  const saved = t.id
    ? unwrap(await db.from("workout_templates").update({ name, exercises }).eq("id", t.id).select("id, name, exercises, updated_at").single())
    : unwrap(await db.from("workout_templates").insert({ user_id: await currentUserId(db), name, exercises }).select("id, name, exercises, updated_at").single());
  return { id: saved.id, name: saved.name, exercises: cleanTemplateExercises(saved.exercises), updatedAt: saved.updated_at };
}

export async function deleteTemplate(db: Db, id: string): Promise<void> {
  unwrapMaybe(await db.from("workout_templates").delete().eq("id", id));
}

/**
 * Muscle weights by exercise id, for the muscle map: built-in exercises and the member's own. Primary muscles
 * weigh 1, secondary 0.5. Pass ids to load only those exercises.
 */
export async function listExerciseMuscles(db: Db, exerciseIds?: string[]): Promise<Record<string, MuscleWeight[]>> {
  const out: Record<string, MuscleWeight[]> = {};
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    let q = db.from("exercise_muscles").select("exercise_id, region, weight").order("exercise_id").order("region").range(from, from + pageSize - 1);
    if (exerciseIds) q = q.in("exercise_id", exerciseIds);
    const rows = unwrap(await q);
    for (const r of rows) (out[r.exercise_id] ??= []).push({ region: r.region, weight: Number(r.weight) });
    if (rows.length < pageSize) break;
  }
  for (const list of Object.values(out)) list.sort((a, b) => b.weight - a.weight || MUSCLE_REGIONS.indexOf(a.region) - MUSCLE_REGIONS.indexOf(b.region));
  return out;
}
