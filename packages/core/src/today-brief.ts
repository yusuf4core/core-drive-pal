// Today as the coach's daily brief: the day as one short plan across Train and Fuel. Pure.
// From what the app already knows today (the plan's session or rest day, a session in progress, food and water against
// target, sleep) it returns at most three things the coach wants today, in order, each one sentence with one action,
// and at most one smart suggestion. The numbers are the ones Fuel and Train show: read through the same functions
// (fuelDay, progress, canFluidMl, energyParts, nextUpSession's result, sessionSummary), never worked out again here.
//
// Rules held by tests/today-brief.test.mjs: nothing about past days or weeks for a member who joined today; under 18s
// get no weight-loss words and no session over 60 minutes; no health claims; nothing from Strava (the brief never reads
// a workout's title or source, only whether today's session is done, as Today on main does); never Plus, prices or
// upgrading; a rest day never asks them to train; Hide numbers shows no figures.
import { canFluidMl, energyParts } from "./cores.ts";
import { fuelDay, previousDay, progress, slotEntries, type Slot } from "./fuel.ts";
import { formatNumber, t } from "./i18n.ts";
import type { LogEntry } from "./log.ts";
import { sessionSummary, type NextUp } from "./next-up.ts";
import { energyValue, type EnergyUnit } from "./units.ts";

/** One glass, the amount the brief's one-tap water adds. The same 250 ml as Fuel's first quick amount. */
export const BRIEF_GLASS_ML = 250;
/** Under 18s never see a session longer than this. */
export const UNDER_18_SESSION_CAP_MIN = 60;
/** At most this many things a day. */
export const BRIEF_MAX_ITEMS = 3;
/** Before this hour, a missing night's sleep is worth asking about. */
export const SLEEP_ASK_BEFORE_HOUR = 12;

export type BriefState = "new" | "noPlan" | "rest" | "before" | "inProgress" | "trained" | "allDone";

export type BriefAction =
  | { kind: "resumeWorkout" }
  | { kind: "resumeGps" }
  | { kind: "startSession"; dayId: string }
  | { kind: "openPlan" }
  | { kind: "logMeal"; slot: Slot }
  | { kind: "repeatMeal"; slot: Slot; entries: LogEntry[] }
  | { kind: "addWater"; ml: number }
  | { kind: "logSleep" };

export type BriefItem = {
  id: "resume" | "session" | "rest" | "plan" | "food" | "water" | "sleep";
  /** Which part of the coach it belongs to, for its icon. */
  area: "train" | "rest" | "fuel" | "water" | "recovery";
  title: string;
  line: string;
  actionLabel: string;
  action: BriefAction;
};

export type BriefSuggestion = { id: "repeatMeal" | "water" | "sleep"; text: string; actionLabel: string; action: BriefAction };

export type BriefNumbers = {
  /** Calories left today, as Fuel's ring shows it (never negative). */
  kcalLeft: number;
  kcalEaten: number;
  kcalTarget: number;
  proteinEaten: number;
  proteinTarget: number;
  /** Water and 4Core cans, as Fuel's hydration line adds them. */
  hydrationMl: number;
  waterTargetMl: number;
};

export type TodayBrief = {
  state: BriefState;
  heading: string;
  line: string;
  items: BriefItem[];
  suggestion: BriefSuggestion | null;
  numbers: BriefNumbers | null;
};

export type TodayBriefInput = {
  now: Date;
  /** Today as YYYY-MM-DD, the member's local date. */
  today: string;
  age: number | null;
  /** The day the account was made, YYYY-MM-DD. */
  joinedOn: string | null;
  /** The active plan, or null without one. `next` is nextUpSession's result, as Today's Next up card uses. */
  plan: { name: string; next: NextUp | null } | null;
  /** A workout or GPS session that can be resumed. */
  live: { kind: "workout" | "gps"; title: string } | null;
  /** The food log (any days; the brief reads today and yesterday). */
  log: LogEntry[];
  /** Water logged today, in ml. */
  waterMl: number;
  /** Today's targets from liveCores, or null while loading. */
  targets: { kcal: number; protein: number; waterMl: number } | null;
  sleepLogged: boolean;
  /** Any workout finished today, the member's own Strava or watch workouts included. Only its existence is read. */
  workedOutToday: boolean;
  energyUnit: EnergyUnit;
  /** Hide numbers: words only, as Fuel. */
  hideNumbers: boolean;
  /** The member's liquid formatter (“2.5 L”, “85 fl oz”), as Fuel's hydration line. */
  formatLiquid: (ml: number) => string;
};

const isUnder18 = (age: number | null) => age !== null && age < 18;

