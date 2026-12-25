// Where and when 4Core Plus may be offered (plus-offers.ts): the owner's rules of 24 December 2026.
import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CATALOGUE_MONEY, decideAndRecord, entryKind, holdsTodaysPrompt, plusKnown, STREAK_FREEZE_LINE_EVERY_DAYS, coachLimitOffer, comparisonRows, dismissPlusPrompt, featurePreview, formatMoney, isUnrequested, mayShowPlus, parsePromptHistory,
  PLUS_COMPARISON, PLUS_ENTRY_IDS, PLUS_ENTRY_POINTS, PLUS_NOWHERE_BUSY, PLUS_PREVIEW_IDS, PREVIEW_ENTRY, plusOfferDecision, profileOffer, recordPlusPrompt,
  storeMoney, storyOffer, streakFreezeOffer, unbuiltComparisonRows, laterComparisonRows, yearlySaving, yearlySavingLine,
} from "../src/plus-offers.ts";
import { PLUS_BANNED_WORDS, PLUS_BENEFITS, sellsPlus } from "../src/plus.ts";
import { RESOURCES } from "../src/language-files.ts";
import { capReachedText, usesLeftText } from "../src/coach.ts";
import { profileDayTargets, trainingAndRestTargets } from "../src/plan-nutrition.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { coachSystemPrompt } from "../src/coach-prompt.ts";

const DAY = "2027-01-10";
const adultFree = { flagOn: true, adult: true, hasPlus: false, where: PLUS_NOWHERE_BUSY, history: [], today: DAY };
const built = (feature) => feature === null || PLUS_BENEFITS.some((b) => b.id === feature && b.built);
const add = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

describe("the list of entry points", () => {
  it("has every place Plus is offered, once each", () => {
    expect(PLUS_ENTRY_IDS).toEqual([
      "coachLimit", "previewAdvancedMetrics", "previewSessionInsights", "previewHistory90", "previewHistory365", "previewMealIdeas", "previewCosmetics",
      "profileCard", "recapLast", "wrappedLast", "streakFreeze", "paywall", "subscription",
    ]);
    expect(new Set(PLUS_ENTRY_IDS).size).toBe(PLUS_ENTRY_IDS.length);
  });

  it("names the unrequested ones: the coach card, the recap and Wrapped mention and the streak line", () => {
    expect(PLUS_ENTRY_IDS.filter(isUnrequested)).toEqual(["coachLimit", "recapLast", "wrappedLast", "streakFreeze"]);
  });

  it("has one preview for each Plus feature the owner named", () => {
    expect(PLUS_PREVIEW_IDS).toEqual(["advancedMetrics", "sessionInsights", "history90", "history365", "mealIdeas", "cosmetics"]);
    for (const id of PLUS_PREVIEW_IDS) expect(PLUS_ENTRY_IDS).toContain(PREVIEW_ENTRY[id]);
  });
});

describe("under 18s never see Plus", () => {
  // Walks the whole list, so a new entry point cannot be added without this case.
  it.each(PLUS_ENTRY_POINTS.map((e) => e.id))("%s hides for an under 18, and for an unknown age", (entry) => {
    for (const adult of [false, null]) {
      for (const hasPlus of [false, true, null]) {
        expect(plusOfferDecision(entry, { ...adultFree, adult, hasPlus })).toEqual({ show: false, reason: "not-adult" });
      }
    }
  });

  it("every Plus word on every entry point is shown only through the gate", () => {
    // Not one entry shows for an under 18 on any day, with any history.
    const histories = [[], [{ entry: "coachLimit", day: DAY }], [{ entry: "streakFreeze", day: add(DAY, -30) }]];
    for (const entry of PLUS_ENTRY_IDS) for (const history of histories) expect(mayShowPlus(entry, { ...adultFree, adult: false, history })).toBe(false);
  });
});

