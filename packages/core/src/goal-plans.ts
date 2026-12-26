// Goal plans: train for an event. The member picks a goal, a date and days a week; this builds each week's sessions
// from the phase it is in (goal-phases.ts) and rebuilds them every Monday. Strength and conditioning only: no sport
// technique and no bodyweight targets. Pure.
import { t } from "./i18n.ts";
import { exerciseById, exerciseRuleName, type Exercise } from "./exercises.ts";
import { adjustmentText, addDays, daysFrom, layOutWeeks, mondayOf, phaseBlocks, phaseLine, planWeeks, weekdayOfDate, type Phase, type PhaseBlock, type PlanWeek, type WeekRecord } from "./goal-phases.ts";
import type { ExerciseTemplate, Programme, ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import type { PlanPreferences } from "./training-plan.ts";
import { caloriesMinutes, metresMinutes, PLAN_PACES, roundsMinutes } from "./session-minutes.ts";

export const EVENT_GOALS = ["hybrid-race", "functional-fitness", "boxing-camp"] as const;
export type EventGoal = (typeof EVENT_GOALS)[number];

export type EventGoalInfo = { id: EventGoal; name: string; line: string; detail: string; days: readonly [number, number]; eventWord: string; ownSessions: boolean };

export const EVENT_GOAL_INFO: Record<EventGoal, EventGoalInfo> = {
  "hybrid-race": { id: "hybrid-race", get name() { return t("plan:goalPlans.hybridRace"); }, get line() { return t("plan:goalPlans.runningBetweenStrengthStations"); }, get detail() { return t("plan:goalPlans.stationPracticeRunningOnTired"); }, days: [3, 6], get eventWord() { return t("plan:goalPlans.raceDay"); }, ownSessions: false },
  "functional-fitness": { id: "functional-fitness", get name() { return t("plan:goalPlans.functionalFitness"); }, get line() { return t("plan:goalPlans.strengthGymnasticsAndConditioning"); }, get detail() { return t("plan:goalPlans.mixedTrainingWithBenchmarksYou"); }, days: [2, 5], get eventWord() { return t("plan:goalPlans.eventDay"); }, ownSessions: false },
  "boxing-camp": { id: "boxing-camp", get name() { return t("plan:goalPlans.boxingFightCamp"); }, get line() { return t("plan:goalPlans.fitnessAroundYourBoxingSessions"); }, get detail() { return t("plan:goalPlans.powerConditioningRoundsRoadWork"); }, days: [2, 4], get eventWord() { return t("plan:goalPlans.fightNight"); }, ownSessions: true },
};

export function isEventGoal(x: unknown): x is EventGoal {
  return typeof x === "string" && (EVENT_GOALS as readonly string[]).includes(x);
}

// ---------------------------------------------------------------- Equipment

export const KIT = ["sled", "rower", "ski-erg", "air-bike", "weights", "sandbag", "wall-ball", "box", "med-ball"] as const;
export type Kit = (typeof KIT)[number];
export const KIT_LABELS: Record<Kit, string> = {
  get sled() { return t("plan:goalPlans.sled"); }, get rower() { return t("plan:goalPlans.rower"); }, get "ski-erg"() { return t("plan:goalPlans.skiErg"); }, get "air-bike"() { return t("plan:goalPlans.airBike"); }, get weights() { return t("plan:goalPlans.dumbbellsOrKettlebells"); }, get sandbag() { return t("plan:goalPlans.sandbag"); }, get "wall-ball"() { return t("plan:goalPlans.wallBall"); }, get box() { return t("plan:goalPlans.plyoBox"); }, get "med-ball"() { return t("plan:goalPlans.medicineBall"); },
};
/** What each goal asks about. */
export const KIT_FOR: Record<EventGoal, readonly Kit[]> = {
  "hybrid-race": ["sled", "rower", "ski-erg", "air-bike", "weights", "sandbag", "wall-ball"],
  "functional-fitness": ["rower", "air-bike", "weights", "wall-ball", "box"],
  "boxing-camp": ["weights", "med-ball"],
};

/** The kit ticked to start with, from the member's own setup. */
export function defaultKit(goal: EventGoal, equipment: PlanPreferences["equipment"]): Kit[] {
  if (equipment === "gym") return [...KIT_FOR[goal]];
  return equipment === "dumbbells" ? KIT_FOR[goal].filter((k) => k === "weights") : [];
}

type Option = { ex: string; needs?: Kit | "machines"; full: number };
export type Station = { id: string; label: string; options: readonly [Option, ...Option[]] };

/** Race stations in order, with the full race amount. The first option the gym has is used; the last needs nothing. */
export const STATIONS: readonly Station[] = [
  { id: "ski-erg", get label() { return t("plan:goalPlans.skiErg"); }, options: [{ ex: "ski-distance", needs: "ski-erg", full: 1000 }, { ex: "row-distance", needs: "rower", full: 1000 }, { ex: "bike-calories", needs: "air-bike", full: 40 }, { ex: "burpee-reps", full: 40 }] },
  { id: "sled-push", get label() { return t("plan:goalPlans.sledPush"); }, options: [{ ex: "sled-push-distance", needs: "sled", full: 50 }, { ex: "leg-press", needs: "machines", full: 30 }, { ex: "step-up", needs: "weights", full: 40 }, { ex: "jump-squat", full: 30 }] },
  { id: "sled-pull", get label() { return t("plan:goalPlans.sledPull"); }, options: [{ ex: "sled-pull-distance", needs: "sled", full: 50 }, { ex: "cable-seated-row", needs: "machines", full: 30 }, { ex: "single-arm-db-row", needs: "weights", full: 30 }, { ex: "inverted-row", full: 20 }] },
  { id: "burpee-broad-jump", get label() { return t("plan:goalPlans.burpeeBroadJumps"); }, options: [{ ex: "burpee-broad-jump", full: 80 }] },
  { id: "rowing", get label() { return t("plan:goalPlans.rowing"); }, options: [{ ex: "row-distance", needs: "rower", full: 1000 }, { ex: "ski-distance", needs: "ski-erg", full: 1000 }, { ex: "bike-calories", needs: "air-bike", full: 50 }, { ex: "shuttle-run", full: 600 }] },
  { id: "farmers-carry", get label() { return t("plan:goalPlans.farmerSCarry"); }, options: [{ ex: "farmers-carry-distance", needs: "weights", full: 200 }, { ex: "backpack-carry", full: 200 }] },
  { id: "sandbag-lunges", get label() { return t("plan:goalPlans.sandbagLunges"); }, options: [{ ex: "sandbag-lunge", needs: "sandbag", full: 100 }, { ex: "walking-lunge", needs: "weights", full: 40 }, { ex: "lunge-distance", full: 100 }] },
  { id: "wall-balls", get label() { return t("plan:goalPlans.wallBalls"); }, options: [{ ex: "wall-ball", needs: "wall-ball", full: 100 }, { ex: "thruster-db", needs: "weights", full: 50 }, { ex: "jump-squat", full: 50 }] },
];

export type GoalPlanConfig = {
  goal: EventGoal;
  eventDate: string;
  /** The day the plan began. */
  startDate: string;
  /** The plan's own sessions a week. Own sport sessions come on top. */
  days: number;
  kit: Kit[];
  /** Weekdays of the member's own boxing sessions, 1 (Monday) to 7. */
  ownDays: number[];
  preferences: Pick<PlanPreferences, "experience" | "equipment" | "minutes" | "injuries">;
  age: number;
};

const has = (c: GoalPlanConfig, needs: Option["needs"]) => needs === undefined || (needs === "machines" ? c.preferences.equipment === "gym" : c.kit.includes(needs));

/** Exercises an injury rules out: the same checks the gym plan uses. */
function blocked(ex: Exercise, c: GoalPlanConfig): boolean {
  const { injuries, experience } = c.preferences;
  if ((c.age < 18 || experience === "beginner") && ex.difficulty === "advanced") return true;
  if (injuries.includes("shoulder") && (ex.primaryMuscles.some((m) => m.endsWith("delts")) || /dip|fly|overhead|upright|burpee/i.test(exerciseRuleName(ex)))) return true;
  if (injuries.includes("knee") && (["squat", "lunge"].includes(ex.movementPattern) || ex.pose === "jump")) return true;
  if (injuries.includes("lower-back") && (ex.primaryMuscles.includes("lower_back") || ex.secondaryMuscles.includes("lower_back") || /deadlift|rdl|bent.over|clean|snatch/i.test(exerciseRuleName(ex)))) return true;
  return false;
}

/** The option a gym can do for a station. Stations an injury rules out fall through to the next, or null. */
export function stationOption(s: Station, c: GoalPlanConfig): Option | null {
  return s.options.find((o) => has(c, o.needs) && !blocked(exerciseById(o.ex)!, c)) ?? null;
}

/** Stations swapped for something the gym has: "Sled push" to "45-degree leg press". */
export function stationSwaps(c: GoalPlanConfig): Array<{ station: string; swap: string | null }> {
  if (c.goal !== "hybrid-race") return [];
  return STATIONS.flatMap((s) => {
    const o = stationOption(s, c);
    return o === s.options[0] ? [] : [{ station: s.label, swap: o ? exerciseById(o.ex)!.name : null }];
  });
}

// ---------------------------------------------------------------- Config

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

/** The days a week a goal allows, after the member's own sessions. One day a week always stays free. */
export function daysRange(goal: EventGoal, ownDays = 0): [number, number] {
  const [lo, hi] = EVENT_GOAL_INFO[goal].days;
  const top = Math.max(1, Math.min(hi, 6 - ownDays));
  return [Math.min(lo, top), top];
}

/** A config with every value in range. */
export function cleanConfig(c: GoalPlanConfig): GoalPlanConfig {
  const ownDays = EVENT_GOAL_INFO[c.goal].ownSessions ? [...new Set(c.ownDays)].filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b).slice(0, 4) : [];
  const [lo, hi] = daysRange(c.goal, ownDays.length);
  return { ...c, ownDays, days: clamp(c.days, lo, hi), kit: KIT_FOR[c.goal].filter((k) => c.kit.includes(k)) };
}

