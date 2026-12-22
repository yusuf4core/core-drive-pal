import { describe, expect, it } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import {
  aiDailyCapFor, COACH_NEVER_SELLS, FREE_AI_USES_A_DAY, FREE_FOR_EVERYONE, FREE_HISTORY_DAYS_PROPOSAL, hasPlusFeature, isAdultOn, manageUrl,
  mayUseStore, paywallCopy, paywallStateLine, planLines, PLUS_AI_USES_A_DAY, PLUS_BANNED_WORDS, PLUS_BENEFITS, PLUS_CATALOGUE, PLUS_FEATURES,
  PLUS_GIVES, PLUS_HISTORY_VIEWS_DAYS, PLUS_NOT_BUSY, PLUS_PRODUCT_IDS, PLUS_STREAK_FREEZES_A_MONTH, plusAccess, plusBenefits, plusMayBeOffered,
  plusNeverOn, plusPeriodOf, plusPrice, sellsPlus, subscriptionLines, yearlySavingPercent,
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

describe("Plus: prices and the yearly saving", () => {
  it("shows the store's own price string, else the catalogue's", () => {
    expect(plusPrice("monthly")).toBe("£4.99");
    expect(plusPrice("annual", null)).toBe("£37.99");
    expect(plusPrice("monthly", { priceString: "€5,49" })).toBe("€5,49");
    expect(plusPrice("monthly", { priceString: "  " })).toBe("£4.99");
  });

  it("works out the yearly saving, rounded down so it never overstates", () => {
    // 12 x £4.99 = £59.88; £37.99 is 36.55% less.
    expect(yearlySavingPercent()).toBe(36);
    expect(yearlySavingPercent({ price: 5.49, currencyCode: "EUR" }, { price: 41.99, currencyCode: "EUR" })).toBe(36);
    // Different currencies: back to the catalogue.
    expect(yearlySavingPercent({ price: 5.49, currencyCode: "EUR" }, { price: 37.99, currencyCode: "GBP" })).toBe(36);
    // No saving: nothing said.
    expect(yearlySavingPercent({ price: 1, currencyCode: "GBP" }, { price: 12, currencyCode: "GBP" })).toBeNull();
  });

  it("says the price, the period and that it renews until cancelled", () => {
    const m = planLines("monthly", {});
    expect(m.price).toBe("£4.99 a month");
    expect(m.renews).toBe("Renews every month until you cancel.");
    expect(m.saving).toBeNull();
    expect(m.button).toBe("Subscribe for £4.99 a month");
    const a = planLines("annual", {});
    expect(a.price).toBe("£37.99 a year");
    expect(a.renews).toBe("Renews every year until you cancel.");
    expect(a.saving).toBe("36% less than paying monthly for a year");
  });

  it("says how to cancel, for each store, and who takes the payment", () => {
    const play = paywallCopy("play");
    expect(play.cancel).toContain("Cancel any time in Google Play");
    expect(play.openStore).toBe("Open Google Play subscriptions");
    expect(play.payment).toBe("Payment is taken by Google Play when you confirm, and on each renewal.");
    const ios = paywallCopy("app_store");
    expect(ios.cancel).toContain("at least 24 hours before it renews");
    expect(ios.payment).toBe("Payment is taken by the App Store when you confirm, and on each renewal.");
    expect(paywallStateLine("failed", "app_store")).toBe("That didn’t go through. Try again, or check your account in the App Store.");
  });
});

describe("Plus: the paywall lists only what is built", () => {
  it("stage 1 lists the AI uses only; the preview can show every benefit", () => {
    expect(plusBenefits().map((b) => b.id)).toEqual(PLUS_BENEFITS.filter((b) => b.built).map((b) => b.id));
    expect(plusBenefits()[0].title).toBe("40 AI uses a day");
    expect(plusBenefits({ includeUnbuilt: true }).length).toBe(PLUS_FEATURES.length);
  });
});

/** Every Plus and paywall line, in every state. */
function everyPlusLine() {
  const lines = [];
  for (const store of ["play", "app_store"]) {
    lines.push(...Object.values(paywallCopy(store)).filter(Boolean));
    lines.push(...Object.values(paywallCopy(store, "aiUses")).filter(Boolean));
    for (const s of ["loading", "offline", "unavailable", "subscribed", "cancelled", "failed", "pending", "done"]) lines.push(paywallStateLine(s, store));
    for (const p of ["monthly", "annual"]) lines.push(...Object.values(planLines(p, {})).filter(Boolean));
    for (const standing of [
      { kind: "youth" }, { kind: "unavailable" }, { kind: "free" },
      { kind: "plus", period: "monthly", periodEnd: future, willRenew: true, billingIssue: false, store },
      { kind: "plus", period: "annual", periodEnd: future, willRenew: false, billingIssue: true, store },
    ]) {
      const s = subscriptionLines(standing, (iso) => iso.slice(0, 10));
      lines.push(s.plan, ...s.lines);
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
  });

  it("a free adult's Subscription screen says what Plus is in plain words", () => {
    expect(subscriptionLines({ kind: "free" }, (x) => x).lines[0]).toContain("Everything you use now is free");
  });

  it("a billing issue says what to do", () => {
    const s = subscriptionLines({ kind: "plus", period: "monthly", periodEnd: future, willRenew: true, billingIssue: true, store: "play" }, () => "10 February");
    expect(s.plan).toBe("4Core Plus, monthly");
    expect(s.lines[0]).toBe("Your last payment didn’t go through in Google Play. Update your payment details there to keep Plus.");
    expect(s.lines[1]).toBe("Renews on 10 February.");
  });

  it("a cancelled plan says when it ends", () => {
    const s = subscriptionLines({ kind: "plus", period: "annual", periodEnd: future, willRenew: false, billingIssue: false, store: "app_store" }, () => "10 February");
    expect(s.lines[0]).toBe("Cancelled. Plus ends on 10 February.");
  });
});

describe("The coach never sells Plus", () => {
  it("the limit words are the same for free and Plus, say done for today, and name no Plus, price or upgrade", () => {
    const free = capReachedText("00:00");
    const plus = capReachedText("00:00", 40);
    expect(free).toBe("That’s your 10 AI uses for today. Back tomorrow: they reset at 00:00.");
    expect(plus).toBe("That’s your 40 AI uses for today. Back tomorrow: they reset at 00:00.");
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
    expect(sql).toContain(`then ${PLUS_AI_USES_A_DAY}`);
    expect(sql).toContain(`else ${FREE_AI_USES_A_DAY}`);
    expect(sql).toMatch(/date_of_birth <= \(\(now\(\) at time zone 'Europe\/London'\)::date - interval '18 years'\)/);
  });
});

describe("COACH_NEVER_SELLS", () => {
  it("is a non-empty list of patterns", () => {
    expect(COACH_NEVER_SELLS.length).toBeGreaterThan(5);
  });
});