describe("the flag, Plus members and where the member is", () => {
  it.each(PLUS_ENTRY_IDS)("%s hides with the flag off", (entry) => {
    expect(plusOfferDecision(entry, { ...adultFree, flagOn: false }).reason).toBe("flag-off");
  });

  it("hides every offer from a member who has Plus, or before it is known; the paywall and Subscription stay", () => {
    for (const entry of PLUS_ENTRY_IDS) {
      const kind = PLUS_ENTRY_POINTS.find((e) => e.id === entry).kind;
      const feature = PLUS_ENTRY_POINTS.find((e) => e.id === entry).feature;
      for (const hasPlus of [true, null]) {
        const d = plusOfferDecision(entry, { ...adultFree, hasPlus });
        if (kind === "screen") expect(d.show).toBe(true);
        else expect(d.reason).toBe(built(feature) ? "has-plus" : "not-built");
      }
    }
  });

  it.each(["workout", "gps", "onboarding", "logging", "together"])("hides everything during %s", (busy) => {
    for (const entry of PLUS_ENTRY_IDS) expect(plusOfferDecision(entry, { ...adultFree, where: { ...PLUS_NOWHERE_BUSY, [busy]: true } }).reason).toBe("busy");
  });

  it("shows nothing for a feature that is not built yet", () => {
    for (const e of PLUS_ENTRY_POINTS) {
      if (!e.feature) continue;
      expect(plusOfferDecision(e.id, adultFree).show).toBe(built(e.feature));
    }
    // Today: the coach cap is built; streak freezes and the five previews wait for their features.
    expect(mayShowPlus("coachLimit", adultFree)).toBe(true);
    expect(plusOfferDecision("streakFreeze", adultFree).reason).toBe(built("streakFreezes") ? "show" : "not-built");
  });

  it("the Profile card and a tapped feature are never capped", () => {
    const history = [{ entry: "coachLimit", day: DAY }, { entry: "recapLast", day: add(DAY, -1) }];
    expect(mayShowPlus("profileCard", { ...adultFree, history })).toBe(true);
    for (const id of PLUS_PREVIEW_IDS) {
      const e = PLUS_ENTRY_POINTS.find((x) => x.id === PREVIEW_ENTRY[id]);
      expect(mayShowPlus(e.id, { ...adultFree, history })).toBe(built(e.feature));
    }
  });
});

describe("one unrequested prompt a day", () => {
  it("first come first served on the UK date", () => {
    let history = [];
    expect(mayShowPlus("recapLast", { ...adultFree, history })).toBe(true);
    history = recordPlusPrompt(history, "recapLast", DAY);
    expect(plusOfferDecision("coachLimit", { ...adultFree, history }).reason).toBe("daily-limit");
    expect(plusOfferDecision("wrappedLast", { ...adultFree, history }).reason).toBe("daily-limit");
    // The same prompt again the same day (the recap opened twice) is not a second prompt.
    expect(mayShowPlus("recapLast", { ...adultFree, history })).toBe(true);
    // The next day, a fresh one.
    expect(mayShowPlus("coachLimit", { ...adultFree, history, today: add(DAY, 1) })).toBe(true);
  });

  it("Not now closes it for the rest of the day, and still uses the day's one", () => {
    const history = dismissPlusPrompt([], "coachLimit", DAY);
    expect(plusOfferDecision("coachLimit", { ...adultFree, history }).reason).toBe("dismissed-today");
    expect(plusOfferDecision("recapLast", { ...adultFree, history }).reason).toBe("daily-limit");
    expect(mayShowPlus("coachLimit", { ...adultFree, history, today: add(DAY, 1) })).toBe(true);
  });

  it("only unrequested prompts are recorded; old records are dropped", () => {
    expect(recordPlusPrompt([], "profileCard", DAY)).toEqual([]);
    expect(recordPlusPrompt([], "previewMealIdeas", DAY)).toEqual([]);
    const old = [{ entry: "recapLast", day: add(DAY, -40) }];
    expect(recordPlusPrompt(old, "coachLimit", DAY)).toEqual([{ entry: "coachLimit", day: DAY }]);
    expect(recordPlusPrompt(recordPlusPrompt([], "coachLimit", DAY), "coachLimit", DAY)).toHaveLength(1);
  });

  it("reads a saved history safely", () => {
    expect(parsePromptHistory(null)).toEqual([]);
    expect(parsePromptHistory("x")).toEqual([]);
    expect(parsePromptHistory([{ entry: "coachLimit", day: DAY }, { entry: "nope", day: DAY }, { entry: "recapLast", day: "soon" }, null, { entry: "recapLast", day: DAY, dismissed: true, extra: 1 }]))
      .toEqual([{ entry: "coachLimit", day: DAY }, { entry: "recapLast", day: DAY, dismissed: true }]);
  });
});

describe("the streak freeze line: at most once in any 7 days", () => {
  // The rule itself, with streak freezes counted as built (isBuilt): it must hold the day they ship.
  const allBuilt = () => true;
  const check = (history, today) => plusOfferDecision("streakFreeze", { ...adultFree, history, today, isBuilt: allBuilt }).reason;
  it("waits 7 days after it showed", () => {
    const shown = [{ entry: "streakFreeze", day: DAY }];
    for (let n = 1; n <= 6; n++) expect(check(shown, add(DAY, n))).toBe("streak-weekly");
    expect(check(shown, add(DAY, 7))).toBe("show");
  });
  it("a Not now still counts as shown for the week", () => {
    const closed = [{ entry: "streakFreeze", day: DAY, dismissed: true }];
    expect(check(closed, add(DAY, 3))).toBe("streak-weekly");
  });
  it("is still held today, as streak freezes are not built", () => {
    expect(plusOfferDecision("streakFreeze", adultFree).reason).toBe(PLUS_BENEFITS.find((b) => b.id === "streakFreezes").built ? "show" : "not-built");
  });
});

