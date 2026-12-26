import { describe, expect, it } from "bun:test";
import { listStill, PAGE_HOLD_MAX_MS, PAGE_MOVE_SEEN_AFTER_MS, PAGE_SCROLL_BACK_BY_MS, REMOVAL_SEEN_AFTER_MS, REMOVAL_SHOWN_BY_MS, stillAfterRemoval, unseenRemoval } from "../src/repeat-tap.ts";

// Small batch 15: a quick second removal goes only if the water list has not moved. The first-time run on #241 saw a
// quick second tap remove the entry just above the one aimed at: the list had moved down after the first removal,
// though the page was nowhere near its end, and the rule only knew about a scroll back it could predict. Now where the
// list is on screen is measured at each tap, so any move, a scroll or anything above the list changing size, counts.

// The largest text, as measured on the simulator: every entry a row of its own, 69 pt tall, 83 pt apart.
const ROW = 69;
const PITCH = 83;
const TOP = 400;

describe("the first-time run's case: entry 3 removed, then a quick tap aimed near the bottom edge of entry 2", () => {
  // The first removal tapped at 5000, its result drawn at 5100. The list moved down by `move` with the redraw.
  const last = { tappedAt: 5000, shownAt: 5100, position: 3, listTop: TOP };
  // Where the finger is, and which entry is under it once the list has moved (entries before the removed one keep
  // their places in the list, so their index is the same before and after).
  const finger = TOP + 2 * PITCH + ROW - 6;
  const under = (top) => {
    for (let i = 0; i < 4; i++) if (finger >= top + i * PITCH && finger < top + i * PITCH + ROW) return i;
    return null;
  };

  it("no move, at +300 ms: the aimed entry goes at once", () => {
    expect(under(TOP)).toBe(2);
    expect(unseenRemoval(last, 5300, under(TOP), TOP)).toBe(false);
  });

  it("40 pt down, at +300 ms: held (the finger is still on entry 2, but the list moved, so it may not be)", () => {
    expect(under(TOP + 40)).toBe(2);
    expect(unseenRemoval(last, 5300, under(TOP + 40), TOP + 40)).toBe(true);
  });

  it("90 pt down, at +300 ms: held, where #241 removed entry 1", () => {
    expect(under(TOP + 90)).toBe(1);
    expect(unseenRemoval(last, 5300, under(TOP + 90), TOP + 90)).toBe(true);
  });

  it("90 pt down, at +700 ms: still held, until 0.7 s after the move was drawn", () => {
    // The move came with the redraw at 5100, so at 5700 the member has seen it for 0.6 s: held. From 5800 entry 1 has
    // sat under the finger for 0.7 s, long enough to see it is there and mean it, so the tap goes (as any later tap does).
    expect(unseenRemoval(last, 5700, 1, TOP + 90)).toBe(true);
    expect(unseenRemoval(last, 5100 + PAGE_MOVE_SEEN_AFTER_MS - 1, 1, TOP + 90)).toBe(true);
    expect(unseenRemoval(last, 5100 + PAGE_MOVE_SEEN_AFTER_MS, 1, TOP + 90)).toBe(false);
  });
});

describe("the list's place", () => {
  it("is still only when measured both times and within half a point", () => {
    expect(listStill(TOP, TOP)).toBe(true);
    expect(listStill(TOP, TOP + 0.4)).toBe(true);
    expect(listStill(-120, -120)).toBe(true); // above the window's top is still a place
    expect(listStill(TOP, TOP + 0.5)).toBe(false);
    expect(listStill(TOP, TOP - 40)).toBe(false);
    for (const bad of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(listStill(bad, TOP)).toBe(false);
      expect(listStill(TOP, bad)).toBe(false);
    }
  });

  it("decides an earlier entry only together with its place in the list", () => {
    expect(stillAfterRemoval(3, 2, TOP, TOP)).toBe(true);
    expect(stillAfterRemoval(3, 2, TOP, TOP + 90)).toBe(false);
    expect(stillAfterRemoval(3, 2, TOP, null)).toBe(false);
    expect(stillAfterRemoval(3, 3, TOP, TOP)).toBe(false);
  });

  it("never lets a quick tap through when either measurement is missing", () => {
    const last = { tappedAt: 1000, shownAt: 1095, position: 3, listTop: TOP };
    for (const at of [1100, 1300, 1700]) {
      expect(unseenRemoval(last, at, 1, null)).toBe(true);
      expect(unseenRemoval(last, at, 1)).toBe(true);
      expect(unseenRemoval({ ...last, listTop: null }, at, 1, TOP)).toBe(true);
    }
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS, 1, null)).toBe(false);
  });
});