/** The same goal and date keep the same id, so workouts already logged still count. */
export function goalPlanId(c: Pick<GoalPlanConfig, "goal" | "eventDate">): string {
  return `event-${c.goal}-${c.eventDate}`;
}

// ---------------------------------------------------------------- Weekdays

const LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SPREAD: Record<number, number[]> = { 1: [3], 2: [1, 4], 3: [1, 3, 6], 4: [1, 2, 4, 6], 5: [1, 2, 4, 5, 6], 6: [1, 2, 3, 4, 5, 6] };

/** Weekdays for the plan's sessions, spread out and clear of the member's own. */
export function sessionWeekdays(days: number, ownDays: readonly number[] = []): number[] {
  const preset = SPREAD[clamp(days, 1, 6)]!;
  if (preset.every((d) => !ownDays.includes(d))) return preset;
  const free = [1, 2, 3, 4, 5, 6, 7].filter((d) => !ownDays.includes(d));
  let best: number[] = free.slice(0, days);
  let bestScore = Infinity;
  const walk = (from: number, picked: number[]) => {
    if (picked.length === days) {
      // Back-to-back days cost most; a Sunday costs a little, so it stays the rest day where it can.
      let score = picked.includes(7) ? 1 : 0;
      for (let i = 1; i < picked.length; i++) if (picked[i]! - picked[i - 1]! === 1) score += 2;
      if (score < bestScore) {
        bestScore = score;
        best = picked;
      }
      return;
    }
    for (let i = from; i < free.length; i++) walk(i + 1, [...picked, free[i]!]);
  };
  walk(0, []);
  return best;
}