describe("deciding and recording are one step", () => {
  it("records an unrequested entry the moment it may show, and nothing else", () => {
    const r = decideAndRecord("coachLimit", adultFree);
    expect(r.show).toBe(true);
    expect(r.history).toEqual([{ entry: "coachLimit", day: DAY }]);
    expect(decideAndRecord("profileCard", adultFree).history).toEqual([]);
    expect(decideAndRecord("coachLimit", { ...adultFree, adult: false }).history).toEqual([]);
  });
  it("two entry points deciding at once: the second sees the first's record and stays hidden", () => {
    const a = decideAndRecord("coachLimit", adultFree);
    const b = decideAndRecord("recapLast", { ...adultFree, history: a.history });
    expect(b.show).toBe(false);
    expect(b.history).toEqual(a.history);
    expect(holdsTodaysPrompt("coachLimit", { ...adultFree, history: a.history })).toBe(true);
    expect(holdsTodaysPrompt("recapLast", { ...adultFree, history: a.history })).toBe(false);
  });
  it("if two records were ever written for one day, only the first ever shows", () => {
    const two = [{ entry: "coachLimit", day: DAY }, { entry: "recapLast", day: DAY }];
    expect(plusOfferDecision("coachLimit", { ...adultFree, history: two }).show).toBe(true);
    expect(plusOfferDecision("recapLast", { ...adultFree, history: two }).show).toBe(false);
  });

  // Property: random 30-day runs of entry points deciding (one at a time or two at once against the same stale
  // history, as two screens could), Not now taps, busy moments and an unknown standing, saved and read back as the
  // phone does. On every day at most one unrequested entry ever shows, and the streak line never twice in 7 days.
  it("on any day at most one unrequested entry shows, whatever the timing (3,000 random runs)", () => {
    const UNREQ = PLUS_ENTRY_IDS.filter((e) => isUnrequested(e));
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
    for (let run = 0; run < 3000; run++) {
      let history = [];
      const shownOn = new Map();
      const streakDays = [];
      for (let d = 0; d < 30; d++) {
        const today = add(DAY, d);
        const steps = 1 + Math.floor(rnd() * 5);
        for (let k = 0; k < steps; k++) {
          const input = () => ({ ...adultFree, history, today, isBuilt: () => true, hasPlus: rnd() < 0.1 ? null : false, where: rnd() < 0.1 ? { ...PLUS_NOWHERE_BUSY, workout: true } : PLUS_NOWHERE_BUSY });
          const roll = rnd();
          if (roll < 0.15 && history.length) {
            history = dismissPlusPrompt(history, pick(UNREQ), today);
          } else if (roll < 0.45) {
            // Two screens at once: both decided against the same history, then each records against the latest.
            const a = pick(UNREQ), b = pick(UNREQ);
            const stale = input();
            const da = plusOfferDecision(a, stale).show, db = plusOfferDecision(b, stale).show;
            if (da) history = decideAndRecord(a, input()).history;
            if (db) history = decideAndRecord(b, input()).history;
          } else {
            history = decideAndRecord(pick(UNREQ), input()).history;
          }
          history = parsePromptHistory(JSON.parse(JSON.stringify(history)));
          // What is drawn: an unrequested entry only once it holds the day's record.
          const drawn = UNREQ.filter((e) => holdsTodaysPrompt(e, { ...adultFree, history, today, isBuilt: () => true }));
          expect(drawn.length).toBeLessThanOrEqual(1);
          for (const e of drawn) shownOn.set(today, new Set([...(shownOn.get(today) ?? []), e]));
        }
        expect((shownOn.get(today) ?? new Set()).size).toBeLessThanOrEqual(1);
        if (shownOn.get(today)?.has("streakFreeze")) streakDays.push(d);
      }
      for (let i = 1; i < streakDays.length; i++) expect(streakDays[i] - streakDays[i - 1]).toBeGreaterThanOrEqual(STREAK_FREEZE_LINE_EVERY_DAYS);
    }
  }, 60_000);
});

