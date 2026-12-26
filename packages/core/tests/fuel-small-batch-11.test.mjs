// Small batch 11: follow-ups on Fuel from the first-time-member run and the reviews of #235. A second tap on the same
// water button whose touch came before the first add's handler finished plus 100 ms adds nothing more; both water
// messages follow one order of what gives way, nearest the tap first; the Custom amount's placeholder reads as an
// example; and a ring's counting figure is drawn in a box as wide as its line's room, so it is never cut short.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { clearOfRows, clearOfRowsFromParams, clearOfRowsParams, TOAST_HEIGHT, TOAST_SETTLE_FRAMES, TOAST_TAP_SHIELD_MS, toastBottomAmongRows, toastBottomClearOf, toastMotion, toastNoClearPlace, toastPlacementSettled, toastTapShieldMs } from "../src/display.ts";
import { SEEN_AFTER_MS, tapMoment, unseenRepeat } from "../src/repeat-tap.ts";
import { hexLineRoom, hexLinesFit } from "../src/hex.ts";
import { waterAmountError, waterAmountPlaceholder } from "../src/fuel.ts";
import { liquidToMl } from "../src/units.ts";

const lang = (ns) => JSON.parse(readFileSync(join(import.meta.dir, "..", "languages", "en-GB", `${ns}.json`), "utf8"));

describe("1. a second tap made before the first one showed adds nothing more", () => {
  it("the phone's tap time is used when it is on the app's clock, else the moment the app handled it", () => {
    // Measured on the iPhone simulator: a touch stamped 385886468 ms, handled at 385886732 ms (264 ms later).
    expect(tapMoment(385886468, 385886732)).toBe(385886468);
    for (const odd of [undefined, null, Number.NaN, Number.POSITIVE_INFINITY, 385886732 + 51, 385886732 - 10_001, 1.7e12]) {
      expect(tapMoment(odd, 385886732)).toBe(385886732);
    }
    // Slightly ahead (rounding between the two clocks) is held to now.
    expect(tapMoment(385886740, 385886732)).toBe(385886732);
  });

  it("the tester's case: tapped, saw nothing for about a second, tapped again; both arrive together, one glass", () => {
    // The first tap at 0 ms is handled after a 1.1 s wait; its message and entry are drawn then.
    const first = { key: "2026-12-26:250", shownAt: 1100 };
    // The second tap was made at 1000 ms, before anything showed, and is handled right after the first.
    expect(unseenRepeat(first, { key: "2026-12-26:250", at: 1000 })).toBe(true);
    // Made in the frame the result was drawn: still too soon to have been seen.
    expect(unseenRepeat(first, { key: "2026-12-26:250", at: 1100 + SEEN_AFTER_MS - 1 })).toBe(true);
  });

  it("a deliberate second glass a moment after the first one showed is a second glass", () => {
    const first = { key: "2026-12-26:250", shownAt: 20 };
    expect(unseenRepeat(first, { key: "2026-12-26:250", at: 20 + SEEN_AFTER_MS })).toBe(false);
    expect(unseenRepeat(first, { key: "2026-12-26:250", at: 1000 })).toBe(false);
    // Well under a human reaction (about 200 ms) after it showed, so nothing deliberate is held back.
    expect(SEEN_AFTER_MS).toBeLessThanOrEqual(150);
  });

  it("a different amount, another day, or no earlier add is always added", () => {
    const first = { key: "2026-12-26:250", shownAt: 1100 };
    expect(unseenRepeat(first, { key: "2026-12-26:500", at: 1000 })).toBe(false);
    expect(unseenRepeat(first, { key: "2026-12-25:250", at: 1000 })).toBe(false);
    expect(unseenRepeat(null, { key: "2026-12-26:250", at: 1000 })).toBe(false);
    expect(unseenRepeat(undefined, { key: "2026-12-26:250", at: 1000 })).toBe(false);
    expect(unseenRepeat({ key: "2026-12-26:250", shownAt: Number.NaN }, { key: "2026-12-26:250", at: 1000 })).toBe(false);
  });
});

// An iPhone 17, 874 pt tall, the toast's usual place 130 pt up (it covers 692 to 744), the bar's edge at 116.
const H = 874;
const usual = 34 + 96;
const covers = (bottom, e, th = TOAST_HEIGHT) => e.bottom > H - bottom - th && e.top < H - bottom;
const place = (clearOf, th = TOAST_HEIGHT) => toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: th, clearOf, topLimit: 62, gap: 8 });

