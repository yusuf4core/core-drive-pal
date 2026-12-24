// Today as the coach's daily brief: the day as one short plan across Train and Fuel. Pure.
// From what the app already knows today (the plan's session or rest day, a session in progress, food and water against
// target, sleep) it returns at most three things the coach wants today, in order, each one sentence with at most one
// main action, and at most one tip. The numbers are the ones Fuel and Train show: read through the same functions
// (fuelDay, energyLeft, canFluidMl, nextUpSession's result, nextUpLine, sessionSummary), never worked out again here.
//
// Rules held by tests/today-brief.test.mjs: nothing about past days or weeks for a member who joined today; under 18s
// get no weight-loss words and no session figure over 60 minutes; no health claims; nothing from Strava (the brief
// never reads a workout's title or source); never Plus, prices or upgrading; a rest day never asks them to train or to
// close a Core they cannot; “done” speaks only for the coach's plan (session, food, water), never the 4 Cores; Hide
// numbers shows no figures.
import { canFluidMl } from "./cores.ts";
import { fuelDay, previousDay, slotEntries, type Slot } from "./fuel.ts";
import { formatNumber, t } from "./i18n.ts";
import type { LogEntry } from "./log.ts";
import { nextUpLine, nextUpWhenLabel, sessionSummary, type NextUp } from "./next-up.ts";
import { energyLeft, type EnergyUnit } from "./units.ts";

/** One glass, the amount the brief's one-tap water adds. The same 250 ml as Fuel's first quick amount. */
export const BRIEF_GLASS_ML = 250;
/** Under 18s never see a session figure longer than this (the plan engine's YOUTH_MAX_MINUTES). */
export const UNDER_18_SESSION_CAP_MIN = 60;
/** At most this many things a day. */
export const BRIEF_MAX_ITEMS = 3;
/** Before this hour, a missing night's sleep is worth asking about. */
export const SLEEP_ASK_BEFORE_HOUR = 12;

export type BriefState = "new" | "noPlan" | "rest" | "startsSoon" | "before" | "inProgress" | "trained" | "allDone";

export type BriefAction =
  | { kind: "resumeWorkout" }
  | { kind: "resumeGps" }
  | { kind: "startSession"; dayId: string }
  | { kind: "openPlan" }
  | { kind: "setTargets" }
  | { kind: "logMeal"; slot: Slot }
  | { kind: "repeatMeal"; slot: Slot; entries: LogEntry[] }
  | { kind: "addWater"; ml: number }
  | { kind: "logSleep" };

export type BriefItem = {
  id: "resume" | "session" | "plan" | "targets" | "food" | "water" | "sleep" | "rest" | "trained" | "starts";
  /** What it belongs to, for its icon. `week` is the plan's week (a rest day, the next session): not a Core. */
  area: "train" | "week" | "fuel" | "water" | "recovery";
  title: string;
  line: string;
  /** A second line: protein for food, the week so far for the plan. */
  detail: string | null;
  /** The one action, or none: the plan's week rows only say what comes next. */
  actionLabel: string | null;
  action: BriefAction | null;
  /** The same meal as yesterday, inside the food row: the one other way to log that meal. */
  alt: { label: string; action: BriefAction } | null;
};

export type BriefSuggestion = { id: "sleep"; text: string; actionLabel: string; action: BriefAction };

export type BriefNumbers = {
  /** Calories left today, never negative. */
  kcalLeft: number;
  kcalEaten: number;
  kcalTarget: number;
  /** What Fuel's calorie ring shows, in the member's unit (energyLeft). */
  energyShown: number;
  /** Calories reached the target: Fuel's ring turns to “eaten”, and the brief's food is done. */
  energyReached: boolean;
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
  /** Today's targets from liveCores. Null (or no calorie target) when they are not set: the brief says so. */
  targets: { kcal: number; protein: number; waterMl: number } | null;
  sleepLogged: boolean;
  /**
   * A workout logged today that closes Performance (the screen checks its sets on the phone). Only used to tell whether
   * anything was logged today: the plan's session counts as done only by its own day (`next.todayDone`), as on main.
   */
  workedOutToday: boolean;
  /** False until the member's first glass of water ever: that glass starts their streak. */
  waterEverLogged: boolean;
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
  if (!input.targets || !(input.targets.kcal > 0)) return null;
  const day = fuelDay(input.log, input.today);
  const todayEntries = input.log.filter((e) => e.date === input.today);
  const shown = energyLeft(day.total.kcal, input.targets.kcal, input.energyUnit);
  return {
    kcalLeft: Math.max(0, Math.round(input.targets.kcal - day.total.kcal)),
    kcalEaten: day.total.kcal,
    kcalTarget: input.targets.kcal,
    energyShown: shown.value,
    energyReached: shown.reached,
    proteinEaten: day.total.protein,
    proteinTarget: input.targets.protein,
    hydrationMl: input.waterMl + canFluidMl(todayEntries),
    waterTargetMl: input.targets.waterMl,
  };
}

