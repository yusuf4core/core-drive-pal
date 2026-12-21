// The “coming soon” 4Core Fuel card on the Fuel tab, and its waitlist. Pure.
//
// The drink is described only as a ready-to-drink sports drink in development: no health claims, and nothing about
// what any ingredient does. Joining is one tap with the account email, takes no money and can be undone any time.
// Adults only, as offers are (the database checks this again on insert).
import { t } from "./i18n.ts";

/** Who sees the card and may join. */
export const FUEL_WAITLIST_MIN_AGE = 18;

export function fuelCardShown(age: number): boolean {
  return Number.isFinite(age) && age >= FUEL_WAITLIST_MIN_AGE;
}

/** Every word on the card, in the order it shows. `email` is the account email. */
export function fuelCardCopy(state: { joined: boolean; email: string }) {
  const email = state.email.trim();
  return {
    eyebrow: t("fuel:fuelCard.comingSoon"),
    title: t("fuel:fuelCard.title"),
    body: t("fuel:fuelCard.body"),
    status: state.joined ? t("fuel:fuelCard.joined") : t("fuel:fuelCard.notOnSale"),
    note: state.joined
      ? email ? t("fuel:fuelCard.joinedNote", { email }) : t("fuel:fuelCard.joinedNoteNoEmail")
      : email ? t("fuel:fuelCard.joinNote", { email }) : t("fuel:fuelCard.joinNoteNoEmail"),
    button: state.joined ? t("fuel:fuelCard.leave") : t("fuel:fuelCard.join"),
  };
}

export const FUEL_WAITLIST_TOASTS = {
  get joined() { return t("fuel:fuelCard.toastJoined"); },
  get left() { return t("fuel:fuelCard.toastLeft"); },
  get failed() { return t("fuel:fuelCard.toastFailed"); },
} as const;

/**
 * Words the card must never use: health or performance claims, and what an ingredient does. Checked by the tests
 * against every line above, so a later edit cannot slip one in.
 */
export const FUEL_CARD_BANNED = [
  /creatine/i, /caffeine/i, /protein/i, /electrolyte/i, /collagen/i, /vitamin/i, /mineral/i,
  /boost/i, /improv/i, /enhanc/i, /recover/i, /perform/i, /energ/i, /hydrat/i, /strength/i, /muscle/i,
  /endurance/i, /focus/i, /health/i, /clinical/i, /proven/i, /science/i, /support/i, /reserve/i, /deposit/i,
  /£|\$|€|price|pay/i,
];
