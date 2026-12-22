// 4Core Plus: the tiers, what Plus gives, who may be offered it and where, the catalogue, and the paywall's words.
// Pure. Explicit .ts imports, so the revenuecat and coach edge functions can bundle it.
//
// The owner's rules (docs/plan-2027.md, “4Core Plus”), each held by packages/core/tests/plus.test.mjs:
// - £4.99 a month, £37.99 a year. No trial.
// - Under 18s are always free: no paywall, no prices, no Plus screens, no products fetched.
// - Nothing on the Free for everyone list (free-forever.ts) is ever gated.
// - Plus is offered only from Profile > Subscription and where a Plus feature is tapped. Never in onboarding, the
//   coach, while logging, in a live workout or GPS session, or training together.
// - The paywall states the price, that it renews until cancelled, and how to cancel. Never “forever”, no health claims,
//   nothing that pressures.
//
// Later stages read PLUS_GIVES and PLUS_FEATURES: streak freezes (M2), longer history, advanced metrics and session
// insights (M3), meal ideas (M4) and cosmetic packs (M5). Each turns its benefit's `built` on in PLUS_BENEFITS when it
// ships, so the paywall never lists something a member cannot use yet.
import { t } from "./i18n.ts";
import { FREE_FOREVER_IDS } from "./free-forever.ts";
import { isLoggingRoute, type PlayFairBusy } from "./play-fair.ts";

// ---------------------------------------------------------------- Tiers and what each gives

export type PlusTier = "free" | "plus";

/** Members are 16 and over. Plus, prices and offers are for 18 and over only. */
export const PLUS_MIN_AGE = 18;

/** AI uses a day (coach, describe and photo together). The free figure is AI_DAILY_CAP in coach.ts (a test checks). */
export const FREE_AI_USES_A_DAY = 10;
export const PLUS_AI_USES_A_DAY = 40;

/** Streak freezes a month that come with Plus, on top of the ones every member earns. A frozen day earns nothing. */
export const PLUS_STREAK_FREEZES_A_MONTH = 2;

/**
 * How far back a free member's history views go, in days. A PROPOSAL, NOT APPROVED: the owner has not decided what free
 * members see (item M3a). Nothing reads this in stage 1, and no screen may use it until the owner approves a figure.
 */
export const FREE_HISTORY_DAYS_PROPOSAL = 30;
/** The longer history views Plus unlocks: 90 days and 1 year. The data itself is always kept and exported for everyone. */
export const PLUS_HISTORY_VIEWS_DAYS = [90, 365] as const;

/** Features behind Plus, by key. Later stages check these with hasPlusFeature. */
export const PLUS_FEATURES = ["aiUses", "streakFreezes", "cosmetics", "advancedMetrics", "sessionInsights", "longerHistory", "mealIdeas"] as const;
export type PlusFeature = (typeof PLUS_FEATURES)[number];

export type PlusGives = {
  aiUsesADay: number;
  streakFreezesAMonth: number;
  /** Longest history view in days; null means as the app shows it today (no free limit is approved). */
  longestHistoryView: number | null;
  cosmeticsIncluded: boolean;
  features: readonly PlusFeature[];
};

export const PLUS_GIVES: Record<PlusTier, PlusGives> = {
  free: { aiUsesADay: FREE_AI_USES_A_DAY, streakFreezesAMonth: 0, longestHistoryView: null, cosmeticsIncluded: false, features: [] },
  plus: { aiUsesADay: PLUS_AI_USES_A_DAY, streakFreezesAMonth: PLUS_STREAK_FREEZES_A_MONTH, longestHistoryView: 365, cosmeticsIncluded: true, features: PLUS_FEATURES },
};

/** What the server knows about a member: their plus_entitlements row (if any) and their date of birth. */
export type PlusServerState = {
  active: boolean;
  /** When the paid-for time ends, ISO. Null for a grant with no end. */
  periodEnd: string | null;
  dateOfBirth: string | null;
};

