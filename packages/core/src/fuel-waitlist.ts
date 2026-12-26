// The “coming soon” 4Core Fuel card on the Fuel tab, and its waitlist. Pure.
//
// The drink is described only as a ready-to-drink sports drink in development: no health claims, and nothing about
// what any ingredient does. Joining is one tap with the account email, takes no money and can be undone any time.
// Who sees it depends on the app's flag (FEATURES.fuelBrandFrom16), passed in as `from16` so core knows nothing of
// the app: off, adults only, as offers are; on, everyone 16 and over (the app is 16+). The database checks the age
// again on insert, so the flag must not go on before the migration that lets 16 and 17 year olds join is live.
import { t } from "./i18n.ts";

/** Who sees the card and may join while the flag is off: adults only. */
export const FUEL_WAITLIST_MIN_AGE = 18;
/** Who sees the card, the logo and the link, and may join, once the flag is on. */
export const FUEL_WAITLIST_MIN_AGE_FROM_16 = 16;

export const fuelWaitlistMinAge = (from16: boolean): number => (from16 ? FUEL_WAITLIST_MIN_AGE_FROM_16 : FUEL_WAITLIST_MIN_AGE);

/** Whether the card (and with the flag on, its logo and link) shows. An unknown age shows nothing either way. */
export function fuelCardShown(age: number, from16: boolean): boolean {
  return Number.isFinite(age) && age >= fuelWaitlistMinAge(from16);
}

/** The drink's own website. Every mention of the drink links here (flag on), opened in the system browser. */
export const FUEL_SITE_URL = "https://4corefuel.com";

/**
 * The 4Core Fuel logo, from the owner's files (a black one for light mode, a white one for dark), 1980 by 813 pixels,
 * transparent. Always drawn whole, at the file's own proportions, and never tinted.
 *
 * Clear space: at least the height of the “FUEL” lettering on every side. In the file that lettering is 103 pixels
 * tall and the transparent border round the mark is at least 117 pixels (left 148, right 145, top 117, bottom 151), so
 * drawing the whole image already keeps the clear space; `padding` is only what is needed beyond it (none today).
 */
export const FUEL_LOGO = {
  width: 1980,
  height: 813,
  fuelLetteringHeight: 103,
  border: { left: 148, right: 145, top: 117, bottom: 151 },
} as const;

/** How wide the logo shows on the card, in points. The app's files are this at @1x, @2x and @3x. */
export const FUEL_LOGO_CARD_WIDTH = 180;

/** The logo's box at a given width: the height that keeps its proportions, the clear space and any padding needed. */
export function fuelLogoBox(width: number) {
  const scale = width / FUEL_LOGO.width;
  const clearSpace = FUEL_LOGO.fuelLetteringHeight * scale;
  const border = Math.min(...Object.values(FUEL_LOGO.border)) * scale;
  return {
    width,
    height: FUEL_LOGO.height * scale,
    aspectRatio: FUEL_LOGO.width / FUEL_LOGO.height,
    clearSpace,
    padding: Math.max(0, Math.ceil(clearSpace - border)),
  };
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
    /** The logo's spoken name. */
    logo: t("fuel:fuelCard.title"),
    /** The link to FUEL_SITE_URL, and what it does. */
    link: t("fuel:fuelCard.visitSite"),
    linkHint: t("fuel:fuelCard.visitSiteHint"),
  };
}

export const FUEL_WAITLIST_TOASTS = {
  get joined() { return t("fuel:fuelCard.toastJoined"); },
  get left() { return t("fuel:fuelCard.toastLeft"); },
  get failed() { return t("fuel:fuelCard.toastFailed"); },
  get refused() { return t("fuel:fuelCard.toastRefused"); },
} as const;

/** Postgres's code for a write that row level security refused: on fuel_waitlist, the database's age rule. */
export const FUEL_WAITLIST_REFUSED_CODE = "42501";

/**
 * The toast for a join or leave that failed. A refusal by the database's own rule (code 42501) is not a connection
 * fault, so it gets its own plain line with no blame and no advice; anything else keeps the connection line.
 */
export function fuelWaitlistErrorToast(error: unknown): { message: string; refused: boolean } {
  const code = typeof error === "object" && error !== null && "code" in error ? (error as { code?: unknown }).code : undefined;
  const refused = code === FUEL_WAITLIST_REFUSED_CODE;
  return { message: refused ? FUEL_WAITLIST_TOASTS.refused : FUEL_WAITLIST_TOASTS.failed, refused };
}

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
