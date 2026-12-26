// 4Core Plus: the tiers, what Plus gives, who may be offered it and where, the catalogue, and the paywall's words.
// Pure. Explicit .ts imports, so the revenuecat and coach edge functions can bundle it.
//
// The owner's rules (docs/plan-2027.md, “4Core Plus”), each held by packages/core/tests/plus.test.mjs:
// - £4.99 a month, £37.99 a year. No trial.
// - Under 18s are always free: no paywall, no prices, no Plus screens, no products fetched.
// - Nothing on the Free for everyone list (free-forever.ts) is ever gated.
// - Where and when Plus is offered is plus-offers.ts (the owner's rules of 24 December 2026, which replace “Plus only
//   from Profile and a tapped feature, never in the coach”): every entry point asks plusOfferDecision there. Never in
//   onboarding, while logging, in a live workout or GPS session, training together, a push or an email.
// - The paywall states the price, that it renews until cancelled, and how to cancel. Never “forever”, no health claims,
//   nothing that pressures.
//
// Later stages read PLUS_GIVES and PLUS_FEATURES: streak freezes (M2), longer history, advanced metrics and session
// insights (M3), meal ideas (M4) and cosmetic packs (M5). Each turns its benefit's `built` on in PLUS_BENEFITS when it
// ships, so the paywall never lists something a member cannot use yet.
import { locale, t } from "./i18n.ts";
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
export const PLUS_FEATURES = ["aiUses", "streakFreezes", "cosmetics", "advancedMetrics", "sessionInsights", "longerHistory", "mealIdeas", "exerciseInsights"] as const;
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
 * Stage 1's check, kept for its tests: adults only, from Profile or a tapped Plus feature, never while busy. The app's
 * entry points now ask plusOfferDecision (plus-offers.ts), which adds the coach limit card, the recap and Wrapped
 * mention and the streak line under the owner's 24 December 2026 rules. `available` is false while the flag is off.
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

/**
 * The store's login on one phone. RevenueCat is configured once per app launch; after that a new member is switched to
 * with logIn, and a member who signs out (or may not use the store) is logged out, so one member's Plus never shows
 * for the next. `member` is who the store is logged in as now.
 */
export type StoreLogin = { configured: boolean; member: string | null };
export type StoreLoginStep = "configure" | "logIn" | "logOut" | "none";

export function storeLoginStep(s: StoreLogin, userId: string | null, mayUse: boolean): StoreLoginStep {
  if (userId === null || !mayUse) return s.member === null ? "none" : "logOut";
  if (s.member === userId) return "none";
  return s.configured ? "logIn" : "configure";
}

/** The login after a step has worked. */
export function afterStoreLogin(s: StoreLogin, step: StoreLoginStep, userId: string | null): StoreLogin {
  if (step === "configure") return { configured: true, member: userId };
  if (step === "logIn") return { ...s, member: userId };
  if (step === "logOut") return { ...s, member: null };
  return s;
}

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

/** Where a member asks for a refund: the store makes refunds, never 4Core. */
export function refundUrl(store: Store): string {
  return store === "play" ? "https://support.google.com/googleplay/answer/2479637" : "https://reportaproblem.apple.com";
}

// ---------------------------------------------------------------- Prices and the yearly saving

/** What the store says about a product, when it has answered. priceString is already in the member's currency. */
export type StorePrice = { priceString?: string | null; price?: number | null; currencyCode?: string | null };

/**
 * The price to show: the store's own string, in the member's currency, or null while the store has not answered (or
 * has no such plan). Never a figure written here: a member paying in euros must never see pounds. `period` is kept so
 * callers read the same at every use.
 */
export function plusPrice(_period: PlusPeriod, store?: StorePrice | null): string | null {
  const s = store?.priceString?.trim();
  return s ? s : null;
}

/**
 * The order the paywall shows the plans in, and its key information lists them in: yearly first (the owner,
 * 26 December 2026). PLUS_PERIODS keeps the catalogue's own order.
 */