describe("2 and 3. one order of what gives way for both water messages, nearest the tap first", () => {
  // A day with a can, one drink and many entries at the default text size, as in the first-time-member run.
  const header = { top: 330, bottom: 352 };
  const total = { top: 360, bottom: 452 };
  const buttons = { top: 462, bottom: 506 };
  const canNote = { top: 516, bottom: 532 };
  const drinksHeading = { top: 544, bottom: 564 };
  const drinks = { top: 572, bottom: 640 };
  const hint = { top: 652, bottom: 668 };
  const entries = { top: 676, bottom: 790 };
  // What the app passes (waterFiguresKeep): the buttons and entries as rows, the total kept, the Drinks rows and the
  // heading after them, and the words, most protected first.
  const water = (o = {}) => {
    const l = { header, total, buttons, canNote, drinksHeading, drinks, hint, entries, ...o };
    return clearOfRows([l.buttons, l.entries], { keep: l.total, label: l.header, lastRows: [l.drinks], under: 116, soft: [l.hint, l.canNote, l.drinksHeading], within: l.header?.top });
  };
  const never = (b, l = {}, th = TOAST_HEIGHT) => {
    const all = { header, total, buttons, drinks, entries, ...l };
    for (const k of ["header", "total", "buttons", "drinks", "entries"]) if (all[k]) expect([k, covers(b, all[k], th)]).toEqual([k, false]);
  };

  it("Removed on main sat over the hint and the first drink row; now it covers no button, entry, figure or drink row", () => {
    const before = place(clearOfRows([buttons, entries], { keep: total, under: 116 }));
    expect(covers(before, hint) || covers(before, drinks)).toBe(true);
    const now = place(water());
    never(now);
    expect(toastNoClearPlace({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf: water(), topLimit: 62, gap: 8 })).toBe(false);
  });

  it("the words give way one at a time, the Drinks heading first, then the can line", () => {
    // Room for the message between the can line and the Drinks rows only over the Drinks heading.
    const l = { drinksHeading: { top: 560, bottom: 600 }, drinks: { top: 640, bottom: 700 }, hint: { top: 712, bottom: 728 }, entries: { top: 736, bottom: 800 } };
    const b = place(water(l));
    expect(covers(b, l.drinksHeading)).toBe(true);
    expect(covers(b, canNote)).toBe(false);
    never(b, l);
  });

  it("for Removed, the hint gives way before a drink row or anything above it", () => {
    const l = { drinks: { top: 300, bottom: 600 }, hint: { top: 640, bottom: 656 }, entries: { top: 700, bottom: 790 }, buttons: { top: 200, bottom: 250 }, header: { top: 120, bottom: 140 }, total: { top: 150, bottom: 190 }, canNote: null, drinksHeading: null };
    const b = place(water(l));
    expect(covers(b, l.hint)).toBe(true);
    never(b, l);
  });

  it("with no room inside the card it goes just above the card, near the tap, not to the top of the screen", () => {
    // The card from 330 down, filled; room above it.
    const l = { canNote: null, drinksHeading: null, drinks: { top: 516, bottom: 640 } };
    const b = place(water(l));
    expect(H - b).toBe(header.top - 8);
    never(b, l);
  });

  it("with the card's top under the bar and nothing clear anywhere, the heading gives way first, then the Drinks rows", () => {
    // Largest text: the heading just under the bar, the total and buttons under it, and Drinks rows to the bottom.
    const th = 100;
    const l = { header: { top: 120, bottom: 160 }, total: { top: 172, bottom: 330 }, buttons: { top: 342, bottom: 480 }, canNote: null, drinksHeading: null, drinks: { top: 492, bottom: 900 }, hint: { top: 912, bottom: 930 }, entries: { top: 940, bottom: 990 } };
    const p = { containerBottom: H, bottom: usual, toastHeight: th, clearOf: water(l), topLimit: 62, gap: 8 };
    expect(toastNoClearPlace(p)).toBe(true);
    // No place over the heading alone (40 pt), so the Drinks rows give way: never the buttons or the total.
    const b = toastBottomClearOf(p);
    expect(covers(b, l.drinks, th)).toBe(true);
    for (const e of [l.total, l.buttons]) expect(covers(b, e, th)).toBe(false);
    // With a heading tall enough to hold it, the heading gives way instead, and the Drinks rows stay clear.
    const tall = { ...l, header: { top: 120, bottom: 240 }, total: { top: 246, bottom: 330 } };
    const b2 = toastBottomClearOf({ ...p, clearOf: water(tall) });
    expect(covers(b2, tall.header, th)).toBe(true);
    for (const e of [tall.total, tall.buttons, tall.drinks]) expect(covers(b2, e, th)).toBe(false);
  });

  it("when a drink row must give way, the words give way too and Undo sits over the hint, by the entries", () => {
    // Largest text, scrolled down: the drink row runs under the bar, the hint under it, entries to the bottom.
    const th = 200;
    const l = { header: null, total: null, buttons: null, canNote: null, drinksHeading: null, drinks: { top: 100, bottom: 330 }, hint: { top: 340, bottom: 380 }, entries: { top: 390, bottom: 790 } };
    const p = { containerBottom: H, bottom: usual, toastHeight: th, clearOf: water(l), topLimit: 62, gap: 8 };
    expect(toastNoClearPlace(p)).toBe(true);
    const b = toastBottomClearOf(p);
    // As low as it can go: just above the entries, over the hint, so its lower part (Undo) covers words only.
    expect(H - b).toBe(l.entries.top - 8);
    expect(covers(b, l.hint, th)).toBe(true);
    expect(covers(b, l.entries, th)).toBe(false);
  });

  it("whenever a place clears them all, no layout covers a button, an entry, a figure or a drink row; always on screen", () => {
    let seed = 3;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    for (let i = 0; i < 20000; i++) {
      const s = [1, 1.6, 2.35][Math.floor(r() * 3)];
      let y = 116 - 600 + r() * 1300;
      const blk = (h) => { const e = { top: y, bottom: y + h }; y += h + 12; return e; };
      const l = { header: blk(28 * s), total: blk(80 * s), buttons: blk(44 * s * (s > 1.6 ? 2 : 1)), canNote: r() < 0.5 ? blk(18 * s) : null, drinksHeading: null, drinks: null };
      if (r() < 0.7) { l.drinksHeading = blk(20 * s); l.drinks = blk((1 + Math.floor(r() * 8)) * 72 * s); }
      l.hint = blk(18 * s);
      l.entries = blk((1 + Math.floor(r() * 4)) * 44 * s);
      const th = 52 * Math.max(1, s * 0.8);
      const p = { containerBottom: H, bottom: usual, toastHeight: th, clearOf: water(l), topLimit: 62, gap: 8 };
      const b = toastBottomClearOf(p);
      expect(Number.isFinite(b) && b >= 0 && H - b - th >= 0).toBe(true);
      const cut = (e) => e && { top: Math.max(e.top, 116), bottom: Math.min(e.bottom, H) };
      if (!toastNoClearPlace(p)) for (const e of [l.header, l.total, l.buttons, l.drinks, l.entries]) if (e && cut(e).bottom > cut(e).top) expect(covers(b, cut(e), th)).toBe(false);
    }
  });

  it("a clearOf with none of the new parts is placed as on main wherever main found a clear place", () => {
    let seed = 7;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const old = (p) => {
      // Main's toastBottomAmongRows, kept here to compare; null where it fell back to just under the bar.
      const { containerBottom: h, bottom: u, toastHeight: th, clearOf } = p;
      const gap = p.gap ?? 8;
      const top = Math.max(clearOf.under ?? 0, p.topLimit ?? 0);
      const on = (e) => { if (!e) return null; const c = { top: Math.max(e.top, top), bottom: Math.min(e.bottom, h) }; return c.bottom > c.top ? c : null; };
      const chips = clearOf.rows.map(on).filter(Boolean);
      const keep = on(clearOf.keep);
      const blocked = keep ? [...chips, keep] : chips;
      const clear = (edge) => blocked.every((b) => b.bottom <= edge - th || b.top >= edge);
      if (!chips.length || clear(h - u)) return u;
      const places = blocked.flatMap((b) => [b.top - gap, b.bottom + gap + th]).filter((edge) => edge <= h - u && edge - th >= top + gap && clear(edge));
      return places.length ? h - Math.max(...places) : null;
    };
    let fellBack = 0;
    for (let i = 0; i < 5000; i++) {
      const rows = Array.from({ length: 1 + Math.floor(r() * 5) }, () => { const t = r() * H; return { top: t, bottom: t + 10 + r() * 200 }; });
      const t = r() * H;
      const c = clearOfRows(rows, { keep: { top: t, bottom: t + 20 + r() * 100 }, under: 60 + r() * 100 });
      const p = { containerBottom: H, bottom: usual, toastHeight: 40 + r() * 80, clearOf: c, topLimit: 62, gap: 8 };
      const was = old(p);
      if (was !== null) expect(toastBottomAmongRows(p)).toBe(was);
      else fellBack++;
    }
    // Where main fell back to just under the bar, the total now gives way before the rows (the tests above).
    expect(fellBack).toBeGreaterThan(0);
  });

  it("every part travels to the water sheet and back; older values still read; hostile ones stay on screen", () => {
    const c = water();
    expect(clearOfRowsFromParams(clearOfRowsParams(c).clearRows, H)).toEqual(c);
    // Without the new parts the value is written exactly as before.
    expect(clearOfRowsParams(clearOfRows([buttons], { keep: total, under: 116 })).clearRows).toBe("462,506|360,452|116");
    expect(clearOfRowsFromParams("462,506|360,452|116", H)).toEqual(clearOfRows([buttons], { keep: total, under: 116 }));
    expect(clearOfRowsFromParams("462,506||116|516,532|330", H)).toEqual(clearOfRows([buttons], { under: 116, soft: [canNote], within: 330 }));
    const held = clearOfRowsFromParams("462,506||116|-50,99999|-400|-9,1e9;x|-3,99999", H);
    expect(held.soft).toEqual([{ top: 0, bottom: H }]);
    expect(held.within).toBe(0);
    expect(held.lastRows).toEqual([{ top: 0, bottom: H }]);
    expect(held.label).toEqual({ top: 0, bottom: H });
    let seed = 5;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const junk = () => [String(r() * 4000 - 2000), "NaN", "Infinity", "-1e308", "", "a", ";"][Math.floor(r() * 7)];
    for (let i = 0; i < 3000; i++) {
      const v = Array.from({ length: 7 }, () => Array.from({ length: 1 + Math.floor(r() * 3) }, () => `${junk()},${junk()}`).join(";")).join("|");
      const got = clearOfRowsFromParams(v, H);
      if (!got) continue;
      const b = toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf: got, topLimit: 62, gap: 8 });
      expect(Number.isFinite(b) && b >= 0 && H - b - TOAST_HEIGHT >= 0).toBe(true);
    }
  });
});

