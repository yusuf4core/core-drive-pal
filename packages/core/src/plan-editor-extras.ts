// Plan editor extras (behind FEATURES.planEditorExtras in the app): copy a session onto another day, and the live
// sets-a-week count for each muscle while a plan is edited. Built on plan-editor.ts, whose rules all still hold.
// Pure.
import { formatNumber, t, weekdayName } from "./i18n.ts";
import type { Programme, ProgrammeDay } from "./programmes.ts";
import { isYouth } from "./body-metrics.ts";
import { canonicalExerciseId } from "./exercises.ts";
import { YOUTH_MAX_MINUTES } from "./plan-engine.ts";
import { newDayId, sessionTooLong, WEEKDAY_SHORT, youthPlanErrors } from "./plan-editor.ts";
import { MUSCLE_LABEL, planReasoning, type PlanDetails } from "./train.ts";
import { PLAN_MUSCLES, PRIMARY_GROUPS, weightedSets, type PlanMuscle } from "./training-plan.ts";

/** Weekday 1 (Monday) to 7 (Sunday) of a session, from its day label. */
export const weekdayOfDay = (day: Pick<ProgrammeDay, "dayLabel">): number => Math.max(1, WEEKDAY_SHORT.indexOf(day.dayLabel as (typeof WEEKDAY_SHORT)[number]) + 1);

// The under-18 rules are the editor's own (editorChecks in plan-editor.ts), so a copy never makes a session Save then
// stops. An age we do not know (0, or null while the profile loads) counts as under 18 here, so a limit is never
// lifted by a profile that has not loaded.

/**
 * How the copy screens name a session: by its day ("Monday’s session"), since coach plans call every session
 * “Full body”. Its title follows only when no other session has it ("Monday’s session (Push)").
 */
export function sessionName(p: Pick<Programme, "days">, dayId: string): string {
  const day = p.days.find((d) => d.id === dayId);
  if (!day) return "";
  const name = weekdayName(weekdayOfDay(day));
  const title = day.title.trim();
  const same = (d: ProgrammeDay) => d.title.trim().toLocaleLowerCase() === title.toLocaleLowerCase();
  const adds = title !== "" && title.toLocaleLowerCase() !== name.toLocaleLowerCase() && !p.days.some((d) => d.id !== day.id && same(d));
  return adds ? t("planExtras:copy.sessionNamed", { day: name, title }) : t("planExtras:copy.session", { day: name });
}

// ---------------------------------------------------------------- Copy a session to another day

export type CopyTarget = {
  weekday: number;
  /** "Thursday". */
  name: string;
  /** The session already on that day, which the copy would replace, and its name (sessionName). Null for a rest day. */
  replaces: { id: string; title: string; name: string } | null;
};

/**
 * Why a session cannot be copied, or null when it can. A copy is the same session on another day, so it is refused
 * exactly when the copy, a new session, breaks a limit Save checks (youthPlanErrors): under 18, its time (timed cardio
 * counted) and then its reps and effort. While the age is null those limits apply, with a line saying it is waiting.
 */
export function copyBlock(p: Programme, dayId: string, age: number | null | undefined, opened: Programme | null = null): string | null {
  const day = p.days.find((d) => d.id === dayId);
  if (!day) return t("planExtras:copy.gone");
  if (day.exercises.length === 0) return t("planExtras:copy.empty");
  const cautious = age ?? 0;
  // Checked as the copy itself: a new session, counted with the warm-up of the session it copies (as `opened` has it).
  const copy = copied(day, `${day.id}-copy`);
  const youth = youthPlanErrors({ ...p, days: [copy] }, cautious, opened);
  if (!youth.length) return null;
  if (age === null || age === undefined) return t("planExtras:copy.waitAge");
  if (sessionTooLong(copy, cautious, opened)) return t("planExtras:copy.youthLong", { max: YOUTH_MAX_MINUTES, session: sessionName(p, dayId) });
  return youth[0]!;
}

/**
 * A copy of a session under a new id: a new session in this edit, which remembers the session of the plan as it opened
 * that it came from (the first, for a copy of a copy; none for a copy of a session added in this edit).
 */
function copied(day: ProgrammeDay, id: string): ProgrammeDay {
  const from = day.copiedFrom ?? (day.newInEditor ? undefined : day.id);
  return { ...day, id, newInEditor: true, copiedFrom: from, exercises: day.exercises.map((e) => ({ ...e, alternatives: [...e.alternatives] })) };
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
      return { weekday, name: weekdayName(weekday), replaces: there ? { id: there.id, title: there.title, name: sessionName(p, there.id) } : null };
    });
}

export type CopyResult = { ok: true; programme: Programme; copyId: string; replaced: ProgrammeDay | null } | { ok: false; reason: string };

/**
 * Copies a session onto another weekday: the same exercises, sets, reps, rest and effort, under a new id. A session
 * already on that day is replaced (the screen asks first). Every limit of the editor still holds: one session a day,
 * seven at most, and under 18 never a session Save would stop (copyBlock).
 */