export const PAYWALL_PLAN_ORDER: readonly PlusPeriod[] = ["annual", "monthly"];

/** The plans the store offers right now, in the paywall's order: a plan without a store price is not offered. */
export function offeredPlans(prices: { monthly?: StorePrice | null; annual?: StorePrice | null }): PlusPeriod[] {
  return PAYWALL_PLAN_ORDER.filter((p) => plusPrice(p, prices[p]) !== null);
}

/**
 * The plan chosen when the paywall opens: yearly, once the store has given its price (the owner, 26 December 2026).
 * Monthly is one tap away. Nothing is chosen while prices load, or when the store offers only monthly: the member
 * picks it themselves, as before.
 */
export function defaultPlan(prices: { monthly?: StorePrice | null; annual?: StorePrice | null }): PlusPeriod | null {
  return plusPrice("annual", prices.annual) !== null ? "annual" : null;
}

/**
 * The plan that is chosen: the member's own pick, if they made one and the store still offers it, otherwise
 * defaultPlan. One rule, so the screen and its preview cannot differ.
 */
export function chosenPlan(picked: PlusPeriod | null, prices: { monthly?: StorePrice | null; annual?: StorePrice | null }): PlusPeriod | null {
  if (picked !== null && plusPrice(picked, prices[picked]) !== null) return picked;
  return defaultPlan(prices);
}

/**
 * How much less the yearly plan costs than 12 months, as a whole percent rounded down, so it never says more than is
 * true. Worked out only from the store's own two prices, in the same currency, at run time: with either missing, or
 * in different currencies, there is no saving to claim and it is null. Null too if it saves nothing.
 */
export function yearlySavingPercent(monthly?: StorePrice | null, annual?: StorePrice | null): number | null {
  if (monthly?.price == null || annual?.price == null || !monthly.currencyCode || monthly.currencyCode !== annual.currencyCode) return null;
  const m = monthly.price;
  const a = annual.price;
  if (!(m > 0) || !(a > 0)) return null;
  const percent = Math.floor((1 - a / (m * 12)) * 100);
  return percent > 0 ? percent : null;
}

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

/**
 * How much less a year costs on the yearly plan than 12 monthly payments, exactly (never rounded), in minor units, and
 * the same as a whole percent rounded DOWN. Null if either price is missing, the currencies differ, or it saves nothing.
 * £4.99 × 12 = £59.88; £59.88 − £37.99 = £21.89 (36%). Worked in whole pence, so no floating point drift.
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
export function formatMoney(m: Money, localeTag: string = locale()): string | null {
  const digits = currencyDigits(m.currency);
  if (digits === null) return null;
  try {
    return new Intl.NumberFormat(localeTag, { style: "currency", currency: m.currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(m.minor / 10 ** digits);
  } catch {
    return null;
  }
}

/** The yearly plan's saving line, from the store's own two prices only: “Save £21.89 a year compared with monthly”. */
export function yearlySavingLine(prices: { monthly?: StorePrice | null; annual?: StorePrice | null }, localeTag?: string): string | null {
  const s = yearlySaving(storeMoney(prices.monthly), storeMoney(prices.annual));
  if (!s) return null;
  const amount = formatMoney(s, localeTag);
  return amount ? t("plus:paywall.savingAmount", { amount }) : null;
}

/**
 * The yearly plan's price per month, for the key information (the law asks for the monthly equivalent of a plan that is
 * not monthly). Worked out only from the store's own yearly price and currency: null until the store answers. Rounded
 * UP to the currency's smallest unit (to the penny for pounds), so it is never less than the real cost: £37.99 a year
 * is £3.17 a month (37.99 / 12 = 3.1658...). Shown smaller than, and after, the billed amount.
 */
