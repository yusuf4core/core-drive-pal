import { describe, expect, it } from "bun:test";
import { clearOfRows, edgesSpan, FLOATING_RETURN_ROOM, FOOD_DRAWN_WAIT_FRAMES, foodPlacedOnFuel, otherMealCards, mealRowsGrew, PINNED_FOOTER_ROOM_MS, pinnedFooterBottom, pinnedFooterRoomMs, TOAST_SETTLE_FRAMES, toastBottomAmongRows } from "../src/display.ts";
import { REMOVAL_SEEN_AFTER_MS, REMOVAL_SHOWN_BY_MS, SEEN_AFTER_MS, unseenRemoval } from "../src/repeat-tap.ts";
import { LAUNCH_OUTSIDE_CLEAR_MS, lateOutsideClear, outsideClearDelayMs } from "../src/outside-app.ts";

describe("food messages on Fuel", () => {
  it("are placed only with Fuel in front and for the day it shows", () => {
    expect(foodPlacedOnFuel({ fuelInFront: true, dates: ["2026-12-26"], shown: "2026-12-26" })).toBe(true);
    expect(foodPlacedOnFuel({ fuelInFront: false, dates: ["2026-12-26"], shown: "2026-12-26" })).toBe(false);
    expect(foodPlacedOnFuel({ fuelInFront: true, dates: ["2026-12-25"], shown: "2026-12-26" })).toBe(false);
    expect(foodPlacedOnFuel({ fuelInFront: true, dates: ["2026-12-26", "2026-12-25"], shown: "2026-12-26" })).toBe(false);
    expect(foodPlacedOnFuel({ fuelInFront: true, dates: [], shown: "2026-12-26" })).toBe(false);
  });

  it("wait until the meal shows the new food", () => {
    expect(mealRowsGrew({ top: 100, bottom: 200 }, { top: 100, bottom: 200 })).toBe(false);
    expect(mealRowsGrew({ top: 100, bottom: 200 }, { top: 120, bottom: 220 })).toBe(false);
    expect(mealRowsGrew({ top: 100, bottom: 200 }, { top: 100, bottom: 341 })).toBe(true);
    // An empty meal: no rows before, rows now.
    expect(mealRowsGrew(undefined, { top: 100, bottom: 200 })).toBe(true);
    expect(mealRowsGrew(undefined, undefined)).toBe(false);
  });

  it("wait at most about half a second, longer than a settle", () => {
    expect(FOOD_DRAWN_WAIT_FRAMES).toBeGreaterThan(TOAST_SETTLE_FRAMES);
    expect(FOOD_DRAWN_WAIT_FRAMES).toBeLessThanOrEqual(36);
  });
});

describe("Add above the floating Done key", () => {
  it("makes room only with the floating key and a focused field", () => {
    expect(pinnedFooterBottom({ base: 34, floatingReturn: true, focused: true })).toBe(FLOATING_RETURN_ROOM);
    expect(pinnedFooterBottom({ base: 34, floatingReturn: true, focused: false })).toBe(34);
    expect(pinnedFooterBottom({ base: 34, floatingReturn: false, focused: true })).toBe(34);
    expect(pinnedFooterBottom({ base: 80, floatingReturn: true, focused: true })).toBe(80);
  });
});

describe("the lock screen rest countdown at launch", () => {
  it("is cleared once the start has settled on iOS, and at once otherwise", () => {
    expect(outsideClearDelayMs(true, "ios")).toBe(LAUNCH_OUTSIDE_CLEAR_MS);
    expect(LAUNCH_OUTSIDE_CLEAR_MS).toBeGreaterThanOrEqual(2000);
    expect(LAUNCH_OUTSIDE_CLEAR_MS).toBeLessThanOrEqual(10_000);
    expect(outsideClearDelayMs(false, "ios")).toBe(0);
  });

  it("is cleared at once on Android, as on main", () => {
    expect(outsideClearDelayMs(true, "android")).toBe(0);
    expect(outsideClearDelayMs(false, "android")).toBe(0);
  });

  it("is not cleared late when a rest has started in the meantime", () => {
    expect(lateOutsideClear(true)).toBe(false);
    expect(lateOutsideClear(false)).toBe(true);
  });
});