export function copyDay(p: Programme, dayId: string, weekday: number, age: number | null | undefined, opened: Programme | null = null): CopyResult {
  const block = copyBlock(p, dayId, age, opened);
  if (block) return { ok: false, reason: block };
  const day = p.days.find((d) => d.id === dayId)!;
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return { ok: false, reason: t("planExtras:copy.noDay") };
  if (weekdayOfDay(day) === weekday) return { ok: false, reason: t("planExtras:copy.sameDay") };
  const replaced = p.days.find((d) => weekdayOfDay(d) === weekday) ?? null;
  // Never the id of a session taken out in this edit (newDayId).
  const copyId = newDayId(p, opened);
  const copy: ProgrammeDay = { ...copied(day, copyId), dayLabel: WEEKDAY_SHORT[weekday - 1]! };
  const days = [...p.days.filter((d) => d !== replaced), copy].sort((a, b) => weekdayOfDay(a) - weekdayOfDay(b));
  return { ok: true, programme: { ...p, days, daysPerWeek: days.length }, copyId, replaced };
}

// ---------------------------------------------------------------- Sets a week

/** For counts only: how far past the biggest bar the scale runs, so no bar ever looks full or finished. */
export const SCALE_ROOM = 1.25;
/**
 * With the coach's guide: the scale is twice the guide's top and never moves while the member edits, so the two marks
 * stay still (8 to 10 sits at 40% and 50% of the track). A bar past it is drawn full, with its number still shown.
 */
export const GUIDE_SCALE = 2;
/** The scale for counts only (under 18, or no guide): fixed, so the biggest muscle never fills its bar. */
export const COUNTS_SCALE = 20;

export type SetsRow = {
  muscle: PlanMuscle;
  label: string;
  /** Weekly sets, to the nearest half: 1 for the muscle an exercise mainly works, half for each muscle that helps. */
  sets: number;
  /** The number on screen: "1.5". The spoken line says the same number. */
  shown: string;
  /** Whether the coach's guide is marked on this bar: adults only, and only the bigger muscle groups. */
  guided: boolean;
  /** What a screen reader says: "Chest, 1.5 sets a week". */
  spoken: string;
};

export type SetsAWeek = {
  rows: SetsRow[];
  /** The coach's guide for the bigger muscle groups, adults only. Null under 18 or when the age is not known. */
  guide: [number, number] | null;
  /**
   * The number a full bar stands for. With a guide, fixed at twice its top, so the marks never move (a bigger bar is
   * drawn full, its number still shown). Counts only: past the biggest bar, never under COUNTS_SCALE.
   */
  scale: number;
  /** Sets in the whole plan that count for a muscle. Zero means there is nothing to count yet. */
  total: number;
};

/** Where the guide comes from: the same two things "Why this plan" reads (engineSetsBand, then the saved plan's band). */
export type GuideSource = { band?: [number, number] | null; details?: PlanDetails | null };

/**
 * Sets a week for each muscle group as the plan now stands, counted the way Advanced mode counts them
 * (weeklySetsByMuscle: ids through canonicalExerciseId, then weightedSets: 1 for the main muscle, 0.5 for each helper,
 * conditioning and carries 0). Every group is listed in the same order, so bars never jump while editing. The guide is
 * planReasoning's targetBand, read exactly as "Why this plan" reads it. Under 18 there is no guide: counts only.
 */
export function setsAWeek(p: Pick<Programme, "days" | "name" | "daysPerWeek" | "deloadEvery" | "summary">, age: number | null | undefined, from: GuideSource = {}): SetsAWeek {
  const totals = weightedSets(p.days.flatMap((d) => d.exercises.map((e) => ({ id: canonicalExerciseId(e.id, e.name), sets: e.sets }))));
  const guide = isYouth(age ?? 0) ? null : planReasoning(p, { age: age as number, details: from.details ?? null, band: from.band ?? null }).targetBand;
  const rows = PLAN_MUSCLES.map((muscle): SetsRow => {
    const sets = Math.round(totals[muscle] * 2) / 2;
    const label = MUSCLE_LABEL[muscle];
    const shown = formatNumber(sets, { maximumFractionDigits: 1 });
    const guided = guide !== null && PRIMARY_GROUPS.includes(muscle);
    const words = { label, count: sets, sets: shown };
    const spoken = guided ? t("planExtras:bars.spokenGuide", { ...words, low: guide[0], high: guide[1] }) : t("planExtras:bars.spoken", words);
    return { muscle, label, sets, shown, guided, spoken };
  });
  const total = rows.reduce((n, r) => n + r.sets, 0);
  const top = Math.max(0, ...rows.map((r) => r.sets));
  const scale = guide ? Math.ceil(guide[1] * GUIDE_SCALE) : Math.max(COUNTS_SCALE, Math.ceil(top * SCALE_ROOM));
  return { rows, guide, scale, total };
}