describe("round 3. what lies under the message elsewhere on Fuel, and a late tap where it was", () => {
  // The water card high on the screen, one entry, and Fuel scrolled near its end: the waitlist button sits just above
  // the tab bar, at the message's usual place (the UX review's case).
  const header = { top: 140, bottom: 168 };
  const total = { top: 176, bottom: 260 };
  const buttons = { top: 272, bottom: 316 };
  const hint = { top: 328, bottom: 344 };
  const entries = { top: 352, bottom: 388 };
  const waitlist = { top: H - usual - 40, bottom: H - usual + 12 };
  const water = (around = []) => clearOfRows([buttons, entries], { keep: total, label: header, lastRows: around, under: 116, soft: [hint], within: header.top });

  it("on main the message sat on the waitlist button; now it keeps clear of it, as near the tap as it can", () => {
    expect(covers(place(water()), waitlist)).toBe(true);
    const b = place(water([waitlist]));
    expect(covers(b, waitlist)).toBe(false);
    for (const e of [header, total, buttons, entries]) expect(covers(b, e)).toBe(false);
    // Just above the button: the nearest clear place to the usual one.
    expect(H - b).toBe(waitlist.top - 8);
  });

  it("with the card low, a meal's Copy from yesterday and rows above it stay clear while a place clears them", () => {
    // The Snacks card's rows and Copy just above the water card; Glass and Bottle at the bottom.
    const rows = { top: 300, bottom: 420 };
    const copy = { top: 432, bottom: 476 };
    const l = { header: { top: 540, bottom: 568 }, total: { top: 576, bottom: 660 }, buttons: { top: 672, bottom: 716 } };
    const c = clearOfRows([l.buttons], { keep: l.total, label: l.header, lastRows: [rows, copy], under: 116, within: l.header.top });
    const b = place(c);
    for (const e of [rows, copy, l.header, l.total, l.buttons]) expect(covers(b, e)).toBe(false);
  });

  it("taps where the message was are held for about a second once it goes, and never with a screen reader on", () => {
    // Longer than the fade (160 ms) and a reach already on its way; short enough that the thing under it never feels dead.
    expect(TOAST_TAP_SHIELD_MS).toBeGreaterThanOrEqual(800);
    expect(TOAST_TAP_SHIELD_MS).toBeLessThanOrEqual(1500);
    expect(toastTapShieldMs({ screenReader: false })).toBe(TOAST_TAP_SHIELD_MS);
    expect(toastTapShieldMs({ screenReader: true })).toBe(0);
  });

  it("a message with a measure and no placement yet fades in where it sits, never rising into place", () => {
    // Round 4: Removed is first drawn before the entry has gone, with no placement yet; its entrance is picked then.
    expect(toastMotion({ placed: false, measured: true, still: false })).toBe("fade");
    expect(toastMotion({ placed: false, still: false })).toBe("rise");
    expect(toastMotion({ placed: false, measured: false, still: false })).toBe("rise");
    expect(toastMotion({ placed: true, measured: true, still: false })).toBe("fade");
    // Reduce Motion: nothing moves, measured or not.
    expect(toastMotion({ placed: false, measured: true, still: true })).toBe("none");
  });

  it("a message measured again each frame shows once two measures agree, or after a few frames at most", () => {
    const before = clearOfRows([buttons, entries], { keep: total });
    const after = clearOfRows([buttons, { top: entries.top, bottom: entries.bottom - 44 }], { keep: total });
    expect(toastPlacementSettled(before, before, 0)).toBe(false);
    expect(toastPlacementSettled(before, after, 1)).toBe(false);
    expect(toastPlacementSettled(after, after, 2)).toBe(true);
    // Half a point is the same place; a whole point is not.
    expect(toastPlacementSettled({ top: 1, bottom: 2 }, { top: 1.4, bottom: 2 }, 2)).toBe(true);
    expect(toastPlacementSettled({ top: 1, bottom: 2 }, { top: 2, bottom: 2 }, 2)).toBe(false);
    // A part measured once and not the next time is a change.
    expect(toastPlacementSettled(before, { ...before, soft: [hint] }, 2)).toBe(false);
    expect(toastPlacementSettled(null, null, 1)).toBe(true);
    // Never longer than TOAST_SETTLE_FRAMES (about a tenth of a second).
    expect(toastPlacementSettled(before, after, TOAST_SETTLE_FRAMES)).toBe(true);
    expect(TOAST_SETTLE_FRAMES).toBeLessThanOrEqual(8);
  });
});