describe("whether they have Plus: known once the server row and the store have both answered", () => {
  // The store's reply: "answered" (asked, and it replied with their Plus or with none), "unreachable" (offline, an error,
  // not logged in, or not set up in this build), or null while it is asked.
  const known = { row: "success", store: "success", storeReply: "answered" };
  it("an answer of no Plus is known: a free or former member", () => {
    expect(plusKnown({ ...known, kind: "free" })).toBe(false);
    expect(plusKnown({ ...known, kind: "ended" })).toBe(false);
    expect(plusKnown({ ...known, kind: "plus" })).toBe(true);
    for (const kind of ["unavailable", "youth", null]) expect(plusKnown({ ...known, kind })).toBeNull();
  });
  it("a free adult whose store and row have answered is offered Plus at every offer, under the owner's rules", () => {
    const hasPlus = plusKnown({ ...known, kind: "free" });
    for (const entry of PLUS_ENTRY_IDS) {
      if (entryKind(entry) === "screen") continue;
      const r = decideAndRecord(entry, { ...adultFree, hasPlus, isBuilt: () => true });
      expect({ entry, show: r.show }).toEqual({ entry, show: true });
      expect(r.history).toEqual(isUnrequested(entry) ? [{ entry, day: DAY }] : []);
    }
  });
  const unknown = {
    "loading (row)": { ...known, row: "pending" },
    "loading (store)": { ...known, store: "pending", storeReply: null },
    "error (row)": { ...known, row: "error" },
    "error (store query)": { ...known, store: "error", storeReply: null },
    "offline or an error inside the store (unreachable)": { ...known, storeReply: "unreachable" },
    "store not set up in this build (no key: unreachable, and the standing reads unavailable)": { ...known, storeReply: "unreachable", kind: "unavailable" },
  };
  for (const [name, state] of Object.entries(unknown)) {
    it(`${name}: no offer offers or records anything`, () => {
      // The phone reads "free" while it waits; that must not count as free.
      const hasPlus = plusKnown({ kind: "free", ...state });
      expect(hasPlus).toBeNull();
      for (const entry of PLUS_ENTRY_IDS) {
        if (entryKind(entry) === "screen") continue;
        const r = decideAndRecord(entry, { ...adultFree, hasPlus, isBuilt: () => true });
        expect(r.show).toBe(false);
        expect(r.history).toEqual([]);
      }
    });
  }
  it("a Plus member is never offered Plus, loading, offline or answered", () => {
    for (const state of [{ ...known, store: "pending", storeReply: null }, { ...known, storeReply: "unreachable" }, known]) {
      const hasPlus = plusKnown({ ...state, kind: "plus" });
      for (const entry of PLUS_ENTRY_IDS) if (entryKind(entry) !== "screen") expect(plusOfferDecision(entry, { ...adultFree, hasPlus, isBuilt: () => true }).show).toBe(false);
    }
  });
});

describe("the yearly saving, exactly", () => {
  it("£4.99 a month and £37.99 a year saves £21.89 (36%, rounded down)", () => {
    expect(yearlySaving(CATALOGUE_MONEY.monthly, CATALOGUE_MONEY.annual)).toEqual({ minor: 2189, currency: "GBP", percent: 36 });
    expect(formatMoney({ minor: 2189, currency: "GBP" })).toBe("£21.89");
    expect(yearlySavingLine({ monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } }))
      .toBe("Save £21.89 a year compared with monthly");
  });

  it("rounds the percent down, never up", () => {
    // 59.88 - 37.99 = 21.89; 21.89 / 59.88 = 36.56%.
    expect(yearlySaving({ minor: 499, currency: "GBP" }, { minor: 3799, currency: "GBP" }).percent).toBe(36);
    expect(yearlySaving({ minor: 1000, currency: "GBP" }, { minor: 11999, currency: "GBP" }).percent).toBe(0);
  });

  it("works from the store's own prices, without floating point drift", () => {
    expect(storeMoney({ price: 4.99, currencyCode: "GBP" })).toEqual({ minor: 499, currency: "GBP" });
    expect(storeMoney({ price: 0.29, currencyCode: "GBP" })).toEqual({ minor: 29, currency: "GBP" });
    expect(yearlySaving(storeMoney({ price: 5.99, currencyCode: "EUR" }), storeMoney({ price: 44.99, currencyCode: "EUR" }))).toEqual({ minor: 2689, currency: "EUR", percent: 37 });
    expect(storeMoney({ price: 800, currencyCode: "JPY" })).toEqual({ minor: 800, currency: "JPY" });
  });

  it("shows no saving when it is not positive, the currencies differ, or a price is missing", () => {
    expect(yearlySaving({ minor: 499, currency: "GBP" }, { minor: 5988, currency: "GBP" })).toBeNull();
    expect(yearlySaving({ minor: 499, currency: "GBP" }, { minor: 6000, currency: "GBP" })).toBeNull();
    expect(yearlySaving({ minor: 499, currency: "GBP" }, { minor: 3799, currency: "EUR" })).toBeNull();
    expect(yearlySaving(null, { minor: 3799, currency: "GBP" })).toBeNull();
    expect(yearlySavingLine({ monthly: null, annual: { price: 37.99, currencyCode: "GBP" } })).toBeNull();
    expect(yearlySavingLine({ monthly: { price: 4.99, currencyCode: "USD" }, annual: { price: 37.99, currencyCode: "GBP" } })).toBeNull();
    expect(storeMoney({ price: 4.99, currencyCode: "NOTACURRENCY" })).toBeNull();
    expect(storeMoney({ price: 0, currencyCode: "GBP" })).toBeNull();
  });
});