describe("what #241 fixed still holds", () => {
  it("two quick removals at default and largest text both go when nothing moved", () => {
    // Default text: chips in wrapped rows; the second removal on an earlier chip 120 ms and 400 ms later.
    const chips = { tappedAt: 1000, shownAt: 1095, position: 4, listTop: TOP };
    expect(unseenRemoval(chips, 1120, 1, TOP)).toBe(false);
    expect(unseenRemoval(chips, 1400, 3, TOP)).toBe(false);
    // Largest text, an entry a row: the same.
    const tall = { tappedAt: 1000, shownAt: 1095, position: 3, listTop: TOP };
    expect(unseenRemoval(tall, 1120, 0, TOP)).toBe(false);
    expect(unseenRemoval(tall, 1400, 2, TOP)).toBe(false);
  });

  it("the lone entry in the last row at the page's end: the scroll back holds the row above", () => {
    const end = { tappedAt: 1000, shownAt: 1095, position: 4, listTop: TOP };
    expect(unseenRemoval(end, 1300, 2, TOP + 52, 1180)).toBe(true);
    expect(unseenRemoval(end, 1180 + PAGE_MOVE_SEEN_AFTER_MS - 1, 2, TOP + 52, 1180)).toBe(true);
    expect(unseenRemoval(end, 1180 + PAGE_MOVE_SEEN_AFTER_MS, 2, TOP + 52, 1180)).toBe(false);
  });

  it("a tap as a hand scroll stops, long after a removal, goes", () => {
    const last = { tappedAt: 1000, shownAt: 1095, position: 3, listTop: TOP };
    expect(unseenRemoval(last, 61000, 0, TOP + 300, 60700)).toBe(false);
    expect(unseenRemoval(last, 61000, 0, TOP + 300, 60990)).toBe(false);
  });

  it("the entry sliding into the removed one's place is held for the short window", () => {
    const last = { tappedAt: 1000, shownAt: 1095, position: 2, listTop: TOP };
    expect(unseenRemoval(last, 1240, 2, TOP)).toBe(true);
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS - 1, 2, TOP)).toBe(true);
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, 2, TOP)).toBe(false);
  });
});

describe("a move between finger-down and finger-up", () => {
  // The list is measured when the tap is handled (finger-up). The finger came down on entry 1 before the list moved;
  // the list then moved before the finger lifted. The finger landed on the entry the member saw, but the rule cannot
  // tell that from a finger that came down after the move, so it holds: the safe side, a second tap at most.
  const last = { tappedAt: 1000, shownAt: 1095, position: 3, listTop: TOP };

  it("holds the tap when the list moved during the press", () => {
    expect(unseenRemoval(last, 1250, 1, TOP + 90)).toBe(true);
  });

  it("holds it when only a scroll step says it moved (the measurement not caught up yet)", () => {
    expect(unseenRemoval(last, 1250, 1, TOP, 1240)).toBe(true);
  });
});

