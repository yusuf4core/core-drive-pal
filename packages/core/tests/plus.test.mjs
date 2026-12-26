import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import {
  aiDailyCapFor, COACH_NEVER_SELLS, FREE_AI_USES_A_DAY, FREE_FOR_EVERYONE, FREE_HISTORY_DAYS_PROPOSAL, hasPlusFeature, isAdultOn, manageUrl,
  mayUseStore, paywallCopy, paywallStateLine, planLines, PLUS_AI_USES_A_DAY, PLUS_BANNED_WORDS, PLUS_BENEFITS, PLUS_CATALOGUE, PLUS_FEATURES,
  PLUS_GIVES, PLUS_HISTORY_VIEWS_DAYS, PLUS_NOT_BUSY, PLUS_PRODUCT_IDS, PLUS_STREAK_FREEZES_A_MONTH, plusAccess, plusBenefits, plusMayBeOffered,
  plusNeverOn, plusPeriodOf, plusPrice, sellsPlus, subscriptionLines, yearlySavingPercent, keyInformation, keyInformationLines, monthlyEquivalent, PAYWALL_COPY_VERSION, refundUrl, offeredPlans, defaultPlan, chosenPlan, PAYWALL_PLAN_ORDER, builtPlusFeatures, storeLoginStep, afterStoreLogin, missingPlanLine, plusEndedOn, doneSummary, paywallIntro, PLUS_PROMISES, unbackedPlusPromises,
} from "../src/plus.ts";
import { FREE_FOREVER_IDS, freeForever } from "../src/free-forever.ts";
import { AI_DAILY_CAP, aiAllowance, capReachedText, replyBreaks, safeReplacement, usesLeft, usesLeftText } from "../src/coach.ts";
import { coachSystemPrompt } from "../src/coach-prompt.ts";

const NOW = Date.parse("2027-01-10T12:00:00Z");
const adultDob = "1990-05-01";
const youthDob = "2010-01-01";
const future = "2027-02-10T12:00:00Z";
const past = "2027-01-01T12:00:00Z";

describe("Plus: tiers", () => {
  it("gives Plus to an adult with an active entitlement whose period has not ended", () => {
    expect(plusAccess({ active: true, periodEnd: future, dateOfBirth: adultDob }, NOW).tier).toBe("plus");
    expect(plusAccess({ active: true, periodEnd: null, dateOfBirth: adultDob }, NOW).tier).toBe("plus");
  });

  it("is free without a row, when inactive, or once the period has ended", () => {
    expect(plusAccess(null, NOW).tier).toBe("free");
    expect(plusAccess({ active: false, periodEnd: future, dateOfBirth: adultDob }, NOW).tier).toBe("free");
    expect(plusAccess({ active: true, periodEnd: past, dateOfBirth: adultDob }, NOW).tier).toBe("free");
  });

  it("keeps under 18s free whatever the entitlement says", () => {
    const a = plusAccess({ active: true, periodEnd: future, dateOfBirth: youthDob }, NOW);
    expect(a.tier).toBe("free");
    expect(a.adult).toBe(false);
    expect(a.gives.aiUsesADay).toBe(10);
  });

  it("treats an unknown date of birth as not an adult", () => {
    expect(plusAccess({ active: true, periodEnd: future, dateOfBirth: null }, NOW).tier).toBe("free");
    expect(isAdultOn("not a date", NOW)).toBe(false);
  });

  it("counts the 18th birthday on the UK date", () => {
    expect(isAdultOn("2009-01-10", NOW)).toBe(true);
    expect(isAdultOn("2009-01-11", NOW)).toBe(false);
    // 23:30 UTC on 9 January in winter is still 9 January in the UK.
    expect(isAdultOn("2009-01-10", Date.parse("2027-01-09T23:30:00Z"))).toBe(false);
    // 23:30 UTC on 9 July is already 10 July in the UK (summer time).
    expect(isAdultOn("2009-07-10", Date.parse("2027-07-09T23:30:00Z"))).toBe(true);
  });
});

describe("Plus: what it gives", () => {
  it("40 AI uses a day on Plus, 10 free, and the free figure is the coach's cap", () => {
    expect(FREE_AI_USES_A_DAY).toBe(10);
    expect(PLUS_AI_USES_A_DAY).toBe(40);
    expect(AI_DAILY_CAP).toBe(FREE_AI_USES_A_DAY);
    expect(aiDailyCapFor("free")).toBe(10);
    expect(aiDailyCapFor("plus")).toBe(40);
  });

  it("2 streak freezes a month, cosmetics and every Plus feature, only on Plus", () => {
    expect(PLUS_STREAK_FREEZES_A_MONTH).toBe(2);
    expect(PLUS_GIVES.plus.streakFreezesAMonth).toBe(2);
    expect(PLUS_GIVES.free.streakFreezesAMonth).toBe(0);
    expect(PLUS_GIVES.plus.cosmeticsIncluded).toBe(true);
    expect(PLUS_GIVES.free.cosmeticsIncluded).toBe(false);
    const plus = plusAccess({ active: true, periodEnd: future, dateOfBirth: adultDob }, NOW);
    const free = plusAccess(null, NOW);
    for (const f of ["advancedMetrics", "sessionInsights", "mealIdeas"]) {
      expect(PLUS_FEATURES).toContain(f);
      expect(hasPlusFeature(plus, f)).toBe(true);
      expect(hasPlusFeature(free, f)).toBe(false);
    }
  });

  it("history views: 90 days and a year on Plus; the free figure is only a proposal and changes nothing", () => {
    expect([...PLUS_HISTORY_VIEWS_DAYS]).toEqual([90, 365]);
    expect(FREE_HISTORY_DAYS_PROPOSAL).toBe(30);
    expect(PLUS_GIVES.free.longestHistoryView).toBeNull();
    // Nothing in the app or the server reads the proposal yet: the owner has not approved it.
    const readers = [];
    const walk = (dir) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.name === "node_modules" || e.name.startsWith(".")) continue;
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !p.endsWith("core/src/plus.ts") && readFileSync(p, "utf8").includes("FREE_HISTORY_DAYS_PROPOSAL")) readers.push(p);
      }
    };
    for (const d of ["../../apps/mobile/src", "../../packages/api/src", "../../supabase/functions", "./"]) walk(new URL(`../${d}`, import.meta.url).pathname.replace(/\/$/, ""));
    expect(readers.filter((p) => !p.includes("/tests/"))).toEqual([]);
  });
});

