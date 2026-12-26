// The custom plan editor, as pure changes to a Programme: days, sessions, exercises, sets, rep range, rest and RIR,
// with checks that block a broken plan and warnings, never blocks, for one that looks unbalanced. The training engine
// still suggests weights and progression for every exercise (workout-session.ts prefillSets). Pure.
import { t, weekdayName } from "./i18n.ts";
import { isYouth } from "./body-metrics.ts";
import { benchmarkMinutes, benchmarkName, benchmarkPrescription } from "./benchmarks.ts";
import { exerciseById, type Exercise, type MuscleZone } from "./exercises.ts";
import { YOUTH_MAX_MINUTES, YOUTH_MAX_RPE, YOUTH_MIN_PLAN_REPS } from "./plan-engine.ts";
import type { ExerciseTemplate, Programme, ProgrammeDay } from "./programmes.ts";
import { readRound, sessionTotalMinutes, shortestAlready, youthSessionBlock, type YouthBlock } from "./session-minutes.ts";
import { estimateSessionMinutes } from "./training-plan.ts";
import { countsReps, repRange, rirFor, targetEffortOf, targetRirOf, targetText } from "./workout-session.ts";

export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const MAX_PLAN_EXERCISES = 12;
export const LIMITS = { sets: [1, 10], reps: [1, 50], restSec: [0, 600], rir: [0, 5] } as const;

const clamp = (n: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, Math.round(n)));
const weekdayOf = (day: Pick<ProgrammeDay, "dayLabel">) => Math.max(1, WEEKDAY_SHORT.indexOf(day.dayLabel as (typeof WEEKDAY_SHORT)[number]) + 1);

// ---------------------------------------------------------------- Under 18
// The editor keeps the limits the plan engine gives an under 18 (plan-engine.ts): sessions within YOUTH_MAX_MINUTES,
// lifting sets at YOUTH_MIN_PLAN_REPS reps or more and no harder than YOUTH_MAX_RPE. A session’s minutes are its
// lifting and its timed work added up (sessionMinutes), as coach Apply counts them, so a run on a lifting day counts in
// full. Plans the engine makes for a 16 or 17 year old pass these checks (plan-editor-under-18.test.mjs). A session is
// checked only once it changes, and stops Save only when the change makes it over 60 and longer than it was
// (youthSessionBlock). A session saved over 60 before says so in a muted line, and never stops a change to it or another.
// `age` is from the member’s birthday (ageOn), as under-18-rules.ts takes it: null while the profile is still loading,
// which keeps the editor as it was, and an unreadable age (0 with no birthday, NaN) counts as under 18, as isYouth in
// body-metrics.ts fails safe.

/** Whether the under-18 limits apply: any age but 18 and over, once the age is read. */
export const youthPlan = (age: number | null | undefined): boolean => age !== null && age !== undefined && isYouth(age);

type TimedDay = Pick<ProgrammeDay, "id" | "dayLabel" | "estMinutes" | "exercises" | "copiedFrom" | "newInEditor">;

/**
 * The session as the editor opened it: the same day of `opened`, matched by id. A session added or copied in this
 * edit (`newInEditor`, or a copy) is never matched by id, even one that took the id of a session taken out: it is
 * `fresh`, a new session, counted with the warm-up of the session it was copied from, if any. Null for a new day or no
 * `opened`.
 */
function openedSession(day: Pick<ProgrammeDay, "id" | "copiedFrom" | "newInEditor">, opened: Programme | null): { before: ProgrammeDay | null; fresh: boolean } {
  if (day.newInEditor || day.copiedFrom) return { before: (day.copiedFrom && opened?.days.find((d) => d.id === day.copiedFrom)) || null, fresh: true };
  const same = opened?.days.find((d) => d.id === day.id);
  if (same) return { before: same, fresh: false };
  return { before: null, fresh: true };
}

/**
 * A new session’s id: the next free number, past every session of the plan now and of the plan as it opened, so a new
 * session never takes the id of one taken out in this edit (workouts and feedback logged on that session keep to it).
 */
export function newDayId(p: Programme, opened: Programme | null = null): string {
  const taken = new Set([...p.days, ...(opened?.days ?? [])].map((d) => d.id));
  let n = p.days.length + 1;
  while (taken.has(`${p.id}-d${n}`)) n++;
  return `${p.id}-d${n}`;
}

/**
 * How long a session takes, for the editor’s time line, the 60-minute check and the minutes a saved plan keeps: its
 * lifting and its measured work (minutes, distance, calories) added up (sessionTotalMinutes, as coach Apply counts it).
 * So a “Full body + Easy run” counts the run’s 45 minutes, and a 10,000 m run its 70, not the 2 a lifting estimate
 * gives either. `opened` is the plan as the editor opened it: an unchanged session is the minutes it was saved with,
 * which the session screen shows. The same at any age.
 */
export function sessionMinutes(day: TimedDay, opened: Programme | null = null): number {
  return sessionTotalMinutes(day, openedSession(day, opened).before);
}