describe("free versus Plus: one list", () => {
  it("is the owner's rows, in his order: his six of 24 December, then Whoop and Oura for later", () => {
    expect(PLUS_COMPARISON.map((r) => r.id)).toEqual(["coach", "streakFreezes", "cosmetics", "insights", "history", "mealIdeas", "wearables"]);
    const rows = comparisonRows({ packPrice: "£1.99" });
    expect(rows.map((r) => [r.free, r.plus])).toEqual([
      ["10 a day", "40 a day"],
      ["Earned with your streak", "2 more a month"],
      ["Buy the ones you want, £1.99 each", "All packs included"],
      ["Your everyday numbers", "Longer trends, and notes after each session"],
      ["Everything you log, always kept", "90‑day and 1‑year views"],
      ["Simple ideas when you log", "Ideas that fit what’s left of your day"],
      ["Not included", "Connect them to 4Core"],
    ]);
  });

  it("Whoop and Oura: not built, always tagged Coming later, never holding the flag back and never promised today", () => {
    const later = comparisonRows().filter((r) => r.tag !== null);
    expect(later.map((r) => r.id)).toEqual(["wearables"]);
    expect(laterComparisonRows()).toEqual(["wearables"]);
    expect(later[0].tag).toBe("Coming later");
    expect(later[0].built).toBe(false);
    expect(later[0].spoken).toBe("Whoop and Oura, coming later. Free: Not included. With Plus: Connect them to 4Core.");
    expect(unbuiltComparisonRows()).not.toContain("wearables");
    // Every row without the tag is a promise for today; only those count towards switching Plus on.
    for (const r of comparisonRows()) if (r.tag === null) expect(r.built || unbuiltComparisonRows().includes(r.id)).toBe(true);
  });

  it("Whoop and Oura has no entry point, preview or feature of its own", () => {
    expect(JSON.stringify(PLUS_ENTRY_POINTS)).not.toMatch(/wearable|whoop|\boura\b/i);
    expect(PLUS_PREVIEW_IDS.join(" ")).not.toMatch(/wearable|whoop|oura/i);
  });

  it("an under 18 sees the Whoop and Oura row nowhere: the paywall, the only place it is listed, never opens for them", () => {
    for (const hasPlus of [false, true, null]) {
      for (const adult of [false, null]) {
        expect(plusOfferDecision("paywall", { flagOn: true, adult, hasPlus, where: PLUS_NOWHERE_BUSY, history: [], today: "2027-01-20" }).show).toBe(false);
      }
    }
  });

  it("a frozen day never earns XP or league points, said on the row", () => {
    expect(comparisonRows()[1].note).toBe("A frozen day keeps your streak going. It never earns XP or league points.");
  });

  it("writes no pack price of its own: without the store's, the row says how packs are bought", () => {
    expect(comparisonRows()[2].free).toBe("Buy the ones you want");
    for (const r of comparisonRows()) expect(`${r.title} ${r.free} ${r.plus}`).not.toMatch(/[£$€]\s?\d/);
  });

  it("style packs read the same with and without the store's price: the price is only added", () => {
    // The paywall and its feature view say one thing: free members buy packs (at the store's price, once it gives
    // one); Plus includes them all.
    const plain = comparisonRows()[2];
    const priced = comparisonRows({ packPrice: "£1.99" })[2];
    expect(priced.free.startsWith(plain.free)).toBe(true);
    expect(priced.free).toBe(`${plain.free}, £1.99 each`);
    expect(priced.plus).toBe(plain.plus);
    expect(plain.note).toBe("Extra colours, app icons and share card styles. Looks only.");
    expect(plain.spoken).toBe("Style packs. Free: Buy the ones you want. With Plus: All packs included. Extra colours, app icons and share card styles. Looks only.");
  });

  it("Plus meal ideas promise only what is not free: ideas that fit what's left of the day's targets", () => {
    // Free meal ideas in Log food already follow the member's diet (Diet setting), and nothing handles allergies.
    const words = RESOURCES["en-GB"].plus;
    expect(words.benefits.mealIdeas.body).toBe("Ideas that fit what’s left of your day’s targets.");
    expect(words.preview.mealIdeas.body).toBe("Ideas that fit what’s left of your day’s targets.");
    for (const line of [words.benefits.mealIdeas.body, words.preview.mealIdeas.body, words.compare.mealIdeas.plus, words.paywall.fromFeature.mealIdeas]) {
      expect(line).not.toMatch(/diet|allerg/i);
    }
  });

  it("the coach row and the benefit say how describing and photos count", () => {
    const words = RESOURCES["en-GB"].plus;
    expect(words.compare.coach.note).toBe("Describing a meal or workout, or a meal photo, counts as one message.");
    expect(words.benefits.aiUses.body).toBe("Instead of {{free}}. Describing a meal or workout, or a meal photo, counts as one message.");
  });

  it("each row reads as one sentence", () => {
    expect(comparisonRows()[0].spoken).toBe("Coach messages. Free: 10 a day. With Plus: 40 a day. Describing a meal or workout, or a meal photo, counts as one message.");
    // One plain name for the daily count on every Plus surface: coach messages, never “AI uses”, which means nothing to
    // someone who has not used the coach yet. (The coach's own limit line is the coach's, and keeps its words.)
    expect(JSON.stringify(comparisonRows()) + profileOffer().line + storyOffer().line).not.toMatch(/AI uses|look pack/i);
    // The coach's own limit line and counter use the same name, so a member at the limit meets one word.
    expect(capReachedText("00:00")).toBe("You’ve used today’s 10 coach messages. Back tomorrow: they reset at 00:00.");
    expect(usesLeftText(1)).toBe("1 message left today");
    // No member-facing string in any language file says “AI uses” any more (the coach file included).
    const dir = join(import.meta.dir, "..", "languages", "en-GB");
    for (const f of readdirSync(dir)) expect({ f, aiUses: /\bAI uses?\b/i.test(readFileSync(join(dir, f), "utf8")) }).toEqual({ f, aiUses: false });
    expect(profileOffer().line).toBe("40 coach messages a day instead of 10. Everything you use now stays free.");
    expect(storyOffer().line).toBe("4Core Plus gives you 40 coach messages a day. Everything here stays free.");
    // The hyphenated periods never break at the hyphen.
    expect(comparisonRows().find((r) => r.id === "history").plus).not.toContain("-");
  });

  it("says which rows are built", () => {
    expect(unbuiltComparisonRows()).toEqual(PLUS_COMPARISON.filter((r) => !r.features.every(built)).map((r) => r.id));
    expect(unbuiltComparisonRows()).not.toContain("coach");
  });
});