export function monthlyEquivalent(annual?: StorePrice | null): string | null {
  if (!(annual?.price != null && annual.price > 0 && annual.currencyCode)) return null;
  const amount = annual.price;
  const currency = annual.currencyCode;
  let format: Intl.NumberFormat;
  try {
    format = new Intl.NumberFormat(locale(), { style: "currency", currency });
  } catch {
    return null;
  }
  const unit = 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2);
  // The small allowance stops a price like 36.00 (exactly 3.00 a month) rounding up through floating point error.
  const perMonth = Math.ceil((amount * unit) / 12 - 1e-6) / unit;
  return format.format(perMonth);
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
  // Exercise progress insights (the owner, 26 December 2026): the trend, record history and volume for each exercise, on the
  // exercise sheet (item EX6). Not built: nothing offers or previews it until it is.
  { id: "exerciseInsights", built: false },
];

/** The Plus features a member can use today: only these may be listed or sold. */
export const builtPlusFeatures = (): PlusFeature[] => PLUS_BENEFITS.filter((b) => b.built).map((b) => b.id);

export function plusBenefits(opts: { includeUnbuilt?: boolean } = {}): Array<{ id: PlusFeature; title: string; body: string }> {
  return PLUS_BENEFITS.filter((b) => b.built || opts.includeUnbuilt).map((b) => ({
    id: b.id,
    title: t(`plus:benefits.${b.id}.title`, BENEFIT_PARAMS),
    body: t(`plus:benefits.${b.id}.body`, BENEFIT_PARAMS),
  }));
}

/** The store's name, as members know it. */
export const storeName = (store: Store): string => t(store === "play" ? "plus:store.play" : "plus:store.appStore");

/** One plan's lines on the paywall: its name, the billed price, the yearly plan's monthly equivalent (shown smaller,
 * after the billed price) and the yearly saving. Null when the store has no price for it: that plan is not offered. */
export function planLines(period: PlusPeriod, prices: { monthly?: StorePrice | null; annual?: StorePrice | null }) {
  const price = plusPrice(period, prices[period]);
  if (price === null) return null;
  // The exact saving from the store's own two prices (yearlySavingLine): none if not positive or the currencies differ.
  const saving = period === "annual" ? yearlySavingLine(prices) : null;
  const equivalent = period === "annual" ? monthlyEquivalent(prices.annual) : null;
  const name = t(period === "monthly" ? "plus:paywall.monthly" : "plus:paywall.annual");
  const billed = t(period === "monthly" ? "plus:paywall.perMonth" : "plus:paywall.perYear", { price });
  const perMonth = equivalent ? t("plus:paywall.equivalent", { price: equivalent }) : null;
  return {
    name,
    price: billed,
    perMonth,
    saving,
    button: t(period === "monthly" ? "plus:paywall.subscribeMonthly" : "plus:paywall.subscribeAnnual", { price }),
    spoken: spokenPlan([name, billed, perMonth, saving]),
  };
}

/**
 * A plan's lines as one sentence for a screen reader: “Yearly, £37.99 a year, that’s £3.17 a month, save £21.89 a year
 * compared with monthly.” Each line after the first loses its own full stop and starts in lower case, so nothing reads
 * as “a month., Save”.
 */
function spokenPlan(parts: ReadonlyArray<string | null>): string {
  const lines = parts.filter((p): p is string => Boolean(p)).map((p) => p.trim().replace(/\.$/, ""));
  const joined = lines.map((p, i) => (i === 0 ? p : p.charAt(0).toLocaleLowerCase(locale()) + p.slice(1))).join(", ");
  return `${joined}.`;
}

/** A plan's name, for its card while the store's price is on its way. */
export const planName = (period: PlusPeriod): string => t(period === "monthly" ? "plus:paywall.monthly" : "plus:paywall.annual");

/** Every word on the paywall except the plans, for this store. `feature`: the Plus feature the member tapped, if any. */
/**
 * The paywall's first line, true for the list under it: with one benefit, a line for that benefit (stage 1: the AI
 * uses); with more, a line that points at the list rather than naming one of them.
 */
export function paywallIntro(benefits: readonly PlusFeature[]): string {
  if (benefits.length === 1 && benefits[0] === "aiUses") return t("plus:paywall.intro");
  return t("plus:paywall.introMany");
}