/** Whether a session is over the under-18 time limit. Always false from 18. */
export function sessionTooLong(day: TimedDay, age: number | null = null, opened: Programme | null = null): boolean {
  return youthPlan(age) && sessionMinutes(day, opened) > YOUTH_MAX_MINUTES;
}

export type ExerciseLimits = { sets: readonly [number, number]; reps: readonly [number, number]; restSec: readonly [number, number]; rir: readonly [number, number] };

/**
 * The steppers’ limits for one exercise. From 18 (and while the age is null) exactly LIMITS. Under 18, a lifting set (one counted
 * in reps) goes no lower than YOUTH_MIN_PLAN_REPS reps and keeps at least the reps in reserve YOUTH_MAX_RPE leaves.
 * A value already past a limit stays as saved: the stepper only moves it back towards the limit.
 */
export function exerciseLimits(e: Pick<ExerciseTemplate, "id" | "name">, age: number | null = null): ExerciseLimits {
  if (!youthPlan(age) || !countsReps(e.id, e.name)) return LIMITS;
  return { ...LIMITS, reps: [YOUTH_MIN_PLAN_REPS, LIMITS.reps[1]], rir: [rirFor(YOUTH_MAX_RPE) ?? LIMITS.rir[0], LIMITS.rir[1]] };
}

export type StepperBounds = { sets: readonly [number, number]; reps: readonly [number, number]; restSec: readonly [number, number]; rir: readonly [number, number] };

/** The lowest and highest value of each of an exercise row’s steppers. Distances (metres) run 1 to 10,000 at any age. */
export function stepperBounds(e: Pick<ExerciseTemplate, "id">, limits: ExerciseLimits): StepperBounds {
  const metres = exerciseById(e.id)?.unit === "metres";
  return { sets: limits.sets, reps: metres ? [1, 10000] : limits.reps, restSec: limits.restSec, rir: limits.rir };
}

/**
 * A stepper’s line when it is held at an under-18 floor, so it does not just go dead: the reps From stepper at
 * YOUTH_MIN_PLAN_REPS and the reps in reserve stepper at 2. Null at any other value, from 18, and for distances.
 */
export function stepperNote(kind: "reps" | "rir", value: number, bounds: Pick<StepperBounds, "reps" | "rir">): string | null {
  const floor = bounds[kind][0];
  if (floor <= LIMITS[kind][0] || value > floor) return null;
  return kind === "reps" ? t("plan:planEditor.youthRepsNote", { min: floor }) : t("plan:planEditor.youthRirNote", { rir: floor });
}

/**
 * A session’s time line. `caption` is “N sets · about M min”. Under 18:
 * - `tooLong` while a change in this edit stops Save (youthSessionBlock): the caption says “over 60” in words, not in
 *   red alone, and `note` is the reason, the same line as in Before you save, to show by the session (`noteTone` danger).
 * - a session over 60 that no change has made longer (saved that way before) is not an error: `note` says it can be
 *   saved but cannot get longer (`noteTone` muted), and the caption stays plain.
 */
export type SessionLine = { minutes: number; tooLong: boolean; caption: string; note: string | null; noteTone: "danger" | "muted" };

function sessionLine(day: TimedDay, age: number | null, opened: Programme | null): SessionLine {
  const count = day.exercises.reduce((n, e) => n + e.sets, 0);
  const minutes = sessionMinutes(day, opened);
  const reason = youthPlan(age) ? youthTimeError(day, opened, age) : null;
  const tooLong = reason !== null;
  const caption = tooLong
    ? t("plan:planEditor.setsAboutMinOver", { count, min: minutes, max: YOUTH_MAX_MINUTES })
    : t("screens:plan.edit.setAboutMin", { count, estimateSessionMinutes: minutes });
  if (reason) return { minutes, tooLong, caption, note: reason, noteTone: "danger" };
  const over = youthPlan(age) && minutes > YOUTH_MAX_MINUTES;
  return { minutes, tooLong, caption, note: over ? t("plan:planEditor.youthOverNote", { max: YOUTH_MAX_MINUTES }) : null, noteTone: "muted" };
}

/**
 * Everything the plan editor shows that depends on the age, worked out once: the errors that block Save, the advice,
 * each session’s time line (and whether it is over the under-18 limit) and each exercise’s stepper limits. `age` is
 * null until the profile has been read: the editor then shows what it did before, and Save waits (saveCheck).
 */
export type EditorChecks = {
  ageKnown: boolean;
  errors: string[];
  /** The under-18 ones among them. */
  youthErrors: string[];
  /** The under-18 time lines among them, each also shown by its session (SessionLine `note`). */
  youthTimeErrors: string[];
  /** Under 18: whether any session counts over 60 min, one saved that way included (it still saves, with its muted note). */
  youthOver: boolean;
  warnings: string[];
  session: (day: TimedDay) => SessionLine;
  limits: (e: Pick<ExerciseTemplate, "id" | "name">) => ExerciseLimits;
};