// ---------------------------------------------------------------- Building a week

type Build = { c: GoalPlanConfig; w: PlanWeek };
type Session = { id: string; title: string; load: ProgrammeDay["load"]; exercises: ExerciseTemplate[]; /** Exercises trimmed together when the session runs long. */ trim?: number };

/** Under 18: 2 to 3 reps in reserve, never to failure. */
const rpeFor = (c: GoalPlanConfig, rpe: number) => (c.age < 18 ? Math.min(8, Math.max(5, rpe - 1)) : rpe);

function item(b: Build, id: string, sets: number, reps: number | string, rest: number, rpe: number): ExerciseTemplate {
  const ex = exerciseById(id)!;
  return { id, name: ex.name, sets: clamp(sets, 1, 10), reps: String(reps), targetRpe: rpeFor(b.c, rpe), restSec: rest, isLower: ex.isLower, alternatives: [] };
}
/** Sets scaled by the week's volume. */
const vol = (b: Build, sets: number) => Math.max(1, Math.round(sets * b.w.volume));
/** An amount rounded to something sensible to count. */
const amount = (n: number) => (n >= 200 ? Math.round(n / 50) * 50 : n >= 40 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n)));

type Slot = "squat" | "hinge" | "press" | "overhead" | "row" | "pull" | "lunge" | "core" | "power" | "throw";
const SLOTS: Record<Slot, string[]> = {
  squat: ["back-squat", "goblet-squat", "bodyweight-squat"],
  hinge: ["trap-bar-deadlift", "db-rdl", "hip-thrust", "single-leg-bridge", "glute-bridge"],
  press: ["bench-press", "db-bench-press", "push-up"],
  overhead: ["push-press", "seated-db-press", "pike-push-up", "push-up"],
  row: ["barbell-row", "cable-seated-row", "single-arm-db-row", "inverted-row"],
  pull: ["neutral-pullup", "assisted-pullup", "single-arm-db-row", "inverted-row"],
  lunge: ["split-squat", "reverse-lunge", "single-leg-bridge"],
  core: ["pallof-press", "dead-bug"],
  power: ["power-clean", "kb-swing", "jump-squat", "glute-bridge"],
  throw: ["med-ball-rotation", "landmine-press", "push-up"],
};

function owned(ex: Exercise, c: GoalPlanConfig): boolean {
  if (ex.id.startsWith("med-ball")) return c.kit.includes("med-ball");
  const gear = c.preferences.equipment;
  if (ex.equipment === "bodyweight") return gear === "gym" || !/pull.?up/i.test(exerciseRuleName(ex));
  if (gear === "gym") return true;
  return (gear === "dumbbells" || c.kit.includes("weights")) && (ex.equipment === "dumbbell" || ex.equipment === "kettlebell");
}