export function paywallCopy(_store: Store, feature?: PlusFeature | null, _opts: { includeUnbuilt?: boolean } = {}) {
  return {
    title: t("plus:paywall.title"),
    fromFeature: feature ? t(`plus:paywall.fromFeature.${feature}`, BENEFIT_PARAMS) : null,
    // The paywall lists every row of the free versus Plus list (plus-offers.ts), so the intro points at the list.
    intro: t("plus:paywall.introMany"),
    includes: t("plus:paywall.includes"),
    choose: t("plus:paywall.choose"),
    chooseFirst: t("plus:paywall.chooseFirst"),
    subscribe: t("plus:paywall.subscribe"),
    restore: t("plus:paywall.restore"),
    restoreHint: t("plus:subscription.restoreHint"),
    terms: t("plus:paywall.terms"),
    privacy: t("plus:paywall.privacy"),
    doneNext: t("plus:state.doneNext"),
  };
}

/** `notSaved`: 4Core could not keep its record of what was shown, so the store's sheet never opened and nothing was bought. */
export type PaywallState = "loading" | "ready" | "offline" | "unavailable" | "subscribed" | "cancelled" | "failed" | "notSaved" | "pending" | "done";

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
    case "notSaved": return t("plus:state.notSaved");
    case "pending": return t("plus:state.pending", { store: s });
    case "done": return t("plus:state.done", BENEFIT_PARAMS);
    default: return null;
  }
}

/**
 * The key information the UK subscription rules ask for (Consumer Subscription Contracts Regulations 2026, from
 * 1 January 2027; docs/legal-review.md, 4Core Plus): together, set apart, directly above the buy button, readable with
 * no link. Three short groups, one idea a line. Prices are only the store's own: null until the store answers, and a
 * plan the store does not offer is left out. The billed amount leads and the yearly plan's monthly equivalent follows it,
 * smaller (Google and Apple both require the billed amount to lead).
 */
export function keyInformation(store: Store, prices: { monthly?: StorePrice | null; annual?: StorePrice | null }) {
  const offered = offeredPlans(prices);
  if (!offered.length) return null;
  const monthly = plusPrice("monthly", prices.monthly);
  const annual = plusPrice("annual", prices.annual);
  const equivalent = monthlyEquivalent(prices.annual);
  const play = store === "play";
  const plans = offered.map((period) =>
    period === "monthly"
      ? { period, billed: t("plus:key.monthly", { price: monthly }), perMonth: null as string | null }
      : { period, billed: t("plus:key.annual", { price: annual }), perMonth: equivalent ? t("plus:paywall.equivalent", { price: equivalent }) : null },
  );
  const minimum = monthly && annual
    ? t("plus:key.minimum", { monthly, annual })
    : t("plus:key.minimumOne", { price: monthly ?? annual, plan: planName(offered[0]!).toLowerCase() });
  return {
    title: t("plus:key.title"),
    paying: {
      lead: t("plus:key.paying"),
      renews: t("plus:key.renews"),
      // When the first payment is taken: true on both stores (the store charges when the member confirms).
      firstPayment: t(offered.length === 2 ? "plus:key.firstPayment" : offered[0] === "monthly" ? "plus:key.firstPaymentMonthly" : "plus:key.firstPaymentAnnual"),
      plans,
      minimum,
    },
    cancelling: { lead: t("plus:key.cancelling"), cancel: t(play ? "plus:key.cancelPlay" : "plus:key.cancelAppStore") },
    reminders: {
      lead: t("plus:key.remindersAndRefunds"),
      lines: [
        ...offered.map((period) => t(period === "monthly" ? "plus:key.remindersMonthly" : "plus:key.remindersAnnual")),
        t("plus:key.coolingOff", { company: t(play ? "plus:store.google" : "plus:store.apple"), where: t(play ? "plus:key.refundWherePlay" : "plus:key.refundWhereAppStore") }),
        t("plus:key.priceChange"),
      ],
    },
  };
}

/**
 * When the store offers one plan and not the other, a calm line saying so (the other card is left out). Null when
 * both, or neither, are offered.
 */