/**
 * `opened` is the plan as the editor opened it: Worth a look then shows only what the member’s changes caused, and a
 * session’s minutes start from what it was saved with (sessionMinutes). It has no default, so a caller says what it
 * compares with; null shows every warning, as before, and counts each session from its items alone.
 */
export function editorChecks(p: Programme, age: number | null, opened: Programme | null): EditorChecks {
  return {
    ageKnown: age !== null,
    errors: planErrors(p, age, opened ?? null),
    youthErrors: youthPlanErrors(p, age, opened ?? null),
    youthTimeErrors: youthPlan(age) ? p.days.map((d) => youthTimeError(d, opened ?? null, age)).filter((e): e is string => e !== null) : [],
    youthOver: p.days.some((d) => sessionTooLong(d, age, opened ?? null)),
    warnings: planWarnings(p, age, opened ?? null),
    session: (day) => sessionLine(day, age, opened ?? null),
    limits: (e) => exerciseLimits(e, age),
  };
}

/**
 * Whether “Before you save” shows: after a Save that was stopped, as before, and under 18 also whenever the plan breaks
 * an under-18 limit, so a plan saved over a limit says why as soon as it opens. From 18 only after Save, as before.
 * A time line shows by its session as the change is made, so on its own it waits for Save: the card then appears at
 * the top as Save scrolls there, never above the member’s finger while they edit.
 */
export function reasonsShown(c: Pick<EditorChecks, "errors" | "youthErrors"> & Partial<Pick<EditorChecks, "youthTimeErrors">>, tried: boolean): boolean {
  const byDay = new Set(c.youthTimeErrors ?? []);
  return c.errors.length > 0 && (tried || c.youthErrors.some((e) => !byDay.has(e)));
}

/**
 * Whether a stopped Save still counts for `reasonsShown`: from the first stopped Save until nothing stops Save, then
 * not until the next Save. Once Before you save has shown, its place is kept until the next Save (topCard), so a
 * problem made later comes back there, in the same place and height; until then a time line waits by its session.
 */
export function stillTried(tried: boolean, c: Pick<EditorChecks, "errors">): boolean {
  return tried && c.errors.length > 0;
}

/**
 * What “Before you save” turns into once everything it listed is fixed: “Ready to save”, in the same place (topCard).
 * `shown` is the checks as Before you save last listed them, `now` the checks as they are. The line says every
 * session now fits within 60 min only when session lengths were all it listed and no session counts over 60 now (one
 * saved long still saves, with its muted note, so it does not fit); otherwise that everything listed is fixed.
 */
export type ReadyLine = { title: string; body: string };

export function readyToSave(shown: Pick<EditorChecks, "errors"> & Partial<Pick<EditorChecks, "youthTimeErrors">>, now: Pick<EditorChecks, "youthOver">): ReadyLine {
  const time = new Set(shown.youthTimeErrors ?? []);
  const onlyTime = shown.errors.length > 0 && shown.errors.every((e) => time.has(e));
  return {
    title: t("plan:planEditor.readyToSave"),
    body: onlyTime && !now.youthOver ? t("plan:planEditor.readyFits", { max: YOUTH_MAX_MINUTES }) : t("plan:planEditor.readyFixed"),
  };
}

/**
 * The card at the top of the editor, one place for both lines so nothing under the member’s finger moves when it
 * changes. `held` is whether Before you save has shown since the last Save: from then until the next Save the place is
 * kept, showing Before you save while anything stops Save and “Ready to save” when nothing does, and back again if a
 * problem returns (the screen also keeps its height). Before that, Before you save shows when reasonsShown says so.
 */
export type TopCard = "reasons" | "ready" | null;

export function topCard(c: Pick<EditorChecks, "errors" | "youthErrors"> & Partial<Pick<EditorChecks, "youthTimeErrors">>, tried: boolean, held: boolean): TopCard {
  if (reasonsShown(c, tried)) return "reasons";
  if (!held) return null;
  return c.errors.length ? "reasons" : "ready";
}

/**
 * What Save does: `fix` while anything blocks it (the reasons show in Before you save), `wait` while the age is not yet
 * known, so an under 18 never saves a plan the limits were not checked on, and otherwise `save`.
 */
export function saveCheck(c: Pick<EditorChecks, "ageKnown" | "errors">): "fix" | "wait" | "save" {
  if (c.errors.length) return "fix";
  return c.ageKnown ? "save" : "wait";
}

/** “Legs, glutes and chest”: every name, joined by the translated list words. */
function allNames(names: readonly string[]): string {
  return names.length > 1 ? t("plan:planEditor.namesAnd", { names: names.slice(0, -1).join(", "), last: names.at(-1) }) : (names[0] ?? "");
}

/** “Back squat, Bench press and 2 more”: up to three names, then how many more. */
function nameList(names: readonly string[]): string {
  const more = names.length - 3;
  if (more > 0) return t("plan:planEditor.namesAndMore", { names: names.slice(0, 3).join(", "), more });
  return allNames(names);
}