function pick(b: Build, slot: Slot): string | null {
  return SLOTS[slot].find((id) => {
    const ex = exerciseById(id);
    return ex && owned(ex, b.c) && !blocked(ex, b.c);
  }) ?? null;
}

/** A strength exercise for a slot, with the phase's sets and reps. */
function lift(b: Build, slot: Slot): ExerciseTemplate[] {
  const id = pick(b, slot);
  if (!id) return [];
  const heavy = slot === "squat" || slot === "hinge" || slot === "press" || slot === "row" || slot === "overhead";
  const young = b.c.age < 18 || b.c.preferences.experience === "beginner";
  const [sets, reps, rpe] = {
    base: [3, heavy ? "8-10" : "10-12", 7],
    build: [4, heavy ? (young ? "6-8" : "5-6") : "8-10", 8],
    peak: [3, heavy ? (young ? "6-8" : "3-5") : "8-10", 8],
    taper: [3, heavy ? (young ? "6-8" : "3-5") : "8", 7],
  }[b.w.phase] as [number, string, number];
  return [item(b, id, vol(b, sets), reps, heavy ? 150 : 90, rpe)];
}
const core = (b: Build) => lift(b, "core");

const easyMinutes = (b: Build) => {
  const top = b.c.age < 18 || b.c.preferences.experience === "beginner" ? 40 : 50;
  return Math.max(15, Math.round((Math.min(top, { base: 30, build: 40, peak: 40, taper: 30 }[b.w.phase] + 5 * b.w.step) * (b.w.phase === "taper" || b.w.light || b.w.missedBefore ? b.w.volume : 1)) / 5) * 5);
};
const easyRun = (b: Build, title = "Easy run"): Session => ({ id: "easy-run", title, load: "low", exercises: [item(b, "run-minutes", 1, easyMinutes(b), 0, 5)] });

function intervals(b: Build, title = "Running intervals"): Session {
  const [metres, reps, rest] = { base: [400, 4, 90], build: [800, 4, 120], peak: [1000, 4, 120], taper: [400, 5, 90] }[b.w.phase] as [number, number, number];
  return { id: "intervals", title, load: "high", exercises: [item(b, "run-distance", vol(b, Math.min(6, reps + Math.min(2, b.w.step))), metres, rest, 8)] };
}

// -------- Hybrid race

const shareOfRace = (b: Build) => ({ base: 0.4, build: 0.6, peak: 0.8, taper: 0.4 })[b.w.phase] * (b.c.age < 18 ? 0.75 : 1);

function stationItem(b: Build, s: Station, sets: number, share: number, rest: number): ExerciseTemplate[] {
  const o = stationOption(s, b.c);
  return o ? [item(b, o.ex, sets, amount(o.full * share), rest, { base: 7, build: 8, peak: 8, taper: 7 }[b.w.phase])] : [];
}

/** Runs between stations: the race in pieces. The stations move on each week, so all of them come round. */
function compromised(b: Build): Session {
  const count = { base: 3, build: 4 + Math.min(1, Math.floor(b.w.step / 2)), peak: 6, taper: 3 }[b.w.phase];
  const metres = { base: 400, build: b.w.step >= 2 ? 800 : 600, peak: 1000, taper: 400 }[b.w.phase];
  const n = Math.max(2, Math.round(count * (b.w.phase === "taper" ? 1 : b.w.volume)));
  const usable = STATIONS.filter((s) => stationOption(s, b.c));
  const from = ((b.w.week - 1) * 3) % usable.length;
  const order = Array.from({ length: Math.min(n, usable.length) }, (_, i) => (from + i) % usable.length).sort((x, y) => x - y);
  const exercises = order.flatMap((i) => [item(b, "run-distance", 1, metres, 0, b.w.phase === "peak" ? 8 : 7), ...stationItem(b, usable[i]!, 1, shareOfRace(b), 30)]);
  return { id: "run-stations", title: b.w.phase === "peak" ? t("plan:goalPlans.raceSimulation") : t("plan:goalPlans.runAndStations"), load: "high", exercises, trim: 2 };
}

/** Station practice: sets of each, with rest. */
function stationSkills(b: Build): Session {
  const usable = STATIONS.filter((s) => stationOption(s, b.c));
  const from = ((b.w.week - 1) * 4) % usable.length;
  const seen = new Set<string>();
  const exercises = Array.from({ length: usable.length }, (_, i) => usable[(from + i) % usable.length]!)
    .flatMap((s) => stationItem(b, s, vol(b, 3), shareOfRace(b) / 2, 75))
    .filter((e) => !seen.has(e.id) && seen.add(e.id))
    .slice(0, 4);
  return { id: "stations", title: t("plan:goalPlans.stationPractice"), load: "moderate", exercises };
}

