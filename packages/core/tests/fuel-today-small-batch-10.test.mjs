// Small batch 10: follow-ups on Fuel's water and Today from #218, #225 and #229. The fl oz total is the sum of the
// amounts listed with it; the Added message keeps clear of the hint and the Drinks rows, reads route values held to the
// screen, and fades in place (or not at all with Reduce Motion); a streak badge the member has passed never asks them
// to reach it; and Today's check-in says why its trend can read differently from the Body card's.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { flOzShownSum, formatWater, shownWaterSum, shownWaterTotal, spokenWaterProgress, formatWaterProgress, waterPercent } from "../src/water-units.ts";
import { buildCores, CAN_FLUID_ML, dayHydrationMl, hydrationPartsMl } from "../src/cores.ts";
import { liveCores } from "../src/fuel.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { flOzToMl, mlToFlOz } from "../src/units.ts";
import { BAR_EDGE_MAX_SHARE, clearOfFromParams, clearOfRows, clearOfRowsFromParams, clearOfRowsParams, routeEdge, TOAST_HEIGHT, toastBottomAmongRows, toastBottomClearOf, toastMotion } from "../src/display.ts";
import { badgeSections, STREAK_BADGE_DAYS, streakBadgeReached } from "../src/badge-list.ts";
import { BADGES } from "../src/game.ts";
import { REPLAY_BADGES } from "../src/game-replay.ts";
import { checkInBasisOnToday, bodyTrendLine } from "../src/body-units.ts";
import { checkInTrendWords } from "../src/nutrition-checkin.ts";

const lang = (ns) => JSON.parse(readFileSync(join(import.meta.dir, "..", "languages", "en-GB", `${ns}.json`), "utf8"));
const oz = (text) => Number(text.replace(/[^\d.]/g, ""));

// A small seeded random, so every run walks the same sequences.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const GLASS = 250;
const BOTTLE = 500;
const CUSTOM_OZ = [12, 24, 32].map((n) => Math.round(flOzToMl(n)));