// Round 2, after the UX review.

describe("two quick taps on the water entries", () => {
  // As measured on the simulator: the Removed message drawn 95 ms after the first tap. The list of entries stays where
  // it was on screen (`listTop`, the same at both taps): these are the taps on the place the removed entry was.
  const TOP = 400;
  const last = { tappedAt: 1000, shownAt: 1095, listTop: TOP };

  it("drop a removal tapped before the last one's result could have been seen and reacted to", () => {
    // The 120 ms pair, and the review's pair about 0.3 s apart (303 ms measured).
    expect(unseenRemoval(last, 1120, null, TOP)).toBe(true);
    expect(unseenRemoval(last, 1303, null, TOP)).toBe(true);
    expect(unseenRemoval(last, 1000, null, TOP)).toBe(true);
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS - 1, null, TOP)).toBe(true);
  });

  it("keep a removal tapped after that: two removals in a row stay two", () => {
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, null, TOP)).toBe(false);
    expect(unseenRemoval(last, 1500, null, TOP)).toBe(false);
    expect(unseenRemoval(last, 2500, null, TOP)).toBe(false);
  });

  it("allow more time than a repeated quick add, but under half a second in all", () => {
    expect(REMOVAL_SEEN_AFTER_MS).toBeGreaterThan(SEEN_AFTER_MS);
    expect(REMOVAL_SEEN_AFTER_MS).toBeGreaterThanOrEqual(200);
    expect(REMOVAL_SEEN_AFTER_MS).toBeLessThanOrEqual(300);
  });

  it("wait for a result not drawn yet, but never longer than REMOVAL_SHOWN_BY_MS", () => {
    const waiting = { tappedAt: 1000, shownAt: null, listTop: TOP };
    expect(unseenRemoval(waiting, 1300, null, TOP)).toBe(true);
    expect(unseenRemoval(waiting, 1000 + REMOVAL_SHOWN_BY_MS + REMOVAL_SEEN_AFTER_MS - 1, null, TOP)).toBe(true);
    expect(unseenRemoval(waiting, 1000 + REMOVAL_SHOWN_BY_MS + REMOVAL_SEEN_AFTER_MS, null, TOP)).toBe(false);
    // A result drawn very late counts from the cap.
    expect(unseenRemoval({ tappedAt: 1000, shownAt: 5000, listTop: TOP }, 1000 + REMOVAL_SHOWN_BY_MS + REMOVAL_SEEN_AFTER_MS, null, TOP)).toBe(false);
    expect(REMOVAL_SHOWN_BY_MS).toBeLessThanOrEqual(1000);
  });

  it("never hold back the first removal, a tap from before the last one, or a time that cannot be compared", () => {
    expect(unseenRemoval(null, 1000)).toBe(false);
    expect(unseenRemoval(undefined, 1000)).toBe(false);
    expect(unseenRemoval(last, 900, null, TOP)).toBe(false);
    expect(unseenRemoval(last, Number.NaN, null, TOP)).toBe(false);
    expect(unseenRemoval({ tappedAt: Number.NaN, shownAt: 1095, listTop: TOP }, 1100, null, TOP)).toBe(false);
    // A drawn time before the tap (another clock) counts from the tap.
    expect(unseenRemoval({ tappedAt: 1000, shownAt: 10, listTop: TOP }, 1000 + REMOVAL_SEEN_AFTER_MS, null, TOP)).toBe(false);
  });
});