const strengthA = (b: Build, title = "Strength A"): Session => ({ id: "strength-a", title, load: "high", exercises: [...lift(b, "squat"), ...lift(b, "row"), ...lift(b, "press"), ...core(b)] });
const strengthB = (b: Build, title = "Strength B"): Session => ({ id: "strength-b", title, load: "high", exercises: [...lift(b, "hinge"), ...lift(b, "overhead"), ...lift(b, "pull"), ...lift(b, "lunge")] });

/** Sessions in the order they matter. The week takes as many as the member has days, then puts them in day order. */
function hybridRace(b: Build): Session[] {
  const all = { base: [strengthA, easyRun, compromised, strengthB, intervals, stationSkills], build: [compromised, strengthA, intervals, easyRun, strengthB, stationSkills], peak: [compromised, strengthA, easyRun, intervals, stationSkills, strengthB], taper: [compromised, easyRun, strengthA, intervals, stationSkills, strengthB] }[b.w.phase];
  return all.map((f) => f(b));
}

// -------- Functional fitness

const cardioMachine = (b: Build) => (b.c.kit.includes("rower") ? "row-calories" : b.c.kit.includes("air-bike") ? "bike-calories" : null);

function mixedConditioning(b: Build): Session {
  const rounds = vol(b, { base: 3, build: 4, peak: 4, taper: 4 }[b.w.phase] + Math.min(1, b.w.step));
  const c = b.c;
  const machine = cardioMachine(b);
  const ok = (id: string) => !blocked(exerciseById(id)!, c);
  const moves: Array<[string, number]> = [];
  if (machine) moves.push([machine, 12]);
  else moves.push(["shuttle-run", 150]);
  const throwOrSquat = c.kit.includes("wall-ball") && ok("wall-ball") ? (["wall-ball", 15] as [string, number]) : c.kit.includes("weights") && ok("thruster-db") ? (["thruster-db", 10] as [string, number]) : ok("jump-squat") ? (["jump-squat", 12] as [string, number]) : (["glute-bridge", 15] as [string, number]);
  moves.push(throwOrSquat);
  if (c.kit.includes("box") && ok("box-jump-over")) moves.push(["box-jump-over", 10]);
  else if (c.kit.includes("weights") && ok("kb-swing")) moves.push(["kb-swing", 15]);
  moves.push(ok("burpee-reps") ? ["burpee-reps", 8] : ["mountain-climber", 40]);
  return { id: "conditioning", title: t("plan:goalPlans.mixedConditioning"), load: "high", exercises: moves.map(([id, n]) => item(b, id, rounds, n, 30, 8)) };
}

function gymnastics(b: Build): Session {
  const strong = b.c.preferences.experience !== "beginner" && b.c.age >= 18;
  const ok = (ids: string[]) => ids.find((id) => !blocked(exerciseById(id)!, b.c) && owned(exerciseById(id)!, b.c));
  const list: Array<[string | undefined, string | number, number]> = [
    [pick(b, "pull") ?? undefined, "5-8", 120],
    [ok(strong ? ["handstand-hold", "pike-push-up", "push-up"] : ["pike-push-up", "push-up"]), strong && !b.c.preferences.injuries.includes("shoulder") ? 30 : "6-10", 90],
    [ok(strong ? ["toes-to-bar", "hanging-knee-raise", "dead-bug"] : ["hanging-knee-raise", "dead-bug"]), "8-12", 75],
    [ok(["hollow-body-hold", "front-plank"]), 30, 60],
  ];
  return { id: "gymnastics", title: t("plan:goalPlans.gymnastics"), load: "moderate", exercises: list.filter(([id]) => id).map(([id, reps, rest]) => item(b, id!, vol(b, b.w.phase === "base" ? 3 : 4), reps, rest, 7)) };
}

function engine(b: Build): Session {
  const machine = cardioMachine(b);
  const n = vol(b, { base: 5, build: 6, peak: 6, taper: 5 }[b.w.phase] + Math.min(2, b.w.step));
  return { id: "engine", title: t("plan:goalPlans.engine"), load: "moderate", exercises: [item(b, "run-distance", n, b.w.phase === "base" ? 400 : 600, 75, 7), ...(machine ? [item(b, machine, Math.max(2, n - 2), 15, 60, 8)] : [])] };
}

/** Benchmarks come round every other week, in two pairs, so each repeats every 4 weeks. */
export function benchmarkIds(c: GoalPlanConfig, week: number): string[] {
  if (week % 2 === 0) return [];
  const pair = week % 4 === 1 ? ["bench-rounds-12", ...(c.kit.includes("rower") ? ["bench-row-10"] : [])] : [...(c.kit.includes("weights") ? ["bench-thruster-8"] : ["bench-rounds-12"]), ...(c.kit.includes("air-bike") ? ["bench-bike-5"] : [])];
  return pair.filter((id) => !c.preferences.injuries.length || !blocked(exerciseById(id)!, c));
}

