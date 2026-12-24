import { describe, expect, test } from "bun:test";
import { closesPerformance, finishAnywayTitle, finishSaveState, performanceLine, workingSetsDone, workoutCredit } from "../src/workout-credit.ts";
import { replayGame, replayInputFromRows } from "../src/game-replay.ts";

const sets = (working, warmups = 0, notDone = 0) => [
  ...Array.from({ length: warmups }, () => ({ done: true, setType: "warmup" })),
  ...Array.from({ length: working }, () => ({ done: true, setType: "working" })),
  ...Array.from({ length: notDone }, () => ({ done: false, setType: "working" })),
];

describe("workout credit", () => {
  test("closes Performance at half the planned working sets", () => {
    expect(workoutCredit(20, 9)).toMatchObject({ closes: false, xp: 23 });
    expect(workoutCredit(20, 10)).toMatchObject({ closes: true, xp: 25 });
    expect(workoutCredit(23, 11)).toMatchObject({ closes: false });
    expect(workoutCredit(23, 12)).toMatchObject({ closes: true });
    expect(workoutCredit(20, 20)).toMatchObject({ closes: true, xp: 50, share: 1 });
  });

  test("XP never goes over the full award when sets are added", () => {
    expect(workoutCredit(10, 14)).toMatchObject({ share: 1, xp: 50 });
  });

  test("warm-ups and sets not done do not count", () => {
    expect(workingSetsDone([{ sets: sets(3, 4, 5) }])).toBe(3);
    expect(closesPerformance({ plannedSets: 8, exercises: [{ sets: sets(3, 4, 5) }] })).toBe(false);
    expect(closesPerformance({ plannedSets: 8, exercises: [{ sets: sets(4, 0, 4) }] })).toBe(true);
  });

  test("a workout with no plan counts in full once it has a working set", () => {
    expect(workoutCredit(null, 1)).toMatchObject({ closes: true, xp: 50 });
    expect(workoutCredit(0, 1)).toMatchObject({ closes: true, xp: 50 });
    expect(workoutCredit(undefined, 0)).toMatchObject({ closes: false, xp: 0 });
    expect(closesPerformance({ exercises: [{ sets: sets(0, 2) }] })).toBe(false);
  });

  test("says honestly when Performance does not close", () => {
    expect(performanceLine({ closes: false })).toEqual({ title: "Performance not closed", detail: "Log at least half your sets to close it." });
    expect(performanceLine({ closes: true }).title).toBe("Performance core closed");
    expect(finishAnywayTitle(19)).toBe("19 sets left. Finish anyway?");
  });

  test("says “Saved to your training.” only once the server has the workout", () => {
    expect(finishSaveState({ xpEarned: null })).toBe("saving");
    expect(finishSaveState({ saved: false, xpEarned: null })).toBe("saving");
    expect(finishSaveState({ saved: true, xpEarned: null })).toBe("saved");
    // A summary kept from before `saved` was recorded: XP only comes once the server has it.
    expect(finishSaveState({ xpEarned: 25 })).toBe("saved");
    expect(finishSaveState({ notSaved: true, xpEarned: null })).toBe("notSaved");
    expect(performanceLine({ closes: true }, "saving").detail).toBe("Saving to your training.");
    expect(performanceLine({ closes: true }, "saved").detail).toBe("Saved to your training.");
    expect(performanceLine({ closes: true }).detail).toBe("Saved to your training.");
    // Not saved: never claims credit, whatever the workout would have earned.
    for (const credit of [{ closes: true }, { closes: false }, { closes: true, shortOfPlan: true, share: 0.2 }]) {
      expect(performanceLine(credit, "notSaved")).toEqual({ title: "Performance not closed", detail: "Not saved to your training." });
    }
    // Not closed, or short of the plan: while saving, the line says so too, so the XP tile is never the only sign.
    expect(performanceLine({ closes: false }, "saving").detail).toBe("Saving to your training. Log at least half your sets to close it.");
    expect(performanceLine({ closes: false }, "saved").detail).toBe("Log at least half your sets to close it.");
    expect(performanceLine({ closes: true, shortOfPlan: true, share: 0.2 }, "saving").detail).toBe("Saving to your training. Short of the planned session, so it counts in part.");
    expect(performanceLine({ closes: true, shortOfPlan: true, share: 0.2 }, "saved").detail).toBe("Short of the planned session, so it counts in part.");
  });
});

describe("game-sync scales workout XP", () => {
  const date = "2026-12-10";
  const row = (id, planned, working, time) => ({
    id, performed_on: date, prs: [], volume_kg: 1000, created_at: `${date}T${time}:00.000Z`, finished_at: `${date}T${time}:00.000Z`,
    planned_sets: planned, workout_sets: sets(working, 2, planned === null ? 0 : Math.max(0, planned - working)).map((s) => ({ done: s.done, set_type: s.setType })),
  });
  const replay = (workouts) => replayGame(replayInputFromRows({ profile: null, foods: [], water: [], workouts }, Date.parse(`${date}T21:00:00.000Z`)));

  test("a 3 of 23 set workout earns 7 XP, a full one 50", () => {
    expect(replay([row("a", 23, 3, "10:00")]).xp).toBe(7);
    expect(replay([row("b", 23, 23, "10:00")]).xp).toBe(50);
  });

  test("a GPS session short of its plan session earns its share of XP and never closes Performance", () => {
    const short = { ...row("e", 1, 1, "10:00"), target_share: "0.204" };
    const out = replay([short]);
    expect(out.xp).toBe(10);
    expect(out.days[date].cores).not.toContain("performance");
    // The same session without a share (it reached 80%, or had no plan day) counts in full, and closes it.
    const full = replay([row("f", 1, 1, "10:00")]);
    expect(full.xp).toBe(50);
    expect(full.days[date].cores).toContain("performance");
  });

  test("older workouts with no planned sets keep full credit", () => {
    expect(replay([row("c", null, 4, "10:00")]).xp).toBe(50);
    const bare = { id: "d", performed_on: date, prs: [], volume_kg: 0, created_at: `${date}T10:00:00.000Z`, finished_at: `${date}T10:00:00.000Z` };
    expect(replay([bare]).xp).toBe(50);
  });
});