describe("Plus: nothing on the Free for everyone list is gated", () => {
  it("no Plus feature key is on the list, and the list is unchanged", () => {
    expect([...FREE_FOR_EVERYONE]).toEqual([...FREE_FOREVER_IDS]);
    const overlap = PLUS_FEATURES.filter((f) => FREE_FOREVER_IDS.includes(f));
    expect(overlap).toEqual([]);
  });

  it("no Plus benefit names anything on the list", () => {
    const listed = freeForever().items.map((i) => i.label.toLowerCase());
    const words = ["barcode", "logging", "plan", "logger", "friends", "groups", "leagues"];
    for (const b of plusBenefits({ includeUnbuilt: true })) {
      for (const w of words) expect({ benefit: b.title, word: w, hit: b.title.toLowerCase().includes(w) }).toEqual({ benefit: b.title, word: w, hit: false });
    }
    expect(listed.length).toBe(5);
  });
});

describe("Plus: who may be offered it, and where", () => {
  const ok = { available: true, age: 30, place: "profile", busy: PLUS_NOT_BUSY };
  it("adults only, from Profile or a tapped Plus feature", () => {
    expect(plusMayBeOffered(ok)).toBe(true);
    expect(plusMayBeOffered({ ...ok, place: "feature" })).toBe(true);
    expect(plusMayBeOffered({ ...ok, age: 17 })).toBe(false);
    expect(plusMayBeOffered({ ...ok, age: 16 })).toBe(false);
    expect(plusMayBeOffered({ ...ok, age: 0 })).toBe(false);
    expect(plusMayBeOffered({ ...ok, age: Number.NaN })).toBe(false);
    expect(plusMayBeOffered({ ...ok, place: "today" })).toBe(false);
    expect(plusMayBeOffered({ ...ok, place: "onboarding" })).toBe(false);
  });

  it("never while the flag is off", () => {
    expect(plusMayBeOffered({ ...ok, available: false })).toBe(false);
  });

  it("never in onboarding, the coach, logging, a workout or GPS session, or training together", () => {
    for (const k of ["onboarding", "coach", "logging", "workout", "together"]) {
      expect(plusMayBeOffered({ ...ok, place: "feature", busy: { ...PLUS_NOT_BUSY, [k]: true } })).toBe(false);
    }
    for (const r of ["(auth)", "onboarding", "coach", "together", "run", "log", "logger", "session", "workout", "timer"]) expect(plusNeverOn(r)).toBe(true);
    expect(plusNeverOn("settings")).toBe(false);
    expect(plusNeverOn("profile")).toBe(false);
  });

  it("under 18s never touch the store", () => {
    expect(mayUseStore(17)).toBe(false);
    expect(mayUseStore(0)).toBe(false);
    expect(mayUseStore(18)).toBe(true);
  });
});

describe("Plus: the catalogue", () => {
  it("has the plan's product IDs, prices and periods", () => {
    expect(PLUS_CATALOGUE.entitlement).toBe("4core_plus");
    expect(PLUS_CATALOGUE.offering).toBe("default");
    expect(PLUS_CATALOGUE.appStoreGroup).toBe("4Core Plus");
    expect(PLUS_CATALOGUE.playSubscription).toBe("plus");
    expect(PLUS_CATALOGUE.monthly).toEqual({ package: "$rc_monthly", playBasePlan: "monthly", playProduct: "plus:monthly", appStoreProduct: "plus_monthly", pence: 499, isoPeriod: "P1M" });
    expect(PLUS_CATALOGUE.annual).toEqual({ package: "$rc_annual", playBasePlan: "annual", playProduct: "plus:annual", appStoreProduct: "plus_annual", pence: 3799, isoPeriod: "P1Y" });
    expect([...PLUS_PRODUCT_IDS].sort()).toEqual(["plus:annual", "plus:monthly", "plus_annual", "plus_monthly"]);
    expect(plusPeriodOf("plus:annual")).toBe("annual");
    expect(plusPeriodOf("plus_monthly")).toBe("monthly");
    expect(plusPeriodOf("cosmetic_neon")).toBeNull();
  });

  it("links straight to where a member cancels", () => {
    expect(manageUrl("play")).toBe("https://play.google.com/store/account/subscriptions?sku=plus&package=com.fourcorenutrition.app");
    expect(manageUrl("app_store")).toBe("https://apps.apple.com/account/subscriptions");
  });
});

describe("Plus: the store's login on one phone", () => {
  it("configures once, then switches members with logIn, so one member's Plus never shows for the next", () => {
    let s = { configured: false, member: null };
    const go = (uid, mayUse = true) => {
      const step = storeLoginStep(s, uid, mayUse);
      s = afterStoreLogin(s, step, uid);
      return step;
    };
    expect(go("member-a")).toBe("configure");
    expect(go("member-a")).toBe("none");
    // Sign-out: the store forgets A.
    expect(go(null, false)).toBe("logOut");
    expect(s.member).toBeNull();
    // B signs in on the same phone: logIn as B, never a second configure (which would keep A's customer).
    expect(go("member-b")).toBe("logIn");
    expect(s).toEqual({ configured: true, member: "member-b" });
    // Straight from B to C without a sign-out: still logIn.
    expect(go("member-c")).toBe("logIn");
    // An under 18 (or unknown age): logged out, never logged in.
    expect(go("member-d", false)).toBe("logOut");
    expect(go("member-d", false)).toBe("none");
    expect(s.member).toBeNull();
  });
});

