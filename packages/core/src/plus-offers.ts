// Where 4Core Plus may be offered, and when. Pure. Every place in the app that shows Plus asks plusOfferDecision
// first; the words and the free versus Plus list live here too, so the paywall, the previews and the tests read the
// same thing. The owner's rules of 24 December 2026 (they replace “the coach never shows an upgrade prompt”):
//
// - Adults only. Under 18s never see Plus anywhere: no card, no mark, no line, no price.
// - Members who have Plus are never offered it.
// - Never during a workout or GPS session, in onboarding, while logging or training together, in a push notification
//   or in an email (push-text.ts, push.ts and the email templates never mention Plus: tests check).
// - At most ONE unrequested prompt a day (UK date), first come first served: the coach limit card, the weekly recap's
//   and Wrapped's last card, and the streak freeze line. The streak freeze line also at most once in any 7 days.
// - Tapping a Plus feature (its preview) is requested, and the Profile card is a standing entry: neither counts and
//   neither is capped.
// - “Not now” closes a card for the rest of that day with one tap, and is as easy as “See Plus”.
// - An entry tied to a Plus feature shows only once that feature is built (PLUS_BENEFITS in plus.ts): nothing offers
//   what a member cannot use yet.
import { t } from "./i18n.ts";
import { FREE_AI_USES_A_DAY, PLUS_AI_USES_A_DAY, PLUS_BENEFITS, PLUS_CATALOGUE, PLUS_STREAK_FREEZES_A_MONTH, type PlusFeature, type StorePrice } from "./plus.ts";
import { addDays } from "./time-zones.ts";

// ---------------------------------------------------------------- Every place Plus is offered

/**
 * - unrequested: Plus brought up without the member asking. One a day in total.
 * - requested: the member tapped a Plus feature. Not counted, not capped.
 * - standing: always in the same place (Profile). Not counted, not capped.
 * - screen: the paywall and Profile > Subscription themselves. Plus members reach them too (to manage Plus).
 */
export type PlusEntryKind = "unrequested" | "requested" | "standing" | "screen";

export const PLUS_ENTRY_POINTS = [
  { id: "coachLimit", kind: "unrequested", feature: "aiUses" },
  { id: "previewAdvancedMetrics", kind: "requested", feature: "advancedMetrics" },
  { id: "previewSessionInsights", kind: "requested", feature: "sessionInsights" },
  { id: "previewHistory90", kind: "requested", feature: "longerHistory" },
  { id: "previewHistory365", kind: "requested", feature: "longerHistory" },
  { id: "previewMealIdeas", kind: "requested", feature: "mealIdeas" },
  { id: "previewCosmetics", kind: "requested", feature: "cosmetics" },
  { id: "profileCard", kind: "standing", feature: null },
  { id: "recapLast", kind: "unrequested", feature: null },
  { id: "wrappedLast", kind: "unrequested", feature: null },
  { id: "streakFreeze", kind: "unrequested", feature: "streakFreezes" },
  { id: "paywall", kind: "screen", feature: null },
  { id: "subscription", kind: "screen", feature: null },
] as const satisfies ReadonlyArray<{ id: string; kind: PlusEntryKind; feature: PlusFeature | null }>;

export type PlusEntry = (typeof PLUS_ENTRY_POINTS)[number]["id"];
export const PLUS_ENTRY_IDS: readonly PlusEntry[] = PLUS_ENTRY_POINTS.map((e) => e.id);

const ENTRY = new Map<PlusEntry, { kind: PlusEntryKind; feature: PlusFeature | null }>(PLUS_ENTRY_POINTS.map((e) => [e.id, e]));
export const entryKind = (entry: PlusEntry): PlusEntryKind => ENTRY.get(entry)!.kind;
export const isUnrequested = (entry: PlusEntry): boolean => entryKind(entry) === "unrequested";

/** The preview a Plus feature opens when tapped, one per feature. */
export const PREVIEW_ENTRY: Record<"advancedMetrics" | "sessionInsights" | "history90" | "history365" | "mealIdeas" | "cosmetics", PlusEntry> = {
  advancedMetrics: "previewAdvancedMetrics",
  sessionInsights: "previewSessionInsights",
  history90: "previewHistory90",
  history365: "previewHistory365",
  mealIdeas: "previewMealIdeas",
  cosmetics: "previewCosmetics",
};
export type PlusPreviewId = keyof typeof PREVIEW_ENTRY;
export const PLUS_PREVIEW_IDS = Object.keys(PREVIEW_ENTRY) as PlusPreviewId[];