/**
 * The under-18 problems in a plan: at most three lines a session (its time, then reps, then effort), each naming the
 * session and the exercises to change, so a plan with many to fix reads as a short list. None from 18 or while the
 * age is null. The time line comes only from a change (youthSessionBlock): a session made over 60 and longer than it
 * was opened names what was changed; one with an amount that cannot be read names it.
 */
export function youthPlanErrors(p: Programme, age: number | null = null, opened: Programme | null = null): string[] {
  if (!youthPlan(age)) return [];
  const errors: string[] = [];
  for (const d of p.days) {
    const day = weekdayName(weekdayOf(d));
    const time = youthTimeError(d, opened, age);
    if (time) errors.push(time);
    const lifts = d.exercises.filter((e) => countsReps(e.id, e.name));
    const fewReps = lifts.filter((e) => repRange(e.reps)[0] < YOUTH_MIN_PLAN_REPS).map((e) => e.name);
    // Judged by the reps in reserve the stepper shows, so a half point (RPE 8.5, shown as 2) is not called too hard.
    const tooHard = lifts.filter((e) => { const rir = rirFor(e.targetRpe); return rir === null ? e.targetRpe > YOUTH_MAX_RPE : rir < (rirFor(YOUTH_MAX_RPE) ?? 0); }).map((e) => e.name);
    if (fewReps.length) errors.push(t("plan:planEditor.youthFewReps", { day, names: nameList(fewReps), min: YOUTH_MIN_PLAN_REPS }));
    if (tooHard.length) errors.push(t("plan:planEditor.youthTooHard", { day, names: nameList(tooHard), rir: rirFor(YOUTH_MAX_RPE) }));
  }
  return errors;
}

/**
 * A session’s under-18 time line, or null: from a change only (youthSessionBlock). One with an amount that cannot be
 * read names it; one made over 60 and longer than it was names what was changed, and says so if it was over 60
 * already; a new session says to take something out.
 */
function youthTimeError(d: TimedDay, opened: Programme | null, age: number | null): string | null {
  const day = weekdayName(weekdayOf(d));
  const { before, fresh } = openedSession(d, opened);
  const block: YouthBlock | null = youthSessionBlock(d, before, fresh);
  if (!block) return null;
  if (block.kind === "untimed") return t("plan:planEditor.youthUntimed", { day, names: nameList(block.names), count: block.names.length });
  if (!block.changed.length) return t("plan:planEditor.youthSessionLong", { day, min: block.minutes, max: YOUTH_MAX_MINUTES });
  const already = !fresh && before !== null && sessionTotalMinutes(before, before) > YOUTH_MAX_MINUTES;
  const at = { day, min: block.minutes, max: YOUTH_MAX_MINUTES };
  if (!already && block.addedOnly) return addedLine(block.items, at, age);
  const key = already ? "plan:planEditor.youthSessionAlreadyLong" : "plan:planEditor.youthSessionLonger";
  return t(key, { ...at, names: keepWhole(nameList(block.changed)), count: block.changed.length });
}

/**
 * The line when only exercises added in this edit made a session too long (UX re-check, round 7): make them shorter,
 * not “undo your change”. It never asks for what the steppers cannot do (shortestAlready, first-time member run, round
 * 9): it names only those that can be made shorter; a benchmark alone says it always takes its minutes, and what to
 * do to keep it; exercises at their fewest sets say they are as short as they go.
 */
function addedLine(added: readonly ExerciseTemplate[], at: { day: string; min: number; max: number }, age: number | null): string {
  // A benchmark by its own name (“Five-minute bike”), not the library’s “Benchmark: five-minute bike” mid-sentence.
  const own = (e: ExerciseTemplate) => benchmarkName(e.id) ?? e.name;
  // At the floor the row’s own steppers stop at (a 1-minute ride, a 1-metre row), nothing can come down.
  const floor = (e: ExerciseTemplate) => stepperBounds(e, exerciseLimits(e, age)).reps[0];
  const shorter = [...new Set(added.filter((e) => shortestAlready(e, LIMITS.sets[0], floor(e)) === null).map(own))];
  if (shorter.length) return t("plan:planEditor.youthSessionAdded", { ...at, names: keepWhole(nameList(shorter)), count: shorter.length });
  const only = added.length === 1 ? added[0]! : null;
  const fixed = only ? benchmarkMinutes(only.id) : null;
  if (only && fixed !== null) return t("plan:planEditor.youthSessionFixed", { ...at, name: keepWhole(own(only)), minutes: fixed });
  const names = [...new Set(added.map(own))];
  return t("plan:planEditor.youthSessionShortest", { ...at, names: keepWhole(nameList(names)), count: names.length });
}

/**
 * Names in a reason that never break at a hyphen, so “Five-minute bike” never shows as “Five-” and “minute” on two
 * lines: a word joiner (U+2060, unseen and not spoken) after each hyphen between letters. Not the non-breaking hyphen
 * (U+2011), which Geist has no glyph for. A range such as “6-10” is left alone.
 */