describe("a food message next to its meal", () => {
  // An iPhone 17's window: the bar ends at 100, the usual place is 130 up from the bottom (its bottom edge at 714).
  const h = 844;
  const usual = 130;
  const th = 52;
  const place = (clearOf) => toastBottomAmongRows({ containerBottom: h, bottom: usual, toastHeight: th, clearOf, topLimit: 59, gap: 8 });
  const breakfast = { top: 200, bottom: 300 };
  const lunch = { buttons: { top: 349, bottom: 393 }, rows: { top: 405, bottom: 450 } };
  const dinner = { top: 499, bottom: 640 };
  const waterButtons = { top: 690, bottom: 734 };
  const lunchCard = edgesSpan([lunch.buttons, lunch.rows]);
  const lunchMessage = (more = {}) => clearOfRows([lunch.buttons, lunch.rows], { under: 100, lastRows: [breakfast, dinner, waterButtons], ...more });

  it("is made from the meal card's parts and every other meal card", () => {
    expect(lunchCard).toEqual({ top: 349, bottom: 450 });
    expect(edgesSpan([undefined, null, { top: 5, bottom: 1 }])).toBeUndefined();
    expect(otherMealCards([breakfast, lunchCard, dinner, { top: 700, bottom: 760 }], lunchCard)).toEqual([breakfast, dinner, { top: 700, bottom: 760 }]);
    expect(otherMealCards([breakfast, { top: 400, bottom: 420 }, undefined, { top: 5, bottom: 1 }], lunchCard)).toEqual([breakfast]);
    expect(otherMealCards([breakfast, lunchCard], lunchCard)).toEqual([breakfast]);
    expect(otherMealCards([lunchCard], lunchCard)).toEqual([]);
    const c = clearOfRows([lunch.buttons], { card: lunchCard, beside: [breakfast, undefined, dinner] });
    expect(c?.card).toEqual(lunchCard);
    expect(c?.beside).toEqual([breakfast, dinner]);
  });

  it("before: with no room just above Lunch, it went to the top of the meals, far from Lunch", () => {
    const old = h - place(lunchMessage({ within: lunch.buttons.top }));
    expect(old).toBeLessThanOrEqual(breakfast.top);
  });

  it("with no room above or below its card, the usual place only when it covers nothing but its own card", () => {
    // Here the usual place lies over the water buttons (round 4 code review), so the full search decides: clear of them
    // and of every other meal card.
    const edge = h - place(lunchMessage({ card: lunchCard, beside: [breakfast, dinner] }));
    for (const e of [waterButtons, breakfast, dinner]) expect(e.bottom <= edge - th || e.top >= edge).toBe(true);
    // With the water buttons lower down, the usual place, over nothing else.
    const lower = clearOfRows([lunch.buttons, lunch.rows], { under: 100, lastRows: [breakfast, dinner, { top: 730, bottom: 774 }], card: lunchCard, beside: [breakfast, dinner] });
    expect(place(lower)).toBe(usual);
  });

  it("sits just above its card when there is room there, clear of the card above", () => {
    const high = { top: 200, bottom: 280 };
    const edge = h - place(lunchMessage({ card: lunchCard, beside: [high, dinner] }));
    expect(edge).toBe(lunchCard.top - 8);
    expect(edge - th).toBeGreaterThanOrEqual(high.bottom);
  });

  it("else just below its card, before the usual place", () => {
    const low = { top: 530, bottom: 640 };
    const top = h - place(lunchMessage({ card: lunchCard, beside: [breakfast, low] })) - th;
    expect(top).toBe(lunchCard.bottom + 8);
    expect(top + th).toBeLessThanOrEqual(low.top);
  });

  it("never covers the meal card above it, its “Copy from yesterday” included (Dinner under Lunch)", () => {
    // Lunch's card ends at the bottom of its “Copy from yesterday” (44 tall); Dinner starts 49 below.
    const lunchWithCopy = { top: 349, bottom: 494 };
    const dinnerCard = { buttons: { top: 543, bottom: 587 }, rows: { top: 599, bottom: 700 } };
    const card = edgesSpan([dinnerCard.buttons, dinnerCard.rows]);
    const c = clearOfRows([dinnerCard.buttons, dinnerCard.rows], { under: 100, lastRows: [breakfast, lunchWithCopy], card, beside: otherMealCards([breakfast, lunchWithCopy, card], card) });
    const edge = h - place(c);
    const covers = (e) => !(e.bottom <= edge - th || e.top >= edge);
    expect(covers(lunchWithCopy)).toBe(false);
    // With no room next to Dinner, the usual place, over Dinner's own card (never its Add button).
    expect(place(c)).toBe(usual);
    expect(covers(dinnerCard.buttons)).toBe(false);
  });

  it("takes the usual place over its own meal's card rather than covering the meal card above it (as measured on the simulator)", () => {
    // Lunch with three rows near the bottom of an iPhone 17: no room above it (Breakfast ends 48 above) or below it.
    const at = { containerBottom: 874, bottom: 130, toastHeight: 52, topLimit: 62, gap: 8 };
    const buttons = { top: 411, bottom: 459 };
    const rows = { top: 471, bottom: 695 };
    const copy = { top: 707, bottom: 755 };
    const breakfastCard = { top: 98, bottom: 363 };
    const dinnerCard = { top: 803, bottom: 1087 };
    const card = edgesSpan([buttons, rows, copy]);
    const c = clearOfRows([buttons, rows], { under: 116, lastRows: [breakfastCard, copy, dinnerCard], card, beside: otherMealCards([breakfastCard, card, dinnerCard], card) });
    expect(toastBottomAmongRows({ ...at, clearOf: c })).toBe(130);
  });

  it("never lands on the water buttons when a clear place exists (round 4 code review: Breakfast near the top)", () => {
    // The reviewer's layout, in whole points: Breakfast at the top, Lunch, Dinner and Snacks below, then the water card.
    const H = 844, th = 52;
    const breakfast = { buttons: { top: 33, bottom: 81 }, rows: { top: 93, bottom: 149 }, copy: { top: 161, bottom: 205 } };
    const lunch = { top: 253, bottom: 313 }, dinner = { top: 361, bottom: 409 }, snacks = { top: 457, bottom: 501 };
    const header = { top: 549, bottom: 577 }, total = { top: 585, bottom: 629 }, glass = { top: 641, bottom: 685 };
    const hint = { top: 697, bottom: 715 }, chip = { top: 723, bottom: 759 };
    const card = edgesSpan([breakfast.buttons, breakfast.rows, breakfast.copy]);
    const c = clearOfRows([breakfast.buttons, breakfast.rows], {
      keep: total, label: header, under: 103, soft: [hint], lastRows: [breakfast.copy, lunch, dinner, snacks, glass, chip],
      card, beside: otherMealCards([card, lunch, dinner, snacks], card),
    });
    const bottom = toastBottomAmongRows({ containerBottom: H, bottom: 130, toastHeight: th, clearOf: c, topLimit: 59, gap: 8 });
    const message = { top: H - bottom - th, bottom: H - bottom };
    const covers = (e) => e.top < message.bottom && e.bottom > message.top;
    // At round 3 it took the usual place, over Glass and Bottle, where a late tap meant for Undo adds a drink.
    expect(covers(glass)).toBe(false);
    expect(covers(chip)).toBe(false);
    expect(covers(total)).toBe(false);
    for (const other of [lunch, dinner, snacks]) expect(covers(other)).toBe(false);
    expect(message.top).toBeGreaterThanOrEqual(103);
  });

  it("still takes the usual place first when it covers nothing", () => {
    const far = clearOfRows([{ top: 200, bottom: 244 }], { under: 100, card: { top: 200, bottom: 300 }, beside: [{ top: 349, bottom: 450 }] });
    expect(place(far)).toBe(usual);
  });
});

describe("the pinned button making room for the floating Done key", () => {
  it("moves over the keyboard's time, and at once with Reduce Motion", () => {
    expect(pinnedFooterRoomMs(false)).toBe(PINNED_FOOTER_ROOM_MS);
    expect(PINNED_FOOTER_ROOM_MS).toBeGreaterThanOrEqual(200);
    expect(PINNED_FOOTER_ROOM_MS).toBeLessThanOrEqual(350);
    expect(pinnedFooterRoomMs(true)).toBe(0);
  });
});
