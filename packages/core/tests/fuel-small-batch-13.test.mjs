import { describe, expect, it } from "bun:test";
import { REMOVAL_SEEN_AFTER_MS, REMOVAL_SHOWN_BY_MS, stillAfterRemoval, unseenRemoval } from "../src/repeat-tap.ts";
import { joinRemovalRun, removedRunMessage } from "../src/water-removals.ts";

describe("a quick second removal", () => {
  // As measured on the simulator in #238: the Removed message drawn 95 ms after the first tap.
  // The first removal took the entry at position 2 (the third chip).
  const last = { tappedAt: 1000, shownAt: 1095, position: 2 };

  it("still drops a tap on an entry the first removal moved, 0.24 to 0.3 s later (#238's pairs)", () => {
    // The chip that slid into the removed one's place is now at position 2; touched before the re-draw it was at 3.
    for (const at of [1240, 1284, 1292, 1300]) {
      expect(unseenRemoval(last, at, 2)).toBe(true);
      expect(unseenRemoval(last, at, 3)).toBe(true);
    }
    // Any entry further along moved too.
    expect(unseenRemoval(last, 1300, 5)).toBe(true);
  });

  it("drops a second tap on the removed entry itself", () => {
    expect(unseenRemoval(last, 1120, 2)).toBe(true);
  });

  it("lets through a tap on an entry before the removed one, which never moved, however quick", () => {
    // The first-time run: about half a second apart, on entries that had not moved.
    expect(unseenRemoval(last, 1500, 0)).toBe(false);
    expect(unseenRemoval(last, 1500, 1)).toBe(false);
    expect(unseenRemoval(last, 1120, 1)).toBe(false);
    expect(unseenRemoval({ tappedAt: 1000, shownAt: null, position: 4 }, 1050, 3)).toBe(false);
  });

  it("keeps the touch-time window for an entry that moved, as #238 had it", () => {
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS - 1, 2)).toBe(true);
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, 2)).toBe(false);
    const waiting = { tappedAt: 1000, shownAt: null, position: 0 };
    expect(unseenRemoval(waiting, 1000 + REMOVAL_SHOWN_BY_MS + REMOVAL_SEEN_AFTER_MS - 1, 0)).toBe(true);
    expect(unseenRemoval(waiting, 1000 + REMOVAL_SHOWN_BY_MS + REMOVAL_SEEN_AFTER_MS, 0)).toBe(false);
  });

  it("treats a position it cannot know as possibly moved", () => {
    expect(unseenRemoval(last, 1300)).toBe(true);
    expect(unseenRemoval(last, 1300, null)).toBe(true);
    expect(unseenRemoval({ tappedAt: 1000, shownAt: 1095 }, 1300, 0)).toBe(true);
    expect(unseenRemoval({ tappedAt: 1000, shownAt: 1095, position: null }, 1300, 0)).toBe(true);
    for (const bad of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(unseenRemoval(last, 1300, bad)).toBe(true);
      expect(unseenRemoval({ ...last, position: bad }, 1300, 0)).toBe(true);
    }
  });

  it("says which entries a removal leaves where they were", () => {
    expect(stillAfterRemoval(3, 0)).toBe(true);
    expect(stillAfterRemoval(3, 2)).toBe(true);
    expect(stillAfterRemoval(3, 3)).toBe(false);
    expect(stillAfterRemoval(3, 4)).toBe(false);
    expect(stillAfterRemoval(0, 0)).toBe(false);
    expect(stillAfterRemoval(null, 0)).toBe(false);
    expect(stillAfterRemoval(undefined, undefined)).toBe(false);
  });

  it("never holds back a first removal or a tap from before the last one", () => {
    expect(unseenRemoval(null, 1000, 3)).toBe(false);
    expect(unseenRemoval(last, 900, 5)).toBe(false);
  });
});

describe("removals while a Removed message shows", () => {
  const a = { id: "a" };
  const b = { id: "b" };
  const c = { id: "c" };

  it("join one run while its message shows, from the same day", () => {
    const one = joinRemovalRun(null, false, "2026-12-26", a);
    expect(one).toEqual({ day: "2026-12-26", rows: [a] });
    const two = joinRemovalRun(one, true, "2026-12-26", b);
    expect(two.rows).toEqual([a, b]);
    expect(joinRemovalRun(two, true, "2026-12-26", c).rows).toEqual([a, b, c]);
    // The run before is left as it was.
    expect(one.rows).toEqual([a]);
  });

  it("start a new run once the message has gone, or for another day", () => {
    const one = joinRemovalRun(null, false, "2026-12-26", a);
    expect(joinRemovalRun(one, false, "2026-12-26", b)).toEqual({ day: "2026-12-26", rows: [b] });
    expect(joinRemovalRun(one, true, "2026-12-25", b)).toEqual({ day: "2026-12-25", rows: [b] });
    expect(joinRemovalRun(undefined, true, "2026-12-26", b)).toEqual({ day: "2026-12-26", rows: [b] });
  });

  it("say one removal exactly as before, and several by how many", () => {
    expect(removedRunMessage(1, "Removed 8 fl oz water", "2026-12-26", "2026-12-26", false)).toBe("Removed 8 fl oz water");
    expect(removedRunMessage(2, "Removed 8 fl oz water", "2026-12-26", "2026-12-26", false)).toBe("Removed 2 water entries");
    expect(removedRunMessage(3, "Removed 8 fl oz water", "2026-12-26", "2026-12-26", false)).toBe("Removed 3 water entries");
    expect(removedRunMessage(0, "Removed 8 fl oz water", "2026-12-26", "2026-12-26", false)).toBe("Removed 8 fl oz water");
    expect(removedRunMessage(Number.NaN, "Removed 8 fl oz water", "2026-12-26", "2026-12-26", false)).toBe("Removed 8 fl oz water");
  });

  it("name the earlier day only with Fuel past day on, as the single message does", () => {
    expect(removedRunMessage(2, "x", "2026-12-25", "2026-12-26", true)).toBe("Removed 2 water entries from yesterday");
    expect(removedRunMessage(2, "x", "2026-12-22", "2026-12-26", true)).toMatch(/^Removed 2 water entries from \S+ 22 Dec$/);
    expect(removedRunMessage(2, "x", "2026-12-25", "2026-12-26", false)).toBe("Removed 2 water entries");
    expect(removedRunMessage(2, "x", "2026-12-26", "2026-12-26", true)).toBe("Removed 2 water entries");
  });
});