function functionalFitness(b: Build): Session[] {
  const tests = b.w.phase !== "taper" && !b.w.light && b.w.missedBefore === 0 ? benchmarkIds(b.c, b.w.week) : [];
  const conditioning: Session = tests.length ? { id: "conditioning", title: t("plan:goalPlans.benchmarkDay"), load: "high", exercises: tests.map((id) => item(b, id, 1, exerciseById(id)!.unit === "metres" ? 2000 : exerciseById(id)!.unit === "calories" ? 60 : 6, 300, 8)) } : mixedConditioning(b);
  const a: Session = { ...strengthA(b, t("plan:goalPlans.squatAndPress")), exercises: [...lift(b, "squat"), ...lift(b, "overhead"), ...lift(b, "row"), ...core(b)] };
  const second: Session = { ...strengthB(b, t("plan:goalPlans.powerAndPull")), exercises: [...(b.w.phase === "base" ? [] : lift(b, "power").map((e) => ({ ...e, reps: e.id === "power-clean" ? "3" : "10" }))), ...lift(b, "hinge"), ...lift(b, "pull"), ...lift(b, "press")] };
  return b.w.phase === "taper" ? [conditioning, a, gymnastics(b), engine(b), second] : [a, conditioning, second, gymnastics(b), engine(b)];
}

// -------- Boxing fight camp

function power(b: Build): Session {
  const ok = (id: string) => !blocked(exerciseById(id)!, b.c) && owned(exerciseById(id)!, b.c);
  const sets = vol(b, { base: 3, build: 4, peak: 4, taper: 4 }[b.w.phase]);
  const moves: Array<[string | null, string | number]> = [
    [ok("broad-jump") ? "broad-jump" : null, 3],
    [pick(b, "power"), 5],
    [pick(b, "throw"), 6],
    [ok("med-ball-slam") ? "med-ball-slam" : ok("plyo-push-up") ? "plyo-push-up" : pick(b, "press"), 6],
    [pick(b, "pull"), "5-8"],
  ];
  return { id: "power", title: t("plan:goalPlans.power"), load: "high", exercises: moves.filter(([id]) => id).map(([id, reps]) => item(b, id!, sets, reps, 120, 7)) };
}

function rounds(b: Build): Session {
  const young = b.c.age < 18 || b.c.preferences.experience === "beginner";
  const n = vol(b, { base: 4, build: 6, peak: 8, taper: 6 }[b.w.phase] + Math.min(2, b.w.step));
  return { id: "rounds", title: t("plan:goalPlans.fightCampRounds"), load: "high", exercises: [item(b, "conditioning-round", n, young ? 120 : 180, 60, 8), item(b, "mountain-climber", vol(b, 3), 30, 45, 8), ...core(b)] };
}

function roadWork(b: Build): Session {
  if (b.w.phase === "build" || b.w.phase === "peak") return { ...intervals(b, t("plan:goalPlans.roadWork")), id: "road-work", exercises: [item(b, "run-distance", vol(b, (b.w.phase === "build" ? 5 : 8) + Math.min(2, b.w.step)), b.w.phase === "build" ? 400 : 200, b.w.phase === "build" ? 90 : 60, 8)] };
  return { ...easyRun(b, t("plan:goalPlans.roadWork")), id: "road-work" };
}

function boxingCamp(b: Build): Session[] {
  const strength: Session = { id: "strength-a", title: t("plan:goalPlans.strength"), load: "high", exercises: [...lift(b, "hinge"), ...lift(b, "press"), ...lift(b, "row"), ...lift(b, "lunge"), ...core(b)] };
  return { base: [strength, roadWork(b), rounds(b), power(b)], build: [power(b), rounds(b), strength, roadWork(b)], peak: [rounds(b), power(b), roadWork(b), strength], taper: [power(b), roadWork(b), rounds(b), strength] }[b.w.phase];
}

// ---------------------------------------------------------------- Minutes

/** Minutes for one set, from what it counts. Distances and calories at the plans’ paces (PLAN_PACES, session-minutes.ts). */
function setMinutes(e: ExerciseTemplate): number {
  const ex = exerciseById(e.id);
  const n = Number((e.reps.match(/\d+/g) ?? ["10"]).at(-1));
  if (ex?.unit === "minutes") return n;
  if (ex?.unit === "calories") return caloriesMinutes(n, PLAN_PACES);
  if (ex?.unit === "rounds") return roundsMinutes(e.id);
  if (ex?.unit === "metres") return metresMinutes(e.id, n, PLAN_PACES);
  if (ex?.trackingType === "time" || ex?.trackingType === "loaded-time") return n / 60;
  return Math.max(0.4, n * 0.06);
}

export function goalSessionMinutes(exercises: readonly ExerciseTemplate[]): number {
  const runOnly = exercises.every((e) => e.id === "run-minutes" || e.id.startsWith("sport-"));
  return Math.ceil(exercises.reduce((n, e) => n + e.sets * setMinutes(e) + ((e.sets - 1) * e.restSec) / 60 + (runOnly ? 0 : 1), runOnly ? 0 : 7));
}