describe("1. in fl oz the water total is the sum of the entries shown", () => {
  it("the reported case: 70 fl oz and a glass shown as 8 fl oz make 78, never 79", () => {
    // 70 fl oz: two Custom 24 fl oz and two 4Core cans (22 fl oz), then a 250 ml glass.
    const parts = [Math.round(flOzToMl(24)), Math.round(flOzToMl(24)), 2 * CAN_FLUID_ML];
    expect(flOzShownSum(parts)).toBe(70);
    expect(formatWater(parts.reduce((a, b) => a + b, 0), "fl-oz")).toBe("70 fl oz");
    const after = [...parts, GLASS];
    const ml = after.reduce((a, b) => a + b, 0);
    // On main the millilitres were added first and converted once: 79.
    expect(formatWater(ml, "fl-oz")).toBe("79 fl oz");
    expect(formatWater(shownWaterSum(ml, "fl-oz", after), "fl-oz")).toBe("78 fl oz");
    // And 11 + 8 is 19 (seen as 20 on iPhone).
    const two = [Math.round(flOzToMl(11)), GLASS];
    expect(oz(formatWater(shownWaterSum(two.reduce((a, b) => a + b), "fl-oz", two), "fl-oz"))).toBe(19);
  });

  it("over many sequences of Glass, Bottle, Custom and cans, the shown total equals the sum of the shown entries", () => {
    const next = rng(10);
    const target = 1_000_000; // far above, so the target's own rule never steps in
    let checked = 0;
    for (let run = 0; run < 400; run++) {
      const water = [];
      let cans = 0;
      const steps = 1 + Math.floor(next() * 25);
      for (let i = 0; i < steps; i++) {
        const r = next();
        if (r < 0.4) water.push({ amount_ml: GLASS });
        else if (r < 0.6) water.push({ amount_ml: BOTTLE });
        else if (r < 0.8) water.push({ amount_ml: CUSTOM_OZ[Math.floor(next() * 3)] });
        else if (r < 0.9) water.push({ amount_ml: Math.round(flOzToMl(1 + Math.floor(next() * 67))) });
        else cans++;
        const log = Array.from({ length: cans }, () => ({ kind: "4core", qty: 1 }));
        const total = dayHydrationMl(water, log);
        const parts = hydrationPartsMl(water, log);
        // What Fuel lists: each glass, and one line for the cans.
        const listed = water.map((w) => oz(formatWater(w.amount_ml, "fl-oz"))).reduce((a, b) => a + b, 0) + (cans ? oz(formatWater(cans * CAN_FLUID_ML, "fl-oz")) : 0);
        expect(oz(formatWater(shownWaterTotal(total, target, "fl-oz", parts), "fl-oz"))).toBe(listed);
        expect(oz(formatWaterProgress(total, target, "fl-oz", parts).split(" of ")[0])).toBe(listed);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(2000);
  });

  it("adding an entry always moves the total by exactly the amount shown on it", () => {
    const next = rng(77);
    for (let run = 0; run < 300; run++) {
      const water = [];
      let before = 0;
      for (let i = 0; i < 20; i++) {
        const ml = [GLASS, BOTTLE, ...CUSTOM_OZ][Math.floor(next() * 5)];
        water.push({ amount_ml: ml });
        const now = oz(formatWater(shownWaterSum(dayHydrationMl(water, []), "fl-oz", hydrationPartsMl(water, [])), "fl-oz"));
        expect(now - before).toBe(oz(formatWater(ml, "fl-oz")));
        before = now;
      }
    }
  });

  it("near the target, met is still decided on the millilitres: never the target's figure before it, never below after", () => {
    for (let target = 2000; target <= 4000; target += 37) {
      const targetOz = Math.round(mlToFlOz(target));
      for (let total = target - 400; total <= target + 400; total += 11) {
        // Parts that round up or down as much as they can.
        for (const parts of [[total], Array.from({ length: Math.round(total / 280) }, () => 280), Array.from({ length: Math.round(total / 241) }, () => 241)]) {
          const shown = Math.round(mlToFlOz(shownWaterTotal(total, target, "fl-oz", parts)));
          if (total < target) expect(shown).toBeLessThan(targetOz);
          else expect(shown).toBeGreaterThanOrEqual(targetOz);
          const pct = waterPercent(total, target, "fl-oz", parts);
          if (total < target) expect(pct).toBeLessThan(100);
          else expect(pct).toBe(100);
          // The percentage agrees with the total beside it.
          if (total < target) expect(pct).toBe(Math.floor((shown / targetOz) * 100 + 1e-9));
        }
      }
    }
  });

  it("millilitres and litres are as before, with or without parts", () => {
    for (const ml of [0, 250, 999, 1000, 1250, 2995, 3000, 4100]) {
      const parts = [ml];
      expect(shownWaterTotal(ml, 3000, "ml", parts)).toBe(shownWaterTotal(ml, 3000, "ml"));
      expect(waterPercent(ml, 3000, "ml", parts)).toBe(waterPercent(ml, 3000, "ml"));
      expect(formatWaterProgress(ml, 3000, "ml", parts)).toBe(formatWaterProgress(ml, 3000, "ml"));
      expect(spokenWaterProgress(ml, 3000, "ml", parts)).toBe(spokenWaterProgress(ml, 3000, "ml"));
      expect(shownWaterSum(ml, "ml", parts)).toBe(ml);
    }
  });

  it("without parts every water figure is main's, byte for byte", () => {
    for (let total = 0; total <= 4000; total += 7) {
      for (const unit of ["ml", "fl-oz"]) {
        expect(shownWaterSum(total, unit)).toBe(total);
        expect(shownWaterTotal(total, 2950, unit, undefined)).toBe(shownWaterTotal(total, 2950, unit));
      }
    }
  });

  it("the Hydration core, its progress and whether it closes do not read the parts", () => {
    const base = { kcal: 1000, kcalTarget: 2500, protein: 80, proteinTarget: 150, waterTargetMl: 2950, trainingDay: false, workoutLoggedToday: false, restDayLogged: false, sessionTime: null, sleepHours: 7, readinessScore: 60, liquidUnit: "fl-oz" };
    for (let waterMl = 0; waterMl <= 3500; waterMl += 50) {
      for (const canCount of [0, 1, 3]) {
        const plain = buildCores({ ...base, waterMl, canCount });
        const parts = buildCores({ ...base, waterMl, canCount, hydrationPartsMl: [waterMl, canCount * CAN_FLUID_ML] });
        const h = (c) => c.find((x) => x.id === "hydration");
        expect(h(parts).value).toBe(h(plain).value);
        expect(h(parts).closed).toBe(h(plain).closed);
        // Every other core is untouched.
        for (const id of ["energy", "performance", "recovery"]) expect(parts.find((x) => x.id === id)).toEqual(plain.find((x) => x.id === id));
      }
    }
  });

  it("Today's tile and the Hydration line follow the same rule as Fuel, and the core's own progress is unchanged", () => {
    const base = { profile: JAKE_PROFILE, age: 30, trainingDay: false, workoutLoggedToday: false, fallbackRecovery: 64, liquidUnit: "fl-oz" };
    const can = { id: "c1", date: "2026-12-10", time: "15:00", meal: "snack", kind: "4core", name: "The Citrus One", servingLabel: "1 can", qty: 1, nutrients: { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 }, source: "scan", pts: 0 };
    const next = rng(5);
    for (let run = 0; run < 200; run++) {
      const water = Array.from({ length: Math.floor(next() * 14) }, () => ({ amount_ml: [GLASS, BOTTLE, ...CUSTOM_OZ][Math.floor(next() * 5)] }));
      const entries = next() < 0.5 ? [can] : [];
      const waterMl = water.reduce((a, w) => a + w.amount_ml, 0);
      const live = liveCores({ ...base, entries, waterMl, waterPartsMl: water.map((w) => w.amount_ml) });
      const main = liveCores({ ...base, entries, waterMl });
      const total = dayHydrationMl(water, entries);
      const parts = hydrationPartsMl(water, entries);
      expect(live.hydrationShown).toBe(waterPercent(total, live.targets.waterMl, "fl-oz", parts));
      expect(live.details.hydration).toBe(formatWaterProgress(total, live.targets.waterMl, "fl-oz", parts));
      expect(live.hydration).toBe(main.hydration);
      expect(live.targets).toEqual(main.targets);
    }
  });
});

describe("2. the Added message keeps clear of the hint and the Drinks rows, and reads route values held to the screen", () => {
  // An iPhone 17, 874 pt tall, with the toast's usual place 130 pt up: it covers 692 to 744.
  const H = 874;
  const usual = 34 + 96;
  const at = (clearOf) => toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf, topLimit: 62, gap: 8 });
  const covers = (bottom, e) => e.bottom > H - bottom - TOAST_HEIGHT && e.top < H - bottom;

  it("with a gap between the Drinks list and the entries, it no longer sits over the hint or the first drink row", () => {
    // The total, Glass and Bottle, the Drinks list, the hint line, then the entries reaching the usual place.
    const total = { top: 200, bottom: 280 };
    const buttons = { top: 290, bottom: 340 };
    const drinks = { top: 352, bottom: 520 };
    const entries = { top: 532, bottom: 760 }; // the hint line (532 to 552) and the chips with room for one more
    const hint = { top: 532, bottom: 552 };
    // On main only the buttons and the chips were kept clear: it went into the gap over the hint and the last drink row.
    const before = at(clearOfRows([buttons, { top: 560, bottom: 760 }], { keep: total, under: 116 }));
    expect(covers(before, hint) || covers(before, drinks)).toBe(true);
    const now = at(clearOfRows([buttons, drinks, entries], { keep: total, under: 116 }));
    for (const e of [total, buttons, drinks, hint, entries]) expect(covers(now, e)).toBe(false);
  });

  it("with no room anywhere it still lands on screen, under the bar", () => {
    const rows = [{ top: 120, bottom: 300 }, { top: 300, bottom: 600 }, { top: 600, bottom: 874 }];
    const b = at(clearOfRows(rows, { under: 116 }));
    expect(b).toBe(H - (116 + 8 + TOAST_HEIGHT));
    expect(H - b - TOAST_HEIGHT).toBeGreaterThanOrEqual(0);
  });

  it("a hand-made link with huge or negative values is held to the screen", () => {
    const value = "300,350;100000,100050;-500,20|0,99999|10000";
    const raw = clearOfRowsFromParams(value);
    // Unheld, the bar's edge alone puts the message off the top of the screen.
    expect(H - toastBottomAmongRows({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf: { ...raw, under: 10000 } }) - TOAST_HEIGHT).toBeGreaterThanOrEqual(0);
    const held = clearOfRowsFromParams(value, H);
    expect(held.under).toBe(H * BAR_EDGE_MAX_SHARE);
    for (const r of held.rows) {
      expect(r.top).toBeGreaterThanOrEqual(0);
      expect(r.bottom).toBeLessThanOrEqual(H);
    }
    // The row wholly off screen is left out; the one crossing the top is cut at 0.
    expect(held.rows).toEqual([{ top: 300, bottom: 350 }, { top: 0, bottom: 20 }]);
    expect(held.keep).toEqual({ top: 0, bottom: H });
    const b = at(held);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(H - b - TOAST_HEIGHT).toBeGreaterThanOrEqual(0);
    expect(clearOfFromParams("-40", "99999", H)).toEqual({ top: 0, bottom: H });
    expect(clearOfFromParams("5000", "6000", H)).toBeUndefined();
  });

  it("values the app writes itself come back unchanged", () => {
    const c = clearOfRows([{ top: 300, bottom: 344 }, { top: 352, bottom: 520 }], { keep: { top: 200, bottom: 280 }, under: 116 });
    expect(clearOfRowsFromParams(clearOfRowsParams(c).clearRows, H)).toEqual(c);
    expect(clearOfFromParams("300", "344", H)).toEqual({ top: 300, bottom: 344 });
    expect(routeEdge(437, H)).toBe(437);
    expect(routeEdge(-1, H)).toBe(0);
    expect(routeEdge(1e9, H)).toBe(H);
  });

  it("a placed message fades in place; with Reduce Motion nothing moves; others rise as before", () => {
    expect(toastMotion({ placed: true, still: false })).toBe("fade");
    expect(toastMotion({ placed: false, still: false })).toBe("rise");
    expect(toastMotion({ placed: true, still: true })).toBe("none");
    expect(toastMotion({ placed: false, still: true })).toBe("none");
  });
});

