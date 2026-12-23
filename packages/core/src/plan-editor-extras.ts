// Plan editor extras (behind FEATURES.planEditorExtras in the app): copy a session onto another day, and the live
// sets-a-week count for each muscle while a plan is edited. Built on plan-editor.ts, whose rules all still hold.
// Pure.
import { t, weekdayName } from "./i18n.ts";
import type { Programme, ProgrammeDay } from "./programmes.ts";
import { YOUTH_MAX_MINUTES } from "./plan-engine.ts";
import { WEEKDAY_SHORT } from "./plan-editor.ts";
import { MUSCLE_LABEL, planReasoning } from "./train.ts";
import { estimateSessionMinutes, PLAN_MUSCLES, PRIMARY_GROUPS, weightedSets, type PlanMuscle } from "./training-plan.ts";
import { weeklySetsText } from "./advanced-training.ts";

/** Weekday 1 (Monday) to 7 (Sunday) of a session, from its day label. */
export const weekdayOfDay = (day: Pick<ProgrammeDay, "dayLabel">): number => Math.max(1, WEEKDAY_SHORT.indexOf(day.dayLabel as (typeof WEEKDAY_SHORT)[number]) + 1);

/**
 * Whether the under-18 rules apply. An age we do not know yet counts as under 18 here, so a limit is never lifted
 * by a profile that has not loaded.
 */
export const youthRules = (age: number | null | undefined): boolean => !(typeof age === "number" && age >= 18);

// ---------------------------------------------------------------- Copy a session to another day

export type CopyTarget = {
  weekday: number;
  /** "Thursday". */
  name: string;
  /** The session already on that day, which the copy would replace. Null for a rest day. */
  replaces: { id: string; title: string } | null;
};

/** Why a session cannot be copied, or null when it can. */
export function copyBlock(p: Programme, dayId: string, age: number | null | undefined): string | null {
  const day = p.days.find((d) => d.id === dayId);
  if (!day) return t("planExtras:copy.gone");
  if (day.exercises.length === 0) return t("planExtras:copy.empty");
  if (youthRules(age) && estimateSessionMinutes(day.exercises) > YOUTH_MAX_MINUTES) return t("planExtras:copy.youthLong", { max: YOUTH_MAX_MINUTES });
  return null;
}

/** The days a session can be copied to: every other weekday, in the order given (the member's week). */
export function copyTargets(p: Programme, dayId: string, order: readonly number[] = [1, 2, 3, 4, 5, 6, 7]): CopyTarget[] {
  const day = p.days.find((d) => d.id === dayId);
  if (!day) return [];
  const from = weekdayOfDay(day);
  return order
    .filter((wd) => Number.isInteger(wd) && wd >= 1 && wd <= 7 && wd !== from)
    .map((weekday) => {
      const there = p.days.find((d) => weekdayOfDay(d) === weekday);
      return { weekday, name: weekdayName(weekday), replaces: there ? { id: there.id, title: there.title } : null };
    });
}

export type CopyResult = { ok: true; programme: Programme; copyId: string; replaced: ProgrammeDay | null } | { ok: false; reason: string };

/**
 * Copies a session onto another weekday: the same exercises, sets, reps, rest and effort, under a new id. A session
 * already on that day is replaced (the screen asks first). Every limit of the editor still holds: one session a day,
 * seven at most, and under 18 never a session over 60 minutes.
 */
export function copyDay(p: Programme, dayId: string, weekday: number, age: number | null | undefined): CopyResult {
  const block = copyBlock(p, dayId, age);
  if (block) return { ok: false, reason: block };
  const day = p.days.find((d) => d.id === dayId)!;
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return { ok: false, reason: t("planExtras:copy.noDay") };
  if (weekdayOfDay(day) === weekday) return { ok: false, reason: t("planExtras:copy.sameDay") };
  const replaced = p.days.find((d) => weekdayOfDay(d) === weekday) ?? null;
  let n = p.days.length + 1;
  while (p.days.some((d) => d.id === `${p.id}-d${n}`)) n++;
  const copyId = `${p.id}-d${n}`;
  const copy: ProgrammeDay = { ...day, id: copyId, dayLabel: WEEKDAY_SHORT[weekday - 1]!, exercises: day.exercises.map((e) => ({ ...e, alternatives: [...e.alternatives] })) };
  const days = [...p.days.filter((d) => d !== replaced), copy].sort((a, b) => weekdayOfDay(a) - weekdayOfDay(b));
  return { ok: true, programme: { ...p, days, daysPerWeek: days.length }, copyId, replaced };
}

// ---------------------------------------------------------------- Sets a week

export type SetsRow = {
  muscle: PlanMuscle;
  label: string;
  /** Weekly sets, to the nearest half: 1 for the muscle an exercise mainly works, half for each muscle that helps. */
  sets: number;
  /** Whether the coach's guide range is drawn on this bar: adults only, and only the bigger muscle groups. */
  guided: boolean;
  /** What a screen reader says: "Chest, 12 sets a week". */
  spoken: string;
};

export type SetsAWeek = {
  rows: SetsRow[];
  /** The coach's guide for the bigger muscle groups, adults only. Null under 18 or when the age is not known. */
  guide: [number, number] | null;
  /** The largest number a bar is drawn against. */
  scale: number;
  /** Sets in the whole plan that count for a muscle. Zero means there is nothing to count yet. */
  total: number;
};

/**
 * Sets a week for each muscle group as the plan now stands, counted the way the plan engine counts them (weightedSets:
 * 1 for the main muscle, 0.5 for each helper, conditioning and carries 0). Every group is listed in the same order, so
 * bars never jump while editing. Under 18 there is no guide: counts only.
 */
export function setsAWeek(p: Pick<Programme, "days" | "name" | "daysPerWeek" | "deloadEvery" | "summary">, age: number | null | undefined, band?: [number, number] | null): SetsAWeek {
  const totals = weightedSets(p.days.flatMap((d) => d.exercises.map((e) => ({ id: e.id, sets: e.sets }))));
  const guide = youthRules(age) ? null : planReasoning(p, { age: age as number, band: band ?? null }).targetBand;
  const rows = PLAN_MUSCLES.map((muscle): SetsRow => {
    const sets = Math.round(totals[muscle] * 2) / 2;
    const label = MUSCLE_LABEL[muscle];
    const guided = guide !== null && PRIMARY_GROUPS.includes(muscle);
    const spoken = guided ? t("planExtras:bars.spokenGuide", { label, sets: weeklySetsText(sets), low: guide[0], high: guide[1] }) : t("planExtras:bars.spoken", { label, sets: weeklySetsText(sets) });
    return { muscle, label, sets, guided, spoken };
  });
  const total = rows.reduce((n, r) => n + r.sets, 0);
  const scale = Math.max(guide ? guide[1] : 0, ...rows.map((r) => r.sets), 1);
  return { rows, guide, scale, total };
}
