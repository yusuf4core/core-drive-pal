// Small batch 11: follow-ups on Fuel from the first-time-member run and the reviews of #235. A second tap on the same
// water button made before the first one's result showed adds nothing more; the Removed message follows the Added
// message's placement; both keep clear of the heading with its percentage and, when there is room, the can line, and
// stay inside the water card; the Custom amount's placeholder reads as an example; and a ring's counting figure is
// drawn in a box as wide as its line's room, so it is never cut short.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { clearOfRows, clearOfRowsFromParams, clearOfRowsParams, spanOf, TOAST_HEIGHT, toastBottomAmongRows, toastBottomClearOf } from "../src/display.ts";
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

describe("2 and 3. the water messages keep clear of the card's figures, and the Removed one follows the Added one's rules", () => {
  // A day with a can and many entries at the default text size, as in the first-time-member run.
  const header = { top: 330, bottom: 352 };
  const total = { top: 360, bottom: 452 };
  const buttons = { top: 462, bottom: 506 };
  const canNote = { top: 516, bottom: 532 };
  const drinks = { top: 572, bottom: 640 };
  const hint = { top: 652, bottom: 668 };
  const entries = { top: 676, bottom: 790 };

  it("Removed on main sat over the hint and the first drink row; now it covers no row, the hint, the buttons or the figures", () => {
    // Main: the buttons and the entries only, with the total.
    const before = place(clearOfRows([buttons, entries], { keep: total, under: 116 }));
    expect(covers(before, hint) || covers(before, drinks)).toBe(true);
    const now = place(clearOfRows([buttons, drinks, hint, entries], { keep: spanOf([header, total]), under: 116, soft: [canNote], within: header.top }));
    for (const e of [header, total, buttons, drinks, hint, entries]) expect(covers(now, e)).toBe(false);
  });

  it("where nothing clears the can line as well, it is the can line that gives way, never a row, the hint or the figures", () => {
    // Between the can line and the Drinks rows there are 40 pt, under a message and its two gaps (68 pt).
    const b = place(clearOfRows([buttons, drinks, hint, entries], { keep: spanOf([header, total]), under: 116, soft: [canNote], within: header.top }));
    expect(covers(b, canNote)).toBe(true);
    for (const e of [header, total, buttons, drinks, hint, entries]) expect(covers(b, e)).toBe(false);
  });

  it("with room, the can line is kept clear too", () => {
    const roomy = { top: 600, bottom: 660 };
    const lower = { top: 670, bottom: 790 };
    const b = place(clearOfRows([buttons, roomy, lower], { keep: spanOf([header, total]), under: 116, soft: [canNote], within: header.top }));
    for (const e of [header, total, buttons, canNote, roomy, lower]) expect(covers(b, e)).toBe(false);
  });

  it("largest text, the drink rows below the fold: the heading and its percentage stay clear (main covered them)", () => {
    // A stacked message about 100 pt tall; the card high on screen, its first drink row just in view at the bottom.
    const th = 100;
    const big = { header: { top: 150, bottom: 190 }, total: { top: 196, bottom: 380 }, buttons: { top: 390, bottom: 560 }, canNote: { top: 570, bottom: 630 }, drinks: { top: 712, bottom: 1000 } };
    // Without the heading as a figure to keep, and with no room under the bar, main's rule fell back to the top.
    const main = toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: th, clearOf: clearOfRows([big.buttons, big.drinks], { keep: big.total, under: 116 }), topLimit: 62, gap: 8 });
    const now = toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: th, clearOf: clearOfRows([big.buttons, big.drinks], { keep: spanOf([big.header, big.total]), under: 116, soft: [big.canNote], within: big.header.top }), topLimit: 62, gap: 8 });
    expect(covers(main, big.header, th) || covers(main, big.canNote, th)).toBe(true);
    for (const e of [big.header, big.total, big.buttons, big.drinks]) expect(covers(now, e, th)).toBe(false);
    expect(H - now - th).toBeGreaterThanOrEqual(0);
  });

  it("does not settle just above the water card; with no room inside it, it goes where main's last resort puts it", () => {
    // Room just above the card, none inside it: it does not sit over the bottom of the meals card next to it.
    const rows = [{ top: 340, bottom: 520 }, { top: 528, bottom: 800 }];
    const b = toastBottomAmongRows({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf: clearOfRows(rows, { within: 330, under: 116 }), topLimit: 62, gap: 8 });
    const free = toastBottomAmongRows({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf: clearOfRows(rows, { under: 116 }), topLimit: 62, gap: 8 });
    // Without `within` it went just above the first row, over the bottom of the card above.
    expect(H - free).toBe(340 - 8);
    // With it, the last resort as on main: under the bar, the gap below it.
    expect(H - b - TOAST_HEIGHT).toBe(116 + 8);
  });

  it("with no soft lines and no area given, every placement is main's", () => {
    let seed = 7;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const old = (p) => {
      // Main's toastBottomAmongRows, kept here to compare.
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
      if (places.length) return h - Math.max(...places);
      return Math.max(0, Math.min(h - (top + gap + th), h - th));
    };
    for (let i = 0; i < 5000; i++) {
      const rows = Array.from({ length: 1 + Math.floor(r() * 5) }, () => { const t = r() * H; return { top: t, bottom: t + 10 + r() * 200 }; });
      const t = r() * H;
      const c = clearOfRows(rows, { keep: { top: t, bottom: t + 20 + r() * 100 }, under: 60 + r() * 100 });
      const p = { containerBottom: H, bottom: usual, toastHeight: 40 + r() * 80, clearOf: c, topLimit: 62, gap: 8 };
      expect(toastBottomAmongRows(p)).toBe(old(p));
    }
  });

  it("the soft lines and the area travel to the water sheet and back; older values still read", () => {
    const c = clearOfRows([buttons, drinks], { keep: spanOf([header, total]), under: 116, soft: [canNote], within: header.top });
    expect(clearOfRowsFromParams(clearOfRowsParams(c).clearRows, H)).toEqual(c);
    // Without them the value is written exactly as before.
    expect(clearOfRowsParams(clearOfRows([buttons], { keep: total, under: 116 })).clearRows).toBe("462,506|360,452|116");
    expect(clearOfRowsFromParams("462,506|360,452|116", H)).toEqual(clearOfRows([buttons], { keep: total, under: 116 }));
    // A hand-made area or soft line is held to the screen.
    const held = clearOfRowsFromParams("462,506||116|-50,99999|-400", H);
    expect(held.soft).toEqual([{ top: 0, bottom: H }]);
    expect(held.within).toBe(0);
  });

  it("spanOf joins what was measured and leaves out what was not", () => {
    expect(spanOf([header, total])).toEqual({ top: 330, bottom: 452 });
    expect(spanOf([undefined, total, null])).toEqual(total);
    expect(spanOf([undefined, { top: 5, bottom: 5 }])).toBeUndefined();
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