// Training-day and rest-day targets are free today. The owner (24 December 2026): nothing that is free moves to Plus
// without his say. So no tier reaches them, and nothing on the Plus list names them.
describe("training-day targets stay free", () => {
  it("are worked out from the profile and age alone: no tier, no Plus, the same for a free adult and a Plus adult", () => {
    expect(profileDayTargets.length).toBe(3);
    expect(trainingAndRestTargets.length).toBe(2);
    const src = readFileSync(join(import.meta.dir, "../src/plan-nutrition.ts"), "utf8");
    expect(src).not.toMatch(/from "\.\/plus(-offers)?\.ts"|\bPlus\b|hasPlus|tier/);
  });

  it("a 16 year old gets training-day targets too", () => {
    const { training, rest } = trainingAndRestTargets(JAKE_PROFILE, 16);
    expect(training.kcal).toBeGreaterThan(rest.kcal);
    expect(training).toEqual(profileDayTargets(JAKE_PROFILE, 16, true));
  });

  it("are not on the Plus list, as a feature or a row", () => {
    expect(PLUS_BENEFITS.map((b) => b.id).join(" ")).not.toMatch(/macro|target|trainingDay/i);
    expect(PLUS_COMPARISON.map((r) => r.id).join(" ")).not.toMatch(/macro|target|trainingDay/i);
    for (const r of comparisonRows()) expect(`${r.title} ${r.plus}`).not.toMatch(/macro|training day|target/i);
  });
});