describe("3. a streak badge the member has passed never asks them to reach it", () => {
  const rowOf = (sections, id) => sections.flatMap((s) => s.rows).find((r) => r.id === id);

  it("every Consistency badge has its days, read from its own line", () => {
    for (const b of BADGES.filter((x) => x.family === "Consistency")) {
      expect(STREAK_BADGE_DAYS[b.id]).toBeDefined();
      expect(b.how).toContain(`${STREAK_BADGE_DAYS[b.id]}-day`);
    }
  });

  it("a 28-day streak: Two weeks strong says what they did, stays locked and is not counted", () => {
    const s = badgeSections([{ code: "consistency-7", count: 1, firstEarnedAt: null }], undefined, "kg", 28);
    const two = rowOf(s, "consistency-14");
    expect(two.earned).toBe(false);
    expect(two.count).toBe(0);
    expect(two.how).toBe("You reached a 14-day streak");
    expect(two.accessibilityLabel).toBe("Two weeks strong: locked. You reached a 14-day streak.");
    expect(two.accessibilityLabel).not.toMatch(/to earn it/);
    // Month locked is still ahead of a 28-day streak.
    expect(rowOf(s, "consistency-30").how).toBe("Reach a 30-day streak");
    expect(rowOf(s, "consistency-30").accessibilityLabel).toMatch(/not earned yet\. Reach a 30-day streak to earn it\./);
    // The count of earned badges is the same as with no streak given.
    const none = badgeSections([{ code: "consistency-7", count: 1, firstEarnedAt: null }], undefined, "kg");
    expect(s.flatMap((x) => x.rows).filter((r) => r.earned).length).toBe(none.flatMap((x) => x.rows).filter((r) => r.earned).length);
  });

  it("only streak badges change, only at or past their days, and an earned one reads as earned", () => {
    expect(streakBadgeReached("consistency-14", 13)).toBe(false);
    expect(streakBadgeReached("consistency-14", 14)).toBe(true);
    expect(streakBadgeReached("strength-first", 1000)).toBe(false);
    expect(streakBadgeReached("consistency-14", NaN)).toBe(false);
    const s = badgeSections([{ code: "consistency-14", count: 2, firstEarnedAt: null }], undefined, "kg", 400);
    expect(rowOf(s, "consistency-14").accessibilityLabel).toMatch(/earned 2 times/);
    for (const id of Object.keys(STREAK_BADGE_DAYS)) if (id !== "consistency-14") expect(rowOf(s, id).how).toMatch(/^You reached/);
    // With no streak the list is main's.
    const main = badgeSections([]);
    expect(badgeSections([], undefined, "kg", 0)).toEqual(main);
  });

  it("no badge is given here: the game's own list of badges it gives is unchanged", () => {
    expect(REPLAY_BADGES.filter((b) => b.startsWith("consistency-"))).toEqual(["consistency-7", "consistency-30", "consistency-100", "consistency-365"]);
  });

  it("the new line is plain, with no em dash", () => {
    const line = lang("game").badgeList.reachedA11y;
    expect(line).toBe("{{name}}: locked. {{how}}.");
    expect(line).not.toMatch(/—/);
  });
});

