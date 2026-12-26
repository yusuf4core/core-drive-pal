import { describe, expect, it } from "bun:test";
import { PAGE_HOLD_MAX_MS, PAGE_MOVE_SEEN_AFTER_MS, PAGE_SCROLL_BACK_BY_MS, REMOVAL_SEEN_AFTER_MS, stillAfterRemoval, unseenRemoval } from "../src/repeat-tap.ts";

// Small batch 14, item 1: an earlier water entry goes through when it is where it was when the finger came down, and is
// dropped when the page moved since the last removal or may be moving. Small batch 15: where the list is on screen is
// measured at each tap (`listTop`), in place of working out from its height and the room below whether the page moved.

// Where the list's top is on screen: where it was, and after the page scrolled back by a row of chips (44 pt and an
// 8 pt gap) or, at the largest text, by an entry's row (70 pt and an 8 pt gap).
const TOP = 400;
const BACK_A_ROW = TOP + 52;
const BACK_A_TALL_ROW = TOP + 78;

describe("the review's cases: the last row emptied with the page at its end", () => {
  // Five entries in three rows, the fifth alone in the last; the page at its end. The fifth removed: the page scrolls
  // back a row, and every entry moves down under the finger.
  const last = { tappedAt: 1000, shownAt: 1095, position: 4, listTop: TOP };

  it("lets a tap through that came before the page moved: the entry under the finger is the one the member saw", () => {
    expect(unseenRemoval(last, 1100, 2, TOP)).toBe(false);
    expect(unseenRemoval(last, 1100, 2, TOP, null)).toBe(false);
  });

  it("drops a tap while the page is moving, even before the measurement shows it", () => {
    // The scroll back has started (a scroll step at 1105) but the list's place has not caught up yet.
    expect(unseenRemoval(last, 1110, 2, TOP, 1105)).toBe(true);
    expect(unseenRemoval(last, 1110, 2, BACK_A_ROW, 1105)).toBe(true);
  });

  it("drops the tap about half a second later that landed on the entry the page moved under the finger", () => {
    // The page scrolled back a row about 0.1 s after the first tap, as the review saw.
    expect(unseenRemoval(last, 1500, 2, BACK_A_ROW, 1110)).toBe(true);
    expect(unseenRemoval(last, 1500, 3, BACK_A_ROW, 1110)).toBe(true);
    expect(unseenRemoval(last, 1110 + PAGE_MOVE_SEEN_AFTER_MS - 1, 1, BACK_A_ROW, 1110)).toBe(true);
  });

  it("counts the window from the end of the movement, not from the first tap", () => {
    // As seen on the simulator on main: the scroll back ran from 0.06 s to 0.22 s after the first tap, and a tap 0.81 s
    // after it (0.59 s after the page stopped) removed the entry that had moved under the finger. Held.
    expect(unseenRemoval(last, 1810, 1, BACK_A_ROW, 1220)).toBe(true);
    // A slower scroll back, its last step at 0.4 s: held until the window after that.
    expect(unseenRemoval(last, 1800, 1, BACK_A_ROW, 1400)).toBe(true);
    expect(unseenRemoval(last, 1400 + PAGE_MOVE_SEEN_AFTER_MS - 1, 1, BACK_A_ROW, 1400)).toBe(true);
    expect(unseenRemoval(last, 1400 + PAGE_MOVE_SEEN_AFTER_MS, 1, BACK_A_ROW, 1400)).toBe(false);
  });

  it("lets a tap through once the movement has ended and been seen", () => {
    expect(unseenRemoval(last, 1110 + PAGE_MOVE_SEEN_AFTER_MS, 1, BACK_A_ROW, 1110)).toBe(false);
    expect(unseenRemoval(last, 2500, 0, BACK_A_ROW, 1110)).toBe(false);
    // No scroll seen at all, only the list's new place: from the result drawn.
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS - 1, 1, BACK_A_ROW)).toBe(true);
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS, 1, BACK_A_ROW)).toBe(false);
  });

  it("ignores a scroll from before the removal", () => {
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS, 1, BACK_A_ROW, 900)).toBe(false);
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS - 1, 1, BACK_A_ROW, 900)).toBe(true);
    expect(unseenRemoval(last, 1150, 1, TOP, 900)).toBe(false);
  });
});

describe("the largest text: every entry a row of its own, the page not at its end", () => {
  // Five entries, five rows, the page with room to spare. The fourth removed: the list is a row shorter, but the page
  // does not scroll back, so the entries before it stay where they were.
  const last = { tappedAt: 1000, shownAt: 1095, position: 3, listTop: TOP };

  it("lets a quick tap on an earlier entry through: it did not move", () => {
    expect(stillAfterRemoval(3, 1, TOP, TOP)).toBe(true);
    for (const at of [1050, 1120, 1240, 1300, 1500]) {
      expect(unseenRemoval(last, at, 0, TOP)).toBe(false);
      expect(unseenRemoval(last, at, 2, TOP)).toBe(false);
    }
  });

  it("still drops a quick tap on the entry that slid up into the removed one's place", () => {
    expect(unseenRemoval(last, 1240, 3, TOP)).toBe(true);
    expect(unseenRemoval(last, 1240, 4, TOP)).toBe(true);
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, 3, TOP)).toBe(false);
  });

  it("drops it when the page was near its end and does scroll back", () => {
    expect(stillAfterRemoval(3, 1, TOP, BACK_A_TALL_ROW)).toBe(false);
    expect(unseenRemoval(last, 1240, 1, BACK_A_TALL_ROW, 1110)).toBe(true);
  });

  it("drops it when the list's place is not known", () => {
    expect(unseenRemoval({ ...last, listTop: null }, 1240, 1, TOP)).toBe(true);
    expect(unseenRemoval({ ...last, listTop: undefined }, 1240, 1, TOP)).toBe(true);
    expect(unseenRemoval(last, 1240, 1, null)).toBe(true);
  });
});