describe("the words", () => {
  const leaves = (node, path = []) => (typeof node === "string" ? [[path.join("."), node]] : Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k])));
  const plusStrings = () => Object.values(RESOURCES).flatMap((files) => (files.plus ? leaves(files.plus) : []));

  it("the coach card says what the owner asked for", () => {
    expect(coachLimitOffer()).toEqual({ line: "Get 40 a day with 4Core Plus", seePlus: "See Plus", notNow: "Not now" });
  });

  it("every offer has Not now beside See Plus, except the standing Profile card", () => {
    for (const o of [coachLimitOffer(), storyOffer(), streakFreezeOffer()]) expect(o.notNow).toBe("Not now");
    expect(profileOffer().seePlus).toBe("See Plus");
    for (const id of PLUS_PREVIEW_IDS) expect(featurePreview(id).back).toBe("Back");
  });

  const URGENCY = [/hurry/i, /last chance/i, /only today/i, /today only/i, /ends? soon/i, /limited[- ]time/i, /don[’']t miss/i, /act now/i, /before it[’']s gone/i, /countdown/i, /\bexpires?\b/i, /\bnow or never\b/i, /\bonly \d+ left\b/i, /\bhours? left\b/i];
  const HEALTH = [/boost/i, /improv/i, /enhanc/i, /\bburn/i, /\bheal/i, /\bcure/i, /\btreat/i, /\bprevent/i, /detox/i, /immun/i, /clinical/i, /proven/i, /lose weight/i, /fat loss/i, /\bhealthier\b/i];

  it("no Plus line in any language says forever, a health claim or pressure", () => {
    const hits = [];
    for (const [key, line] of plusStrings()) {
      for (const p of [/forever/i, ...URGENCY, ...HEALTH, ...PLUS_BANNED_WORDS]) if (p.test(line)) hits.push(`${key}: ${line}`);
    }
    expect(hits).toEqual([]);
  });

  it("“Free for everyone” stays true: every offer line says nothing free is taken away, or adds only", () => {
    expect(storyOffer().line).toMatch(/stays free/);
    expect(profileOffer().line).toMatch(/stays free/);
  });

  it("the coach itself still never sells: its limit line and its instructions say nothing of Plus", () => {
    expect(sellsPlus(capReachedText("00:00", 10))).toBe(false);
    expect(sellsPlus(capReachedText("00:00", 40))).toBe(false);
    for (const age of [16, 30]) expect(sellsPlus(coachSystemPrompt(age))).toBe(false);
  });
});