/** The meal that comes next by the clock, moving on when that one is already logged. */
export function nextMealSlot(hour: number, loggedToday: (slot: Slot) => boolean): Slot {
  const byClock: Slot = hour >= 4 && hour < 11 ? "breakfast" : hour >= 4 && hour < 15 ? "lunch" : hour >= 4 && hour < 22 ? "dinner" : "snacks";
  const order: Slot[] = ["breakfast", "lunch", "dinner", "snacks"];
  for (const slot of order.slice(order.indexOf(byClock))) if (slot === "snacks" || !loggedToday(slot)) return slot;
  return "snacks";
}

/** How much of the day's water should be in by now: none before 7, all by 21, evenly in between. */
export function expectedWaterShare(hour: number): number {
  return Math.min(1, Math.max(0, (hour - 7) / 14));
}

function numbersFrom(input: TodayBriefInput): BriefNumbers | null {
  if (!input.targets) return null;
  const day = fuelDay(input.log, input.today);
  const todayEntries = input.log.filter((e) => e.date === input.today);
  return {
    kcalLeft: progress(day.total.kcal, input.targets.kcal).left,
    kcalEaten: day.total.kcal,
    kcalTarget: input.targets.kcal,
    proteinEaten: day.total.protein,
    proteinTarget: input.targets.protein,
    hydrationMl: input.waterMl + canFluidMl(todayEntries),
    waterTargetMl: input.targets.waterMl,
  };
}

function trainItem(input: TodayBriefInput, kind: "resume" | "session" | "rest" | "plan"): BriefItem | null {
  if (kind === "resume" && input.live) {
    return { id: "resume", area: "train", title: input.live.title, line: t("todayBrief:resume.line"), actionLabel: t("todayBrief:resume.action"), action: { kind: input.live.kind === "gps" ? "resumeGps" : "resumeWorkout" } };
  }
  if (kind === "plan") return { id: "plan", area: "train", title: t("todayBrief:plan.title"), line: t("todayBrief:plan.line"), actionLabel: t("todayBrief:plan.action"), action: { kind: "openPlan" } };
  const next = input.plan?.next ?? null;
  if (kind === "session" && next) {
    const day = isUnder18(input.age) && next.day.estMinutes > UNDER_18_SESSION_CAP_MIN ? { ...next.day, estMinutes: UNDER_18_SESSION_CAP_MIN } : next.day;
    const summary = sessionSummary(day);
    return { id: "session", area: "train", title: summary.title, line: summary.detail || t("todayBrief:session.line"), actionLabel: t("todayBrief:session.action"), action: { kind: "startSession", dayId: next.day.id } };
  }
  // A rest day never asks them to train: not even a missed session to catch up on.
  return { id: "rest", area: "rest", title: t("todayBrief:rest.title"), line: t("todayBrief:rest.line"), actionLabel: t("todayBrief:rest.action"), action: { kind: "openPlan" } };
}