/** What a member has: their tier and what it gives. */
export type PlusAccess = { tier: PlusTier; adult: boolean; gives: PlusGives };

/** The UK date (YYYY-MM-DD) at a moment, as leagues and the AI cap count days. */
function ukDateOf(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

/** Whether a date of birth makes the member 18 or over on the UK date at `now`. Unknown is not an adult. */
export function isAdultOn(dateOfBirth: string | null | undefined, now: number): boolean {
  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}/.test(dateOfBirth)) return false;
  const [y, m, d] = ukDateOf(now).split("-").map(Number) as [number, number, number];
  const birthday = `${String(y - PLUS_MIN_AGE).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return dateOfBirth.slice(0, 10) <= birthday;
}

/**
 * The one rule for what a member has. Plus needs an active entitlement whose period has not ended, and an adult:
 * under 18 is always free, whatever the entitlement says. The database applies the same rule in ai_daily_cap.
 */
export function plusAccess(server: PlusServerState | null, now: number): PlusAccess {
  const adult = isAdultOn(server?.dateOfBirth ?? null, now);
  const paid = Boolean(server?.active) && (server?.periodEnd == null || Date.parse(server.periodEnd) > now);
  const tier: PlusTier = adult && paid ? "plus" : "free";
  return { tier, adult, gives: PLUS_GIVES[tier] };
}

export const hasPlusFeature = (access: PlusAccess, feature: PlusFeature): boolean => access.gives.features.includes(feature);

/** The AI cap a tier gives: 10 or 40. */
export const aiDailyCapFor = (tier: PlusTier): number => PLUS_GIVES[tier].aiUsesADay;

// ---------------------------------------------------------------- Who may be offered Plus, and where

/** Where Plus may be offered: Profile > Subscription, or where the member tapped a Plus feature. Nowhere else. */
export type PlusPlace = "profile" | "feature";

/** What the member is in the middle of: the Play fair pledge's list, plus the coach. Plus never interrupts any of them. */
export type PlusBusy = PlayFairBusy & { coach: boolean };
export const PLUS_NOT_BUSY: PlusBusy = { logging: false, workout: false, onboarding: false, together: false, coach: false };

/** First route segments where Plus is never offered, on top of the logging screens (isLoggingRoute). */
const NEVER_ROUTES = new Set(["(auth)", "onboarding", "coach", "together", "run", "log"]);
export const plusNeverOn = (segment: string): boolean => NEVER_ROUTES.has(segment) || isLoggingRoute(segment);

/**
 * Whether Plus (its prices, paywall or any mention) may be shown now. Adults only; only from Profile or a tapped
 * Plus feature; never while busy. `available` is false while the feature flag is off.
 */
export function plusMayBeOffered(x: { available: boolean; age: number; place: PlusPlace; busy: PlusBusy }): boolean {
  if (!x.available) return false;
  if (!(Number.isFinite(x.age) && x.age >= PLUS_MIN_AGE)) return false;
  if (x.place !== "profile" && x.place !== "feature") return false;
  const b = x.busy;
  return !(b.logging || b.workout || b.onboarding || b.together || b.coach);
}

/** Under 18s never load the store at all: no SDK set-up, no products, no sign-in to the store. */
export const mayUseStore = (age: number): boolean => Number.isFinite(age) && age >= PLUS_MIN_AGE;

// ---------------------------------------------------------------- The catalogue

export type PlusPeriod = "monthly" | "annual";
export const PLUS_PERIODS: readonly PlusPeriod[] = ["monthly", "annual"];

/**
 * RevenueCat's entitlement identifier for Plus. The owner's project already had “4Core Plus” as `4core_plus`, so that is
 * the one used (not `plus`, as the plan's table first said). One line to change if it is ever renamed.
 */
export const PLUS_ENTITLEMENT_ID = "4core_plus";

/** One catalogue for RevenueCat, both stores and the app (docs/plan-2027.md, product IDs). */
export const PLUS_CATALOGUE = {
  entitlement: PLUS_ENTITLEMENT_ID,
  offering: "default",
  appStoreGroup: "4Core Plus",
  playSubscription: "plus",
  monthly: { package: "$rc_monthly", playBasePlan: "monthly", playProduct: "plus:monthly", appStoreProduct: "plus_monthly", pence: 499, isoPeriod: "P1M" },
  annual: { package: "$rc_annual", playBasePlan: "annual", playProduct: "plus:annual", appStoreProduct: "plus_annual", pence: 3799, isoPeriod: "P1Y" },
} as const;

/** Every store product ID that grants Plus, as RevenueCat reports them. */
export const PLUS_PRODUCT_IDS: readonly string[] = PLUS_PERIODS.flatMap((p) => [PLUS_CATALOGUE[p].playProduct, PLUS_CATALOGUE[p].appStoreProduct]);

/** Which plan a store product ID is, or null. Play may report "plus:monthly" or just "plus" with the base plan apart. */
export function plusPeriodOf(productId: string | null | undefined): PlusPeriod | null {
  if (!productId) return null;
  for (const p of PLUS_PERIODS) {
    const c = PLUS_CATALOGUE[p];
    if (productId === c.playProduct || productId === c.appStoreProduct) return p;
  }
  return null;
}

export type Store = "play" | "app_store";

/** Where a member cancels or manages Plus. Play opens straight on the 4Core subscription. */
export const ANDROID_PACKAGE = "com.fourcorenutrition.app";
export function manageUrl(store: Store): string {
  return store === "play"
    ? `https://play.google.com/store/account/subscriptions?sku=${PLUS_CATALOGUE.playSubscription}&package=${ANDROID_PACKAGE}`
    : "https://apps.apple.com/account/subscriptions";
}

