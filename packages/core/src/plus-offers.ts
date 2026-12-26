// Where 4Core Plus may be offered, and when. Pure. Every place in the app that shows Plus asks plusOfferDecision
// first; the words and the free versus Plus list live here too, so the paywall, the previews and the tests read the
// same thing. The owner's rules of 24 December 2026, as changed by him on 26 December 2026 (no daily or weekly limit;
// Plus offered wherever a Plus feature appears):
//
// - Adults only. Under 18s never see Plus anywhere: no card, no mark, no line, no price.
// - Members who have Plus are never offered it.
// - Never during a workout or GPS session, in onboarding, while logging or training together, in a push notification
//   or in an email (push-text.ts, push.ts and the email templates never mention Plus: tests check).
// - Offered wherever a built Plus feature appears: the coach limit card, the weekly recap's and Wrapped's last card,
//   the streak freeze line, a tapped Plus feature's preview, and the Profile card. No limit on how many a day, and the
//   streak freeze line has no weekly limit.
// - “Not now” is one tap and exactly as easy as “See Plus” (the same control, size and weight). It closes that one
//   card, at that one entry point, for the rest of that UK day: the member is not shown the card they just closed again
//   in the same place the same day (the recap read twice, the coach opened again at its limit), and every other place
//   Plus is offered is untouched. The builder's reading of the owner's words of 26 December 2026, for him to confirm:
//   the smallest step that is not nagging, and a fresh day starts clean. Only these closes are kept (entry names and
//   UK dates, on the phone, gone on sign-out); nothing counts or limits the prompts themselves.
// - No fake urgency: no countdowns, timers, deadlines or “only today” (the words tests check every Plus line).
// - An entry tied to a Plus feature shows only once that feature is built (PLUS_BENEFITS in plus.ts): nothing offers
//   what a member cannot use yet.
import { t } from "./i18n.ts";
import { FREE_AI_USES_A_DAY, PLUS_AI_USES_A_DAY, PLUS_BENEFITS, PLUS_CATALOGUE, PLUS_STREAK_FREEZES_A_MONTH, type PlusFeature } from "./plus.ts";

// ---------------------------------------------------------------- Every place Plus is offered

/**
 * - unrequested: Plus brought up without the member asking. It has “Not now”, which closes it there for the day.
 * - requested: the member tapped a Plus feature (its preview has “Back”).
 * - standing: always in the same place (Profile).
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
  // On the exercise sheet, once exercise progress insights are built (item EX6). Nothing draws it yet.
  { id: "previewExerciseInsights", kind: "requested", feature: "exerciseInsights" },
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
export const PREVIEW_ENTRY: Record<"advancedMetrics" | "sessionInsights" | "history90" | "history365" | "mealIdeas" | "cosmetics" | "exerciseInsights", PlusEntry> = {
  advancedMetrics: "previewAdvancedMetrics",
  sessionInsights: "previewSessionInsights",
  history90: "previewHistory90",
  history365: "previewHistory365",
  mealIdeas: "previewMealIdeas",
  cosmetics: "previewCosmetics",
  exerciseInsights: "previewExerciseInsights",
};
export type PlusPreviewId = keyof typeof PREVIEW_ENTRY;
export const PLUS_PREVIEW_IDS = Object.keys(PREVIEW_ENTRY) as PlusPreviewId[];

const builtFeature = (feature: PlusFeature | null): boolean => feature === null || PLUS_BENEFITS.some((b) => b.id === feature && b.built);

// ---------------------------------------------------------------- Not now (kept on the phone)

/** One “Not now”: that entry point's card closed on that UK date. */
export type PlusDismissal = { entry: PlusEntry; day: string };
export type PlusDismissals = readonly PlusDismissal[];

/**
 * Not now: the card at this entry point stays closed for the rest of this UK day. Only today's closes are kept (older
 * ones are dropped as this one is added), and only entries that have a Not now are recorded. Nothing else is counted.
 */
export function dismissPlusPrompt(dismissed: PlusDismissals, entry: PlusEntry, today: string): PlusDismissal[] {
  const kept = dismissed.filter((r) => r.day === today);
  if (!isUnrequested(entry) || kept.some((r) => r.entry === entry)) return kept;
  return [...kept, { entry, day: today }];
}

