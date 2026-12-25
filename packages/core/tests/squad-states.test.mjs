// Squad states from the end-of-day first-time run (25 December): the Feed with a friend who has not posted, and a
// league with only the member in it so far.
import { describe, expect, test } from "bun:test";
import { feedEmpty, leagueAloneLine } from "../src/squad.ts";

describe("the Feed with no posts", () => {
  test("the friends list still loading: neither state yet, so Add friends never flashes", () => {
    expect(feedEmpty(null)).toEqual({ kind: "loading" });
  });
  test("no friends yet: the screen's Add friends state", () => {
    expect(feedEmpty(0)).toEqual({ kind: "noFriends" });
  });
  test("friends who have not posted: say so, and how to post your own, naming no one", () => {
    const x = feedEmpty(1);
    expect(x).toEqual({
      kind: "friendsQuiet",
      title: "Nothing posted yet",
      body: "Your friends haven’t posted a workout yet. Tap Post to Squad when you finish one, or on a past one in History.",
    });
    expect(feedEmpty(5)).toEqual(x);
    expect(x.body).not.toMatch(/Add friends/);
  });
});

describe("a league of one", () => {
  test("alone: others join as they earn XP, not “1 of 1”", () => {
    expect(leagueAloneLine(1)).toBe("You’re first in this week. Others join as they earn XP.");
    expect(leagueAloneLine(0)).toBe("You’re first in this week. Others join as they earn XP.");
  });
  test("with others: the place line as before", () => {
    for (const size of [2, 12, 30]) expect(leagueAloneLine(size)).toBeNull();
  });
});