const MEAL_KEYS: Record<Slot, string> = { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", snacks: "snack" };

function foodItem(input: TodayBriefInput, numbers: BriefNumbers, slot: Slot, afterSession: boolean): BriefItem {
  const meal = MEAL_KEYS[slot];
  const left = energyValue(numbers.kcalLeft, input.energyUnit);
  const title = input.hideNumbers
    ? t("todayBrief:food.titleWords")
    : input.energyUnit === "kj"
      ? t("todayBrief:food.titleKj", { amount: formatNumber(left) })
      : t("todayBrief:food.titleCalories", { amount: formatNumber(left) });
  const line = t(afterSession ? `todayBrief:food.afterSession.${meal}` : `todayBrief:food.next.${meal}`);
  return { id: "food", area: "fuel", title, line, actionLabel: t(`todayBrief:food.action.${meal}`), action: { kind: "logMeal", slot } };
}

function waterItem(input: TodayBriefInput, numbers: BriefNumbers): BriefItem {
  const title = input.hideNumbers
    ? t("todayBrief:water.titleWords")
    : numbers.hydrationMl === 0
      ? t("todayBrief:water.titleStart", { target: input.formatLiquid(numbers.waterTargetMl) })
      : t("todayBrief:water.title", { amount: input.formatLiquid(numbers.hydrationMl), target: input.formatLiquid(numbers.waterTargetMl) });
  return { id: "water", area: "water", title, line: t(numbers.hydrationMl === 0 ? "todayBrief:water.first" : "todayBrief:water.line"), actionLabel: t("todayBrief:water.action"), action: { kind: "addWater", ml: BRIEF_GLASS_ML } };
}

const sleepItem = (): BriefItem => ({ id: "sleep", area: "recovery", title: t("todayBrief:sleep.title"), line: t("todayBrief:sleep.line"), actionLabel: t("todayBrief:sleep.action"), action: { kind: "logSleep" } });

/** The day as one short plan. */
export function todayBrief(input: TodayBriefInput): TodayBrief {
  const hour = input.now.getHours();
  const numbers = numbersFrom(input);
  const todayEntries = input.log.filter((e) => e.date === input.today);
  const joinedToday = input.joinedOn === input.today;
  const nothingLogged = todayEntries.length === 0 && input.waterMl === 0 && !input.workedOutToday && !input.live;
  const next = input.plan?.next ?? null;
  const trainedToday = next?.todayDone === true || input.workedOutToday;
  const sessionToday = next?.isToday === true && !trainedToday;

  // Fuel is done once calories reach the target (as Fuel's ring turns to “eaten”); water once hydration does.
  const foodDone = numbers ? energyParts({ kcal: numbers.kcalEaten, kcalTarget: numbers.kcalTarget, protein: numbers.proteinEaten, proteinTarget: numbers.proteinTarget }).calories.pct >= 100 : false;
  const waterDone = numbers ? numbers.waterTargetMl > 0 && numbers.hydrationMl >= numbers.waterTargetMl : false;

  const state: BriefState = input.live
    ? "inProgress"
    : joinedToday && nothingLogged
      ? "new"
      : !input.plan
        ? "noPlan"
        : !sessionToday && foodDone && waterDone
          ? "allDone"
          : trainedToday
            ? "trained"
            : sessionToday
              ? "before"
              : "rest";

  if (state === "allDone") return { state, heading: t("todayBrief:heading.allDone"), line: t(trainedToday ? "todayBrief:line.allDoneTrained" : "todayBrief:line.allDoneRest"), items: [], suggestion: null, numbers };

  const candidates: BriefItem[] = [];
  const train = state === "inProgress" ? trainItem(input, "resume") : !input.plan ? trainItem(input, "plan") : sessionToday ? trainItem(input, "session") : trainedToday ? null : trainItem(input, "rest");
  if (train) candidates.push(train);
  const slot = nextMealSlot(hour, (s) => slotEntries(input.log, input.today, s).length > 0);
  if (numbers && !foodDone) candidates.push(foodItem(input, numbers, slot, trainedToday));
  if (numbers && !waterDone) candidates.push(waterItem(input, numbers));
  if (!input.sleepLogged && hour < SLEEP_ASK_BEFORE_HOUR) candidates.push(sleepItem());
  const items = candidates.slice(0, BRIEF_MAX_ITEMS);
  const dropped = candidates.slice(BRIEF_MAX_ITEMS);

  // One smart suggestion at most: the same meal as yesterday, else water or sleep when they did not make the list.
  let suggestion: BriefSuggestion | null = null;
  const food = items.find((i) => i.id === "food");
  const yesterday = joinedToday ? [] : slotEntries(input.log, previousDay(input.today), slot);
  if (food && slot !== "snacks" && yesterday.length > 0) {
    suggestion = { id: "repeatMeal", text: t(`todayBrief:suggestion.repeat.${MEAL_KEYS[slot]}`), actionLabel: t("todayBrief:suggestion.repeatAction"), action: { kind: "repeatMeal", slot, entries: yesterday } };
  } else if (dropped.some((i) => i.id === "water") && numbers && numbers.waterTargetMl > 0 && numbers.hydrationMl / numbers.waterTargetMl < expectedWaterShare(hour) - 0.2) {
    suggestion = { id: "water", text: t("todayBrief:suggestion.water"), actionLabel: t("todayBrief:water.action"), action: { kind: "addWater", ml: BRIEF_GLASS_ML } };
  } else if (dropped.some((i) => i.id === "sleep")) {
    suggestion = { id: "sleep", text: t("todayBrief:suggestion.sleep"), actionLabel: t("todayBrief:sleep.action"), action: { kind: "logSleep" } };
  }

  const heading = state === "new" ? t("todayBrief:heading.new") : t("todayBrief:heading.day");
  const lineKey = state === "new" ? "new" : state;
  return { state, heading, line: t(`todayBrief:line.${lineKey}`), items, suggestion, numbers };
}

/** The 4 Cores hint, shown once: what closing a Core means, in plain words. */
export const CORES_HINT = {
  get title() { return t("todayBrief:coresHint.title"); },
  get body() { return t("todayBrief:coresHint.body"); },
  get dismiss() { return t("todayBrief:coresHint.dismiss"); },
};