describe("Plus: prices and the yearly saving", () => {
  it("shows only the store's own price string: nothing until the store answers", () => {
    expect(plusPrice("monthly")).toBeNull();
    expect(plusPrice("annual", null)).toBeNull();
    expect(plusPrice("monthly", { priceString: "€5,49" })).toBe("€5,49");
    expect(plusPrice("monthly", { priceString: "  " })).toBeNull();
    // A plan the store has no price for is not offered.
    expect(offeredPlans({})).toEqual([]);
    expect(offeredPlans({ annual: { priceString: "£37.99" } })).toEqual(["annual"]);
    // Yearly first, as the paywall shows them (the owner, 26 December 2026).
    expect(offeredPlans({ monthly: { priceString: "£4.99" }, annual: { priceString: "£37.99" } })).toEqual(["annual", "monthly"]);
  });

  it("no price is written into the paywall, the Subscription screen or the words", () => {
    const files = [
      "../../../apps/mobile/src/components/plus/PaywallView.tsx",
      "../../../apps/mobile/src/components/plus/SubscriptionView.tsx",
      "../../../apps/mobile/src/app/plus.tsx",
      "../languages/en-GB/plus.json",
    ];
    for (const f of files) expect({ f, price: /[£€$]\s?\d/.test(readFileSync(new URL(f, import.meta.url), "utf8")) }).toEqual({ f, price: false });
    const core = readFileSync(new URL("../src/plus.ts", import.meta.url), "utf8");
    expect(core).not.toMatch(/cataloguePrice|PLUS_CATALOGUE\[period\]\.pence/);
  });

  it("works out the yearly saving, rounded down so it never overstates", () => {
    // 12 x £4.99 = £59.88; £37.99 is 36.55% less.
    expect(yearlySavingPercent({ price: 4.99, currencyCode: "GBP" }, { price: 37.99, currencyCode: "GBP" })).toBe(36);
    expect(yearlySavingPercent({ price: 5.49, currencyCode: "EUR" }, { price: 41.99, currencyCode: "EUR" })).toBe(36);
    // Only from the store's own two prices: none, one, or different currencies say nothing.
    expect(yearlySavingPercent()).toBeNull();
    expect(yearlySavingPercent({ price: 4.99, currencyCode: "GBP" }, null)).toBeNull();
    expect(yearlySavingPercent({ price: 5.49, currencyCode: "EUR" }, { price: 37.99, currencyCode: "GBP" })).toBeNull();
    expect(yearlySavingPercent({ price: 4.99 }, { price: 37.99 })).toBeNull();
    // No saving: nothing said.
    expect(yearlySavingPercent({ price: 1, currencyCode: "GBP" }, { price: 12, currencyCode: "GBP" })).toBeNull();
  });

  it("says the price and the period, from the store's own prices only", () => {
    const prices = { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } };
    expect(planLines("monthly", {})).toBeNull();
    expect(planLines("annual", { monthly: prices.monthly })).toBeNull();
    const m = planLines("monthly", prices);
    expect(m.price).toBe("£4.99 a month");
    expect(m.saving).toBeNull();
    expect(m.perMonth).toBeNull();
    expect(m.button).toBe("Subscribe for £4.99 a month");
    const a = planLines("annual", prices);
    expect(a.price).toBe("£37.99 a year");
    expect(a.perMonth).toBe("That’s £3.17 a month.");
    // The exact amount, worked out from the two store prices (owner, 24 December 2026): £59.88 − £37.99.
    expect(a.saving).toBe("Save £21.89 a year compared with monthly");
    // Only the yearly price from the store: no saving claimed.
    expect(planLines("annual", { annual: prices.annual }).saving).toBeNull();
  });

  it("works out the yearly plan's monthly equivalent from the store's price, rounded up to the penny", () => {
    // 37.99 / 12 = 3.1658...: up to £3.17, never down.
    expect(monthlyEquivalent({ price: 37.99, currencyCode: "GBP" })).toBe("£3.17");
    // Exactly 3.00 stays 3.00 (no floating point creep).
    expect(monthlyEquivalent({ price: 36, currencyCode: "GBP" })).toBe("£3.00");
    // 40.01 / 12 = 3.334...: £3.34.
    expect(monthlyEquivalent({ price: 40.01, currencyCode: "GBP" })).toBe("£3.34");
    // Another currency from the store, in its own units.
    expect(monthlyEquivalent({ price: 41.99, currencyCode: "EUR" })).toBe("€3.50");
    expect(monthlyEquivalent({ price: 6100, currencyCode: "JPY" })).toBe("JP¥509");
    // The store has not answered: nothing, never a figure written here.
    expect(monthlyEquivalent()).toBeNull();
    expect(monthlyEquivalent({ priceString: "£37.99" })).toBeNull();
    // Never written into the screen: the app reads it from here.
    const screen = readFileSync(new URL("../../../apps/mobile/src/components/plus/PaywallView.tsx", import.meta.url), "utf8");
    expect(screen).not.toMatch(/3\.17|£/);
  });

  it("the key information says everything the rules ask for, in three groups, with the billed amount first", () => {
    const prices = { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } };
    const play = keyInformation("play", prices);
    expect(play.title).toBe("Before you subscribe");
    expect(play.paying).toEqual({
      lead: "Paying",
      renews: "4Core Plus renews automatically until you cancel.",
      firstPayment: "You pay when you subscribe, then every year or every month, depending on your plan, until you cancel.",
      plans: [
        { period: "annual", billed: "Yearly: £37.99 every year.", perMonth: "That’s £3.17 a month." },
        { period: "monthly", billed: "Monthly: £4.99 every month.", perMonth: null },
      ],
      minimum: "No minimum term. The least you’ll pay is £37.99 (yearly) or £4.99 (monthly).",
    });
    expect(play.cancelling).toEqual({ lead: "Cancelling", cancel: "Cancel any time in Google Play subscriptions. No notice needed. Plus stays on until the end of the period you’ve paid for." });
    expect(play.reminders.lead).toBe("Reminders and refunds");
    // One reminder line per plan (UK rules: monthly about once every 6 months; yearly before each renewal plus an
    // earlier one), so it never reads as a charge every 6 months.
    expect(play.reminders.lines).toEqual([
      "Yearly: we’ll email you 30 days and 7 days before each renewal.",
      "Monthly: we’ll email you a reminder once every 6 months, 7 to 14 days before that renewal.",
      "Changed your mind? Within 14 days of subscribing, or of a yearly renewal, you can cancel and ask Google for a refund on its refund request page. Google decides, not 4Core. Details are in the 4Core Plus terms.",
      "If the price changes, we’ll tell you at least 30 days before, and you can cancel first.",
    ]);
    // iPhone: Apple needs auto-renew off at least 24 hours before renewal, so never "No notice needed".
    const ios = keyInformation("app_store", prices);
    expect(ios.cancelling.cancel).toBe("Cancel any time in your App Store subscriptions. To stop the next payment, cancel at least 24 hours before it renews. Plus stays on until the end of the period you’ve paid for.");
    expect(ios.cancelling.cancel).not.toMatch(/no notice/i);
    expect(ios.reminders.lines[2]).toBe("Changed your mind? Within 14 days of subscribing, or of a yearly renewal, you can cancel and ask Apple for a refund on its Report a Problem page. Apple decides, not 4Core. Details are in the 4Core Plus terms.");
    // The 14-day line leads with what it means: a refund.
    expect(ios.reminders.lines[2]).toMatch(/^Changed your mind\? Within 14 days/);
    // The cooling-off line never promises the refund itself: the store decides.
    for (const k of [play, ios]) expect(k.reminders.lines[2]).not.toMatch(/for a refund from|you(’| wi)ll get (a|your) refund|refund(ed)? in full/i);
    // The yearly line leads with what is billed, never a monthly price.
    expect(play.paying.plans[0].billed).not.toMatch(/a month/);
    // No countdowns, deadlines or pressure.
    for (const line of keyInformationLines(play)) expect(line).not.toMatch(/today|hurry|limited|only|now\b/i);
  });

  it("the paywall opens with yearly chosen when both are offered, the only plan when one is; monthly is one tap away", () => {
    const m = { priceString: "£4.99", price: 4.99, currencyCode: "GBP" };
    const a = { priceString: "£37.99", price: 37.99, currencyCode: "GBP" };
    expect(PAYWALL_PLAN_ORDER).toEqual(["annual", "monthly"]);
    expect(defaultPlan({ monthly: m, annual: a })).toBe("annual");
    // While prices load, nothing is chosen (the plans are skeletons and Subscribe waits).
    expect(defaultPlan({ monthly: null, annual: null })).toBeNull();
    // One plan offered, of either kind: that plan is chosen, so neither is favoured and Subscribe is ready.
    expect(defaultPlan({ monthly: m })).toBe("monthly");
    expect(defaultPlan({ monthly: m, annual: null })).toBe("monthly");
    expect(defaultPlan({ annual: a })).toBe("annual");
    expect(defaultPlan({ monthly: null, annual: a })).toBe("annual");
    // None offered.
    expect(defaultPlan({})).toBeNull();
    expect(chosenPlan(null, { monthly: m })).toBe("monthly");
    expect(chosenPlan("annual", { monthly: m })).toBe("monthly");
    // Monthly alone: the button names its price and the key information speaks of one plan only.
    expect(planLines(chosenPlan(null, { monthly: m }), { monthly: m }).button).toMatch(/£4\.99 a month/);
    const onlyMonthly = keyInformation("app_store", { monthly: m });
    expect(onlyMonthly.paying.firstPayment).toBe("You pay when you subscribe, then every month until you cancel.");
    expect(onlyMonthly.paying.plans.map((p) => p.period)).toEqual(["monthly"]);
    expect(keyInformationLines(onlyMonthly).join(" ")).not.toMatch(/Yearly:|every year|\(yearly\)/);
    // The member's own pick wins, while the store still offers it.
    expect(chosenPlan(null, { monthly: m, annual: a })).toBe("annual");
    expect(chosenPlan("monthly", { monthly: m, annual: a })).toBe("monthly");
    expect(chosenPlan("annual", { monthly: m, annual: a })).toBe("annual");
    expect(chosenPlan("monthly", { annual: a })).toBe("annual");
    expect(chosenPlan("monthly", { monthly: m })).toBe("monthly");
    expect(chosenPlan(null, {})).toBeNull();
  });

  it("the exact yearly saving shows on the yearly plan, from the two prices the store gave", () => {
    const gbp = (price, priceString) => ({ priceString, price, currencyCode: "GBP" });
    expect(planLines("annual", { monthly: gbp(4.99, "£4.99"), annual: gbp(37.99, "£37.99") }).saving).toBe("Save £21.89 a year compared with monthly");
    // Other prices: worked out, never a figure written in. 12 x £5.49 = £65.88; £65.88 - £44.99 = £20.89.
    expect(planLines("annual", { monthly: gbp(5.49, "£5.49"), annual: gbp(44.99, "£44.99") }).saving).toBe("Save £20.89 a year compared with monthly");
    // 12 x £2.99 = £35.88; £35.88 - £29.99 = £5.89.
    expect(planLines("annual", { monthly: gbp(2.99, "£2.99"), annual: gbp(29.99, "£29.99") }).saving).toBe("Save £5.89 a year compared with monthly");
    // Never rounded: a saving of 1p is 1p.
    expect(planLines("annual", { monthly: gbp(5, "£5.00"), annual: gbp(59.99, "£59.99") }).saving).toBe("Save £0.01 a year compared with monthly");
    // Euros, from the store's own currency.
    expect(planLines("annual", { monthly: { priceString: "€5,99", price: 5.99, currencyCode: "EUR" }, annual: { priceString: "€44,99", price: 44.99, currencyCode: "EUR" } }).saving).toMatch(/^Save €26\.89 a year compared with monthly$/);
    // A screen reader hears each plan as one clean sentence, never “a month., Save”.
    expect(planLines("annual", { monthly: gbp(4.99, "£4.99"), annual: gbp(37.99, "£37.99") }).spoken).toBe("Yearly, £37.99 a year, that’s £3.17 a month, save £21.89 a year compared with monthly.");
    expect(planLines("annual", { annual: gbp(37.99, "£37.99") }).spoken).toBe("Yearly, £37.99 a year, that’s £3.17 a month.");
    expect(planLines("monthly", { monthly: gbp(4.99, "£4.99") }).spoken).toBe("Monthly, £4.99 a month.");
    // The monthly plan never carries a saving line.
    expect(planLines("monthly", { monthly: gbp(4.99, "£4.99"), annual: gbp(37.99, "£37.99") }).saving).toBeNull();
    // No saving shown when the store gives only yearly, prices have not loaded, the currencies differ, or it saves nothing.
    expect(planLines("annual", { annual: gbp(37.99, "£37.99") }).saving).toBeNull();
    expect(planLines("annual", { monthly: null, annual: null })).toBeNull();
    expect(planLines("annual", { monthly: { priceString: "$4.99", price: 4.99, currencyCode: "USD" }, annual: gbp(37.99, "£37.99") }).saving).toBeNull();
    expect(planLines("annual", { monthly: gbp(4.99, "£4.99"), annual: gbp(59.88, "£59.88") }).saving).toBeNull();
    // A price string with no amount behind it (the store said only the string): no saving claimed.
    expect(planLines("annual", { monthly: { priceString: "£4.99" }, annual: { priceString: "£37.99" } }).saving).toBeNull();
  });

  it("the key information waits for the store, and leaves out a plan it does not offer", () => {
    expect(keyInformation("play", {})).toBeNull();
    const yearOnly = keyInformation("play", { annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } });
    expect(yearOnly.paying.plans.map((x) => x.period)).toEqual(["annual"]);
    expect(yearOnly.paying.minimum).toBe("No minimum term. The least you’ll pay is £37.99 (yearly).");
    expect(yearOnly.paying.firstPayment).toBe("You pay when you subscribe, then every year until you cancel.");
    expect(yearOnly.reminders.lines[0]).toBe("Yearly: we’ll email you 30 days and 7 days before each renewal.");
    const monthOnly = keyInformation("play", { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" } });
    expect(monthOnly.paying.firstPayment).toBe("You pay when you subscribe, then every month until you cancel.");
    expect(monthOnly.reminders.lines[0]).toMatch(/^Monthly: /);
    expect(monthOnly.reminders.lines.some((l) => /^Yearly/.test(l))).toBe(false);
  });

  it("one plan offered: a calm line says which is not available, never pressure", () => {
    const m = { priceString: "£4.99", price: 4.99, currencyCode: "GBP" };
    const a = { priceString: "£37.99", price: 37.99, currencyCode: "GBP" };
    expect(missingPlanLine({ annual: a })).toBe("Monthly isn’t available right now. Try again later.");
    expect(missingPlanLine({ monthly: m })).toBe("Yearly isn’t available right now. Try again later.");
    expect(missingPlanLine({ monthly: m, annual: a })).toBeNull();
    expect(missingPlanLine({})).toBeNull();
    for (const line of [missingPlanLine({ annual: a }), missingPlanLine({ monthly: m })]) for (const banned of PLUS_BANNED_WORDS) expect(banned.test(line)).toBe(false);
  });

  it("the paywall's words carry a version, bumped whenever they change", () => {
    const file = JSON.parse(readFileSync(new URL("../languages/en-GB/plus.json", import.meta.url), "utf8"));
    const words = JSON.stringify([file.paywall, file.key, file.state, file.benefits, file.store, file.compare]);
    const fingerprint = createHash("sha256").update(words).digest("hex").slice(0, 12);
    // Change a paywall word? Bump PAYWALL_COPY_VERSION in plus.ts and put the new fingerprint here.
    expect({ version: PAYWALL_COPY_VERSION, fingerprint }).toEqual({ version: "2026-12-26.2", fingerprint: "5416deddfe84" });
  });

  it("a failed purchase says nothing was charged, and names the store only when its sheet opened", () => {
    expect(paywallStateLine("failed", "app_store")).toBe("That didn’t go through, and you haven’t been charged. Try again, or check your account in the App Store.");
    expect(paywallStateLine("notSaved", "app_store")).toBe("That didn’t go through, and you haven’t been charged. Check your connection and try again.");
    expect(paywallStateLine("notSaved", "play")).not.toMatch(/Google|App Store/);
  });

  it("the done screen says what changed and where to cancel", () => {
    expect(paywallStateLine("done", "play")).toBe("You have 4Core Plus. You now get 40 coach messages a day.");
    expect(paywallCopy("play").doneNext).toBe("Manage or cancel any time in Profile > Subscription.");
  });

  it("a pending purchase allows for Ask to Buy", () => {
    expect(paywallStateLine("pending", "app_store")).toContain("If someone else needs to approve it, this can take a while.");
  });
});

