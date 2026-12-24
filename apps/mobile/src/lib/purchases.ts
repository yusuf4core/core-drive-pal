// In-app purchases: 4Core Plus through RevenueCat. This is the only file that may import react-native-purchases
// (tests/purchases-gate.test.ts checks).
//
// - Off while FEATURES.plus is false: then this behaves exactly as before Plus (Restore finds nothing, nothing else
//   runs, the SDK is never loaded).
// - Off without the public SDK key for this platform (EXPO_PUBLIC_REVENUECAT_IOS_KEY / _ANDROID_KEY, through
//   app.config.ts extra). iOS has no key until the Apple account exists, so iOS reads as unavailable.
// - Off for under 18s: the SDK is never set up, no products are fetched and nobody is logged in to the store.
// - A build without the native module (the installed development build) reads as unavailable and never crashes.
// - RevenueCat's app user id is the Supabase user id, so the revenuecat webhook can find the member. Logged in after
//   sign-in, logged out on sign-out.
// - EXPO_PUBLIC_FAKE_PLUS (development only): "1", "expired", "billing-issue", "unavailable" or "offline" puts a pretend
//   store behind all of this for the simulator and tests. No real purchase is possible with it. "1" and "expired" answer
//   “no Plus” until something is bought; "offline" cannot be asked.
//
// Rules and words are packages/core/src/plus.ts.
import { afterStoreLogin, mayUseStore, PLUS_CATALOGUE, storeLoginStep, type StoreLogin, PLUS_ENTITLEMENT_ID, plusPeriodOf, type PlusPeriod, type Store, type StorePrice } from "@4core/core/plus";
import Constants from "expo-constants";
import { NativeModules, Platform } from "react-native";
import { FEATURES } from "./features";
import { services } from "./env";

export type RestoreResult = "restored" | "nothing";

/** What the phone knows about the member's Plus from the store. */
export type StorePlus = {
  active: boolean;
  period: PlusPeriod | null;
  periodEnd: string | null;
  willRenew: boolean;
  billingIssue: boolean;
  store: Store;
};

export type PlusOffer = { prices: { monthly: StorePrice | null; annual: StorePrice | null }; has: { monthly: boolean; annual: boolean } };
export type OfferResult = { ok: true; offer: PlusOffer } | { ok: false; reason: "offline" | "unavailable" };
export type PurchaseOutcome = "done" | "cancelled" | "pending" | "failed" | "offline" | "unavailable";

/** This phone's store. */
export const thisStore: Store = Platform.OS === "ios" ? "app_store" : "play";

type Extra = { revenuecat?: { iosKey?: string; androidKey?: string } };
const keys = ((Constants.expoConfig?.extra ?? {}) as Extra).revenuecat ?? {};
const apiKey = (Platform.OS === "ios" ? keys.iosKey : keys.androidKey) ?? "";
const fake = services.fakePlus;
/** Whether the pretend store is on (development only): nothing real is bought or recorded. */
export const fakeStore = Boolean(fake);

// ---------------------------------------------------------------- The SDK, loaded only when it may be used

type Sdk = typeof import("react-native-purchases").default;
let sdk: Sdk | null = null;
/** Configured once per launch; `member` is who the store is logged in as (storeLoginStep in core). */
let login: StoreLogin = { configured: false, member: null };

/** The SDK, or null when Plus is off, there is no key, or the native module is missing from this build. */
function loadSdk(): Sdk | null {
  if (!FEATURES.plus || fake || !apiKey) return null;
  if (sdk) return sdk;
  // Checked before require: the JS package falls back to a browser mode when the native module is missing.
  if (!NativeModules["RNPurchases"]) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    sdk = (require("react-native-purchases") as { default: Sdk }).default;
  } catch {
    sdk = null;
  }
  return sdk;
}

/** Whether Plus can be bought on this phone at all (flag, key, native module or the fake). Says nothing about age. */
export function purchasesAvailable(): boolean {
  if (!FEATURES.plus) return false;
  if (fake) return fake !== "unavailable";
  return loadSdk() !== null;
}

/**
 * Sets up the store for a signed-in member and logs in with their Supabase user id. Does nothing at all for an under
 * 18 (or an unknown age), with Plus off, or without the SDK. Safe to call again: it only acts when the member changes.
 */
export async function startPurchases(userId: string, age: number): Promise<void> {
  if (!mayUseStore(age)) {
    await stopPurchases();
    return;
  }
  const s = loadSdk();
  if (!s) return;
  const step = storeLoginStep(login, userId, true);
  try {
    // configure() once per launch; a later member (after a sign-out) is switched to with logIn, never a second configure.
    if (step === "configure") s.configure({ apiKey, appUserID: userId });
    else if (step === "logIn") await s.logIn(userId);
    login = afterStoreLogin(login, step, userId);
  } catch {
    login = { ...login, member: null };
  }
}

/** On sign-out: the store forgets the member on this phone. */
export async function stopPurchases(): Promise<void> {
  if (!sdk || storeLoginStep(login, null, false) === "none") return;
  try {
    await sdk.logOut();
  } catch {
    // Already anonymous: nothing to forget.
  }
  login = afterStoreLogin(login, "logOut", null);
}

// ---------------------------------------------------------------- Reading and buying