export function keepWhole(names: string): string {
  return names.replace(/(\p{L})-(?=\p{L})/gu, "$1-\u2060");
}

/**
 * The quiet line an under 18 sees once at the top of the plan editor, so a session’s minutes against 60 are not a
 * surprise (first-time member run, round 9). Null from 18 and while the age is not known.
 */
export function youthLimitLine(age: number | null): string | null {
  return youthPlan(age) ? t("plan:planEditor.youthLimit", { max: YOUTH_MAX_MINUTES }) : null;
}

/**
 * Whether a session that was too long (`was`, its line before the last change) fits now, so the editor can say so
 * once, quietly, where the red reason was, instead of the reason just going: no reason now, and within 60 min.
 */
export function fitsNow(was: Pick<SessionLine, "tooLong"> | null, now: Pick<SessionLine, "tooLong" | "minutes">): boolean {
  return !!was?.tooLong && !now.tooLong && now.minutes <= YOUTH_MAX_MINUTES;
}

/** RIR to the plan's target RPE: 2 in reserve is RPE 8. */
export function rpeFromRir(rir: number): number {
  return 10 - clamp(rir, LIMITS.rir);
}

/** A blank plan: three sessions on Monday, Wednesday and Friday. */
export function blankPlan(id: string, name = t("plan:planEditor.myPlan")): Programme {
  const days = [1, 3, 5].map((wd, i) => ({ id: `${id}-d${i + 1}`, dayLabel: WEEKDAY_SHORT[wd - 1]!, title: t("plan:planEditor.session", { fromCharCode: String.fromCharCode(65 + i) }), estMinutes: 0, load: "moderate" as const, exercises: [] }));
  return { id, goal: "build", name, daysPerWeek: days.length, deloadEvery: 6, summary: t("plan:planEditor.yourOwnPlan"), days };
}

/** A copy of a plan to edit as a custom one, under a new id. Day ids follow the new plan. */
export function copyPlan(prog: Programme, id: string, name?: string): Programme {
  return {
    ...prog,
    id,
    name: name ?? t("plan:planEditor.custom", { name: prog.name }).replace(/\s+\(custom\)\s+\(custom\)$/, " (custom)"),
    summary: t("plan:planEditor.yourOwnPlan"),
    days: prog.days.map((d, i) => ({ ...d, id: `${id}-d${i + 1}`, exercises: d.exercises.map((e) => ({ ...e, alternatives: [...e.alternatives] })) })),
  };
}

const mapDay = (p: Programme, dayId: string, fn: (d: ProgrammeDay) => ProgrammeDay): Programme => ({ ...p, days: p.days.map((d) => (d.id === dayId ? fn(d) : d)) });

/** Adds a session on the first free weekday from `weekday`, or none when every day has one. */
export function addDay(p: Programme, weekday = 1, opened: Programme | null = null): Programme {
  const used = new Set(p.days.map(weekdayOf));
  const free = [...Array(7).keys()].map((i) => ((weekday - 1 + i) % 7) + 1).find((d) => !used.has(d));
  if (free === undefined) return p;
  const day: ProgrammeDay = { id: newDayId(p, opened), newInEditor: true, dayLabel: WEEKDAY_SHORT[free - 1]!, title: t("plan:planEditor.session", { fromCharCode: String.fromCharCode(64 + Math.min(26, p.days.length + 1)) }), estMinutes: 0, load: "moderate", exercises: [] };
  return sortDays({ ...p, days: [...p.days, day] });
}

export function removeDay(p: Programme, dayId: string): Programme {
  return { ...p, days: p.days.filter((d) => d.id !== dayId), daysPerWeek: Math.max(1, p.days.length - 1) };
}

/** Moves a session to another weekday. A session already on that day swaps to this one's day. */
export function setDayWeekday(p: Programme, dayId: string, weekday: number): Programme {
  const day = p.days.find((d) => d.id === dayId);
  if (!day) return p;
  const label = WEEKDAY_SHORT[clamp(weekday, [1, 7]) - 1]!;
  const other = p.days.find((d) => d.id !== dayId && d.dayLabel === label);
  return sortDays({ ...p, days: p.days.map((d) => (d.id === dayId ? { ...d, dayLabel: label } : other && d.id === other.id ? { ...d, dayLabel: day.dayLabel } : d)) });
}

export function renameDay(p: Programme, dayId: string, title: string): Programme {
  return mapDay(p, dayId, (d) => ({ ...d, title: title.slice(0, 40) }));
}

function sortDays(p: Programme): Programme {
  return { ...p, days: [...p.days].sort((a, b) => weekdayOf(a) - weekdayOf(b)), daysPerWeek: p.days.length };
}

/**
 * Sensible starting targets for an exercise added to a plan (and for a coach swap to an exercise measured another
 * way). A block of minutes or of rounds is done once, as the plan engine writes it (1 x 30 min, not 3 x 30 min). A
 * benchmark is one go at its first score with no rest (benchmarkPrescription), as a coach swap to one gives it: a
 * five-minute test done three times is not a benchmark.
 */