describe("never in a push notification or an email", () => {
  const root = join(import.meta.dir, "..", "..", "..");
  const SELLS = /4 ?core ?plus|\bplus\b|upgrad|subscri|premium|paywall|£|\bprice/i;
  it.each([
    "packages/core/src/push-text.ts",
    "packages/core/src/push.ts",
    "packages/api/src/email-templates.ts",
    "packages/core/languages/en-GB/notifications.json",
    "packages/core/languages/en-GB/emails.json",
    // The notifications inbox (main, flag notificationsInbox) lists what pushes said, with words of its own around them.
    "packages/core/src/inbox.ts",
    "packages/core/languages/en-GB/inbox.json",
  ])("%s never mentions Plus, a price or upgrading", (file) => {
    const text = readFileSync(join(root, file), "utf8");
    expect(text.match(SELLS)).toBeNull();
    expect(text).not.toMatch(/plus-offers|["']plus:/);
  });
});

// The same rule for every other word that reaches a member outside the app: the home screen and lock screen widgets,
// notifications the phone builds itself (push permission and channel, rest alerts, the run's spoken splits) and our own
// native modules. Code names such as `subscribe` are not words a member sees, so only text is read: the strings in
// each file (comments left out), and the language lines each file reads by key.
describe("never in a widget, a notification made on the phone or a native module", () => {
  const root = join(import.meta.dir, "..", "..", "..");
  const SELLS = /4 ?core ?plus|\bplus\b|upgrad|subscri|premium|paywall|£|\bprice/i;
  const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])) : []);
  const TEXT_FILE = /\.(ts|tsx|kt|swift|xml|json)$/;
  const FILES = [
    ...walk(join(root, "apps/mobile/src/widgets")),
    ...walk(join(root, "apps/mobile/modules")),
    ...[
      "apps/mobile/src/lib/push.ts",
      "apps/mobile/src/lib/rest-timer.ts",
      "apps/mobile/src/lib/run-cues.ts",
      "apps/mobile/src/lib/home-widget.ts",
      "apps/mobile/src/lib/outside-alerts.ts",
      "apps/mobile/src/lib/outside-app.ts",
      "packages/core/src/run-cues.ts",
      "packages/core/src/home-widget.ts",
      "packages/core/src/outside-app.ts",
      "packages/core/languages/en-GB/cues.json",
    ].map((f) => join(root, f)),
  ].filter((f) => TEXT_FILE.test(f) && existsSync(f) && !f.includes("node_modules"));

  /** The string literals in a source file, with // and block comments (and XML comments) left out. */
  const stringsIn = (text, xml) => {
    if (xml) return [text.replace(/<!--[\s\S]*?-->/g, "")];
    const out = [];
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "/" && text[i + 1] === "/") { while (i < text.length && text[i] !== "\n") i++; continue; }
      if (ch === "/" && text[i + 1] === "*") { const end = text.indexOf("*/", i + 2); i = end < 0 ? text.length : end + 1; continue; }
      // Swift and Kotlin multi-line strings ("""), read whole, across lines.
      if (text.startsWith('"""', i)) {
        const end = text.indexOf('"""', i + 3);
        out.push(text.slice(i + 3, end < 0 ? text.length : end));
        i = end < 0 ? text.length : end + 2;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        let s = "";
        for (i++; i < text.length && text[i] !== ch; i++) {
          if (text[i] === "\\") { s += text[i + 1] ?? ""; i++; } else s += text[i];
          if (ch !== "`" && text[i] === "\n") break;
        }
        out.push(s);
      }
    }
    return out;
  };

  const lines = RESOURCES["en-GB"];
  const leavesOf = (node, path) => (typeof node === "string" ? [[path, node]] : node && typeof node === "object" ? Object.entries(node).flatMap(([k, v]) => leavesOf(v, `${path}.${k}`)) : []);
  /** The language lines a key in the source reads: "ns:a.b", its _one and _other forms, or every line under a `ns:a.${x}` prefix. */
  const linesFor = (key) => {
    const m = /^([a-zA-Z]+):([\w.]*)(\$\{)?/.exec(key);
    if (!m || !lines[m[1]]) return [];
    const parts = m[2].replace(/\.$/, "").split(".").filter(Boolean);
    const last = parts.pop();
    let node = lines[m[1]];
    for (const p of parts) node = node?.[p];
    if (!node || typeof node !== "object") return [];
    const at = `${m[1]}:${parts.join(".")}`;
    if (m[3]) return leavesOf(last === undefined ? node : node[last], `${at}.${last ?? ""}`);
    return Object.entries(node).filter(([k]) => k === last || k === `${last}_one` || k === `${last}_other`).flatMap(([k, v]) => leavesOf(v, `${at}.${k}`));
  };

  it("reads every kind of string, comments left out", () => {
    const sells = (text, xml = false) => stringsIn(text, xml).some((s) => SELLS.test(s));
    // Swift and Kotlin multi-line strings, with the mention after the first line.
    expect(sells('let body = """\n  Your rest is up.\n  Try 4Core Plus for more.\n  """\nlet x = "ok"')).toBe(true);
    expect(sells('val body = """\nRest done.\nUpgrade today\n"""')).toBe(true);
    expect(stringsIn('let a = """\nline one\nline two\n"""\nlet b = "after"')).toEqual(["\nline one\nline two\n", "after"]);
    // One-line strings in each language, and none from comments or code names.
    expect(sells('Text("Try 4Core Plus")')).toBe(true);
    expect(sells("const a = 'Go premium';")).toBe(true);
    expect(sells("const a = `Upgrade ${x}`;")).toBe(true);
    expect(sells('<string name="a">4Core Plus</string>', true)).toBe(true);
    expect(sells("// Try 4Core Plus\n/* upgrade */ subscribe(premiumTier)")).toBe(false);
    expect(sells("<!-- 4Core Plus -->", true)).toBe(false);
  });

  it("finds the files: widgets, native modules and the phone's own notifications", () => {
    const names = FILES.map((f) => f.slice(root.length + 1));
    for (const f of ["apps/mobile/src/widgets/TodayCores.tsx", "apps/mobile/src/widgets/RestActivity.tsx", "apps/mobile/src/lib/push.ts", "apps/mobile/src/lib/rest-timer.ts", "packages/core/src/run-cues.ts"]) expect(names).toContain(f);
    expect(names.some((f) => f.startsWith("apps/mobile/modules/") && f.endsWith(".kt"))).toBe(true);
    expect(names.some((f) => f.startsWith("apps/mobile/modules/") && f.endsWith(".swift"))).toBe(true);
  });

  it("no string in them, and no language line they read, mentions Plus, a price or upgrading", () => {
    const hits = [];
    let read = 0;
    for (const file of FILES) {
      const name = file.slice(root.length + 1);
      const text = readFileSync(file, "utf8");
      const strings = file.endsWith(".json") ? leavesOf(JSON.parse(text), "").map(([, v]) => v) : stringsIn(text, file.endsWith(".xml"));
      for (const s of strings) {
        if (SELLS.test(s) || /plus-offers|^plus:/.test(s)) hits.push(`${name}: ${s}`);
        for (const [key, line] of linesFor(s)) {
          read++;
          if (SELLS.test(line)) hits.push(`${name} reads ${key}: ${line}`);
        }
      }
    }
    expect(hits).toEqual([]);
    // The keys are really followed: rest alerts, run splits and the widget's own lines.
    expect(read).toBeGreaterThan(10);
  });
});