const fakeState = { active: fake === "billing-issue", bought: null as PlusPeriod | null };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const FAKE_PRICES: PlusOffer["prices"] = { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } };

function fromEntitlement(info: import("react-native-purchases").CustomerInfo | null): StorePlus | null {
  const ent = info?.entitlements.active[PLUS_ENTITLEMENT_ID];
  if (!ent) return null;
  return {
    active: ent.isActive,
    period: plusPeriodOf(ent.productIdentifier),
    periodEnd: ent.expirationDate,
    willRenew: ent.willRenew,
    billingIssue: Boolean(ent.billingIssueDetectedAt),
    store: ent.store === "APP_STORE" ? "app_store" : "play",
  };
}

/**
 * What the store said about the member's Plus. `answered`: it was asked and replied, with their Plus or with none
 * (`plus: null`, a free or former member). `unreachable`: it could not be asked (Plus off, no key or native module in
 * this build, not logged in yet, offline or an error). Offers wait for an answer (plusKnown in core); an unreachable store
 * offers nothing, as nothing could be bought.
 */
export type StoreAnswer = { reply: "answered"; plus: StorePlus | null } | { reply: "unreachable" };
const answered = (plus: StorePlus | null): StoreAnswer => ({ reply: "answered", plus });
const UNREACHABLE: StoreAnswer = { reply: "unreachable" };

/** The member's Plus as the store sees it (see StoreAnswer). */
export async function storePlus(): Promise<StoreAnswer> {
  if (!FEATURES.plus) return UNREACHABLE;
  if (fake) {
    if (fake === "unavailable" || fake === "offline") return UNREACHABLE;
    if (fake === "billing-issue") return answered({ active: true, period: "monthly", periodEnd: new Date(Date.now() + 5 * 864e5).toISOString(), willRenew: true, billingIssue: true, store: thisStore });
    if (fakeState.bought) return answered({ active: true, period: fakeState.bought, periodEnd: new Date(Date.now() + (fakeState.bought === "annual" ? 365 : 30) * 864e5).toISOString(), willRenew: true, billingIssue: false, store: thisStore });
    return answered(null);
  }
  const s = loadSdk();
  if (!s || login.member === null) return UNREACHABLE;
  try {
    return answered(fromEntitlement(await s.getCustomerInfo()));
  } catch {
    return UNREACHABLE;
  }
}

const isOffline = (e: unknown) => {
  const code = (e as { code?: string } | null)?.code;
  return code === "10" || code === "35";
};

/** Both plans with the store's own prices. */
export async function plusOffer(): Promise<OfferResult> {
  if (!FEATURES.plus) return { ok: false, reason: "unavailable" };
  if (fake) {
    await wait(400);
    return fake === "unavailable" ? { ok: false, reason: "unavailable" } : { ok: true, offer: { prices: FAKE_PRICES, has: { monthly: true, annual: true } } };
  }
  const s = loadSdk();
  if (!s || login.member === null) return { ok: false, reason: "unavailable" };
  try {
    const offerings = await s.getOfferings();
    const o = offerings.all[PLUS_CATALOGUE.offering] ?? offerings.current;
    if (!o || (!o.monthly && !o.annual)) return { ok: false, reason: "unavailable" };
    const price = (p: typeof o.monthly): StorePrice | null => (p ? { priceString: p.product.priceString, price: p.product.price, currencyCode: p.product.currencyCode } : null);
    return { ok: true, offer: { prices: { monthly: price(o.monthly), annual: price(o.annual) }, has: { monthly: Boolean(o.monthly), annual: Boolean(o.annual) } } };
  } catch (e) {
    return { ok: false, reason: isOffline(e) ? "offline" : "unavailable" };
  }
}

/** Buys a plan through the store's own sheet. The member confirms there; nothing is bought without it. */
export async function buyPlus(period: PlusPeriod): Promise<PurchaseOutcome> {
  if (!FEATURES.plus) return "unavailable";
  if (fake) {
    await wait(600);
    if (fake === "unavailable") return "unavailable";
    fakeState.bought = period;
    fakeState.active = true;
    return "done";
  }
  const s = loadSdk();
  if (!s || login.member === null) return "unavailable";
  try {
    const offerings = await s.getOfferings();
    const o = offerings.all[PLUS_CATALOGUE.offering] ?? offerings.current;
    const pkg = period === "monthly" ? o?.monthly : o?.annual;
    if (!pkg) return "unavailable";
    const result = await s.purchasePackage(pkg);
    return fromEntitlement(result.customerInfo)?.active ? "done" : "pending";
  } catch (e) {
    const err = e as { userCancelled?: boolean; code?: string } | null;
    if (err?.userCancelled || err?.code === "1") return "cancelled";
    if (err?.code === "20") return "pending";
    return isOffline(e) ? "offline" : "failed";
  }
}

/** Restore purchases (Apple requires the button). With Plus off it finds nothing, as before. */
export async function restorePurchases(): Promise<RestoreResult> {
  if (!FEATURES.plus) return "nothing";
  if (fake) {
    await wait(400);
    return fake === "billing-issue" || fakeState.bought ? "restored" : "nothing";
  }
  const s = loadSdk();
  if (!s || login.member === null) return "nothing";
  const info = await s.restorePurchases();
  return fromEntitlement(info) ? "restored" : "nothing";
}