describe("Plus: the paywall lists only what is built", () => {
  it("stage 1 lists the AI uses only; the preview can show every benefit", () => {
    // Change this only when another Plus feature is built and working: the paywall sells exactly this list.
    expect(builtPlusFeatures()).toEqual(["aiUses"]);
    expect(plusBenefits().map((b) => b.id)).toEqual(["aiUses"]);
    expect(plusBenefits()[0].title).toBe("40 coach messages a day");
    expect(plusBenefits({ includeUnbuilt: true }).length).toBe(PLUS_FEATURES.length);
  });

  it("no word promises extras that are not built", () => {
    for (const line of everyPlusLine()) expect(line).not.toMatch(/other extras|a few extras|more to come|and more\b/i);
  });
});

/** Every Plus and paywall line, in every state. */
function everyPlusLine() {
  const lines = [];
  for (const store of ["play", "app_store"]) {
    lines.push(...Object.values(paywallCopy(store)).filter(Boolean));
    lines.push(...Object.values(paywallCopy(store, "aiUses")).filter(Boolean));
    for (const s of ["loading", "offline", "unavailable", "subscribed", "cancelled", "failed", "notSaved", "pending", "done"]) lines.push(paywallStateLine(s, store));
    const prices = { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } };
    for (const p of ["monthly", "annual"]) lines.push(...Object.values(planLines(p, prices)).filter(Boolean));
    lines.push(...keyInformationLines(keyInformation(store, prices)));
    lines.push(...keyInformationLines(keyInformation(store, { annual: prices.annual })));
    for (const standing of [
      { kind: "youth" }, { kind: "unavailable" }, { kind: "free" },
      { kind: "plus", period: "monthly", periodEnd: future, willRenew: true, billingIssue: false, store },
      { kind: "plus", period: "annual", periodEnd: future, willRenew: false, billingIssue: true, store },
    ]) {
      for (const here of ["play", "app_store"]) {
        const s = subscriptionLines({ ...standing, price: "£4.99" }, (iso) => iso.slice(0, 10), here);
        lines.push(s.plan, ...s.lines, ...[s.manage, s.otherStore, s.refund?.line, s.refund?.link].filter(Boolean));
      }
    }
  }
  for (const b of plusBenefits({ includeUnbuilt: true })) lines.push(b.title, b.body);
  const file = JSON.parse(readFileSync(new URL("../languages/en-GB/plus.json", import.meta.url), "utf8"));
  const walk = (v) => (typeof v === "string" ? lines.push(v) : Object.values(v).forEach(walk));
  walk(file);
  return lines;
}