describe("4. the Custom amount's placeholder reads as an example, not an amount typed", () => {
  it("says “For example” before the figure, in ml and fl oz", () => {
    expect(waterAmountPlaceholder("ml")).toBe("For example, 750");
    expect(waterAmountPlaceholder("fl-oz")).toBe("For example, 24");
    expect(lang("fuel").water.amountExample).toBe("For example, {{value}}");
  });
  it("both examples are amounts the field takes", () => {
    expect(waterAmountError(750, "ml")).toBeNull();
    expect(waterAmountError(liquidToMl(24, "fl-oz"), "fl-oz")).toBeNull();
  });
});

describe("5. a ring's counting figure has a box as wide as its line's room", () => {
  // The Fuel ring at 156 and 184 pt (hexRingTrack: radius 29 and stroke 6 in a 72 unit box), padding 6.
  const tracks = [156, 184].map((size) => ({ radius: (29 * size) / 72, stroke: (6 * size) / 72 }));
  it("a line exactly as wide as its room still fits, and one point wider does not", () => {
    for (const { radius, stroke } of tracks) {
      for (const heights of [[40, 16], [44, 20], [60, 30], [24]]) {
        const room = hexLineRoom(radius, stroke, 6, heights.map((height) => ({ height })));
        expect(hexLinesFit(radius, stroke, 6, heights.map((height, i) => ({ width: room[i], height })))).toBe(true);
        const wider = heights.map((height, i) => ({ width: i === 0 ? room[i] + 2 : 0, height }));
        expect(hexLinesFit(radius, stroke, 6, wider)).toBe(false);
      }
    }
  });
  it("is whole points, and 0 where there is no room", () => {
    const room = hexLineRoom(60, 5, 6, [{ height: 40 }, { height: 16 }]);
    for (const w of room) expect(Number.isInteger(w)).toBe(true);
    expect(hexLineRoom(5, 5, 6, [{ height: 10 }])).toEqual([0]);
    expect(hexLineRoom(60, 5, 6, [{ height: 400 }])).toEqual([0]);
  });
});
