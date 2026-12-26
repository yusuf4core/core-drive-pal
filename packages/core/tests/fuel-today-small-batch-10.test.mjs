// Small batch 10: follow-ups on Fuel's water and Today from #218, #225 and #229. The Added message keeps clear of the
// hint and the Drinks rows, reads route values held to the screen, and fades in place (or not at all with Reduce
// Motion); and Today's check-in says why its trend can read differently from the Body card's.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BAR_EDGE_MAX_SHARE, clearOfFromParams, clearOfRows, clearOfRowsFromParams, clearOfRowsParams, routeEdge, TOAST_HEIGHT, toastBottomAmongRows, toastBottomClearOf, toastMotion } from "../src/display.ts";
import { checkInBasisOnToday, bodyTrendLine } from "../src/body-units.ts";
import { checkInTrendWords } from "../src/nutrition-checkin.ts";

const lang = (ns) => JSON.parse(readFileSync(join(import.meta.dir, "..", "languages", "en-GB", `${ns}.json`), "utf8"));

// A small seeded random, so every run walks the same pairs.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

describe("the Added message keeps clear of the hint and the Drinks rows, and reads route values held to the screen", () => {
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

describe("Today's check-in says why its trend can differ from the Body card's", () => {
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
