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
import { FREE_AI_USES_A_DAY, PLUS_AI_USES_A_DAY, PLUS_BENEFITS, PLUS_CATALOGUE, PLUS_STREAK_FREEZES_A_MONTH, type PlusFeature } from "./plus.ts";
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
  /** The UK date (YYYY-MM-DD), taken at the moment of deciding. */
  today: string;
  /** Tests only: whether a Plus feature counts as built. Defaults to PLUS_BENEFITS. */
  isBuilt?: (feature: PlusFeature) => boolean;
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
  if (plusBusy(w)) return no("busy");
  if (!(e.feature === null || (x.isBuilt ?? builtFeature)(e.feature))) return no("not-built");
  // The paywall and Subscription are where Plus members manage Plus.
  if (e.kind === "screen") return { show: true, reason: "show" };
  if (x.hasPlus !== false) return no("has-plus");
  if (e.kind !== "unrequested") return { show: true, reason: "show" };
  const today = x.history.filter((r) => r.day === x.today && isUnrequested(r.entry));
  const mine = today.find((r) => r.entry === entry);
  if (mine?.dismissed) return no("dismissed-today");
  // Already showing today (the coach opened again, the recap read twice): the same prompt, not a second one. Only the
  // entry holding the day's first record may: if two records were ever written, the second never shows.
  const holders = [...new Set(today.map((r) => r.entry))].slice(0, UNREQUESTED_A_DAY);
  if (mine) return holders.includes(entry) ? { show: true, reason: "show" } : no("daily-limit");
  if (holders.length >= UNREQUESTED_A_DAY) return no("daily-limit");
  if (entry === "streakFreeze") {
    const since = addDays(x.today, -(STREAK_FREEZE_LINE_EVERY_DAYS - 1));
    if (x.history.some((r) => r.entry === "streakFreeze" && r.day >= since && r.day < x.today)) return no("streak-weekly");
  }
  return { show: true, reason: "show" };
}

export const mayShowPlus = (entry: PlusEntry, x: PlusOfferInput): boolean => plusOfferDecision(entry, x).show;

/**
 * Decide and record in one step, against the history as it is now: what the phone calls the moment an entry point is
 * on screen. An unrequested entry that may show is recorded at once, so whatever the timing, on any day only the entry
 * holding the day's record ever shows. The app shows an unrequested entry only once this has recorded it.
 */
export function decideAndRecord(entry: PlusEntry, x: PlusOfferInput): { show: boolean; reason: PlusOfferReason; history: PromptRecord[] } {
  const d = plusOfferDecision(entry, x);
  const history = d.show && isUnrequested(entry) ? recordPlusPrompt(x.history, entry, x.today) : [...x.history];
  return { ...d, history };
}

/** Whether an unrequested entry holds today's record, so it may be drawn (decided and recorded already). */
export function holdsTodaysPrompt(entry: PlusEntry, x: PlusOfferInput): boolean {
  return isUnrequested(entry) && x.history.some((r) => r.entry === entry && r.day === x.today) && plusOfferDecision(entry, x).show;
}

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
 * The owner's list, in his order. `features`: what must be built for the row to be true. The paywall shows every row;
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
};
