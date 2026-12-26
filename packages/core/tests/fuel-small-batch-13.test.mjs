import { describe, expect, it } from "bun:test";
import { TOAST_AFTER_PRESS_MS, toastActionAllowed, toastDuration, toastEndsOnMemberChange, toastTimerOnPress } from "../src/display.ts";
import { PAGE_MOVE_SEEN_AFTER_MS, REMOVAL_SEEN_AFTER_MS, REMOVAL_SHOWN_BY_MS, stillAfterRemoval, unseenRemoval } from "../src/repeat-tap.ts";
import { joinRemovalRun, removedRunMessage, rowsToRestore } from "../src/water-removals.ts";

// Two rows of chips: 44 pt each with an 8 pt gap.
const TWO_ROWS = 96;
const ONE_ROW = 44;
// Where the list's top is on screen: where it was, and after the page scrolled back by the row that went.
const TOP = 400;
const MOVED = TOP + (TWO_ROWS - ONE_ROW);

describe("a quick second removal", () => {
  // As measured on the simulator in #238: the Removed message drawn 95 ms after the first tap.
  // The first removal took the entry at position 2 (the third chip), with the list two rows tall. Small batch 15: where
  // the list is on screen is measured at each tap (`listTop`): TOP where it was, MOVED after the page scrolled back by
  // the row that went.
  const last = { tappedAt: 1000, shownAt: 1095, position: 2, listTop: TOP };

  it("still drops a tap on an entry the first removal moved, 0.24 to 0.3 s later (#238's pairs)", () => {
    // The chip that slid into the removed one's place is now at position 2; touched before the re-draw it was at 3.
    for (const at of [1240, 1284, 1292, 1300]) {
      expect(unseenRemoval(last, at, 2, TOP)).toBe(true);
      expect(unseenRemoval(last, at, 3, TOP)).toBe(true);
    }
    // Any entry further along moved too.
    expect(unseenRemoval(last, 1300, 5, TOP)).toBe(true);
  });

  it("drops a second tap on the removed entry itself", () => {
    expect(unseenRemoval(last, 1120, 2, TOP)).toBe(true);
  });

  it("lets through a tap on an entry before the removed one while the list stays where it was, however quick", () => {
    // The first-time run: about half a second apart, on entries that had not moved.
    expect(unseenRemoval(last, 1500, 0, TOP)).toBe(false);
    expect(unseenRemoval(last, 1500, 1, TOP)).toBe(false);
    expect(unseenRemoval(last, 1120, 1, TOP)).toBe(false);
    expect(unseenRemoval({ tappedAt: 1000, shownAt: null, position: 4, listTop: TOP }, 1050, 3, TOP)).toBe(false);
  });

  it("drops a quick tap on an earlier entry once the removal emptied the last row (the page scrolls back and every entry moves)", () => {
    // The review's case: the page at its end, the last row holding one chip. Removing any entry makes the list a row
    // shorter, the page scrolls back, and an earlier entry moves down a row: the finger lands on the chip above it.
    for (const at of [1240, 1300]) {
      expect(unseenRemoval(last, at, 0, MOVED)).toBe(true);
      expect(unseenRemoval(last, at, 1, MOVED)).toBe(true);
    }
    // Once the window has passed, it is a tap the member saw: it goes. Small batch 14: a page that scrolled back is
    // held for the longer page window, from the end of the movement (here the result drawn: no scroll seen).
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS - 1, 0, MOVED)).toBe(true);
    expect(unseenRemoval(last, 1095 + PAGE_MOVE_SEEN_AFTER_MS, 0, MOVED)).toBe(false);
  });

  it("treats a list place it cannot know as possibly moved", () => {
    expect(unseenRemoval(last, 1300, 0)).toBe(true);
    expect(unseenRemoval(last, 1300, 0, null)).toBe(true);
    expect(unseenRemoval({ tappedAt: 1000, shownAt: 1095, position: 2 }, 1300, 0, TOP)).toBe(true);
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(unseenRemoval(last, 1300, 0, bad)).toBe(true);
      expect(unseenRemoval({ ...last, listTop: bad }, 1300, 0, TOP)).toBe(true);
    }
  });

  it("keeps the touch-time window for an entry that moved, as #238 had it", () => {
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS - 1, 2, TOP)).toBe(true);
    expect(unseenRemoval(last, 1095 + REMOVAL_SEEN_AFTER_MS, 2, TOP)).toBe(false);
    const waiting = { tappedAt: 1000, shownAt: null, position: 0, listTop: TOP };
    expect(unseenRemoval(waiting, 1000 + REMOVAL_SHOWN_BY_MS + REMOVAL_SEEN_AFTER_MS - 1, 0, TOP)).toBe(true);
    expect(unseenRemoval(waiting, 1000 + REMOVAL_SHOWN_BY_MS + REMOVAL_SEEN_AFTER_MS, 0, TOP)).toBe(false);
  });

  it("treats a position it cannot know as possibly moved", () => {
    expect(unseenRemoval(last, 1300)).toBe(true);
    expect(unseenRemoval(last, 1300, null, TOP)).toBe(true);
    expect(unseenRemoval({ tappedAt: 1000, shownAt: 1095, listTop: TOP }, 1300, 0, TOP)).toBe(true);
    expect(unseenRemoval({ tappedAt: 1000, shownAt: 1095, position: null, listTop: TOP }, 1300, 0, TOP)).toBe(true);
    for (const bad of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(unseenRemoval(last, 1300, bad, TOP)).toBe(true);
      expect(unseenRemoval({ ...last, position: bad }, 1300, 0, TOP)).toBe(true);
    }
  });

  it("says which entries a removal leaves where they were", () => {
    expect(stillAfterRemoval(3, 0, TOP, TOP)).toBe(true);
    expect(stillAfterRemoval(3, 2, TOP, TOP + 0.2)).toBe(true);
    expect(stillAfterRemoval(3, 2, TOP, MOVED)).toBe(false);
    expect(stillAfterRemoval(3, 2, MOVED, TOP)).toBe(false);
    expect(stillAfterRemoval(3, 2)).toBe(false);
    expect(stillAfterRemoval(3, 3, TOP, TOP)).toBe(false);
    expect(stillAfterRemoval(3, 4, TOP, TOP)).toBe(false);
    expect(stillAfterRemoval(0, 0, TOP, TOP)).toBe(false);
    expect(stillAfterRemoval(null, 0, TOP, TOP)).toBe(false);
    expect(stillAfterRemoval(undefined, undefined)).toBe(false);
  });

  it("never holds back a first removal or a tap from before the last one", () => {
    expect(unseenRemoval(null, 1000, 3, TOP)).toBe(false);
    expect(unseenRemoval(last, 900, 5, MOVED)).toBe(false);
  });
});

