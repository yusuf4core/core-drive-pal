import { describe, expect, test } from "bun:test";
import { MemberError, OfflineError } from "../src/member-error.ts";
import { afterFailure, HeldForAnotherMember, holdIn, isRefusal, isRefusalCode, RefusedTry, sendFor, workoutsReadRange, SessionUnreadable, LONGEST_WAIT_MS, REFUSED_TRIES, releaseFrom, retryWorkoutWrite, toResend, withHeld, workoutRetryWait } from "../src/workout-outbox.ts";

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

  test("only an answer that will be the same next time is a refusal; anything that can pass waits", () => {
    // [code, refusal?, what it is]
    const cases = [
      // The request itself is wrong, or the database truly says no.
      ["PGRST100", true, "PostgREST: query could not be parsed"],
      ["PGRST102", true, "PostgREST: invalid body"],
      ["PGRST116", true, "PostgREST: not exactly one row"],
      ["22001", true, "value too long"],
      ["22P02", true, "invalid text representation"],
      ["23505", true, "unique violation"],
      ["23503", true, "foreign key violation"],
      ["23514", true, "check violation"],
      ["42501", true, "permission denied, row level security"],
      ["42601", true, "syntax error"],
      ["P0001", true, "our own function or trigger said no"],
      // The server cannot answer yet.
      ["PGRST000", false, "PostgREST: could not connect to the database"],
      ["PGRST001", false, "PostgREST: connection error"],
      ["PGRST002", false, "PostgREST: schema cache still loading"],
      ["PGRST003", false, "PostgREST: pool timeout"],
      ["PGRST200", false, "PostgREST: schema cache, relationship"],
      ["PGRST204", false, "PostgREST: schema cache, column"],
      ["PGRST205", false, "PostgREST: schema cache, table"],
      ["PGRST301", false, "PostgREST: JWT"],
      ["PGRST303", false, "PostgREST: JWT expired"],
      ["08006", false, "connection failure"],
      ["40001", false, "serialisation failure"],
      ["40P01", false, "deadlock"],
      ["53300", false, "too many connections"],
      ["53100", false, "disk full"],
      ["57P01", false, "admin shutdown"],
      ["57014", false, "statement cancelled"],
      ["58030", false, "I/O error"],
      ["XX000", false, "internal error"],
      ["42P01", false, "table not there yet"],
      ["42703", false, "column not there yet"],
      ["42883", false, "function not there yet"],
      ["P0002", false, "not listed: waits"],
      ["ZZ999", false, "unknown: waits"],
    ];
    for (const [code, refusal, what] of cases) {
      expect({ code, what, refusal: isRefusalCode(code) }).toEqual({ code, what, refusal });
      const e = new MemberError("That didn’t work. Try again in a moment.", code);
      expect({ code, refusal: isRefusal(e) }).toEqual({ code, refusal });
      expect({ code, after: afterFailure(5, e) }).toEqual({ code, after: refusal ? "refused" : "retry" });
    }
  });

  test("the outages the reviewer named keep waiting, never retry, retry, refused", () => {
    for (const code of ["PGRST001", "PGRST002", "53300", "40001", "40P01", "57P01"]) {
      const e = new MemberError("That didn’t work. Try again in a moment.", code);
      expect([0, 1, 2, 3, 50].map((n) => afterFailure(n, e))).toEqual(["retry", "retry", "retry", "retry", "retry"]);
    }
  });

  test("a read's dates come from its key; a held workout from an earlier week stays out of this week", () => {
    expect(workoutsReadRange(["casey", "workouts", "2026-12-21", "2026-12-27"])).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(workoutsReadRange(["casey", "train", "history", "recent"])).toBeUndefined();
    expect(workoutsReadRange(["casey", "workouts"])).toBeUndefined();
    const range = workoutsReadRange(["casey", "workouts", "2026-12-21", "2026-12-27"]);
    const thisWeek = [w("mon", "2026-12-21")];
    expect(withHeld(thisWeek, [w("sun", "2026-12-20")], range).map((x) => x.id)).toEqual(["mon"]);
    expect(withHeld(thisWeek, [w("thu", "2026-12-24")], range).map((x) => x.id)).toEqual(["thu", "mon"]);
    expect(withHeld(withHeld(thisWeek, [w("thu", "2026-12-24")], range), [w("thu", "2026-12-24")], range).map((x) => x.id)).toEqual(["thu", "mon"]);
  });

  test("a counted refusal goes by its own count, never by the waits before it", () => {
    const e = new MemberError("That didn’t work. Try again in a moment.", "23514");
    // Long after many waits, the first refusal is still tried again.
    expect(afterFailure(40, new RefusedTry(e, 1))).toBe("retry");
    expect(afterFailure(41, new RefusedTry(e, 2))).toBe("retry");
    expect(afterFailure(42, new RefusedTry(e, 3))).toBe("refused");
    expect(afterFailure(0, new RefusedTry(e, 3))).toBe("refused");
    expect(new RefusedTry(e, 1).message).toBe(e.message);
  });

  test("a write for another member is held for them, never run and never reported", () => {
    expect(afterFailure(0, new HeldForAnotherMember())).toBe("hold");
    expect(retryWorkoutWrite(0, new HeldForAnotherMember())).toBe(false);
  });

  test("who may send: its own member sends; another member or nobody holds; an unreadable session waits", () => {
    expect(sendFor("casey", { uid: "casey" })).toBe("send");
    expect(sendFor("casey", { uid: "jake" })).toBe("hold");
    expect(sendFor("casey", { uid: null })).toBe("hold");
    expect(sendFor("casey", "unreadable")).toBe("wait");
    // Waiting is a retry on the growing wait, never a hold or a refusal.
    for (const n of [0, 2, 3, 100]) expect(afterFailure(n, new SessionUnreadable())).toBe("retry");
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