// A small seeded random generator, so a failure can be repeated.
function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("no removal goes to an entry other than the one under the finger unless the hold has run out", () => {
  // A model of the water list: `count` entries in rows of `perRow`, each 69 x 100 pt, 83 pt apart down and 110 across.
  // The first removal (tapped at 1000) takes entry `removed`; the list is redrawn without it at `redrawAt`, its result
  // drawn at `shownAt` (or never measured). The list moves by `move` points at `movedAt`, by a scroll (reported to the
  // page watch, whose measurement may lag) or by something above it changing size (never reported as a scroll). The
  // member aims at entry `aimed` as they saw it before the removal; the finger comes down at `downAt` and lifts at
  // `upAt`, when the tap is handled and the list measured.
  const W = 100;
  const ACROSS = 110;
  const frame = (index, perRow, top) => ({ x: (index % perRow) * ACROSS, y: top + Math.floor(index / perRow) * PITCH });
  const entryAt = (ids, perRow, top, x, y) => {
    for (let i = 0; i < ids.length; i++) {
      const f = frame(i, perRow, top);
      if (x >= f.x && x < f.x + W && y >= f.y && y < f.y + ROW) return i;
    }
    return null;
  };

  it("over 20,000 random cases", () => {
    const next = random(15);
    const pick = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
    let wrongBeforeHoldEnded = 0;
    let checked = 0;
    for (let n = 0; n < 20000; n++) {
      const perRow = next() < 0.5 ? 1 : 3;
      const count = pick(3, 9);
      const ids = Array.from({ length: count }, (_, i) => `e${i}`);
      const removed = pick(0, count - 1);
      const aimed = pick(0, count - 1);
      if (aimed === removed && next() < 0.5) continue;
      const tappedAt = 1000;
      const redrawAt = tappedAt + pick(30, REMOVAL_SHOWN_BY_MS);
      const measured = next() < 0.85;
      const shownAt = measured ? Math.min(redrawAt + pick(0, 120), tappedAt + 900) : null;
      const moves = next() < 0.7;
      const move = moves ? (next() < 0.5 ? -1 : 1) * pick(1, 200) : 0;
      const movedAt = tappedAt + pick(0, PAGE_SCROLL_BACK_BY_MS);
      const byScroll = moves && next() < 0.6;
      const lagging = byScroll && next() < 0.5; // the measurement has not caught up with the scroll
      const downAt = tappedAt + pick(0, 2500);
      const upAt = downAt + pick(20, 250);

      const listAt = (t) => (t >= redrawAt ? ids.filter((_, i) => i !== removed) : ids);
      const topAt = (t) => TOP + (moves && t >= movedAt ? move : 0);
      // The member's aim: a point inside entry `aimed` as drawn before the removal.
      const f = frame(aimed, perRow, TOP);
      const x = f.x + pick(0, W - 1);
      const y = f.y + pick(0, ROW - 1);
      const downIndex = entryAt(listAt(downAt), perRow, topAt(downAt), x, y);
      if (downIndex === null) continue; // the finger came down on a gap: nothing is pressed
      const hit = listAt(downAt)[downIndex];
      // An entry removed under the finger during the press is gone: nothing to tap.
      if (!listAt(upAt).includes(hit)) continue;
      const position = listAt(upAt).indexOf(hit);
      const measuredTop = lagging && upAt >= movedAt ? TOP : topAt(upAt);
      const scrolledAt = byScroll && upAt >= movedAt ? movedAt : null;

      const last = { tappedAt, shownAt, position: removed, listTop: TOP };
      const held = unseenRemoval(last, upAt, position, measuredTop, scrolledAt);
      checked++;
      if (held || hit === ids[aimed]) continue;
      // A removal went to an entry the member did not aim at: only allowed once the hold for what happened has run out.
      const shown = shownAt === null ? tappedAt + REMOVAL_SHOWN_BY_MS : Math.min(Math.max(shownAt, tappedAt), tappedAt + REMOVAL_SHOWN_BY_MS);
      const movedBeforeUp = moves && upAt >= movedAt;
      const end = movedBeforeUp
        ? Math.max(shown + REMOVAL_SEEN_AFTER_MS, Math.min(Math.max(shown, byScroll ? movedAt : shown) + PAGE_MOVE_SEEN_AFTER_MS, tappedAt + PAGE_HOLD_MAX_MS))
        : shown + REMOVAL_SEEN_AFTER_MS;
      if (upAt < end) wrongBeforeHoldEnded++;
    }
    expect(checked).toBeGreaterThan(10000);
    expect(wrongBeforeHoldEnded).toBe(0);
  });
});