describe("4. Today's check-in says why its trend can differ from the Body card's", () => {
  it("the reported case: “down about 0.4 kg a week” beside “Trend: down 0.5 kg a week” shows the line", () => {
    expect(checkInTrendWords(-0.4, "kg")).toMatch(/0\.4 kg/);
    expect(bodyTrendLine("weight", -0.5, { weight: "kg", waist: "cm" }, 28, { short: true })).toBe("Trend: down 0.5 kg a week");
    expect(checkInBasisOnToday({ checkInKgWeek: -0.4, bodyPerWeekKg: -0.5, unit: "kg" })).toBe(true);
    // And in pounds, where 0.4 and 0.5 kg are 0.9 and 1.1 lb.
    expect(checkInBasisOnToday({ checkInKgWeek: -0.4, bodyPerWeekKg: -0.5, unit: "lb" })).toBe(true);
  });

  it("figures that read the same need no line, in either unit", () => {
    expect(checkInBasisOnToday({ checkInKgWeek: -0.44, bodyPerWeekKg: -0.41, unit: "kg" })).toBe(false);
    expect(checkInBasisOnToday({ checkInKgWeek: 0.01, bodyPerWeekKg: -0.02, unit: "kg" })).toBe(false); // both steady
    expect(checkInBasisOnToday({ checkInKgWeek: -0.5, bodyPerWeekKg: -0.5, unit: "lb" })).toBe(false);
    // One up, one down always differs.
    expect(checkInBasisOnToday({ checkInKgWeek: 0.2, bodyPerWeekKg: -0.2, unit: "kg" })).toBe(true);
  });

  it("no line while the Body card shows no trend", () => {
    for (const body of [null, undefined, NaN]) expect(checkInBasisOnToday({ checkInKgWeek: -0.4, bodyPerWeekKg: body, unit: "kg" })).toBe(false);
  });

  it("agrees with the words each card writes, over many pairs", () => {
    const next = rng(3);
    for (let i = 0; i < 5000; i++) {
      const a = Math.round((next() * 3 - 1.5) * 100) / 100;
      const b = Math.round((next() * 3 - 1.5) * 100) / 100;
      for (const unit of ["kg", "lb"]) {
        const ci = checkInTrendWords(a, unit);
        const body = bodyTrendLine("weight", b, { weight: unit, waist: "cm" }, 28, { short: true });
        const dir = (s) => (/down/.test(s) ? "down" : /up/.test(s) ? "up" : "steady");
        const fig = (s) => (dir(s) === "steady" ? "" : (s.match(/(\d+(?:\.\d)?)/) ?? [""])[0]);
        const differ = dir(ci) !== dir(body) || fig(ci) !== fig(body);
        expect(checkInBasisOnToday({ checkInKgWeek: a, bodyPerWeekKg: b, unit })).toBe(differ);
      }
    }
  });

  it("the line it shows is the one Body metrics already shows under its check-in", () => {
    expect(lang("screens").body.checkInBasis_other).toMatch(/smooths out daily ups and downs, so the two can differ/);
  });
});
