import { describe, expect, it } from "bun:test";
import { PAGE_MOVE_SEEN_AFTER_MS, REMOVAL_SEEN_AFTER_MS, pageRoomBelow, pageScrollsBack, stillAfterRemoval, unseenRemoval } from "../src/repeat-tap.ts";

// Small batch 14, item 1: an earlier water entry goes through when it is where it was when the finger came down, and is
// dropped when the page moved since the last removal or may be moving.

// Wrapped rows of chips: 44 pt each with an 8 pt gap.
const TWO_ROWS = 96;
const ONE_ROW = 44;
// The largest text: every entry a row of its own, 70 pt each with an 8 pt gap.
const FIVE_TALL = 5 * 70 + 4 * 8;
const FOUR_TALL = 4 * 70 + 3 * 8;

describe("the page's room below", () => {
  it("is how far the page can still scroll down, from what its scroll view last said", () => {
    expect(pageRoomBelow({ offset: 0, contentHeight: 2000, viewHeight: 800 })).toBe(1200);
    expect(pageRoomBelow({ offset: 1200, contentHeight: 2000, viewHeight: 800 })).toBe(0);
    expect(pageRoomBelow({ offset: 1150, contentHeight: 2000, viewHeight: 800, insetBottom: 20 })).toBe(70);
    // A large title's inset puts the top above 0: more room, never less.
    expect(pageRoomBelow({ offset: -150, contentHeight: 2000, viewHeight: 800 })).toBe(1350);
  });

  it("is not known until the page has said where it is", () => {
    expect(pageRoomBelow(null)).toBe(null);
    expect(pageRoomBelow({})).toBe(null);
    expect(pageRoomBelow({ contentHeight: 2000, viewHeight: 800 })).toBe(null);
    expect(pageRoomBelow({ offset: 0, contentHeight: Number.NaN, viewHeight: 800 })).toBe(null);
    expect(pageRoomBelow({ offset: 0, contentHeight: 2000, viewHeight: -1 })).toBe(null);
  });
});

describe("whether a removal scrolls the page back", () => {
  it("does when the list got shorter by more than the room below", () => {
    expect(pageScrollsBack(TWO_ROWS, ONE_ROW, 0)).toBe(true);
    expect(pageScrollsBack(TWO_ROWS, ONE_ROW, 30)).toBe(true);
    // Room not known: taken as none, the page at its end.
    expect(pageScrollsBack(TWO_ROWS, ONE_ROW)).toBe(true);
    expect(pageScrollsBack(TWO_ROWS, ONE_ROW, null)).toBe(true);
  });

  it("does not when the page has room to spare, the list kept its rows, or the heights are not known", () => {
    expect(pageScrollsBack(TWO_ROWS, ONE_ROW, 52)).toBe(false);
    expect(pageScrollsBack(TWO_ROWS, ONE_ROW, 400)).toBe(false);
    expect(pageScrollsBack(TWO_ROWS, TWO_ROWS, 0)).toBe(false);
    expect(pageScrollsBack(TWO_ROWS, TWO_ROWS + 0.3, 0)).toBe(false);
    expect(pageScrollsBack(null, ONE_ROW, 0)).toBe(false);
    expect(pageScrollsBack(TWO_ROWS, undefined, 0)).toBe(false);
  });
});

describe("the review's cases: the last row emptied with the page at its end", () => {
  // Five entries in three rows, the fifth alone in the last; the page at its end (no room below). The fifth removed.
  const last = { tappedAt: 1000, shownAt: 1095, position: 4, listHeight: 3 * 44 + 2 * 8, roomBelow: 0 };
  const now = TWO_ROWS;

  it("drops a tap at once, before the page has moved: it may be moving", () => {
    expect(unseenRemoval(last, 1100, 2, now)).toBe(true);
    expect(unseenRemoval(last, 1100, 2, now, null)).toBe(true);
  });

  it("drops the tap about half a second later that landed on the entry the page moved under the finger", () => {
    // The page scrolled back a row about 0.1 s after the first tap, as the review saw.
    expect(unseenRemoval(last, 1500, 2, now, 1110)).toBe(true);
    expect(unseenRemoval(last, 1500, 3, now, 1110)).toBe(true);
    expect(unseenRemoval(last, 1110 + PAGE_MOVE_SEEN_AFTER_MS - 1, 1, now, 1110)).toBe(true);
  });

  it("counts the window from the end of the movement, not from the first tap", () => {
    // As seen on the simulator on main: the scroll back ran from 0.06 s to 0.22 s after the first tap, and a tap 0.81 s
    // after it (0.59 s after the page stopped) removed the entry that had moved under the finger. Now held.
    expect(unseenRemoval(last, 1810, 1, now, 1220)).toBe(true);
    // A slower scroll back, its last step at 1.4 s: held until the window after that.
    expect(unseenRemoval(last, 1800, 1, now, 1400)).toBe(true);
    expect(unseenRemoval(last, 1400 + PAGE_MOVE_SEEN_AFTER_MS - 1, 1, now, 1400)).toBe(true);
    expect(unseenRemoval(last, 1400 + PAGE_MOVE_SEEN_AFTER_MS, 1, now, 1400)).toBe(false);
  });

  it("lets a tap through once the movement has ended and been seen", () => {
    expect(unseenRemoval(last, 1110 + PAGE_MOVE_SEEN_AFTER_MS, 1, now, 1110)).toBe(false);
    expect(unseenRemoval(last, 2500, 0, now, 1110)).toBe(false);
    // No scroll seen at all: from the result drawn.
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS, 1, now)).toBe(false);
  });

  it("ignores a scroll from before the removal", () => {
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS, 1, now, 900)).toBe(false);
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS - 1, 1, now, 900)).toBe(true);
  });

  it("holds a page partly at its end too: less room below than the row that went", () => {
    const near = { ...last, roomBelow: 30 };
    expect(unseenRemoval(near, 1500, 1, now, 1110)).toBe(true);
  });
});