// ---------------------------------------------------------------- Prices and the yearly saving

/** What the store says about a product, when it has answered. priceString is already in the member's currency. */
export type StorePrice = { priceString?: string | null; price?: number | null; currencyCode?: string | null };

/** The catalogue price as the store would write it, for when the store has not answered: £4.99. */
function cataloguePrice(period: PlusPeriod): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(PLUS_CATALOGUE[period].pence / 100);
}

/** The price to show: the store's own string when there is one, else the catalogue's. */
export function plusPrice(period: PlusPeriod, store?: StorePrice | null): string {
  const s = store?.priceString?.trim();
  return s ? s : cataloguePrice(period);
}

/**
 * How much less the yearly plan costs than 12 months, as a whole percent rounded down, so it never says more than is
 * true. Uses the store's numbers when both are in the same currency, else the catalogue's. Null if it saves nothing.
 */
export function yearlySavingPercent(monthly?: StorePrice | null, annual?: StorePrice | null): number | null {
  const sameCurrency = monthly?.price != null && annual?.price != null && (monthly.currencyCode ?? "") === (annual.currencyCode ?? "");
  const m = sameCurrency ? monthly!.price! : PLUS_CATALOGUE.monthly.pence / 100;
  const a = sameCurrency ? annual!.price! : PLUS_CATALOGUE.annual.pence / 100;
  if (!(m > 0) || !(a > 0)) return null;
  const percent = Math.floor((1 - a / (m * 12)) * 100);
  return percent > 0 ? percent : null;
}

// ---------------------------------------------------------------- What Plus includes, in plain words

/** The figures the benefit lines slot in. */
const BENEFIT_PARAMS = { uses: PLUS_AI_USES_A_DAY, free: FREE_AI_USES_A_DAY, freezes: PLUS_STREAK_FREEZES_A_MONTH };

/**
 * The benefits, in the order the paywall lists them. `built` turns on as each stage ships: the paywall lists only
 * built ones, so it never sells something that is not there yet. The development preview can show them all.
 */