export function missingPlanLine(prices: { monthly?: StorePrice | null; annual?: StorePrice | null }): string | null {
  const offered = offeredPlans(prices);
  if (offered.length !== 1) return null;
  return t(offered[0] === "annual" ? "plus:paywall.monthlyMissing" : "plus:paywall.annualMissing");
}

/** Every line of the key information, in reading order (for the tests and the copy record). */
export function keyInformationLines(k: NonNullable<ReturnType<typeof keyInformation>>): string[] {
  return [
    k.title,
    k.paying.lead, k.paying.renews, k.paying.firstPayment, ...k.paying.plans.flatMap((x) => [x.billed, x.perMonth].filter((l): l is string => Boolean(l))), k.paying.minimum,
    k.cancelling.lead, k.cancelling.cancel,
    k.reminders.lead, ...k.reminders.lines,
  ];
}

/**
 * The version of the paywall's words, kept with every purchase record (plus_purchase_records) so 4Core can show what a
 * member was told. Bump it whenever a paywall, key information or plan line changes: plus.test.mjs holds a fingerprint
 * of those words and fails until both are updated together.
 */
export const PAYWALL_COPY_VERSION = "2026-12-26.2";

// ---------------------------------------------------------------- Profile > Subscription

/** What the phone knows about the member's Plus, from the store (RevenueCat) or the server. */
export type PlusStanding =
  | { kind: "youth" }
  | { kind: "unavailable" }
  | { kind: "free" }
  /** An adult whose Plus has run out: `endedOn` from the entitlement row (endedOn below), never guessed. */
  | { kind: "ended"; endedOn: string }
  | { kind: "plus"; period: PlusPeriod | null; periodEnd: string | null; willRenew: boolean; billingIssue: boolean; store: Store; price?: string | null };

export type SubscriptionLines = {
  plan: string;
  lines: string[];
  /** The Manage or cancel row's label, or null when there is nothing to manage. */
  manage: string | null;
  /** Plus bought on the other store: where to cancel it. */
  otherStore: string | null;
  /** Who makes refunds, and the label of the row that opens their page. */
  refund: { line: string; link: string } | null;
};

/**
 * The Subscription screen's lines for a standing. `date` formats a period end for reading; `here` is this phone's
 * store. Under 18s: no Plus words, no prices and nothing to manage.
 */
/**
 * When a member's Plus ended, from their entitlement row, or null when it has not ended or the row cannot say. An
 * inactive row whose paid-for time is already past ended then; an inactive row still inside its paid-for time (a
 * refund, a transfer away) ended when the row was last written. Nothing else is used.
 */
export function plusEndedOn(row: { active: boolean; periodEnd: string | null; updatedAt: string | null } | null, now: number): string | null {
  if (!row) return null;
  const end = row.periodEnd ? Date.parse(row.periodEnd) : NaN;
  const runOut = Number.isFinite(end) && end <= now;
  if (row.active && !runOut) return null;
  if (runOut) return row.periodEnd;
  return row.updatedAt && Number.isFinite(Date.parse(row.updatedAt)) ? row.updatedAt : null;
}