/** The session length limit: 60 minutes under 18, otherwise the member's own, 75 at most. */
export function sessionCap(c: GoalPlanConfig): number {
  return Math.min(c.age < 18 ? 60 : 75, Math.max(45, c.preferences.minutes));
}

function fitTime(s: Session, cap: number): Session {
  let exercises = s.exercises;
  const step = s.trim ?? 1;
  while (goalSessionMinutes(exercises) > cap && exercises.length > 2 * step) exercises = exercises.slice(0, -step);
  while (goalSessionMinutes(exercises) > cap && exercises.some((e) => e.sets > 2)) {
    const most = Math.max(...exercises.map((e) => e.sets));
    exercises = exercises.map((e) => (e.sets === most && most > 2 ? { ...e, sets: e.sets - 1 } : e));
  }
  return { ...s, exercises };
}

// ---------------------------------------------------------------- The week

/** Day order for the sessions picked, so hard days are spread and the big one lands at the weekend. */
const ORDER = ["strength-a", "power", "intervals", "easy-run", "stations", "gymnastics", "rounds", "engine", "strength-b", "road-work", "conditioning", "run-stations"];

export const PHASE_WORDS: Record<EventGoal, Record<Phase, string>> = {
  "hybrid-race": { get base() { return t("plan:goalPlans.buildingStrengthAndEasyRunning"); }, get build() { return t("plan:goalPlans.moreRunningOnTiredLegs"); }, get peak() { return t("plan:goalPlans.trainingLikeRaceDay"); }, get taper() { return t("plan:goalPlans.lessWorkSoYouArrive"); } },
  "functional-fitness": { get base() { return t("plan:goalPlans.buildingStrengthAndCleanMovement"); }, get build() { return t("plan:goalPlans.heavierLiftsAndLongerConditioning"); }, get peak() { return t("plan:goalPlans.benchmarksAndEventPace"); }, get taper() { return t("plan:goalPlans.lessWorkSoYouArrive"); } },
  "boxing-camp": { get base() { return t("plan:goalPlans.buildingStrengthAndRoadMiles"); }, get build() { return t("plan:goalPlans.morePowerAndMoreRounds"); }, get peak() { return t("plan:goalPlans.hardRoundsAndShortSprints"); }, get taper() { return t("plan:goalPlans.lessWorkSoYouArrive2"); } },
};

export const OWN_DAY_PREFIX = "own-";

/** The sessions for one week of the plan. */
export function goalWeek(config: GoalPlanConfig, w: PlanWeek): Programme {
  const c = cleanConfig(config);
  const b: Build = { c, w };
  const all = { "hybrid-race": hybridRace, "functional-fitness": functionalFitness, "boxing-camp": boxingCamp }[c.goal](b);
  const weekdays = sessionWeekdays(c.days, c.ownDays);
  const chosen = all.filter((s) => s.exercises.length).slice(0, weekdays.length).sort((x, y) => ORDER.indexOf(x.id) - ORDER.indexOf(y.id));
  const cap = sessionCap(c);
  const sessions: ProgrammeDay[] = chosen.map((raw, i) => {
    const s = fitTime(raw, cap);
    return { id: s.id, dayLabel: LABELS[weekdays[i]! - 1]!, title: s.title, estMinutes: goalSessionMinutes(s.exercises), load: w.light || w.phase === "taper" ? (s.load === "high" ? "moderate" : "low") : s.load, exercises: s.exercises };
  });
  const own: ProgrammeDay[] = c.ownDays.map((d) => ({ id: `${OWN_DAY_PREFIX}${d}`, dayLabel: LABELS[d - 1]!, title: t("plan:goalPlans.boxingClass"), estMinutes: 60, load: "high", exercises: [item(b, "sport-boxing", 1, 60, 0, 7)] }));
  // Event week: the plan stops two days out, the member's own sessions the day before.
  const isEventWeek = w.monday === mondayOf(c.eventDate);
  const eventDay = weekdayOfDate(c.eventDate);
  const wd = (d: ProgrammeDay) => LABELS.indexOf(d.dayLabel) + 1;
  const days = [...(isEventWeek ? sessions.filter((d) => wd(d) < eventDay - 1) : sessions), ...(isEventWeek ? own.filter((d) => wd(d) < eventDay) : own)].sort((x, y) => wd(x) - wd(y));
  return { id: goalPlanId(c), goal: "perform", name: EVENT_GOAL_INFO[c.goal].name, daysPerWeek: c.days + c.ownDays.length, deloadEvery: 12, summary: PHASE_WORDS[c.goal][w.phase], days };
}

// ---------------------------------------------------------------- Where the plan is now