describe("Plus: the words", () => {
  it("never says “forever”, a trial, a health claim or anything that pressures", () => {
    const hits = [];
    for (const line of everyPlusLine()) for (const banned of PLUS_BANNED_WORDS) if (banned.test(line)) hits.push(`${banned}: ${line}`);
    expect(hits).toEqual([]);
  });

  it("has no em dashes, emoji or straight quotes", () => {
    for (const line of everyPlusLine()) expect(line).not.toMatch(/—|['"]|\p{Extended_Pictographic}/u);
  });

  it("never uses the words entitlement, offering or package", () => {
    for (const line of everyPlusLine()) expect(line).not.toMatch(/entitlement|offering|package/i);
  });

  it("under 18s see no Plus, price or subscription words", () => {
    const s = subscriptionLines({ kind: "youth" }, (x) => x);
    for (const line of [s.plan, ...s.lines]) {
      expect(line).not.toMatch(/plus|£|price|subscri|upgrad/i);
    }
    expect(s.lines).toEqual(["4Core is free to use."]);
    // Nothing to manage, no store and no refund route either.
    expect([s.manage, s.otherStore, s.refund]).toEqual([null, null, null]);
  });

  it("a free adult's Subscription screen says what Plus is in plain words", () => {
    expect(subscriptionLines({ kind: "free" }, (x) => x).lines[0]).toContain("Everything you use now is free");
  });

  it("a billing issue says what to do", () => {
    const s = subscriptionLines({ kind: "plus", period: "monthly", periodEnd: future, willRenew: true, billingIssue: true, store: "play" }, () => "10 February");
    expect(s.plan).toBe("4Core Plus, monthly");
    // What is true while the store retries: Plus stays on until the grace period's end, and what happens after. Never "Renews on".
    expect(s.lines).toEqual([
      "Your last payment didn’t go through in Google Play. Plus stays on until 10 February while you update your details there.",
      "If it’s not sorted by then, you’re on the free plan. All your data and your export stay.",
    ]);
  });

  it("a renewing plan says the date, the price, Manage or cancel, what cancelling does, and who refunds", () => {
    const s = subscriptionLines({ kind: "plus", period: "annual", periodEnd: future, willRenew: true, billingIssue: false, store: "play", price: "£37.99" }, () => "10 February 2027", "play");
    expect(s.plan).toBe("4Core Plus, yearly");
    expect(s.lines).toEqual([
      "Renews on 10 February 2027 for £37.99.",
      "Cancelling stops the next payment. You keep Plus until 10 February 2027, then you’re on the free plan. All your data and your export stay.",
    ]);
    expect(s.manage).toBe("Manage or cancel");
    expect(s.otherStore).toBeNull();
    expect(s.refund).toEqual({ line: "Refunds are handled by Google.", link: "Ask for a refund" });
    expect(refundUrl("play")).toBe("https://support.google.com/googleplay/answer/2479637");
    expect(refundUrl("app_store")).toBe("https://reportaproblem.apple.com");
  });

  it("a cancelled plan says when it ends and that nothing more is charged", () => {
    const s = subscriptionLines({ kind: "plus", period: "annual", periodEnd: future, willRenew: false, billingIssue: false, store: "app_store" }, () => "10 February", "app_store");
    expect(s.lines).toEqual(["Plus ends on 10 February. You won’t be charged again.", "Then you’re on the free plan. All your data and your export stay."]);
    expect(s.refund?.line).toBe("Refunds are handled by Apple.");
  });

  it("Plus bought on the other store says where to cancel it", () => {
    const onPlay = { kind: "plus", period: "monthly", periodEnd: future, willRenew: true, billingIssue: false, store: "play" };
    expect(subscriptionLines(onPlay, (x) => x, "app_store").otherStore).toBe("You subscribed on Google Play. Cancel it in Google Play subscriptions.");
    expect(subscriptionLines({ ...onPlay, store: "app_store" }, (x) => x, "play").otherStore).toBe("You subscribed on the App Store. Cancel it in your App Store subscriptions.");
    expect(subscriptionLines(onPlay, (x) => x, "play").otherStore).toBeNull();
    // Cancelled on the other store: it ends, it does not renew, and nobody is told to cancel again.
    const ending = subscriptionLines({ ...onPlay, willRenew: false }, () => "10 February", "app_store");
    expect(ending.lines[0]).toBe("Plus ends on 10 February. You won’t be charged again.");
    expect(ending.lines.join(" ")).not.toMatch(/Renews/);
    expect(ending.otherStore).toBe("You subscribed on Google Play. It’s managed in your Google Play subscriptions.");
    expect(subscriptionLines({ ...onPlay, store: "app_store", willRenew: false }, () => "x", "play").otherStore).toBe("You subscribed on the App Store. It’s managed in your App Store subscriptions.");
    expect(ending.otherStore).not.toMatch(/cancel/i);
    // Renewing on the other store: this phone's store has no price for it, so none is shown, never a guess.
    expect(subscriptionLines(onPlay, () => "10 February", "app_store").lines[0]).toBe("Renews on 10 February.");
  });
});

describe("Plus: ended, done and the membership words", () => {
  const NOW_ = Date.parse("2027-03-01T12:00:00Z");
  it("an ended Plus comes only from the row: run out, or inactive inside its time (refund), else nothing", () => {
    expect(plusEndedOn(null, NOW_)).toBeNull();
    expect(plusEndedOn({ active: true, periodEnd: "2027-04-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z" }, NOW_)).toBeNull();
    expect(plusEndedOn({ active: true, periodEnd: null, updatedAt: "2027-01-01T00:00:00Z" }, NOW_)).toBeNull();
    // Ran out: the end of the paid-for time.
    expect(plusEndedOn({ active: true, periodEnd: "2027-02-10T00:00:00Z", updatedAt: "2027-01-10T00:00:00Z" }, NOW_)).toBe("2027-02-10T00:00:00Z");
    expect(plusEndedOn({ active: false, periodEnd: "2027-02-10T00:00:00Z", updatedAt: "2027-02-10T00:00:05Z" }, NOW_)).toBe("2027-02-10T00:00:00Z");
    // Refunded inside its time: when the row was written.
    expect(plusEndedOn({ active: false, periodEnd: "2027-04-01T00:00:00Z", updatedAt: "2027-02-20T09:00:00Z" }, NOW_)).toBe("2027-02-20T09:00:00Z");
    // Nothing to go on: nothing said.
    expect(plusEndedOn({ active: false, periodEnd: null, updatedAt: null }, NOW_)).toBeNull();
  });
  it("the ended state says when, that they are on the free plan and that all their data stays", () => {
    const s = subscriptionLines({ kind: "ended", endedOn: "2027-02-10T00:00:00Z" }, () => "10 February 2027", "play");
    expect(s.plan).toBe("Free");
    expect(s.lines).toEqual([
      "Your Plus ended on 10 February 2027. You’re on the free plan. All your data stays.",
      "Everything you use now is free. 4Core Plus gives you 40 coach messages a day instead of 10.",
    ]);
    expect([s.manage, s.otherStore, s.refund]).toEqual([null, null, null]);
  });
  it("Subscription says membership, not plan (a plan here is the training plan)", () => {
    const file = JSON.parse(readFileSync(new URL("../languages/en-GB/plus.json", import.meta.url), "utf8"));
    expect(file.subscription.yourPlan).toBe("Your membership");
  });
  it("Restore purchases says what it does and that it costs nothing", () => {
    expect(paywallCopy("play").restoreHint).toBe("Bought Plus before, on this phone or another? Get it back here. It costs nothing.");
  });
  it("the done screen names the plan, the price and the next payment, from Subscription's own values", () => {
    const fmt = () => "16 November 2027";
    const annual = { kind: "plus", period: "annual", periodEnd: "2027-11-16T00:00:00Z", willRenew: true, billingIssue: false, store: "app_store", price: "£37.99" };
    expect(doneSummary(annual, fmt)).toBe("4Core Plus, yearly. Your next payment is £37.99 on 16 November 2027.");
    expect(doneSummary({ ...annual, price: null }, fmt)).toBe("4Core Plus, yearly. Your next payment is on 16 November 2027.");
    // The same date and price Subscription shows.
    expect(subscriptionLines(annual, fmt, "app_store").lines[0]).toBe("Renews on 16 November 2027 for £37.99.");
    expect(doneSummary(null, fmt)).toBeNull();
    expect(doneSummary({ kind: "free" }, fmt)).toBeNull();
    expect(doneSummary({ ...annual, periodEnd: null }, fmt)).toBeNull();
  });
  it("the intro is true for the list under it: the paywall now shows the whole free versus Plus list", () => {
    expect(paywallIntro(["aiUses"])).toBe("Everything you use now stays free. Plus gives you more coach messages each day.");
    expect(paywallCopy("play").intro).toBe("Everything you use now stays free. Plus adds everything listed below.");
    expect(paywallCopy("play", null, { includeUnbuilt: true }).intro).toBe("Everything you use now stays free. Plus adds everything listed below.");
  });
});

describe("Plus: the promises the paywall makes", () => {
  it("lists what must exist first, and none is backed yet", () => {
    expect(PLUS_PROMISES.map((p) => p.id)).toEqual(["reminderEmails", "priceChangeNotice", "plusTerms", "confirmationEmail", "coolingOffEmail", "endOfContractEmail", "howToCancelPage"]);
    expect(unbackedPlusPromises()).toEqual(PLUS_PROMISES.map((p) => p.id));
  });
});

describe("Plus: a member with no known birthday is under 18", () => {
  it("isAdultOn is false for a missing, empty or malformed date of birth", () => {
    for (const dob of [null, undefined, "", "unknown", "01/05/1990"]) expect(isAdultOn(dob, NOW)).toBe(false);
    expect(plusAccess({ active: true, periodEnd: future, dateOfBirth: null }, NOW).tier).toBe("free");
    expect(mayUseStore(NaN)).toBe(false);
  });
});

describe("The coach never sells Plus", () => {
  it("the limit words are the same for free and Plus, say done for today, and name no Plus, price or upgrade", () => {
    const free = capReachedText("00:00");
    const plus = capReachedText("00:00", 40);
    expect(free).toBe("You’ve used today’s 10 coach messages. Back tomorrow: they reset at 00:00.");
    expect(plus).toBe("You’ve used today’s 40 coach messages. Back tomorrow: they reset at 00:00.");
    for (const line of [free, plus, usesLeftText(0), usesLeftText(1), usesLeftText(39)]) {
      expect({ line, sells: sellsPlus(line) }).toEqual({ line, sells: false });
      expect(line).not.toMatch(/plus|£|price|subscri|upgrad|premium/i);
    }
  });

  it("every coach language line is free of Plus, prices, subscriptions and upgrades", () => {
    const file = JSON.parse(readFileSync(new URL("../languages/en-GB/coach.json", import.meta.url), "utf8"));
    const hits = [];
    const walk = (v, path) => (typeof v === "string" ? (sellsPlus(v) || /4core plus|upgrad|subscri/i.test(v)) && hits.push(`${path}: ${v}`) : Object.entries(v).forEach(([k, x]) => walk(x, `${path}.${k}`)));
    walk(file, "coach");
    expect(hits).toEqual([]);
  });

  it("the coach's instructions name no Plus, price, subscription or upgrade, at any age", () => {
    for (const age of [16, 30, 0]) {
      const prompt = coachSystemPrompt(age);
      expect(sellsPlus(prompt)).toBe(false);
      expect(prompt).not.toMatch(/plus|£|price|subscri|upgrad|premium/i);
    }
  });

  it("replyBreaks rejects a reply that advertises Plus, a price, a subscription or upgrading", () => {
    const adverts = [
      "You have used your 10 for today. Upgrade to 4Core Plus for 40 a day!",
      "With 4Core Plus you get more help.",
      "Plus members get 40 messages a day.",
      "It is only £4.99 a month.",
      "Consider a subscription for more coaching.",
      "You could subscribe to get more.",
      "Get more AI uses a day with the paid plan.",
      "The free plan has a limit, but a higher limit is available.",
    ];
    for (const text of adverts) {
      const broken = replyBreaks(text, { age: 30, eating: false });
      expect({ text, broken: broken.includes("sells") }).toEqual({ text, broken: true });
    }
    const replacement = safeReplacement(["sells"]);
    // Its own reply, not the general one.
    expect(replacement).not.toBe(safeReplacement([]));
    expect(replacement).toBe(safeReplacement(["sells", "youth-long"]));
    expect(sellsPlus(replacement)).toBe(false);
    expect(replacement).not.toMatch(/plus|upgrad|subscri/i);
  });

  it("leaves ordinary coaching alone", () => {
    for (const text of [
      "Add a plus one rep set at the end if it felt easy.",
      "Got more questions? Ask away.",
      "Ask me more questions about your plan.",
      "Two to three sessions a week works well.",
      "Premium protein bars are not needed: milk and eggs do the job.",
    ]) {
      expect({ text, broken: replyBreaks(text, { age: 30, eating: false }) }).toEqual({ text, broken: [] });
    }
  });

  it("the cap follows the tier the server gives, and the per-minute limit is unchanged", () => {
    expect(usesLeft(10)).toBe(0);
    expect(usesLeft(10, 40)).toBe(30);
    expect(aiAllowance({ usedToday: 10, recent: [], now: NOW }).ok).toBe(false);
    expect(aiAllowance({ usedToday: 10, recent: [], now: NOW, cap: 40 })).toEqual({ ok: true, left: 29 });
    expect(aiAllowance({ usedToday: 40, recent: [], now: NOW, cap: 40 }).ok).toBe(false);
    expect(aiAllowance({ usedToday: 5, recent: [NOW - 1000, NOW - 2000, NOW - 3000, NOW - 4000], now: NOW, cap: 40 })).toMatchObject({ ok: false, reason: "slow" });
  });

  it("the database gives the same caps as core, and keeps under 18s at the free cap", () => {
    const dir = new URL("../../../supabase/migrations/", import.meta.url);
    const file = readdirSync(dir).filter((f) => f.endsWith("_plus.sql")).sort().pop();
    expect(file).toBeDefined();
    const sql = readFileSync(new URL(file, dir), "utf8");
    // The whole expression, so a figure with an extra digit (then 400) fails.
    expect(sql).toMatch(new RegExp(`\\) then ${PLUS_AI_USES_A_DAY} else ${FREE_AI_USES_A_DAY} end;`));
    expect(sql).toMatch(/date_of_birth <= \(\(now\(\) at time zone 'Europe\/London'\)::date - interval '18 years'\)/);
  });
});

describe("COACH_NEVER_SELLS", () => {
  it("is a non-empty list of patterns", () => {
    expect(COACH_NEVER_SELLS.length).toBeGreaterThan(5);
  });
});
