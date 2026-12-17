// Workout templates: a named list of exercises with sets, rep range, rest and target effort, saved from any workout
// and started like a planned session. Also the empty workout. Pure.
import { t as tx } from "./i18n.ts";
import { canonicalExerciseId, exerciseById } from "./exercises.ts";
import type { ExerciseTemplate, ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import { estimateSessionMinutes } from "./training-plan.ts";
import { repRange, type LiveWorkout } from "./workout-session.ts";

export type WorkoutTemplate = { id: string; name: string; exercises: ExerciseTemplate[]; updatedAt?: string | undefined };

/** Workouts started from a template or empty carry these programme ids, so they never count as a plan session. */
export const TEMPLATE_PROGRAMME = "template";
export const FREE_PROGRAMME = "free";
export const EMPTY_DAY_ID = "empty";
const DEFAULT_REST = 90;
const MAX_TEMPLATE_EXERCISES = 20;

/** "8-10" from the reps of the sets done, or the single number when they match. */
export function repsLabel(reps: number[]): string {
  const valid = reps.filter((r) => r > 0);
  if (!valid.length) return "8-12";
  const lo = Math.min(...valid);
  const hi = Math.max(...valid);
  return lo === hi ? String(lo) : `${lo}-${hi}`;
}

/**
 * A template from a finished workout in history: each exercise with the working sets done and their rep range.
 * History keeps done sets only, so the summary screen saves from the live workout instead (templateFromLive).
 */
export function templateFromWorkout(entry: Pick<WorkoutEntry, "exercises">): ExerciseTemplate[] {
  const out: ExerciseTemplate[] = [];
  for (const e of entry.exercises) {
    const working = e.sets.filter((s) => s.done && s.setType !== "warmup");
    if (!working.length) continue;
    const id = canonicalExerciseId(e.exerciseId, e.name);
    const rpe = working.map((s) => s.rpe).find((r) => r >= 1 && r <= 10) ?? 8;
    const prev = out.find((x) => x.id === id);
    if (prev) {
      prev.sets = Math.min(10, prev.sets + working.length);
      continue;
    }
    out.push({ id, name: e.name, sets: Math.min(10, working.length), reps: repsLabel(working.map((s) => s.reps)), targetRpe: rpe, restSec: e.restSec ?? DEFAULT_REST, isLower: e.isLower, alternatives: [] });
  }
  return out.slice(0, MAX_TEMPLATE_EXERCISES);
}

/** A template from the workout on screen: its exercises as planned, working sets only, done or not. */
export function templateFromLive(w: Pick<LiveWorkout, "exercises">): ExerciseTemplate[] {
  return w.exercises
    .map((e): ExerciseTemplate | null => {
      const sets = e.sets.filter((s) => s.setType !== "warmup").length;
      if (!sets) return null;
      return { id: e.exerciseId, name: e.name, sets: Math.min(10, sets), reps: e.targetReps, targetRpe: e.targetRir === null ? (e.sets[0]?.rpe ?? 8) : 10 - e.targetRir, restSec: e.restSec, isLower: e.isLower, alternatives: [] };
    })
    .filter((e): e is ExerciseTemplate => e !== null)
    .slice(0, MAX_TEMPLATE_EXERCISES);
}

/** A template as a session the logger can start. */
export function templateDay(t: WorkoutTemplate): ProgrammeDay {
  const exercises = t.exercises.filter((e) => exerciseById(e.id) || e.name);
  return { id: `template-${t.id}`, dayLabel: "", title: t.name, estMinutes: estimateSessionMinutes(exercises), load: "moderate", exercises };
}

/** Start an empty workout: add exercises as you go. */
export const EMPTY_DAY: ProgrammeDay = { id: EMPTY_DAY_ID, dayLabel: "", get title() { return tx("plan:workoutTemplates.workout"); }, estMinutes: 0, load: "moderate", exercises: [] };

/** Checks a template name. Null when it is fine. */
export function templateNameError(name: string, others: Array<Pick<WorkoutTemplate, "id" | "name">>, editingId?: string): string | null {
  const n = name.trim();
  if (!n) return tx("plan:workoutTemplates.giveItAName");
  if (n.length > 60) return tx("plan:workoutTemplates.keepTheNameUnder60");
  if (others.some((t) => t.id !== editingId && t.name.trim().toLowerCase() === n.toLowerCase())) return tx("plan:workoutTemplates.youHaveATemplateWith");
  return null;
}

/** A suggested name for a template saved from a workout: its title, or "Title 2" when taken. */
export function suggestTemplateName(title: string, others: Array<Pick<WorkoutTemplate, "name">>): string {
  const base = title.trim() || tx("plan:workoutTemplates.myWorkout");
  const taken = new Set(others.map((t) => t.name.trim().toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 100; i++) if (!taken.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`;
  return base;
}

/** One line under a template: "5 exercises · 17 sets · about 45 min". */
export function templateSummary(t: Pick<WorkoutTemplate, "exercises">): string {
  const n = t.exercises.length;
  const sets = t.exercises.reduce((sum, e) => sum + e.sets, 0);
  if (!n) return tx("plan:workoutTemplates.noExercisesYet");
  return (sets === 1 ? tx("plan:workoutTemplates.exerciseAboutMinSet", { count: n, sets, estimateSessionMinutes: estimateSessionMinutes(t.exercises) }) : tx("plan:workoutTemplates.exerciseAboutMinSets", { count: n, sets, estimateSessionMinutes: estimateSessionMinutes(t.exercises) }));
}

/** Keeps a stored template safe to use: known shape, sensible numbers. */
export function cleanTemplateExercises(raw: unknown): ExerciseTemplate[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x): ExerciseTemplate | null => {
      if (!x || typeof x !== "object") return null;
      const e = x as { id?: unknown; name?: unknown; sets?: unknown; reps?: unknown; targetRpe?: unknown; restSec?: unknown; isLower?: unknown };
      if (typeof e.id !== "string" || typeof e.name !== "string") return null;
      const sets = Math.min(10, Math.max(1, Math.round(Number(e.sets) || 3)));
      const reps = typeof e.reps === "string" && /^\s*\d+(\s*-\s*\d+)?\s*$/.test(e.reps) && repRange(e.reps)[0] > 0 ? e.reps.replace(/\s/g, "") : "8-12";
      const targetRpe = Math.min(10, Math.max(5, Number(e.targetRpe) || 8));
      const restSec = Math.min(600, Math.max(0, Math.round(Number(e.restSec) || DEFAULT_REST)));
      return { id: e.id, name: e.name, sets, reps, targetRpe, restSec, isLower: Boolean(e.isLower), alternatives: [] };
    })
    .filter((e): e is ExerciseTemplate => e !== null)
    .slice(0, MAX_TEMPLATE_EXERCISES);
}
