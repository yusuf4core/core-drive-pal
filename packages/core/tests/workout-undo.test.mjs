import { describe, expect, test } from "vitest";
import { JAKE_PROFILE } from "../src/goals.ts";
import { replayGame } from "../src/game-replay.ts";
import { forgetUndone, offersWorkoutUndo, undoIn, undoneDeleted, undoneKept, undoneToSend, UNDONE_EXPIRES_MS, UNDONE_KEPT_MS, withoutWorkout, workoutUndoLines } from "../src/workout-undo.ts";
import { t } from "../src/i18n.ts";

describe("what Undo says", () => {
  test("names one workout, counts several", () => {
    expect(workoutUndoLines(["Walk"])).toEqual({ removed: "Walk removed", failed: "Couldn’t undo. Your workout is still logged." });
    expect(workoutUndoLines(["Walk", "Swim"])).toEqual({ removed: "2 workouts removed", failed: "Couldn’t undo. Your workouts are still logged." });
  });
  test("Describe a workout counts what it logged", () => {
    expect(t("coach:describe.workoutSaved", { count: 1 })).toBe("Workout logged");
    expect(t("coach:describe.workoutSaved", { count: 3 })).toBe("3 workouts logged");
  });
});

const LONDON = [{ from: 0, zone: "Europe/London" }];
const at = (date, time) => Date.parse(`${date}T${time}:00Z`);
const base = { profile: JAKE_PROFILE, age: 32, foods: [], water: [], zones: LONDON };
const walk = (id, date) => ({ id, date, prs: 0, volumeKg: 0, recordedAt: at(date, "18:00") });

describe("which workouts offer Undo", () => {
  test("only one nothing else points at", () => {
    const plain = { feedback: false, shared: false, imported: false, together: false };
    expect(offersWorkoutUndo(plain)).toBe(true);
    for (const k of ["feedback", "shared", "imported", "together"]) expect(offersWorkoutUndo({ ...plain, [k]: true })).toBe(false);
  });
});

describe("an undone workout leaves every cached list at once", () => {
  const a = { id: "a" };
  const b = { id: "b" };
  test("a plain list", () => {
    expect(withoutWorkout([a, b], "a")).toEqual([b]);
    const list = [a, b];
    expect(withoutWorkout(list, "c")).toBe(list);
  });
  test("{ workouts } and pages of it (Train history in pages)", () => {
    expect(withoutWorkout({ workouts: [a, b] }, "b")).toEqual({ workouts: [a] });
    const paged = { pages: [{ workouts: [a] }, { workouts: [b] }], pageParams: [null, "x"] };
    expect(withoutWorkout(paged, "b")).toEqual({ pages: [{ workouts: [a] }, { workouts: [] }], pageParams: [null, "x"] });
    expect(withoutWorkout(paged, "z")).toBe(paged);
  });
  test("the server's count goes down with it, once, as the finish put it up (#120's History pages)", () => {
    // The most recent workouts (Recent) and the History list's pages: the count is on the first page only.
    expect(withoutWorkout({ workouts: [a, b], next: null, total: 2 }, "b")).toEqual({ workouts: [a], next: null, total: 1 });
    const paged = { pages: [{ workouts: [a], next: "x", total: 2 }, { workouts: [b], next: null, total: null }], pageParams: [null, "x"] };
    expect(withoutWorkout(paged, "a").pages.map((p) => p.total)).toEqual([1, null]);
    expect(withoutWorkout(paged, "b").pages.map((p) => p.total)).toEqual([1, null]);
    expect(withoutWorkout(paged, "b").pages[1].workouts).toEqual([]);
    // Not known stays not known, never below 0, and nothing changes for a workout that is not there.
    expect(withoutWorkout({ workouts: [a], total: null }, "a")).toEqual({ workouts: [], total: null });
    expect(withoutWorkout({ workouts: [a], total: 0 }, "a")).toEqual({ workouts: [], total: 0 });
    const known = { workouts: [a], total: 1 };
    expect(withoutWorkout(known, "z")).toBe(known);
  });
  test("anything else is left alone", () => {
    expect(withoutWorkout(undefined, "a")).toBeUndefined();
    expect(withoutWorkout(null, "a")).toBeNull();
    const other = { xp: 5 };
    expect(withoutWorkout(other, "a")).toBe(other);
  });
});