describe("the largest text: every entry a row of its own, the page not at its end", () => {
  // Five entries, five rows; the page has 400 pt more to scroll. The fourth removed: the list is a row shorter, but
  // the page does not scroll back, so the entries before it stay where they were.
  const last = { tappedAt: 1000, shownAt: 1095, position: 3, listHeight: FIVE_TALL, roomBelow: 400 };

  it("lets a quick tap on an earlier entry through: it did not move", () => {
    expect(stillAfterRemoval(3, 1, FIVE_TALL, FOUR_TALL, 400)).toBe(true);
    for (const at of [1050, 1120, 1240, 1300, 1500]) {
      expect(unseenRemoval(last, at, 0, FOUR_TALL)).toBe(false);
      expect(unseenRemoval(last, at, 2, FOUR_TALL)).toBe(false);
    }
  });

  it("still drops a quick tap on the entry that slid up into the removed one's place", () => {
    expect(unseenRemoval(last, 1240, 3, FOUR_TALL)).toBe(true);
    expect(unseenRemoval(last, 1240, 4, FOUR_TALL)).toBe(true);
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, 3, FOUR_TALL)).toBe(false);
  });

  it("drops it when the page was near its end and does scroll back", () => {
    const end = { ...last, roomBelow: 40 };
    expect(stillAfterRemoval(3, 1, FIVE_TALL, FOUR_TALL, 40)).toBe(false);
    expect(unseenRemoval(end, 1240, 1, FOUR_TALL, 1110)).toBe(true);
  });

  it("drops it when the room below is not known", () => {
    expect(unseenRemoval({ ...last, roomBelow: null }, 1240, 1, FOUR_TALL)).toBe(true);
    expect(unseenRemoval({ ...last, roomBelow: undefined }, 1240, 1, FOUR_TALL)).toBe(true);
  });
});

describe("#238's and #240's cases, unchanged", () => {
  const last = { tappedAt: 1000, shownAt: 1095, position: 2, listHeight: TWO_ROWS, roomBelow: 0 };

  it("drops a tap on the entry that slides into the removed one's place", () => {
    for (const at of [1240, 1284, 1292, 1300]) {
      expect(unseenRemoval(last, at, 2, TWO_ROWS, null)).toBe(true);
      expect(unseenRemoval(last, at, 3, TWO_ROWS, null)).toBe(true);
    }
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, 2, TWO_ROWS, null)).toBe(false);
  });

  it("lets a deliberate tap on an entry that did not move through, however quick, even with the page at its end", () => {
    expect(unseenRemoval(last, 1120, 1, TWO_ROWS, null)).toBe(false);
    expect(unseenRemoval(last, 1500, 0, TWO_ROWS, 1300)).toBe(false);
  });

  it("never holds back a first removal or a tap from before the last one", () => {
    expect(unseenRemoval(null, 1000, 3, TWO_ROWS, 1000)).toBe(false);
    expect(unseenRemoval(last, 900, 1, ONE_ROW, 1000)).toBe(false);
  });

  it("does not grow the window when the heights are not known (as #238 had it)", () => {
    const old = { tappedAt: 1000, shownAt: 1095 };
    expect(unseenRemoval(old, 1095 + REMOVAL_SEEN_AFTER_MS - 1, undefined, undefined, 1300)).toBe(true);
    expect(unseenRemoval(old, 1095 + REMOVAL_SEEN_AFTER_MS, undefined, undefined, 1300)).toBe(false);
  });
});

// Item 5: a plan save that meets a session whose account is gone is no one's failure.
import { accountGone, MemberError, OfflineError, quietSignOut, SignedOutError, memberMessage } from "../src/member-error.ts";

describe("a session whose account is gone", () => {
  it("is the server refusing the session or not knowing the user", () => {
    expect(accountGone({ status: 403, message: "User from sub claim in JWT does not exist" })).toBe(true);
    expect(accountGone({ status: 401, message: "invalid JWT" })).toBe(true);
    expect(accountGone({ message: "User not found" })).toBe(true);
    // Auth took the session off the phone a moment before the save asked (as seen on the simulator).
    expect(accountGone({ status: 400, message: "Auth session missing!" })).toBe(true);
  });

  it("is not being offline, a server fault or no error", () => {
    expect(accountGone({ message: "Network request failed" })).toBe(false);
    expect(accountGone({ status: 0, message: "Failed to fetch" })).toBe(false);
    expect(accountGone({ status: 500, message: "Internal error" })).toBe(false);
    expect(accountGone(null)).toBe(false);
    expect(accountGone(undefined)).toBe(false);
  });

  it("keeps the signed-out words a member sees", () => {
    const e = new SignedOutError(true);
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe(memberMessage(new SignedOutError(false)));
    expect(memberMessage(e)).toMatch(/signed out/i);
  });

  it("is quiet only when the account is gone", () => {
    expect(quietSignOut(new SignedOutError(true))).toBe(true);
    expect(quietSignOut(new SignedOutError(false))).toBe(false);
    expect(quietSignOut(new OfflineError())).toBe(false);
    expect(quietSignOut(new MemberError("Something went wrong"))).toBe(false);
    expect(quietSignOut(new Error("boom"))).toBe(false);
    expect(quietSignOut(null)).toBe(false);
  });
});