/** The streak freeze line shows at most once in this many days. */
export const STREAK_FREEZE_LINE_EVERY_DAYS = 7;
/** Unrequested prompts a day, in total, across every entry point. */
export const UNREQUESTED_A_DAY = 1;

const builtFeature = (feature: PlusFeature | null): boolean => feature === null || PLUS_BENEFITS.some((b) => b.id === feature && b.built);

// ---------------------------------------------------------------- The prompt history (kept on the phone)

/** One prompt shown, or closed with Not now, on a UK date. */
export type PromptRecord = { entry: PlusEntry; day: string; dismissed?: boolean };
export type PromptHistory = readonly PromptRecord[];

/** Days kept: enough for the 7-day streak rule. Older records are dropped when one is added. */
const KEEP_DAYS = 14;

/** Records that it showed today. Showing the same entry again on the same day changes nothing. */
export function recordPlusPrompt(history: PromptHistory, entry: PlusEntry, today: string): PromptRecord[] {
  const kept = history.filter((r) => r.day >= addDays(today, -KEEP_DAYS));
  if (!isUnrequested(entry) || kept.some((r) => r.entry === entry && r.day === today)) return kept;
  return [...kept, { entry, day: today }];
}

/** Not now: the entry stays closed for the rest of the day. It still used the day's one prompt. */
export function dismissPlusPrompt(history: PromptHistory, entry: PlusEntry, today: string): PromptRecord[] {
  const kept = recordPlusPrompt(history, entry, today);
  if (!isUnrequested(entry)) return kept;
  return kept.map((r) => (r.entry === entry && r.day === today ? { ...r, dismissed: true } : r));
}

/** A history read back from the phone, kept only if every record is the right shape. Anything else is empty. */
export function parsePromptHistory(raw: unknown): PromptRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is PromptRecord =>
    Boolean(r) && typeof r === "object" && PLUS_ENTRY_IDS.includes((r as PromptRecord).entry) && typeof (r as PromptRecord).day === "string" && /^\d{4}-\d{2}-\d{2}$/.test((r as PromptRecord).day),
  ).map((r) => (r.dismissed ? { entry: r.entry, day: r.day, dismissed: true } : { entry: r.entry, day: r.day }));
}

// ---------------------------------------------------------------- The one gate

/** What the member is in the middle of. Plus is never offered during any of these. */
export type PlusWhere = { workout: boolean; gps: boolean; onboarding: boolean; logging: boolean; together: boolean };
export const PLUS_NOWHERE_BUSY: PlusWhere = { workout: false, gps: false, onboarding: false, logging: false, together: false };

export type PlusOfferInput = {
  /** FEATURES.plus. */
  flagOn: boolean;
  /** 18 or over on the UK date. Null while not known: unknown is never an adult. */
  adult: boolean | null;
  /** Whether they have Plus now. Null while not known: no offer until it is. */
  hasPlus: boolean | null;
  where: PlusWhere;
  history: PromptHistory;
  /** The UK date (YYYY-MM-DD). */
  today: string;
};

export type PlusOfferReason =
  | "show" | "flag-off" | "not-adult" | "has-plus" | "busy" | "not-built" | "dismissed-today" | "daily-limit" | "streak-weekly";