/** A list read back from the phone, kept only if every record is the right shape. Anything else is empty. */
export function parsePlusDismissals(raw: unknown): PlusDismissal[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is PlusDismissal =>
    Boolean(r) && typeof r === "object" && PLUS_ENTRY_IDS.includes((r as PlusDismissal).entry) && typeof (r as PlusDismissal).day === "string" && /^\d{4}-\d{2}-\d{2}$/.test((r as PlusDismissal).day),
  ).map((r) => ({ entry: r.entry, day: r.day }));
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
  /** The Not now closes kept on the phone. */
  dismissed: PlusDismissals;
  /** The UK date (YYYY-MM-DD), taken at the moment of deciding. */
  today: string;
  /** Tests only: whether a Plus feature counts as built. Defaults to PLUS_BENEFITS. */
  isBuilt?: (feature: PlusFeature) => boolean;
};

export type PlusOfferReason =
  | "show" | "flag-off" | "not-adult" | "has-plus" | "busy" | "not-built" | "dismissed-today";

/** Whether an entry point may show now, and why not. Every entry point asks this before it shows anything of Plus. */
export function plusOfferDecision(entry: PlusEntry, x: PlusOfferInput): { show: boolean; reason: PlusOfferReason } {
  const no = (reason: PlusOfferReason) => ({ show: false, reason });
  const e = ENTRY.get(entry);
  if (!e) return no("not-built");
  if (!x.flagOn) return no("flag-off");
  if (x.adult !== true) return no("not-adult");
  const w = x.where;
  if (plusBusy(w)) return no("busy");
  if (!(e.feature === null || (x.isBuilt ?? builtFeature)(e.feature))) return no("not-built");
  // The paywall and Subscription are where Plus members manage Plus.
  if (e.kind === "screen") return { show: true, reason: "show" };
  if (x.hasPlus !== false) return no("has-plus");
  if (e.kind !== "unrequested") return { show: true, reason: "show" };
  // Closed here with Not now today. Nothing else limits an unrequested entry: no daily or weekly count.
  if (x.dismissed.some((r) => r.entry === entry && r.day === x.today)) return no("dismissed-today");
  return { show: true, reason: "show" };
}

export const mayShowPlus = (entry: PlusEntry, x: PlusOfferInput): boolean => plusOfferDecision(entry, x).show;

// ---------------------------------------------------------------- Whether they have Plus, only once it is known

/** A query's state, as the phone sees it. */
export type Answer = "pending" | "error" | "success";

/**
/** What the store replied: answered (with Plus or with none), unreachable (offline, error, not configured), or null while asked. */
export type StoreReply = "answered" | "unreachable" | null;

/**
 * Whether the member has Plus, or null while that is not known. Known only once the server row has loaded AND the
 * store has answered, with their Plus or with none (a free or former member is known: false). Pending, an error,
 * offline or a store not set up in this build (unreachable): null, so nothing is offered and nothing recorded. A
 * standing that cannot be offered (unavailable, youth) is null too.
 */
export function plusKnown(x: { row: Answer; store: Answer; storeReply: StoreReply; kind: string | null }): boolean | null {
  if (x.row !== "success" || x.store !== "success" || x.storeReply !== "answered" || x.kind === null) return null;
  if (x.kind === "plus") return true;
  if (x.kind === "free" || x.kind === "ended") return false;
  return null;
}

/** Whether the member is busy in a way that means no Plus anywhere, the paywall included. */
export const plusBusy = (w: PlusWhere): boolean => w.workout || w.gps || w.onboarding || w.logging || w.together;

// ---------------------------------------------------------------- The yearly saving, exactly

// The sums live in plus.ts, where the paywall's plan lines use them (one import direction, no cycle).
export { formatMoney, storeMoney, yearlySaving, yearlySavingLine, type Money } from "./plus.ts";

/** The catalogue's own prices, in pence: £4.99 and £37.99. Only for the sums and tests, never shown as a price. */
export const CATALOGUE_MONEY = { monthly: { minor: PLUS_CATALOGUE.monthly.pence, currency: "GBP" }, annual: { minor: PLUS_CATALOGUE.annual.pence, currency: "GBP" } } as const;

// ---------------------------------------------------------------- Free versus Plus, one list

/**
 * The owner's list, in his order (exercise progress insights added by him on 26 December 2026). `features`: what must be built for the row to be true. The paywall shows every row;
 * FEATURES.plus may not be on in any build while a row promised today is not built (apps/mobile/tests/
 * plus-promises.test.ts). `later`: planned, not built and not promised today (Whoop and Oura, added by the owner on
 * 24 December 2026, waiting for his approval of the scope). Such a row always carries the “Coming later” tag, has no
 * entry point, preview or button anywhere, and does not hold the flag back.
 */