export function defaultTemplate(ex: Exercise): ExerciseTemplate {
  const bench = benchmarkPrescription(ex.id);
  if (bench) return { id: ex.id, name: ex.name, ...bench, isLower: ex.isLower, alternatives: [] };
  const timed = ex.trackingType === "time" || ex.trackingType === "loaded-time" || ex.trackingType === "intervals";
  const reps = ex.unit ? { metres: "500", minutes: "30", rounds: "5", calories: "15" }[ex.unit] : timed ? "30-45" : ex.equipment === "barbell" && (ex.movementPattern === "squat" || ex.movementPattern === "hinge") ? "5-8" : ex.equipment === "barbell" ? "6-10" : "8-12";
  const restSec = ex.equipment === "barbell" ? 150 : ex.equipment === "machine" || ex.equipment === "cable" ? 90 : 75;
  const sets = ex.unit === "minutes" || ex.unit === "rounds" ? 1 : 3;
  return { id: ex.id, name: ex.name, sets, reps, targetRpe: 8, restSec, isLower: ex.isLower, alternatives: [] };
}

export function addPlanExercise(p: Programme, dayId: string, ex: Exercise): Programme {
  return mapDay(p, dayId, (d) => (d.exercises.length >= MAX_PLAN_EXERCISES ? d : { ...d, exercises: [...d.exercises, defaultTemplate(ex)] }));
}

export function removePlanExercise(p: Programme, dayId: string, index: number): Programme {
  return mapDay(p, dayId, (d) => ({ ...d, exercises: d.exercises.filter((_, i) => i !== index) }));
}

/** Moves an exercise within a session, as a drag ends. */
export function movePlanExercise(p: Programme, dayId: string, from: number, to: number): Programme {
  return mapDay(p, dayId, (d) => ({ ...d, exercises: moveItem(d.exercises, from, to) }));
}

export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length) return [...list];
  const target = Math.min(Math.max(0, to), list.length - 1);
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(target, 0, item!);
  return next;
}

export type ExercisePatch = Partial<{ sets: number; repsLow: number; repsHigh: number; restSec: number; rir: number }>;

/** Changes an exercise's targets, kept in range: 1-10 sets, 1-50 reps (low never above high), 0-600 s rest, 0-5 RIR. */
export function updatePlanExercise(p: Programme, dayId: string, index: number, patch: ExercisePatch): Programme {
  return mapDay(p, dayId, (d) => ({ ...d, exercises: d.exercises.map((e, i) => (i === index ? patchTemplate(e, patch) : e)) }));
}

export function patchTemplate(e: ExerciseTemplate, patch: ExercisePatch): ExerciseTemplate {
  const [lo0, hi0] = repRange(e.reps);
  const big = exerciseById(e.id)?.unit === "metres" ? ([1, 10000] as const) : LIMITS.reps;
  let lo = patch.repsLow !== undefined ? clamp(patch.repsLow, big) : lo0;
  let hi = patch.repsHigh !== undefined ? clamp(patch.repsHigh, big) : hi0;
  if (patch.repsLow !== undefined && lo > hi) hi = lo;
  if (patch.repsHigh !== undefined && hi < lo) lo = hi;
  // A change to sets, rest or effort keeps the reps as written: “1 min” stays a minute of work, not 1 rep.
  const reps = patch.repsLow === undefined && patch.repsHigh === undefined && readRound(e).kind !== "lift" ? e.reps : lo === hi ? String(lo) : `${lo}-${hi}`;
  return {
    ...e,
    sets: patch.sets !== undefined ? clamp(patch.sets, LIMITS.sets) : e.sets,
    reps,
    restSec: patch.restSec !== undefined ? clamp(patch.restSec, LIMITS.restSec) : e.restSec,
    targetRpe: patch.rir !== undefined ? rpeFromRir(patch.rir) : e.targetRpe,
  };
}

/**
 * The plan ready to save: days in weekday order, with their minutes (sessionMinutes, from `opened`, the plan before
 * the change) and load worked out. The minutes are what the session screen and Train then show.
 */
export function finalisePlan(p: Programme, opened: Programme | null = null): Programme {
  const days = [...p.days]
    .sort((a, b) => weekdayOf(a) - weekdayOf(b))
    .map(({ copiedFrom: _copiedFrom, newInEditor: _newInEditor, ...d }) => {
      const sets = d.exercises.reduce((n, e) => n + e.sets, 0);
      return { ...d, title: d.title.trim() || t("plan:planEditor.session2"), estMinutes: sessionMinutes({ ...d, copiedFrom: _copiedFrom, newInEditor: _newInEditor }, opened), load: (sets >= 22 ? "high" : sets >= 12 ? "moderate" : "low") as ProgrammeDay["load"] };
    });
  return { ...p, name: p.name.trim() || t("plan:planEditor.myPlan"), days, daysPerWeek: days.length };
}

