// Getting started on Today: the first glass of water, every question skipped in onboarding, and the session length
// (never asked, so always offered). Plan items rebuild the plan when answered. What was dismissed is kept on the
// account (settings.getting_started), so it follows the member to another phone. Pure.
import { knownLiftsFromForm } from "./muscle-map.ts";
import { effectiveSessionMinutes, type SavedEngineAnswers, type SkippableStep } from "./onboarding-flow.ts";
import { YOUTH_MAX_MINUTES } from "./plan-engine.ts";

export type GettingStartedId = "water" | "username" | SkippableStep | "injuries" | "session-length";
export const GETTING_STARTED_IDS: readonly GettingStartedId[] = ["water", "username", "goal", "training", "experience", "cardio", "body", "lifts", "injuries", "session-length"];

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
 * What the plan's sessions really take, with the most they may take: “About 45 min (up to 60)”. When they fill the
 * length, just “About 60 min”. With no strength sessions to go by, “Up to 60 min”.
 */
export function sessionLengthLabel(plannedMinutes: number | null, capMinutes: number): string {
  if (!plannedMinutes || plannedMinutes <= 0) return `Up to ${capMinutes} min`;
  const about = Math.round(plannedMinutes / 5) * 5;
  return about >= capMinutes - 5 ? `About ${capMinutes} min` : `About ${about} min (up to ${capMinutes})`;
}

const SKIPPED: Record<SkippableStep, { label: string; value: string }> = {
  goal: { label: "Choose your goal", value: "Starter plan for now" },
  training: { label: "Training days and time", value: "3 days a week for now" },
  experience: { label: "Experience and equipment", value: "Sets your exercises" },
  cardio: { label: "Favourite cardio", value: "Sets your cardio sessions" },
  body: { label: "About you", value: "Sets your energy, protein and water" },
  lifts: { label: "Best lifts", value: "Working it out from your first sessions" },
};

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
}): GettingStarted {
  const a = input.answers;
  if (!a || !Array.isArray(a.skipped)) return { items: [], planItems: [], show: false };
  const off = (id: GettingStartedId) => input.state.dismissed.includes(id);
  const cap = effectiveSessionMinutes({ goal: a.goal ?? null, sessionMinutes: a.sessionMinutes ?? 60, sessionMinutesChosen: a.sessionMinutesChosen ?? true }, input.age);
  const items: GettingStartedItem[] = [
    { id: "water", label: "Log your first glass of water", value: "+10 XP and your first-day streak", plan: false, done: input.waterLogged, dismissed: off("water") },
  ];
  if (input.hasUsername === false) items.push({ id: "username", label: "Pick a username", value: "Friends find you by it", plan: false, done: false, dismissed: off("username") });
  for (const step of ["goal", "training", "experience", "cardio", "body", "lifts"] as const) {
    const skipped = a.skipped.includes(step);
    const lifts = step === "lifts" && knownLiftsFromForm(a.bestLifts ?? {}).lifts.length > 0;
    if (skipped || (step === "lifts" && a.liftsSkipped && !lifts)) items.push({ id: step, ...SKIPPED[step], plan: true, done: false, dismissed: off(step) });
  }
  if (a.injuryAnswer === "yes" && (a.injuries ?? []).length === 0) {
    items.push({ id: "injuries", label: "Injuries or pain", value: "Tell us where", plan: true, done: false, dismissed: off("injuries") });
  }
  items.push({
    id: "session-length",
    label: "Session length",
    value: sessionLengthLabel(input.plannedMinutes, input.age < 18 ? Math.min(YOUTH_MAX_MINUTES, cap) : cap),
    plan: true,
    done: a.sessionMinutesChosen !== false,
    dismissed: off("session-length"),
  });
  const todo = items.filter((i) => !i.done && !i.dismissed);
  return { items: todo, planItems: items.filter((i) => i.plan), show: todo.length > 0 };
}