describe("removals while a Removed message shows", () => {
  const a = { id: "a" };
  const b = { id: "b" };
  const c = { id: "c" };
  const day = "2026-12-26";

  it("join one run while its message shows, from the same day and member", () => {
    const one = joinRemovalRun(null, false, "m1", day, a);
    expect(one).toEqual({ member: "m1", day, rows: [a] });
    const two = joinRemovalRun(one, true, "m1", day, b);
    expect(two.rows).toEqual([a, b]);
    expect(joinRemovalRun(two, true, "m1", day, c).rows).toEqual([a, b, c]);
    // The run before is left as it was.
    expect(one.rows).toEqual([a]);
  });

  it("start a new run once the message has gone, or for another day", () => {
    const one = joinRemovalRun(null, false, "m1", day, a);
    expect(joinRemovalRun(one, false, "m1", day, b)).toEqual({ member: "m1", day, rows: [b] });
    expect(joinRemovalRun(one, true, "m1", "2026-12-25", b)).toEqual({ member: "m1", day: "2026-12-25", rows: [b] });
    expect(joinRemovalRun(undefined, true, "m1", day, b)).toEqual({ member: "m1", day, rows: [b] });
  });

  it("never join another member's run, or any run with no member (the review's shared-phone case)", () => {
    // Member A removes water and signs out with the message still up; member B removes water the same day.
    const fromA = joinRemovalRun(null, false, "member-a", day, a);
    const fromB = joinRemovalRun(fromA, true, "member-b", day, b);
    expect(fromB).toEqual({ member: "member-b", day, rows: [b] });
    // B's Undo puts back only B's entry.
    expect(rowsToRestore(fromB, "member-b")).toEqual([b]);
    // Signed out: never joins, and never a run to join.
    const none = joinRemovalRun(fromA, true, null, day, c);
    expect(none).toEqual({ member: null, day, rows: [c] });
    expect(joinRemovalRun(none, true, null, day, a).rows).toEqual([a]);
    expect(joinRemovalRun(none, true, "member-a", day, a).rows).toEqual([a]);
  });

  it("restore a run's entries only for the member who removed them", () => {
    const run = joinRemovalRun(joinRemovalRun(null, false, "member-a", day, a), true, "member-a", day, b);
    expect(rowsToRestore(run, "member-a")).toEqual([a, b]);
    expect(rowsToRestore(run, "member-b")).toEqual([]);
    expect(rowsToRestore(run, null)).toEqual([]);
    expect(rowsToRestore(run, undefined)).toEqual([]);
    expect(rowsToRestore(null, "member-a")).toEqual([]);
    expect(rowsToRestore({ member: null, day, rows: [a] }, null)).toEqual([]);
  });

  it("say one removal exactly as before, and several by how many", () => {
    expect(removedRunMessage(1, "Removed 8 fl oz water", day, day, false)).toBe("Removed 8 fl oz water");
    expect(removedRunMessage(2, "Removed 8 fl oz water", day, day, false)).toBe("Removed 2 water entries");
    expect(removedRunMessage(3, "Removed 8 fl oz water", day, day, false)).toBe("Removed 3 water entries");
    expect(removedRunMessage(0, "Removed 8 fl oz water", day, day, false)).toBe("Removed 8 fl oz water");
    expect(removedRunMessage(Number.NaN, "Removed 8 fl oz water", day, day, false)).toBe("Removed 8 fl oz water");
  });

  it("name the earlier day only with Fuel past day on, as the single message does", () => {
    expect(removedRunMessage(2, "x", "2026-12-25", day, true)).toBe("Removed 2 water entries from yesterday");
    expect(removedRunMessage(2, "x", "2026-12-22", day, true)).toMatch(/^Removed 2 water entries from \S+ 22 Dec$/);
    expect(removedRunMessage(2, "x", "2026-12-25", day, false)).toBe("Removed 2 water entries");
    expect(removedRunMessage(2, "x", day, day, true)).toBe("Removed 2 water entries");
  });
});