/** Problems that stop a plan saving. Under 18 also the under-18 limits (youthPlanErrors), against `opened` as there. */
export function planErrors(p: Programme, age: number | null = null, opened: Programme | null = null): string[] {
  const errors: string[] = [];
  if (!p.name.trim()) errors.push(t("plan:planEditor.giveThePlanAName"));
  if (p.days.length === 0) errors.push(t("plan:planEditor.addAtLeastOneSession"));
  for (const d of p.days) if (d.exercises.length === 0) errors.push(t("plan:planEditor.addAnExerciseToS", { value: weekdayName(weekdayOf(d)) }));
  const labels = p.days.map((d) => d.dayLabel);
  if (new Set(labels).size !== labels.length) errors.push(t("plan:planEditor.twoSessionsAreOnThe"));
  return [...errors, ...youthPlanErrors(p, age, opened)];
}

// ---------------------------------------------------------------- Worth a look
// Advice, never a block. The editor shows only what the member’s own changes caused: a warning shows when it is true
// of the plan as edited and was not true of the plan as it opened. So a plan the coach made, or one of the member’s
// own, opens with none, and a plan built from empty (nothing to compare with) shows every one. Warnings are compared
// by what they are about (their kind, days and muscle), never by their words, so renaming a session or a change of
// wording never makes an old one look new; moving a pair onto other days does.

/** The muscles a neighbouring-days warning names, in everyday words. Core, calves and forearms are left out. */
const MUSCLE_GROUP: Partial<Record<MuscleZone, MuscleWord>> = {
  quads: "legs", hamstrings: "legs", glutes: "glutes", chest: "chest", upper_back: "back", lats: "back", lower_back: "back",
  front_delts: "shoulders", side_delts: "shoulders", rear_delts: "shoulders", biceps: "arms", triceps: "arms",
};
type MuscleWord = "legs" | "glutes" | "chest" | "back" | "shoulders" | "arms";
const MUSCLE_WORDS: readonly MuscleWord[] = ["legs", "glutes", "chest", "back", "shoulders", "arms"];
const MUSCLE_TEXT: Record<MuscleWord, () => string> = {
  legs: () => t("plan:planEditor.muscleLegs"), glutes: () => t("plan:planEditor.muscleGlutes"), chest: () => t("plan:planEditor.muscleChest"),
  back: () => t("plan:planEditor.muscleBack"), shoulders: () => t("plan:planEditor.muscleShoulders"), arms: () => t("plan:planEditor.muscleArms"),
};
/** Sets on one muscle, in one session, that count as training it: a member’s one added lift is 3. */
export const NEIGHBOUR_MIN_SETS = 3;

/** Sets each main muscle gets from lifts in a session: lifts counted in reps, not conditioning, carries or timed work. */
function liftSetsByMuscle(day: Pick<ProgrammeDay, "exercises">): Map<MuscleZone, number> {
  const sets = new Map<MuscleZone, number>();
  for (const e of day.exercises) {
    const ex = exerciseById(e.id);
    if (!ex || ex.type !== "strength" || ex.event || !countsReps(e.id, e.name)) continue;
    for (const z of ex.primaryMuscles) if (MUSCLE_GROUP[z]) sets.set(z, (sets.get(z) ?? 0) + e.sets);
  }
  return sets;
}

/** One thing worth a look, with the key it is compared by. A neighbours one carries one key per muscle word. */
type Finding = { keys: string[]; text: (keys: Set<string>) => string };

