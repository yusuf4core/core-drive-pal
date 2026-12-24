import { describe, expect, test } from "bun:test";
import { MemberError, OfflineError } from "../src/member-error.ts";
import { afterFailure, HeldForAnotherMember, holdIn, isRefusal, LONGEST_WAIT_MS, REFUSED_TRIES, releaseFrom, retryWorkoutWrite, toResend, withHeld, workoutRetryWait } from "../src/workout-outbox.ts";

const w = (id, date = "2026-12-24", title = id) => ({ id, date, week: 1, programmeId: "p", dayId: "d", title, durationMin: 40, volumeKg: 0, prs: [], exercises: [] });
const held = (id, uid = "me", heldAt = 1) => ({ uid, id, heldAt, vars: { uid, entry: w(id) } });

describe("workout writes: when to try again", () => {
  test("no answer from the server is always tried again, however long it takes", () => {
    const unreachable = [new OfflineError(), new TypeError("Network request failed"), new MemberError("You’re signed out. Sign in again to carry on."), new Error("502 Bad Gateway"), new Error("timed out")];
    for (const e of unreachable) {
      expect(isRefusal(e)).toBe(false);
      for (const n of [0, 3, 50, 10_000]) expect(retryWorkoutWrite(n, e)).toBe(true);
    }
  });

  test("a refusal from the database is tried 3 times in all, then the member is told", () => {
    const refused = new MemberError("That didn’t work. Try again in a moment.", "23514");
    expect(isRefusal(refused)).toBe(true);
    expect(REFUSED_TRIES).toBe(3);
    expect([0, 1, 2, 3].map((n) => afterFailure(n, refused))).toEqual(["retry", "retry", "refused", "refused"]);
    // Refused after a long time unreachable: still told, not tried for ever.
    expect(afterFailure(40, refused)).toBe("refused");
  });

  test("a write for another member is held for them, never run and never reported", () => {
    expect(afterFailure(0, new HeldForAnotherMember())).toBe("hold");
    expect(retryWorkoutWrite(0, new HeldForAnotherMember())).toBe(false);
  });

  test("the wait grows to 30 seconds and stays there", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 100].map(workoutRetryWait)).toEqual([1000, 2000, 4000, 8000, 16_000, 30_000, 30_000, 30_000]);
    expect(LONGEST_WAIT_MS).toBe(30_000);
    expect(workoutRetryWait(-1)).toBe(1000);
  });
});

describe("workout writes: the held list", () => {
  test("a finish is held once; finishing the same workout again keeps its place with the newest write", () => {
    let list = holdIn([], held("a", "me", 1));
    list = holdIn(list, held("b", "me", 2));
    list = holdIn(list, { ...held("a", "me", 3), vars: { uid: "me", entry: w("a", "2026-12-24", "edited") } });
    expect(list.map((h) => [h.id, h.heldAt])).toEqual([["a", 1], ["b", 2]]);
    expect(list[0].vars.entry.title).toBe("edited");
    expect(releaseFrom(list, "a").map((h) => h.id)).toEqual(["b"]);
    expect(releaseFrom(list, "zzz")).toEqual(list);
  });

  test("only this member's finishes are sent again, oldest first, and never one already on its way", () => {
    const list = [held("late", "me", 5), held("theirs", "them", 1), held("early", "me", 2), held("going", "me", 3)];
    expect(toResend(list, "me", (id) => id === "going").map((h) => h.id)).toEqual(["early", "late"]);
    expect(toResend(list, "them", () => false).map((h) => h.id)).toEqual(["theirs"]);
    expect(toResend(list, "nobody", () => false)).toEqual([]);
  });
});

describe("workout writes: what Today and History show while a finish waits", () => {
  test("the phone's copy replaces the server's; one the server does not list yet is added in its week", () => {
    const fresh = [w("closed", "2026-12-24", "warm-up only"), w("older", "2026-12-22")];
    const mine = [w("closed", "2026-12-24", "every set"), w("new", "2026-12-24"), w("lastweek", "2026-12-15")];
    const shown = withHeld(fresh, mine, { from: "2026-12-21", to: "2026-12-27" });
    expect(shown.map((x) => x.id)).toEqual(["new", "closed", "older"]);
    expect(shown.find((x) => x.id === "closed").title).toBe("every set");
    // No range: every held workout counts.
    expect(withHeld(fresh, mine).map((x) => x.id)).toEqual(["lastweek", "new", "closed", "older"]);
  });

  test("nothing held: the server's read as it is", () => {
    const fresh = [w("a")];
    expect(withHeld(fresh, [])).toBe(fresh);
  });
});