export type GoalPlanState = {
  config: GoalPlanConfig;
  phase: Phase;
  week: PlanWeek;
  totalWeeks: number;
  /** Weeks left counting this one, 0 once the event is done. Always the sum of the blocks’ `left`. */
  weeksToGo: number;
  daysToGo: number;
  /** "Build, 6 weeks to go". */
  line: string;
  phaseText: string;
  blocks: PhaseBlock[];
  /** What changed after a missed week. */
  adjustment: string | null;
  light: boolean;
  finished: boolean;
  programme: Programme;
  /** Changes when the week's sessions change, so the app knows to save them. */
  stamp: string;
};

type Done = Pick<WorkoutEntry, "programmeId" | "date">;

/** Planned and done sessions for each finished week. */
export function weekRecords(config: GoalPlanConfig, workouts: readonly Done[], today: string): WeekRecord[] {
  const c = cleanConfig(config);
  const id = goalPlanId(c);
  const first = mondayOf(c.startDate);
  const past = Math.min(planWeeks(c.startDate, c.eventDate), Math.max(0, Math.floor(daysFrom(first, today) / 7)));
  const weekdays = [...sessionWeekdays(c.days, c.ownDays), ...c.ownDays];
  return Array.from({ length: past }, (_, i) => {
    const from = addDays(first, i * 7);
    const to = addDays(from, 6);
    // The first week only holds the days left when the plan began. With one left it is never missed.
    const left = i === 0 ? weekdays.filter((d) => d >= weekdayOfDate(c.startDate)).length : weekdays.length;
    return { planned: i === 0 && left < 2 ? 0 : left, done: workouts.filter((w) => w.programmeId === id && w.date >= from && w.date <= to).length };
  });
}

/** The plan as it stands today: its phase, what is ahead and this week's sessions. */
export function goalPlanState(config: GoalPlanConfig, workouts: readonly Done[], today: string): GoalPlanState {
  const c = cleanConfig(config);
  const records = weekRecords(c, workouts, today);
  const weeks = layOutWeeks(c.startDate, c.eventDate, records);
  const week = weeks[Math.min(records.length, weeks.length - 1)]!;
  const daysToGo = daysFrom(today, c.eventDate);
  const finished = daysToGo < 0;
  const weeksToGo = finished ? 0 : weeks.length - week.week + 1;
  const programme = goalWeek(c, week);
  return {
    config: c,
    phase: week.phase,
    week,
    totalWeeks: weeks.length,
    weeksToGo,
    daysToGo,
    line: finished ? t("plan:goalPlans.eventDone") : phaseLine(week.phase, weeksToGo),
    phaseText: PHASE_WORDS[c.goal][week.phase],
    blocks: phaseBlocks(weeks, c.eventDate, finished ? weeks.length + 1 : week.week),
    adjustment: finished ? null : adjustmentText(weeks, week, c.eventDate),
    light: week.light,
    finished,
    programme,
    stamp: `${week.week}:${week.phase}:${week.step}:${week.volume}:${c.days}:${c.ownDays.join("")}:${c.kit.join(",")}`,
  };
}

/** A saved config, read back from the database. Null when it is not one. */
export function readGoalConfig(x: unknown): GoalPlanConfig | null {
  if (!x || typeof x !== "object") return null;
  const c = x as Partial<GoalPlanConfig>;
  if (!isEventGoal(c.goal) || typeof c.eventDate !== "string" || typeof c.startDate !== "string" || typeof c.days !== "number") return null;
  const p = (c.preferences ?? {}) as Partial<GoalPlanConfig["preferences"]>;
  return cleanConfig({
    goal: c.goal,
    eventDate: c.eventDate,
    startDate: c.startDate,
    days: c.days,
    kit: Array.isArray(c.kit) ? c.kit : [],
    ownDays: Array.isArray(c.ownDays) ? c.ownDays : [],
    preferences: { experience: p.experience ?? "beginner", equipment: p.equipment ?? "gym", minutes: p.minutes ?? 60, injuries: p.injuries ?? [] },
    age: typeof c.age === "number" ? c.age : 18,
  });
}

/** The rules behind an event plan, for "Why this plan". */
export function goalPlanRules(c: GoalPlanConfig): string[] {
  return [
    t("plan:goalPlans.thePlanWorksBackFrom"),
    t("plan:goalPlans.missAWeekAndIt"),
    t("plan:goalPlans.aLighterWeekComesAfter"),
    ...(c.goal === "boxing-camp" ? [t("plan:goalPlans.strengthAndConditioningOnlyYour")] : []),
    ...(c.goal === "functional-fitness" ? [t("plan:goalPlans.benchmarksRepeatEvery4Weeks")] : []),
    ...(c.goal === "hybrid-race" ? [t("plan:goalPlans.theStationsRotateEachWeek")] : []),
    ...(c.age < 18 ? [t("plan:goalPlans.under182To3")] : []),
  ];
}