describe("a message across a sign-out", () => {
  it("goes when the member signs out or another signs in", () => {
    expect(toastEndsOnMemberChange("member-a", null)).toBe(true);
    expect(toastEndsOnMemberChange("member-a", undefined)).toBe(true);
    expect(toastEndsOnMemberChange("member-a", "member-b")).toBe(true);
  });

  it("stays for the same member, and for one shown while no one was signed in", () => {
    expect(toastEndsOnMemberChange("member-a", "member-a")).toBe(false);
    expect(toastEndsOnMemberChange(null, "member-a")).toBe(false);
    expect(toastEndsOnMemberChange(undefined, null)).toBe(false);
  });

  it("keeps a plain message shown as part of signing out or deleting the account, never one with an action", () => {
    // “Your account is deleted.”: shown in the same batch as the change or after it, it stays by design.
    expect(toastEndsOnMemberChange("member-a", null, { keep: true })).toBe(false);
    expect(toastEndsOnMemberChange("member-a", null, { keep: true, action: false })).toBe(false);
    expect(toastEndsOnMemberChange("member-a", null, { keep: true, action: true })).toBe(true);
    expect(toastEndsOnMemberChange("member-a", null, { keep: false })).toBe(true);
    expect(toastEndsOnMemberChange("member-a", null, {})).toBe(true);
  });
});

describe("a message's action and the member", () => {
  it("runs only for the member it was shown to, while they are signed in", () => {
    expect(toastActionAllowed("member-a", "member-a")).toBe(true);
    expect(toastActionAllowed(null, null)).toBe(true);
    expect(toastActionAllowed(undefined, null)).toBe(true);
  });

  it("does nothing once they have signed out, or another member has signed in (every Undo, not only water)", () => {
    expect(toastActionAllowed("member-a", null)).toBe(false);
    expect(toastActionAllowed("member-a", undefined)).toBe(false);
    expect(toastActionAllowed("member-a", "member-b")).toBe(false);
    expect(toastActionAllowed(null, "member-b")).toBe(false);
  });
});

describe("a finger on a message holds its timer", () => {
  it("stops the timer on touch-down, however near the end", () => {
    for (const left of [5000, 150, 1, 0, -20]) expect(toastTimerOnPress({ phase: "in", remainingMs: left })).toEqual({ stop: true, restartMs: null });
  });

  it("starts it again on release for what was left, never less than TOAST_AFTER_PRESS_MS", () => {
    expect(toastTimerOnPress({ phase: "out", remainingMs: 4000 })).toEqual({ stop: false, restartMs: 4000 });
    expect(toastTimerOnPress({ phase: "out", remainingMs: 150 })).toEqual({ stop: false, restartMs: TOAST_AFTER_PRESS_MS });
    expect(toastTimerOnPress({ phase: "out", remainingMs: -20 })).toEqual({ stop: false, restartMs: TOAST_AFTER_PRESS_MS });
  });

  it("does nothing when the message has no timer (an action with a screen reader on)", () => {
    expect(toastDuration({ action: true, screenReader: true })).toBeNull();
    for (const phase of ["in", "out"]) {
      expect(toastTimerOnPress({ phase, remainingMs: null })).toEqual({ stop: false, restartMs: null });
      expect(toastTimerOnPress({ phase, remainingMs: Number.NaN })).toEqual({ stop: false, restartMs: null });
    }
  });

  it("is the same with Reduce Motion on or off", () => {
    for (const phase of ["in", "out"]) {
      for (const left of [null, 150, 4000]) {
        expect(toastTimerOnPress({ phase, remainingMs: left, reduceMotion: true })).toEqual(toastTimerOnPress({ phase, remainingMs: left, reduceMotion: false }));
      }
    }
  });
});