export const PLUS_BENEFITS: ReadonlyArray<{ id: PlusFeature; built: boolean }> = [
  { id: "aiUses", built: true },
  { id: "streakFreezes", built: false },
  { id: "advancedMetrics", built: false },
  { id: "longerHistory", built: false },
  { id: "sessionInsights", built: false },
  { id: "mealIdeas", built: false },
  { id: "cosmetics", built: false },
];

export function plusBenefits(opts: { includeUnbuilt?: boolean } = {}): Array<{ id: PlusFeature; title: string; body: string }> {
  return PLUS_BENEFITS.filter((b) => b.built || opts.includeUnbuilt).map((b) => ({
    id: b.id,
    title: t(`plus:benefits.${b.id}.title`, BENEFIT_PARAMS),
    body: t(`plus:benefits.${b.id}.body`, BENEFIT_PARAMS),
  }));
}

/** The store's name, as members know it. */
export const storeName = (store: Store): string => t(store === "play" ? "plus:store.play" : "plus:store.appStore");

/** One plan's lines on the paywall: its name, price, the yearly saving and the renewal. */
export function planLines(period: PlusPeriod, prices: { monthly?: StorePrice | null; annual?: StorePrice | null }) {
  const price = plusPrice(period, prices[period]);
  const saving = period === "annual" ? yearlySavingPercent(prices.monthly, prices.annual) : null;
  return {
    name: t(period === "monthly" ? "plus:paywall.monthly" : "plus:paywall.annual"),
    price: t(period === "monthly" ? "plus:paywall.perMonth" : "plus:paywall.perYear", { price }),
    saving: saving ? t("plus:paywall.saving", { percent: saving }) : null,
    renews: t(period === "monthly" ? "plus:paywall.renewsMonthly" : "plus:paywall.renewsAnnual"),
    button: t(period === "monthly" ? "plus:paywall.subscribeMonthly" : "plus:paywall.subscribeAnnual", { price }),
  };
}

/** Every word on the paywall except the plans, for this store. `feature`: the Plus feature the member tapped, if any. */
export function paywallCopy(store: Store, feature?: PlusFeature | null) {
  const name = storeName(store);
  return {
    title: t("plus:paywall.title"),
    fromFeature: feature ? t("plus:paywall.fromFeature", { feature: t(`plus:benefits.${feature}.title`, BENEFIT_PARAMS) }) : null,
    intro: t("plus:paywall.intro"),
    includes: t("plus:paywall.includes"),
    choose: t("plus:paywall.choose"),
    chooseFirst: t("plus:paywall.chooseFirst"),
    subscribe: t("plus:paywall.subscribe"),
    payment: t("plus:paywall.payment", { store: name }),
    cancel: t(store === "play" ? "plus:paywall.cancelPlay" : "plus:paywall.cancelAppStore"),
    openStore: t(store === "play" ? "plus:paywall.openPlay" : "plus:paywall.openAppStore"),
    restore: t("plus:paywall.restore"),
    terms: t("plus:paywall.terms"),
    privacy: t("plus:paywall.privacy"),
    freeNote: t("plus:paywall.freeNote"),
  };
}

export type PaywallState = "loading" | "ready" | "offline" | "unavailable" | "subscribed" | "cancelled" | "failed" | "pending" | "done";

/** The line for a paywall state other than ready, or null. */
export function paywallStateLine(state: PaywallState, store: Store): string | null {
  const s = storeName(store);
  switch (state) {
    case "loading": return t("plus:state.loading", { store: s });
    case "offline": return t("plus:state.offline", { store: s });
    case "unavailable": return t("plus:state.unavailable");
    case "subscribed": return t("plus:state.subscribed");
    case "cancelled": return t("plus:state.cancelled");
    case "failed": return t("plus:state.failed", { store: s });
    case "pending": return t("plus:state.pending", { store: s });
    case "done": return t("plus:state.done");
    default: return null;
  }
}

// ---------------------------------------------------------------- Profile > Subscription