function findings(p: Programme, age: number | null): Finding[] {
  const out: Finding[] = [];
  const plain = (key: string, text: string) => out.push({ keys: [key], text: () => text });
  const all = p.days.flatMap((d) => d.exercises.map((e) => ({ e, ex: exerciseById(e.id) })));
  if (!all.length) return out;
  const setsFor = (test: (ex: Exercise) => boolean) => all.reduce((n, { e, ex }) => n + (ex && test(ex) ? e.sets : 0), 0);
  const push = setsFor((ex) => ex.movementPattern === "push");
  const pull = setsFor((ex) => ex.movementPattern === "pull");
  const legs = setsFor((ex) => ex.movementPattern === "squat" || ex.movementPattern === "hinge" || ex.movementPattern === "lunge");
  const hinge = setsFor((ex) => ex.movementPattern === "hinge" || ex.primaryMuscles.includes("hamstrings"));
  if (pull === 0 && push > 0) plain("no-pull", t("plan:planEditor.noPullingWorkAddA"));
  if (push === 0 && pull > 0) plain("no-push", t("plan:planEditor.noPushingWorkAddA"));
  if (push > 0 && pull > 0 && push > pull * 2) plain("more-push", t("plan:planEditor.muchMorePushingThanPulling"));
  if (pull > 0 && push > 0 && pull > push * 2) plain("more-pull", t("plan:planEditor.muchMorePullingThanPushing"));
  if (legs === 0) plain("no-legs", t("plan:planEditor.noLegWorkAddA"));
  else if (hinge === 0) plain("no-hamstrings", t("plan:planEditor.nothingForYourHamstringsAdd"));
  // Neighbouring days: the same main muscle gets NEIGHBOUR_MIN_SETS or more sets from lifts on both. Sunday and the
  // next Monday are neighbours too, whichever day the member’s week starts on.
  const byDay = new Map<number, Map<MuscleZone, number>>();
  for (const d of p.days) {
    const sets = liftSetsByMuscle(d);
    const had = byDay.get(weekdayOf(d));
    if (had) for (const [z, n] of sets) had.set(z, (had.get(z) ?? 0) + n);
    else byDay.set(weekdayOf(d), sets);
  }
  for (let day = 1; day <= 7; day++) {
    const day2 = day === 7 ? 1 : day + 1;
    const a = byDay.get(day);
    const b = byDay.get(day2);
    if (!a || !b || day === day2) continue;
    const words = MUSCLE_WORDS.filter((w) => [...a].some(([z, n]) => MUSCLE_GROUP[z] === w && n >= NEIGHBOUR_MIN_SETS && (b.get(z) ?? 0) >= NEIGHBOUR_MIN_SETS));
    if (!words.length) continue;
    const key = (w: MuscleWord) => `neighbours:${day}:${day2}:${w}`;
    // Every muscle is named (six at most), never “and 2 more”.
    out.push({
      keys: words.map(key),
      text: (shown) => t("plan:planEditor.bothTrainYour", { day: weekdayName(day), day2: weekdayName(day2), muscles: allNames(words.filter((w) => shown.has(key(w))).map((w) => MUSCLE_TEXT[w]())) }),
    });
  }
  // Under 18 a long session is an error (youthPlanErrors), so the 90-minute advice is left out for them.
  for (const d of youthPlan(age) ? [] : p.days) {
    const min = estimateSessionMinutes(d.exercises);
    if (min > 90) plain(`long:${weekdayOf(d)}`, t("plan:planEditor.runsAboutMinMostSessions", { title: d.title, min }));
  }
  return out;
}

/**
 * What “Worth a look” shows, each once. With `opened` (the plan as the editor opened it), only what is true now and
 * was not true then; with null, everything, as for a plan built from empty.
 */
export function planWarnings(p: Programme, age: number | null = null, opened: Programme | null = null): string[] {
  const before = new Set(opened ? findings(opened, age).flatMap((f) => f.keys) : []);
  const shown: string[] = [];
  for (const f of findings(p, age)) {
    const fresh = new Set(f.keys.filter((k) => !before.has(k)));
    if (fresh.size) shown.push(f.text(fresh));
  }
  return [...new Set(shown)];
}

/** "3 sets · 8-12 reps · 90 s rest · 2 RIR". The editor sets RIR itself, so it always shows it. */
export function exerciseTargetText(e: ExerciseTemplate): string {
  const rir = targetRirOf(e);
  const hint = rir !== null ? t("plan:planEditor.rir", { rir }) : targetEffortOf(e);
  return t("plan:planEditor.setSRest", { count: e.sets, targetText: targetText(e.reps, e.id, e.name), restSec: e.restSec, value: hint ? ` · ${hint}` : "" });
}

export type PlanRow = { id: string; programme_id: string; name: string; source: "generated" | "edited" | "custom"; version: number; is_active: boolean; created_at: string; days_per_week: number; goal_type?: string | null };
export type PlanChoice = { planId: string; programmeId: string; name: string; custom: boolean; active: boolean; daysPerWeek: number; label: string; event: boolean };

/** The plans to switch between: the latest version of each, active first, then generated, then custom by date. */
export function planChoices(rows: PlanRow[]): PlanChoice[] {
  const latest = new Map<string, PlanRow>();
  for (const r of rows) {
    const prev = latest.get(r.programme_id);
    if (!prev || r.version > prev.version || (r.version === prev.version && r.created_at > prev.created_at)) latest.set(r.programme_id, r);
  }
  // A version that is active wins over a newer inactive one of the same plan.
  for (const r of rows) if (r.is_active) latest.set(r.programme_id, r);
  return [...latest.values()]
    .map((r) => ({ planId: r.id, programmeId: r.programme_id, name: r.name, custom: r.source !== "generated", active: r.is_active, daysPerWeek: r.days_per_week, label: r.goal_type ? t("plan:planEditor.eventPlan") : r.source === "generated" ? t("plan:planEditor.madeForYou") : t("plan:planEditor.yourPlan"), event: Boolean(r.goal_type), at: r.created_at }))
    .sort((a, b) => Number(b.active) - Number(a.active) || Number(a.custom) - Number(b.custom) || b.at.localeCompare(a.at))
    .map(({ at: _at, ...c }) => c);
}

/** The plan "Back to recommended plan" returns to: the newest one made for the member, not for an event. */
export function recommendedPlan(choices: readonly PlanChoice[]): PlanChoice | null {
  return choices.find((p) => !p.custom && !p.event && !p.active) ?? null;
}