/** Whether an entry point may show now, and why not. Every entry point asks this before it shows anything of Plus. */
export function plusOfferDecision(entry: PlusEntry, x: PlusOfferInput): { show: boolean; reason: PlusOfferReason } {
  const no = (reason: PlusOfferReason) => ({ show: false, reason });
  const e = ENTRY.get(entry);
  if (!e) return no("not-built");
  if (!x.flagOn) return no("flag-off");
  if (x.adult !== true) return no("not-adult");
  const w = x.where;
  if (w.workout || w.gps || w.onboarding || w.logging || w.together) return no("busy");
  if (!builtFeature(e.feature)) return no("not-built");
  // The paywall and Subscription are where Plus members manage Plus.
  if (e.kind === "screen") return { show: true, reason: "show" };
  if (x.hasPlus !== false) return no("has-plus");
  if (e.kind !== "unrequested") return { show: true, reason: "show" };
  const today = x.history.filter((r) => r.day === x.today && isUnrequested(r.entry));
  const mine = today.find((r) => r.entry === entry);
  if (mine?.dismissed) return no("dismissed-today");
  // Already showing today (the coach opened again, the recap read twice): the same prompt, not a second one.
  if (mine) return { show: true, reason: "show" };
  if (new Set(today.map((r) => r.entry)).size >= UNREQUESTED_A_DAY) return no("daily-limit");
  if (entry === "streakFreeze") {
    const since = addDays(x.today, -(STREAK_FREEZE_LINE_EVERY_DAYS - 1));
    if (x.history.some((r) => r.entry === "streakFreeze" && r.day >= since && r.day < x.today)) return no("streak-weekly");
  }
  return { show: true, reason: "show" };
}

export const mayShowPlus = (entry: PlusEntry, x: PlusOfferInput): boolean => plusOfferDecision(entry, x).show;

// ---------------------------------------------------------------- The yearly saving, exactly

/** A price in the currency's smallest unit (pence for pounds). */
export type Money = { minor: number; currency: string };

/** The decimals a currency uses (2 for pounds, 0 for yen). Null for an unknown currency. */
function currencyDigits(currency: string): number | null {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return null;
  }
}

/** A store price as whole minor units, or null when the store has not said, or in a currency nobody knows. */
export function storeMoney(p?: StorePrice | null): Money | null {
  if (p?.price == null || !(p.price > 0) || !p.currencyCode) return null;
  const digits = currencyDigits(p.currencyCode);
  if (digits === null) return null;
  return { minor: Math.round(p.price * 10 ** digits), currency: p.currencyCode };
}

/** The catalogue's own prices, in pence: £4.99 and £37.99. Only for the sums and tests, never shown as a price. */
export const CATALOGUE_MONEY = { monthly: { minor: PLUS_CATALOGUE.monthly.pence, currency: "GBP" }, annual: { minor: PLUS_CATALOGUE.annual.pence, currency: "GBP" } } as const;

/**
 * How much less a year costs on the yearly plan than 12 monthly payments, exactly (not rounded), in minor units, and
 * the same as a whole percent rounded DOWN. Null if either price is missing, the currencies differ, or it saves nothing.
 * £4.99 × 12 = £59.88; £59.88 − £37.99 = £21.89 (36%).
 */
export function yearlySaving(monthly: Money | null, annual: Money | null): { minor: number; currency: string; percent: number } | null {
  if (!monthly || !annual || monthly.currency !== annual.currency) return null;
  if (!(Number.isInteger(monthly.minor) && Number.isInteger(annual.minor) && monthly.minor > 0 && annual.minor > 0)) return null;
  const twelve = monthly.minor * 12;
  const minor = twelve - annual.minor;
  if (minor <= 0) return null;
  return { minor, currency: monthly.currency, percent: Math.floor((minor * 100) / twelve) };
}