/** What the phone knows about the member's Plus, from the store (RevenueCat) or the server. */
export type PlusStanding =
  | { kind: "youth" }
  | { kind: "unavailable" }
  | { kind: "free" }
  | { kind: "plus"; period: PlusPeriod | null; periodEnd: string | null; willRenew: boolean; billingIssue: boolean; store: Store };

/** The Subscription screen's lines for a standing. `date` formats a period end for reading. Under 18s: no Plus words. */
export function subscriptionLines(s: PlusStanding, date: (iso: string) => string) {
  if (s.kind === "youth") return { plan: t("plus:subscription.free"), lines: [t("plus:subscription.youth")] };
  if (s.kind === "unavailable") return { plan: t("plus:subscription.free"), lines: [t("plus:subscription.freeToUse"), t("plus:state.unavailable")] };
  if (s.kind === "free") return { plan: t("plus:subscription.free"), lines: [t("plus:subscription.whatPlusIs")] };
  const plan = s.period ? t(s.period === "monthly" ? "plus:subscription.plusMonthly" : "plus:subscription.plusAnnual") : t("plus:subscription.plus");
  const lines: string[] = [];
  if (s.billingIssue) lines.push(t("plus:subscription.billingIssue", { store: storeName(s.store) }));
  if (s.periodEnd) lines.push(t(s.willRenew ? "plus:subscription.renewsOn" : "plus:subscription.endsOn", { date: date(s.periodEnd) }));
  lines.push(t(s.store === "play" ? "plus:subscription.cancelPlay" : "plus:subscription.cancelAppStore"));
  return { plan, lines };
}

// ---------------------------------------------------------------- Words that must never appear

/** Plus and paywall words may never say these: “forever”, a trial, a health claim, or pressure. Tests check every line. */
export const PLUS_BANNED_WORDS: readonly RegExp[] = [
  /forever/i, /\btrial\b/i, /\bfree for (?:\d+|a|one|seven) (?:days?|weeks?|months?)\b/i,
  /boost/i, /improv/i, /enhanc/i, /\bburn/i, /\bheal/i, /\bcure/i, /\btreat/i, /\bprevent/i, /detox/i, /immun/i,
  /clinical/i, /proven/i, /guarantee/i, /transform/i, /lose weight/i, /fat loss/i, /\bhealthier\b/i, /\bresults\b/i,
  /hurry/i, /limited/i, /\bends? (?:soon|today|tonight)\b/i, /today only/i, /last chance/i, /don[’']t miss/i, /\bonly \d+ left\b/i, /\bnow or never\b/i,
];

/**
 * Words the coach must never say, and its limit and instructions must never contain: Plus, a price, a subscription or
 * an upgrade. replyBreaks (coach.ts) holds a model reply to this too.
 */
export const COACH_NEVER_SELLS: readonly RegExp[] = [
  /\b4 ?core ?plus\b/i, /\bplus (?:member|members|plan|plans|tier|subscription|version|account)\b/i, /\bupgrad/i, /\bsubscri/i,
  /\bpremium (?:plan|tier|version|account|member|subscription|features?)\b/i,
  /£\s?\d/, /\$\s?\d/, /€\s?\d/, /\b(?:paid|pay) (?:plan|tier|version|option)s?\b/i, /\bfree (?:plan|tier|version)\b/i,
  /\b(?:more|extra) (?:ai )?(?:uses|messages|questions) (?:a|per|each) day\b/i, /\b(?:higher|bigger|larger) (?:daily )?(?:limit|cap)\b/i,
];

/** Whether a line sells Plus in a place it must not (the coach, its limit). */
export const sellsPlus = (text: string): boolean => COACH_NEVER_SELLS.some((p) => p.test(text));

/** The Free for everyone list's IDs, which no Plus feature key may ever share (a test checks both ways). */
export const FREE_FOR_EVERYONE: readonly string[] = FREE_FOREVER_IDS;