const row = (r: Omit<BriefItem, "detail" | "alt" | "actionLabel" | "action"> & Partial<BriefItem>): BriefItem => ({ detail: null, alt: null, actionLabel: null, action: null, ...r });

/** “Next session: Thursday, Full body B.”, or nothing for a missed session (a rest day never asks them to catch up). */
function nextSessionLine(next: NextUp): string | null {
  const title = sessionSummary(next.day).title;
  if (next.when === "Catch up") return null;
  if (next.when === "Next week") return t("todayBrief:next.nextWeek", { title });
  const when = next.when === "Tomorrow" ? t("plan:nextUp.when.tomorrowLower") : nextUpWhenLabel(next.when);
  return t("todayBrief:next.on", { when, title });
}

/** Has the plan not begun yet (no sessions this week, the first one tomorrow or next week)? */
const startsLater = (next: NextUp | null) => !!next && !next.isToday && !next.todayDone && next.sessionsThisWeek === 0 && (next.when === "Tomorrow" || next.when === "Next week");

function sessionRow(input: TodayBriefInput, next: NextUp, weekLine: string | null): BriefItem {
  // Under 18s never see more than 60 minutes. Start opens the plan's own session, so rather than show a figure the
  // session screen would not, an over-long day shows no minutes here. The plan engine caps them at 60 anyway.
  const tooLong = isUnder18(input.age) && next.day.estMinutes > UNDER_18_SESSION_CAP_MIN;
  const summary = sessionSummary(tooLong ? { ...next.day, estMinutes: 0 } : next.day);
  return row({ id: "session", area: "train", title: summary.title, line: summary.detail || t("todayBrief:session.line"), detail: weekLine, actionLabel: t("todayBrief:session.action"), action: { kind: "startSession", dayId: next.day.id } });
}