/** An amount in minor units, formatted for the member (£21.89). */
export function formatMoney(m: Money, localeTag = "en-GB"): string | null {
  const digits = currencyDigits(m.currency);
  if (digits === null) return null;
  return new Intl.NumberFormat(localeTag, { style: "currency", currency: m.currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(m.minor / 10 ** digits);
}

/** The saving line for the yearly plan, from the store's own two prices: “Save £21.89 a year compared with monthly”. */
export function yearlySavingLine(prices: { monthly?: StorePrice | null; annual?: StorePrice | null }, localeTag = "en-GB"): string | null {
  const s = yearlySaving(storeMoney(prices.monthly), storeMoney(prices.annual));
  if (!s) return null;
  const amount = formatMoney(s, localeTag);
  return amount ? t("plus:paywall.savingAmount", { amount }) : null;
}

// ---------------------------------------------------------------- Free versus Plus, one list

/**
 * The owner's list, exactly these six rows in this order. `features`: what must be built for the row to be true. The
 * paywall shows every row; FEATURES.plus may not be on in any build while a row is not built (apps/mobile/tests/
 * plus-promises.test.ts).
 */
export const PLUS_COMPARISON = [
  { id: "coach", features: ["aiUses"] },
  { id: "streakFreezes", features: ["streakFreezes"] },
  { id: "cosmetics", features: ["cosmetics"] },
  { id: "insights", features: ["advancedMetrics", "sessionInsights"] },
  { id: "history", features: ["longerHistory"] },
  { id: "mealIdeas", features: ["mealIdeas"] },
] as const satisfies ReadonlyArray<{ id: string; features: readonly PlusFeature[] }>;

export type ComparisonId = (typeof PLUS_COMPARISON)[number]["id"];

export const comparisonBuilt = (row: { features: readonly PlusFeature[] }): boolean => row.features.every((f) => builtFeature(f));
export const unbuiltComparisonRows = (): ComparisonId[] => PLUS_COMPARISON.filter((r) => !comparisonBuilt(r)).map((r) => r.id);

const COMPARISON_PARAMS = { free: FREE_AI_USES_A_DAY, uses: PLUS_AI_USES_A_DAY, freezes: PLUS_STREAK_FREEZES_A_MONTH };

/**
 * Each row in plain words: what it is, the free side, the Plus side, and the whole row as one sentence for a screen
 * reader. `packPrice`: the store's price for one cosmetic pack, when it has one. No price is ever written here.
 */
export function comparisonRows(opts: { packPrice?: string | null } = {}): Array<{ id: ComparisonId; title: string; free: string; plus: string; note: string | null; spoken: string; built: boolean }> {
  return PLUS_COMPARISON.map((r) => {
    const p = { ...COMPARISON_PARAMS, price: opts.packPrice ?? "" };
    const free = r.id === "cosmetics" && opts.packPrice ? t("plus:compare.cosmetics.freePriced", p) : t(`plus:compare.${r.id}.free`, p);
    const plus = t(`plus:compare.${r.id}.plus`, p);
    const title = t(`plus:compare.${r.id}.title`, p);
    const note = r.id === "streakFreezes" ? t("plus:compare.streakFreezes.note") : null;
    return { id: r.id, title, free, plus, note, spoken: t("plus:compare.spoken", { title, free, plus }) + (note ? ` ${note}` : ""), built: comparisonBuilt(r) };
  });
}

// ---------------------------------------------------------------- The words each entry point shows

/** The coach limit card: under the coach's own line, never in the reply. */
export const coachLimitOffer = () => ({ line: t("plus:offers.coach.line", { uses: PLUS_AI_USES_A_DAY }), seePlus: t("plus:offers.seePlus"), notNow: t("plus:offers.notNow") });

/** The last card of the weekly recap and Wrapped: one quiet line. */
export const storyOffer = () => ({ line: t("plus:offers.story.line"), seePlus: t("plus:offers.seePlus"), notNow: t("plus:offers.notNow") });

/** The streak line about Plus streak freezes, where the app already says the streak needs today. */
export const streakFreezeOffer = () => ({ line: t("plus:offers.streak.line", { freezes: PLUS_STREAK_FREEZES_A_MONTH }), seePlus: t("plus:offers.seePlus"), notNow: t("plus:offers.notNow") });

/** The Profile card. */
export const profileOffer = () => ({ title: t("plus:offers.profile.title"), line: t("plus:offers.profile.line"), seePlus: t("plus:offers.seePlus") });

/** A Plus feature's preview: what it is in a line or two, and the way to the paywall or back. */
export function featurePreview(id: PlusPreviewId) {
  return { title: t(`plus:preview.${id}.title`), body: t(`plus:preview.${id}.body`), partOf: t("plus:preview.partOf"), seePlus: t("plus:offers.seePlus"), back: t("plus:preview.back") };
}

/** Which paywall `feature` a preview opens with (the paywall's one-line note). */
export const PREVIEW_FEATURE: Record<PlusPreviewId, PlusFeature> = {
  advancedMetrics: "advancedMetrics",
  sessionInsights: "sessionInsights",
  history90: "longerHistory",
  history365: "longerHistory",
  mealIdeas: "mealIdeas",
  cosmetics: "cosmetics",
};
