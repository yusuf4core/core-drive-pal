// The diet setting (X10 stage 1): the five choices, what the row shows, and what the diet changes. Pure.
//
// What reads the diet today (December 2026):
// - Meal ideas in Log food (mealIdeas in meal-ideas.ts): the only place the diet changes anything a member sees.
// - Targets (computeTargets in goals.ts): read with the profile, ignored. Calories and macros are the same for every diet.
// - game-sync and the replay (userProfileFromRow): carried in the profile, never used for XP, badges or leagues.
// - The AI coach: the coach function selects the column but never sends it to the model (coachContext has no diet).
// - Plans, onboarding and AI logging: never read it.
// A member who never chose has no value saved (profiles.diet is null). The app then behaves as omnivore.
import { t } from "./i18n.ts";
import { FRESH_PROFILE, dietLabel, type DietType } from "./goals.ts";

export type DietChoice = { id: DietType; label: string; detail: string };

export const DIET_IDS: readonly DietType[] = ["omnivore", "pescatarian", "vegetarian", "vegan", "halal"];

/**
 * The five choices, each with one plain line a first-timer understands. The same for every age: nothing here is about
 * weight, and no choice is put above another.
 */
export function dietChoices(): DietChoice[] {
  return DIET_IDS.map((id) => ({ id, label: dietLabel(id), detail: t(`diet:choices.${id}`) }));
}

/** A saved value as the app sees it: null when the member never chose (or the value is not one of ours). */
export function savedDiet(raw: string | null | undefined): DietType | null {
  return raw && (DIET_IDS as readonly string[]).includes(raw) ? (raw as DietType) : null;
}

/** The diet the app uses: the saved one, otherwise the default every reader already falls back to. */
export function effectiveDiet(raw: string | null | undefined): DietType {
  return savedDiet(raw) ?? FRESH_PROFILE.diet;
}

/**
 * What the Diet row shows. “Not set” until the member chooses, never the default's name: they did not pick it, and
 * showing it would read as if they had.
 */
export function dietRowValue(raw: string | null | undefined): string {
  const d = savedDiet(raw);
  return d ? dietLabel(d) : t("diet:notSet");
}

/** The line under the choices: what happens until they choose, then nothing (their choice says it). */
export function dietFooter(raw: string | null | undefined): string | null {
  return savedDiet(raw) ? null : t("diet:notSetLine");
}

/** The line always under the choices: for diets not listed, and that this is not about allergies. */
export function dietNotListedLine(): string {
  return t("diet:notListed");
}

/**
 * Whether Log food shows meal ideas at all: only once the member has answered How your body responds, and not with
 * “Not sure”. Log food and the Diet screen both use this, so the screen never promises ideas the member cannot see.
 */
export function mealIdeasShown(response: string | null | undefined): boolean {
  return !!response && response !== "not-sure";
}

/** The line under the reason on the Diet screen when the member would not see ideas yet, otherwise null. */
export function dietIdeasHint(response: string | null | undefined): string | null {
  return mealIdeasShown(response) ? null : t("diet:ideasNeedResponse");
}

/** The quiet line at the end of the ideas in Log food: what they follow, and the word that opens the Diet screen. */
export function dietIdeasLink(raw: string | null | undefined): { text: string; action: string } {
  const d = savedDiet(raw);
  return d ? { text: t("diet:ideasLink.forDiet", { diet: dietLabel(d) }), action: t("diet:ideasLink.change") } : { text: t("diet:ideasLink.notSet"), action: t("diet:ideasLink.set") };
}

/**
 * A failed save, on the row that was tapped: the line in place of the row's detail, and what VoiceOver reads for the
 * row (its own name first). The whole sentence is announced once per failure (`announce`).
 */
export function dietNotSaved(diet: DietType): { line: string; label: string; announce: string } {
  return { line: t("diet:notSaved"), label: t("diet:notSavedLabel", { diet: dietLabel(diet) }), announce: t("diet:couldNotSave") };
}