const MEAL_KEYS: Record<Slot, string> = { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", snacks: "snack" };

function foodRow(input: TodayBriefInput, n: BriefNumbers, slot: Slot, yesterday: LogEntry[]): BriefItem {
  const meal = MEAL_KEYS[slot];
  const amount = formatNumber(n.energyShown);
  const kj = input.energyUnit === "kj";
  // Before anything is eaten, the figure is the day's target, said as such.
  const title = input.hideNumbers
    ? t("todayBrief:food.titleWords")
    : n.kcalEaten === 0
      ? t(kj ? "todayBrief:food.startKj" : "todayBrief:food.startCalories", { amount })
      : t(kj ? "todayBrief:food.titleKj" : "todayBrief:food.titleCalories", { amount });
  const detail = input.hideNumbers ? null : t("todayBrief:food.protein", { eaten: formatNumber(Math.round(n.proteinEaten)), target: formatNumber(Math.round(n.proteinTarget)) });
  const alt = slot !== "snacks" && yesterday.length > 0 ? { label: t(`todayBrief:food.repeat.${meal}`), action: { kind: "repeatMeal", slot, entries: yesterday } as BriefAction } : null;
  return row({ id: "food", area: "fuel", title, line: t(`todayBrief:food.next.${meal}`), detail, actionLabel: t(`todayBrief:food.action.${meal}`), action: { kind: "logMeal", slot }, alt });
}

function waterRow(input: TodayBriefInput, n: BriefNumbers, hour: number): BriefItem {
  const title = input.hideNumbers
    ? t("todayBrief:water.titleWords")
    : n.hydrationMl === 0
      ? t("todayBrief:water.titleStart", { target: input.formatLiquid(n.waterTargetMl) })
      : t("todayBrief:water.title", { amount: input.formatLiquid(n.hydrationMl), target: input.formatLiquid(n.waterTargetMl) });
  const behind = n.hydrationMl / n.waterTargetMl < expectedWaterShare(hour);
  const line = !input.waterEverLogged ? "firstEver" : n.hydrationMl === 0 ? "first" : behind ? "behind" : "onPace";
  return row({ id: "water", area: "water", title, line: t(`todayBrief:water.${line}`), actionLabel: t("todayBrief:water.action"), action: { kind: "addWater", ml: BRIEF_GLASS_ML } });
}

const sleepRow = () => row({ id: "sleep", area: "recovery", title: t("todayBrief:sleep.title"), line: t("todayBrief:sleep.line"), actionLabel: t("todayBrief:sleep.action"), action: { kind: "logSleep" } });

/** The day as one short plan. */
export function todayBrief(input: TodayBriefInput): TodayBrief {
  const hour = input.now.getHours();
  const numbers = numbersFrom(input);
  const todayEntries = input.log.filter((e) => e.date === input.today);
  const joinedToday = input.joinedOn === input.today;
  const nothingLogged = todayEntries.length === 0 && input.waterMl === 0 && !input.workedOutToday && !input.live;
  const next = input.plan?.next ?? null;
  // The session counts as done only when the plan's own day is done, as Next up on main.
  const trainedToday = next?.todayDone === true;
  const sessionToday = next?.isToday === true && !trainedToday;
  const notStarted = startsLater(next);

  // Food is done once calories reach the target (Fuel's ring turns to “eaten”); water once hydration does.
  const foodDone = numbers?.energyReached === true;
  const hasWaterTarget = !!numbers && numbers.waterTargetMl > 0;
  const waterDone = !!numbers && (!hasWaterTarget || numbers.hydrationMl >= numbers.waterTargetMl);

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
              : notStarted
                ? "startsSoon"
                : "rest";

  // The plan's week, as the Next up card on main said it: never “this week” to a member who joined today.
  const weekLine = input.plan && next && !joinedToday && !notStarted ? nextUpLine(next, input.plan.name) : null;
  const nextLine = next ? nextSessionLine(next) : null;
  const lead =
    state === "inProgress"
      ? row({ id: "resume", area: "train", title: input.live!.title, line: t("todayBrief:resume.line"), actionLabel: t("todayBrief:resume.action"), action: { kind: input.live!.kind === "gps" ? "resumeGps" : "resumeWorkout" } })
      : !input.plan
        ? row({ id: "plan", area: "train", title: t("todayBrief:plan.title"), line: t("todayBrief:plan.line"), actionLabel: t("todayBrief:plan.action"), action: { kind: "openPlan" } })
        : sessionToday && next
          ? sessionRow(input, next, weekLine)
          : null;
  // Rest days, a session done and a plan not begun: what comes next, with no button, below food and water.
  const week = lead || !next
    ? null
    : notStarted
      ? row({ id: "starts", area: "week", title: t(next.when === "Tomorrow" ? "todayBrief:starts.tomorrow" : "todayBrief:starts.nextWeek"), line: t("todayBrief:starts.first", { title: sessionSummary(next.day).title }) })
      : trainedToday
        ? row({ id: "trained", area: "week", title: t("todayBrief:trained.title"), line: nextLine ?? weekLine ?? t("todayBrief:trained.line"), detail: nextLine ? weekLine : null })
        : row({ id: "rest", area: "week", title: t("todayBrief:rest.title"), line: nextLine ?? weekLine ?? t("todayBrief:rest.line"), detail: nextLine ? weekLine : null });

  const slot = nextMealSlot(hour, (s) => slotEntries(input.log, input.today, s).length > 0);
  const yesterday = joinedToday ? [] : slotEntries(input.log, previousDay(input.today), slot);
  const doing: BriefItem[] = [];
  if (state === "allDone") {
    // The plan is done. A Core can still be open: say what fills it only when they can do it today (last night's sleep).
    if (!input.sleepLogged) doing.push(sleepRow());
  } else {
    if (!numbers) doing.push(row({ id: "targets", area: "fuel", title: t("todayBrief:targets.title"), line: t("todayBrief:targets.line"), actionLabel: t("todayBrief:targets.action"), action: { kind: "setTargets" } }));
    if (numbers && !foodDone) doing.push(foodRow(input, numbers, slot, yesterday));
    if (numbers && hasWaterTarget && !waterDone) doing.push(waterRow(input, numbers, hour));
    if (!input.sleepLogged && hour < SLEEP_ASK_BEFORE_HOUR) doing.push(sleepRow());
  }
  const keep = BRIEF_MAX_ITEMS - (lead ? 1 : 0) - (week ? 1 : 0);
  const items = [...(lead ? [lead] : []), ...doing.slice(0, keep), ...(week ? [week] : [])];
  const dropped = doing.slice(keep);

  // One tip at most: last night's sleep, when it did not make the list.
  const suggestion: BriefSuggestion | null = dropped.some((i) => i.id === "sleep") ? { id: "sleep", text: t("todayBrief:suggestion.sleep"), actionLabel: t("todayBrief:sleep.action"), action: { kind: "logSleep" } } : null;

  if (state === "allDone") return { state, heading: t("todayBrief:heading.allDone"), line: t(trainedToday ? "todayBrief:line.allDoneTrained" : "todayBrief:line.allDoneRest"), items, suggestion, numbers };
  const heading = state === "new" ? t("todayBrief:heading.new") : t("todayBrief:heading.day");
  return { state, heading, line: t(`todayBrief:line.${state}`), items, suggestion, numbers };
}

/** The 4 Cores hint, shown once: what fills each Core, in plain words. */
export const CORES_HINT = {
  get title() { return t("todayBrief:coresHint.title"); },
  get body() { return t("todayBrief:coresHint.body"); },
  get dismiss() { return t("todayBrief:coresHint.dismiss"); },
};
