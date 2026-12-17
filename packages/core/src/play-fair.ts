// The Play fair pledge: one short full-screen sheet, shown once per account. It changes no XP, levels or badges, and
// is the same at every age. The promise is kept on the account (profiles.play_fair_at), so it shows once across
// devices. Pure.
import { t } from "./i18n.ts";

export const PLAY_FAIR_COPY = {
  get title() { return t("game:playFair.playFair"); },
  get body() { return t("game:playFair.logWhatYouReallyDid"); },
  get button() { return t("game:playFair.iPromise"); },
} as const;

/** Logged sessions (finished workouts and cardio logged on its own) before Today may ask. */
export const PLAY_FAIR_MIN_SESSIONS = 2;

/**
 * Where it may be asked. `today`: on opening Today. `one-on-one`: before their first 1v1 challenge, sent or accepted.
 * `squad`: before creating or joining their first group. The last two carry on with what the member was doing.
 */
export type PlayFairMoment = "today" | "one-on-one" | "squad";

/** What the member is in the middle of. The pledge never interrupts any of these. */
export type PlayFairBusy = {
  /** A log screen is open (food, water, a session, an activity). */
  logging: boolean;
  /** A strength workout or a GPS run, walk or ride is in progress. */
  workout: boolean;
  /** Still in onboarding, or any step before the app proper. */
  onboarding: boolean;
  /** In an open training-together session. */
  together: boolean;
};

export const NOT_BUSY: PlayFairBusy = { logging: false, workout: false, onboarding: false, together: false };

export type PlayFairInput = {
  moment: PlayFairMoment;
  /** When they promised, or null. */
  promisedAt: string | null;
  /** The member's first day of use and today, both local dates (YYYY-MM-DD). */
  firstDay: string | null;
  today: string;
  /** Logged sessions so far. */
  sessions: number;
  busy: PlayFairBusy;
};

/** Screens (the first route segment) where the member is logging. */
const LOGGING_ROUTES = new Set(["log", "logger", "session", "timer", "workout", "run"]);
export const isLoggingRoute = (segment: string): boolean => LOGGING_ROUTES.has(segment);

/** Whether to show the pledge now. Once promised, never again. */
export function shouldAskPlayFair(x: PlayFairInput): boolean {
  if (x.promisedAt) return false;
  const b = x.busy;
  if (b.logging || b.workout || b.onboarding || b.together) return false;
  if (x.moment !== "today") return true;
  // The second or later day of use, after at least 2 logged sessions.
  return x.firstDay !== null && x.today > x.firstDay && x.sessions >= PLAY_FAIR_MIN_SESSIONS;
}

/**
 * Before a 1v1 or a first group: what happens to the member's action. `ask`: the pledge first, then the action.
 * `go`: straight on (already promised, or busy, when the pledge waits for another time).
 */
export function beforeAction(x: Omit<PlayFairInput, "firstDay" | "today" | "sessions"> & { moment: Exclude<PlayFairMoment, "today"> }): "ask" | "go" {
  return shouldAskPlayFair({ ...x, firstDay: null, today: "", sessions: 0 }) ? "ask" : "go";
}
