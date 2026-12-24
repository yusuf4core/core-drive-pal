// Getting started on Today: the first glass of water, every question skipped in onboarding, and the session length
// (never asked, so always offered). Plan items rebuild the plan when answered. What was dismissed is kept on the
// account (settings.getting_started), so it follows the member to another phone. Pure.
import { t } from "./i18n.ts";
import { knownLiftsFromForm } from "./muscle-map.ts";
import { effectiveSessionMinutes, runningLevelMissing, type SavedEngineAnswers, type SkippableStep } from "./onboarding-flow.ts";
import { YOUTH_MAX_MINUTES } from "./plan-engine.ts";

export type GettingStartedId = "water" | "username" | SkippableStep | "running" | "injuries" | "session-length";
export const GETTING_STARTED_IDS: readonly GettingStartedId[] = ["water", "username", "goal", "training", "experience", "cardio", "running", "body", "lifts", "injuries", "session-length"];

export type GettingStartedItem = {
  id: GettingStartedId;
  label: string;
  value: string;
  /** Answering it makes the plan again. The water item does not. */
  plan: boolean;
  done: boolean;
  dismissed: boolean;
};

export type GettingStarted = {
  /** Items still to do and not dismissed, in order. The card shows while there is one. */
  items: GettingStartedItem[];
  /** Every plan item, done or not, for Train settings. */
  planItems: GettingStartedItem[];
  show: boolean;
};

/** Saved on the account. `usernameLater`: Skip on the username step, so sign-in no longer stops there. */
export type GettingStartedState = { dismissed: GettingStartedId[]; usernameLater: boolean };

export function readGettingStartedState(raw: unknown): GettingStartedState {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const list = r["dismissed"];
  return { dismissed: Array.isArray(list) ? GETTING_STARTED_IDS.filter((id) => list.includes(id)) : [], usernameLater: r["usernameLater"] === true };
}

export function dismissItems(state: GettingStartedState, ids: readonly GettingStartedId[]): GettingStartedState {
  return { ...state, dismissed: GETTING_STARTED_IDS.filter((id) => state.dismissed.includes(id) || ids.includes(id)) };
}

/**
 * What the plan's sessions really take, with the most they may take: “About 43 min (up to 60)”, the same figure as the
 * plan (averageSessionMinutes). When they fill the length, just “About 60 min”. With no strength sessions to go by,
 * “Up to 60 min”.
 */
export function sessionLengthLabel(plannedMinutes: number | null, capMinutes: number): string {
  if (!plannedMinutes || plannedMinutes <= 0) return t("common:gettingStarted.upToMin", { capMinutes });
  const about = Math.round(plannedMinutes);
  return about >= capMinutes ? t("common:gettingStarted.aboutMin", { capMinutes }) : t("common:gettingStarted.aboutMinUpTo", { about, capMinutes });
}

const SKIPPED: Record<SkippableStep, { label: string; value: string }> = {
  goal: { get label() { return t("common:gettingStarted.chooseYourGoal"); }, get value() { return t("common:gettingStarted.starterPlanForNow"); } },
  training: { get label() { return t("common:gettingStarted.trainingDaysAndTime"); }, get value() { return t("common:gettingStarted.n3DaysAWeekFor"); } },
  experience: { get label() { return t("common:gettingStarted.experienceAndEquipment"); }, get value() { return t("common:gettingStarted.setsYourExercises"); } },
  cardio: { get label() { return t("common:gettingStarted.favouriteCardio"); }, get value() { return t("common:gettingStarted.setsYourCardioSessions"); } },
  body: { get label() { return t("common:gettingStarted.aboutYou"); }, get value() { return t("common:gettingStarted.setsYourEnergyProteinAnd"); } },
  lifts: { get label() { return t("common:gettingStarted.bestLifts"); }, get value() { return t("common:gettingStarted.workingItOutFromYour"); } },
};

/** The first glass the card logs. */
export const FIRST_GLASS_ML = 250;

/**
 * The toast for the first glass: only what happened. A glass alone is not today’s water target, so game-sync gives it
 * no streak day and no XP, and what reaching the target earns varies (the daily XP cap can lower it). So the card and
 * its toast name no XP figure and promise no streak. `amount` is the glass, written in the member’s unit.
 */
export function firstGlassToast(amount: string): string {
  return t("screens:today.gettingStartedCard.glassLogged", { amount });
}

/**
 * The card's items. `answers` are the engine answers kept with the plan: a plan made before Skip existed has no
 * `skipped` list, and gets no card. `plannedMinutes` is the average strength session in the plan this week.
 */
export function gettingStarted(input: {
  answers: Partial<SavedEngineAnswers> | null;
  age: number;
  plannedMinutes: number | null;
  waterLogged: boolean;
  /** Whether the member has a username. Without one, “Pick a username” is on the card. */
  hasUsername?: boolean;
  state: GettingStartedState;
  /** Onboarding in plain words (the app's onboardingPlainWords flag): adds “How much do you run now?”. Off: main's items. */
  plain?: boolean;
}): GettingStarted {
  const a = input.answers;
  if (!a || !Array.isArray(a.skipped)) return { items: [], planItems: [], show: false };
  const off = (id: GettingStartedId) => input.state.dismissed.includes(id);
  const cap = effectiveSessionMinutes({ goal: a.goal ?? null, sessionMinutes: a.sessionMinutes ?? 60, sessionMinutesChosen: a.sessionMinutesChosen ?? true }, input.age);
  const items: GettingStartedItem[] = [
    { id: "water", label: t("common:gettingStarted.logYourFirstGlassOf"), value: t("common:gettingStarted.countsTowardsTodaysHydration"), plan: false, done: input.waterLogged, dismissed: off("water") },
  ];
  if (input.hasUsername === false) items.push({ id: "username", label: t("common:gettingStarted.pickAUsername"), value: t("common:gettingStarted.friendsFindYouByIt"), plan: false, done: false, dismissed: off("username") });
  for (const step of ["goal", "training", "experience", "cardio", "body", "lifts"] as const) {
    const skipped = a.skipped.includes(step);
    const lifts = step === "lifts" && knownLiftsFromForm(a.bestLifts ?? {}).lifts.length > 0;
    if (skipped || (step === "lifts" && a.liftsSkipped && !lifts)) items.push({ id: step, ...SKIPPED[step], plan: true, done: false, dismissed: off(step) });
  }
  // A plan with running in it and no running level (a walker who changed to a sport goal, or Run left as it was):
  // answered on the Favourite cardio screen.
  if (input.plain && runningLevelMissing(a)) {
    items.push({ id: "running", label: t("common:gettingStarted.howMuchDoYouRun"), value: t("common:gettingStarted.setsYourRuns"), plan: true, done: false, dismissed: off("running") });
  }
  if (a.injuryAnswer === "yes" && (a.injuries ?? []).length === 0) {
    items.push({ id: "injuries", label: t("common:gettingStarted.injuriesOrPain"), value: t("common:gettingStarted.tellUsWhere"), plan: true, done: false, dismissed: off("injuries") });
  }
  items.push({
    id: "session-length",
    label: t("common:gettingStarted.sessionLength"),
    value: sessionLengthLabel(input.plannedMinutes, input.age < 18 ? Math.min(YOUTH_MAX_MINUTES, cap) : cap),
    plan: true,
    done: a.sessionMinutesChosen !== false,
    dismissed: off("session-length"),
  });
  const todo = items.filter((i) => !i.done && !i.dismissed);
  return { items: todo, planItems: items.filter((i) => i.plan), show: todo.length > 0 };
}