// ---------------------------------------------------------------------------------------------------------------------
// The picker's saves. One save at a time: a tap while one is on its way waits as `queued`, and only the newest waiting
// tap is sent next. So the server takes the taps in order, answers come back in order, and the result that counts is
// the latest tap's. A failure falls back to `confirmed`, the last value the server said it holds, and marks the row
// that failed (`failedDiet`) only if no newer tap is waiting to be sent. The mark clears on the next tap or when a
// later save succeeds. A success carries what the server holds after the save (read back, not assumed), so a save
// from a picker that has gone, landing later, cannot leave this one showing something the server does not hold.
// (The request number guards answers to old requests; with one save at a time it cannot happen today.)

export type DietSaveState = {
  /** The last value the server confirmed (null: never chosen). */
  confirmed: DietType | null;
  /** What the list marks: the latest tap, or `confirmed` after a failure. */
  shown: DietType | null;
  /** The value being saved now, if any. */
  inFlight: DietType | null;
  /** The newest tap made while a save was on its way, to send next. */
  queued: DietType | null;
  /** Counts each request sent, so an answer is matched to its request. */
  sent: number;
  /** Counts failures shown to the member, so each one is said once. */
  failures: number;
  /** The row whose save failed, shown on that row, or null. */
  failedDiet: DietType | null;
};

export type DietSaveEvent =
  | { type: "tap"; diet: DietType }
  /** A save succeeded. `diet` is what the account holds afterwards, as read back. */
  | { type: "saved"; request: number; diet: string | null | undefined }
  | { type: "failed"; request: number }
  /** The account's value from a fresh load. Taken only while nothing is being saved. */
  | { type: "loaded"; diet: string | null | undefined };

export function dietSaveStart(raw: string | null | undefined): DietSaveState {
  const d = savedDiet(raw);
  return { confirmed: d, shown: d, inFlight: null, queued: null, sent: 0, failures: 0, failedDiet: null };
}

/** Starts the next save if one is waiting and differs from what the server holds. */
function sendNext(s: DietSaveState): DietSaveState {
  const next = s.queued;
  if (next === null || next === s.confirmed) return { ...s, queued: null };
  return { ...s, queued: null, inFlight: next, sent: s.sent + 1 };
}

export function dietSaveStep(s: DietSaveState, e: DietSaveEvent): DietSaveState {
  switch (e.type) {
    case "tap": {
      // A tap on the marked row sends nothing; it only clears a failure mark, as any tap does.
      if (e.diet === s.shown) return s.failedDiet === null ? s : { ...s, failedDiet: null };
      const tapped = { ...s, shown: e.diet, failedDiet: null };
      if (s.inFlight !== null) return { ...tapped, queued: e.diet === s.inFlight ? null : e.diet };
      if (e.diet === s.confirmed) return tapped;
      return { ...tapped, inFlight: e.diet, sent: s.sent + 1 };
    }
    case "saved": {
      if (s.inFlight === null || e.request !== s.sent) return s;
      const held = savedDiet(e.diet);
      const after = sendNext({ ...s, confirmed: held, inFlight: null, failedDiet: null });
      // Nothing newer to send: the list shows what the server holds, even if another save got there after this one.
      return after.inFlight === null ? { ...after, shown: held } : after;
    }
    case "failed": {
      if (s.inFlight === null || e.request !== s.sent) return s;
      const after = { ...s, inFlight: null };
      // A newer tap is waiting: it is the one that counts, so send it and say nothing about this one.
      if (after.queued !== null && after.queued !== after.confirmed) return sendNext(after);
      // The member already tapped back to what the server holds: nothing they asked for failed.
      if (after.queued !== null) return { ...after, queued: null, shown: after.confirmed };
      return { ...after, shown: after.confirmed, failedDiet: s.inFlight, failures: s.failures + 1 };
    }
    case "loaded": {
      if (s.inFlight !== null || s.queued !== null) return s;
      const d = savedDiet(e.diet);
      // If the account turns out to hold the value whose save seemed to fail, it was saved after all.
      return d === s.confirmed ? s : { ...s, confirmed: d, shown: d, failedDiet: s.failedDiet === d ? null : s.failedDiet };
    }
  }
}