describe("what game-sync does when a logged workout is undone (replayGame)", () => {
  const DAY = "2026-12-22";
  const now = at(DAY, "18:01");

  test("a first walk, logged then undone: its XP, the day it kept and its league points go; the first-workout badge stays", () => {
    const logged = replayGame({ ...base, workouts: [walk("w", DAY)], nowMs: now });
    expect(logged.xp).toBeGreaterThan(0);
    expect(logged.streakDays).toBe(1);
    expect(logged.weeklyXp).toBe(logged.xp);
    expect(logged.badges).toContain("strength-first");
    // game-sync passes the saved events and badges back in, as it does after any delete.
    const undone = replayGame({ ...base, workouts: [], nowMs: now, settled: logged.ledger, heldBadges: logged.badges, heldLevel: logged.level });
    expect(undone.xp).toBe(0);
    expect(undone.weeklyXp).toBe(0);
    expect(undone.streakDays).toBe(0);
    expect(undone.streakLastSecuredOn).toBeNull();
    expect(undone.ledger).toEqual([]);
    expect(undone.badges).toContain("strength-first");
    // The day no longer counts a workout, for challenges and 1v1s worked out from it.
    expect(logged.days[DAY].workouts).toBe(1);
    expect(undone.days[DAY]?.workouts ?? 0).toBe(0);
  });

  test("a day already kept by food stays kept when a workout on it is undone", () => {
    const foods = [{ id: "f", date: DAY, meal: "lunch", kind: "food", protein: 30, qty: 1, recordedAt: at(DAY, "12:00") }];
    const logged = replayGame({ ...base, foods, workouts: [walk("w", DAY)], nowMs: now });
    const undone = replayGame({ ...base, foods, workouts: [], nowMs: now, settled: logged.ledger, heldBadges: logged.badges, heldLevel: logged.level });
    expect(undone.streakDays).toBe(1);
    expect(undone.ledger.some((e) => e.type === "workout_finished")).toBe(false);
    expect(undone.xp).toBeLessThan(logged.xp);
  });

  test("ten log-then-undo rounds earn nothing", () => {
    let snap = replayGame({ ...base, workouts: [], nowMs: now });
    for (let i = 0; i < 10; i += 1) {
      const logged = replayGame({ ...base, workouts: [walk(`w${i}`, DAY)], nowMs: now, settled: snap.ledger, heldBadges: snap.badges, heldLevel: snap.level });
      snap = replayGame({ ...base, workouts: [], nowMs: now, settled: logged.ledger, heldBadges: logged.badges, heldLevel: logged.level });
    }
    expect(snap.xp).toBe(0);
    expect(snap.badges).toEqual(["strength-first"]);
  });
});

describe("an undone workout is remembered on the phone", () => {
  const u = (id, uid = "me", at = 1) => ({ uid, id, at });

  test("undone twice keeps its first record and any confirmed delete", () => {
    const once = undoIn([], u("a", "me", 1));
    expect(undoIn(once, u("a", "me", 5))).toEqual([u("a", "me", 1)]);
    const deleted = undoneDeleted(once, "a", 9);
    expect(undoIn(deleted, u("a", "me", 10))).toEqual([{ ...u("a", "me", 1), deletedAt: 9 }]);
  });

  test("a confirmed delete is kept past the saved cache's day, then let go", () => {
    const list = undoneDeleted([u("a"), u("b")], "a", 1000);
    expect(list).toEqual([{ ...u("a"), deletedAt: 1000 }, u("b")]);
    // Confirmed only once: a second answer does not move the time on.
    expect(undoneDeleted(list, "a", 5000)[0].deletedAt).toBe(1000);
    expect(UNDONE_KEPT_MS).toBeGreaterThan(24 * 60 * 60 * 1000);
    expect(undoneKept(list, 1000 + UNDONE_KEPT_MS - 1)).toEqual(list);
    expect(undoneKept(list, 1000 + UNDONE_KEPT_MS)).toEqual([u("b")]);
  });

  test("a delete not yet confirmed is kept 30 days from the Undo, then let go", () => {
    expect(UNDONE_EXPIRES_MS).toBe(30 * 24 * 60 * 60 * 1000);
    const waiting = [u("c", "me", 1000)];
    expect(undoneKept(waiting, 1000 + UNDONE_EXPIRES_MS - 1)).toEqual(waiting);
    expect(undoneKept(waiting, 1000 + UNDONE_EXPIRES_MS)).toEqual([]);
  });

  test("a delete that lands late still keeps its 2 days, even past the 30", () => {
    const late = undoneDeleted([u("c", "me", 0)], "c", UNDONE_EXPIRES_MS - 10);
    expect(undoneKept(late, UNDONE_EXPIRES_MS + 1)).toEqual(late);
    expect(undoneKept(late, UNDONE_EXPIRES_MS - 10 + UNDONE_KEPT_MS - 1)).toEqual(late);
    expect(undoneKept(late, UNDONE_EXPIRES_MS - 10 + UNDONE_KEPT_MS)).toEqual([]);
  });

  test("a refused delete is forgotten: the workout stays", () => {
    expect(forgetUndone([u("a"), u("b")], "a")).toEqual([u("b")]);
  });

  test("deletes to send: this member's, unconfirmed, not on their way, oldest first", () => {
    const list = [u("late", "me", 3), u("early", "me", 1), u("theirs", "them", 0), { ...u("done", "me", 2), deletedAt: 4 }, u("going", "me", 2)];
    expect(undoneToSend(list, "me", (id) => id === "going").map((x) => x.id)).toEqual(["early", "late"]);
    expect(undoneToSend(list, "them", () => false).map((x) => x.id)).toEqual(["theirs"]);
    expect(undoneToSend(list, "nobody", () => false)).toEqual([]);
  });
});