export function subscriptionLines(s: PlusStanding, date: (iso: string) => string, here: Store = "play"): SubscriptionLines {
  const none = { manage: null, otherStore: null, refund: null };
  if (s.kind === "youth") return { plan: t("plus:subscription.free"), lines: [t("plus:subscription.youth")], ...none };
  if (s.kind === "unavailable") return { plan: t("plus:subscription.free"), lines: [t("plus:subscription.freeToUse"), t("plus:state.unavailable")], ...none };
  if (s.kind === "free") return { plan: t("plus:subscription.free"), lines: [t("plus:subscription.whatPlusIs", BENEFIT_PARAMS)], ...none };
  if (s.kind === "ended") return { plan: t("plus:subscription.free"), lines: [t("plus:subscription.ended", { date: date(s.endedOn) }), t("plus:subscription.whatPlusIs", BENEFIT_PARAMS)], ...none };
  const plan = s.period ? t(s.period === "monthly" ? "plus:subscription.plusMonthly" : "plus:subscription.plusAnnual") : t("plus:subscription.plus");
  const lines: string[] = [];
  const when = s.periodEnd ? date(s.periodEnd) : null;
  if (s.billingIssue) {
    // The store is retrying: say what is true, not that it renews.
    lines.push(when ? t("plus:subscription.billingIssueUntil", { store: storeName(s.store), date: when }) : t("plus:subscription.billingIssue", { store: storeName(s.store) }));
    // What happens if nothing is done.
    lines.push(t("plus:subscription.billingThen"));
  } else if (when) {
    if (s.willRenew) {
      lines.push(s.price ? t("plus:subscription.renewsOnFor", { date: when, price: s.price }) : t("plus:subscription.renewsOn", { date: when }));
      lines.push(t("plus:subscription.whatCancellingDoes", { date: when }));
    } else {
      lines.push(t("plus:subscription.endsOn", { date: when }));
      lines.push(t("plus:subscription.endsThen"));
    }
  }
  const play = s.store === "play";
  return {
    plan,
    lines,
    manage: t("plus:subscription.manage"),
    // Already cancelled on the other store: where it is managed, never “cancel it” again.
    otherStore: s.store !== here ? t(play ? (s.willRenew ? "plus:subscription.otherStorePlay" : "plus:subscription.otherStorePlayEnding") : s.willRenew ? "plus:subscription.otherStoreAppStore" : "plus:subscription.otherStoreAppStoreEnding") : null,
    refund: { line: t(play ? "plus:subscription.refundsGoogle" : "plus:subscription.refundsApple"), link: t("plus:subscription.askRefund") },
  };
}

/**
 * The done screen's summary: the plan, its price and the next charge date, from the same standing Profile >
 * Subscription shows. Null until the standing says Plus, or without a date.
 */
export function doneSummary(s: PlusStanding | null, date: (iso: string) => string): string | null {
  if (!s || s.kind !== "plus" || !s.periodEnd || !s.willRenew) return null;
  const plan = s.period ? t(s.period === "monthly" ? "plus:subscription.plusMonthly" : "plus:subscription.plusAnnual") : t("plus:subscription.plus");
  const when = date(s.periodEnd);
  return s.price ? t("plus:state.doneSummaryFor", { plan, price: s.price, date: when }) : t("plus:state.doneSummary", { plan, date: when });
}

// ---------------------------------------------------------------- Promises the paywall makes

/**
 * What the paywall and Subscription promise that needs something outside the app to exist first. `backed` turns true
 * only once that thing is built and live. FEATURES.plus may not go on while any is false (apps/mobile/tests/
 * plus-promises.test.ts fails otherwise). Turning one true without the thing existing breaks the UK subscription rules
 * (docs/legal-review.md, Part B).
 */
export const PLUS_PROMISES = [
  // Renewal reminder emails: monthly once every 6 months, yearly 30 and 7 days before each renewal.
  { id: "reminderEmails", backed: false },
  // A 4Core email at least 30 days before any price change, with the right to cancel first.
  { id: "priceChangeNotice", backed: false },
  // The 4Core Plus section of the terms, live at app.4corefuel.com/terms (the paywall's terms link).
  { id: "plusTerms", backed: false },
  // The purchase confirmation email with the full information, on a durable medium.
  { id: "confirmationEmail", backed: false },
  // The cooling-off email on the day of each yearly renewal.
  { id: "coolingOffEmail", backed: false },
  // The end-of-contract email within 24 hours of a cancellation.
  { id: "endOfContractEmail", backed: false },
  // The How to cancel 4Core Plus page on app.4corefuel.com.
  { id: "howToCancelPage", backed: false },
] as const satisfies ReadonlyArray<{ id: string; backed: boolean }>;

/** The promises not yet backed. Plus may be switched on only when this is empty. */
export const unbackedPlusPromises = (): string[] => PLUS_PROMISES.filter((p) => !(p.backed as boolean)).map((p) => p.id);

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