describe("#238's and #240's cases, unchanged", () => {
  const last = { tappedAt: 1000, shownAt: 1095, position: 2, listTop: TOP };

  it("drops a tap on the entry that slides into the removed one's place", () => {
    for (const at of [1240, 1284, 1292, 1300]) {
      expect(unseenRemoval(last, at, 2, TOP, null)).toBe(true);
      expect(unseenRemoval(last, at, 3, TOP, null)).toBe(true);
    }
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, 2, TOP, null)).toBe(false);
  });

  it("lets a deliberate tap on an entry that did not move through, however quick, even with the page at its end", () => {
    expect(unseenRemoval(last, 1120, 1, TOP, null)).toBe(false);
    // A scroll after the scroll-back bound is the member's own; the list is where it was.
    expect(unseenRemoval(last, 1700, 0, TOP, 1650)).toBe(false);
  });

  it("never holds back a first removal or a tap from before the last one", () => {
    expect(unseenRemoval(null, 1000, 3, TOP, 1000)).toBe(false);
    expect(unseenRemoval(last, 900, 1, BACK_A_ROW, 1000)).toBe(false);
  });

  it("holds for the page window when the list's place is not known (small batch 15: the safe side)", () => {
    const old = { tappedAt: 1000, shownAt: 1095 };
    expect(unseenRemoval(old, 1095 + PAGE_MOVE_SEEN_AFTER_MS - 1, undefined, undefined, null)).toBe(true);
    expect(unseenRemoval(old, 1095 + PAGE_MOVE_SEEN_AFTER_MS, undefined, undefined, null)).toBe(false);
    // A scroll back seen at 1300: from its end.
    expect(unseenRemoval(old, 1300 + PAGE_MOVE_SEEN_AFTER_MS - 1, undefined, undefined, 1300)).toBe(true);
    expect(unseenRemoval(old, 1300 + PAGE_MOVE_SEEN_AFTER_MS, undefined, undefined, 1300)).toBe(false);
  });
});

describe("round 2: only the scroll back holds taps, and never for long", () => {
  // The review's case: the fourth of four removed with the page at its end, so the page scrolled back.
  const last = { tappedAt: 1000, shownAt: 1095, position: 3, listTop: TOP };

  it("a hand scroll long after the removal never holds a tap", () => {
    // A minute later the member scrolls by hand, stops, and taps an entry 0.3 s later: it goes.
    expect(unseenRemoval(last, 61000, 0, TOP + 300, 60700)).toBe(false);
    expect(unseenRemoval(last, 61000, 2, TOP + 300, 60700)).toBe(false);
    expect(unseenRemoval(last, 61000, 0, TOP + 300, 60990)).toBe(false);
    expect(unseenRemoval(last, 61000, 0, TOP + 300, null)).toBe(false);
  });

  it("a hand scroll soon after does not stretch the hold past its cap", () => {
    // The member's own scroll ending 1.5 s after the removal is not the scroll back: the hold ends as if none was seen.
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS - 1, 0, BACK_A_ROW, 2500)).toBe(true);
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS, 0, BACK_A_ROW, 2500)).toBe(false);
    expect(unseenRemoval(last, 2600, 0, BACK_A_ROW, 2500)).toBe(false);
    // Whatever is reported, nothing is held at or after the cap.
    for (const scrolled of [null, 1100, 1000 + PAGE_SCROLL_BACK_BY_MS, 1700, 5000]) {
      for (const top of [TOP, BACK_A_ROW, null]) expect(unseenRemoval(last, 1000 + PAGE_HOLD_MAX_MS, 0, top, scrolled)).toBe(false);
    }
  });

  it("counts a scroll only within the scroll-back bound", () => {
    expect(unseenRemoval(last, 1000 + PAGE_SCROLL_BACK_BY_MS + PAGE_MOVE_SEEN_AFTER_MS - 1, 0, BACK_A_ROW, 1000 + PAGE_SCROLL_BACK_BY_MS)).toBe(true);
    // One step past the bound: a hand scroll, so the hold ends at the drawn result's window.
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS, 0, BACK_A_ROW, 1000 + PAGE_SCROLL_BACK_BY_MS + 1)).toBe(false);
  });

  it("a hand scroll soon after a removal moves the list, so an earlier entry waits for the page window", () => {
    // Small batch 15: the scroll moved the list under the finger, so the entry there may not be the one the member saw.
    expect(unseenRemoval(last, 1150, 0, TOP + 120, 1140)).toBe(true);
    expect(unseenRemoval(last, 1140 + PAGE_MOVE_SEEN_AFTER_MS, 0, TOP + 120, 1140)).toBe(false);
    // The entry that slid into the removed one's place, with the list where it was, keeps the short window.
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS - 1, 3, TOP, 900)).toBe(true);
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, 3, TOP, 900)).toBe(false);
  });
});