export const PLUS_COMPARISON = [
  { id: "coach", features: ["aiUses"] },
  { id: "streakFreezes", features: ["streakFreezes"] },
  { id: "cosmetics", features: ["cosmetics"] },
  { id: "insights", features: ["advancedMetrics", "sessionInsights"] },
  { id: "history", features: ["longerHistory"] },
  { id: "mealIdeas", features: ["mealIdeas"] },
  // Added by the owner on 26 December 2026. Not built: it waits for the exercise sheet (EX6) and his answer on what
  // goes behind it, and holds the flag back until then, as every promised row does.
  { id: "exerciseInsights", features: ["exerciseInsights"] },
  { id: "wearables", features: [], later: true },
] as const satisfies ReadonlyArray<{ id: string; features: readonly PlusFeature[]; later?: true }>;

export type ComparisonId = (typeof PLUS_COMPARISON)[number]["id"];

const isLater = (row: object): boolean => "later" in row && row.later === true;

/** A row is built when it is not a later one and every feature it needs is built. */
export const comparisonBuilt = (row: { features: readonly PlusFeature[] }): boolean => !isLater(row) && row.features.every((f) => builtFeature(f));
/** Rows promised today that are not built yet: while any is left, Plus cannot be switched on. Later rows are not promised. */
export const unbuiltComparisonRows = (): ComparisonId[] => PLUS_COMPARISON.filter((r) => !isLater(r) && !comparisonBuilt(r)).map((r) => r.id);
/** Rows planned for later, shown with the “Coming later” tag. */
export const laterComparisonRows = (): ComparisonId[] => PLUS_COMPARISON.filter(isLater).map((r) => r.id);

const COMPARISON_PARAMS = { free: FREE_AI_USES_A_DAY, uses: PLUS_AI_USES_A_DAY, freezes: PLUS_STREAK_FREEZES_A_MONTH };

/**
 * Each row in plain words: what it is, the free side, the Plus side, and the whole row as one sentence for a screen
 * reader. `packPrice`: the store's price for one cosmetic pack, when it has one. No price is ever written here.
 */
export function comparisonRows(opts: { packPrice?: string | null } = {}): Array<{ id: ComparisonId; title: string; free: string; plus: string; note: string | null; tag: string | null; spoken: string; built: boolean }> {
  return PLUS_COMPARISON.map((r) => {
    const p = { ...COMPARISON_PARAMS, price: opts.packPrice ?? "" };
    const free = r.id === "cosmetics" && opts.packPrice ? t("plus:compare.cosmetics.freePriced", p) : t(`plus:compare.${r.id}.free`, p);
    const plus = t(`plus:compare.${r.id}.plus`, p);
    const title = t(`plus:compare.${r.id}.title`, p);
    const note = r.id === "streakFreezes" ? t("plus:compare.streakFreezes.note") : r.id === "coach" ? t("plus:compare.coach.note") : r.id === "cosmetics" ? t("plus:compare.cosmetics.note") : null;
    const tag = isLater(r) ? t("plus:compare.later") : null;
    const spoken = t("plus:compare.spoken", { title: tag ? `${title}, ${tag.toLowerCase()}` : title, free, plus }) + (note ? ` ${note}` : "");
    return { id: r.id, title, free, plus, note, tag, spoken, built: comparisonBuilt(r) };
  });
}

// ---------------------------------------------------------------- The words each entry point shows

/** The coach limit card: under the coach's own line, never in the reply. */
export const coachLimitOffer = () => ({ line: t("plus:offers.coach.line", { uses: PLUS_AI_USES_A_DAY }), seePlus: t("plus:offers.seePlus"), notNow: t("plus:offers.notNow") });

/** The last card of the weekly recap and Wrapped: one quiet line. */
export const storyOffer = () => ({ line: t("plus:offers.story.line", { uses: PLUS_AI_USES_A_DAY }), seePlus: t("plus:offers.seePlus"), notNow: t("plus:offers.notNow") });

/** The streak line about Plus streak freezes, where the app already says the streak needs today. */
export const streakFreezeOffer = () => ({ line: t("plus:offers.streak.line", { freezes: PLUS_STREAK_FREEZES_A_MONTH }), seePlus: t("plus:offers.seePlus"), notNow: t("plus:offers.notNow") });

/** The Profile card. */
export const profileOffer = () => ({ title: t("plus:offers.profile.title"), line: t("plus:offers.profile.line", { uses: PLUS_AI_USES_A_DAY, free: FREE_AI_USES_A_DAY }), seePlus: t("plus:offers.seePlus") });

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
  exerciseInsights: "exerciseInsights",
};
