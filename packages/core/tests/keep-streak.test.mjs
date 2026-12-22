import { describe, expect, test } from "vitest";
import { JAKE_PROFILE } from "../src/goals.ts";
import { replayGame } from "../src/game-replay.ts";
import { KEEPS_A_DAY, keepStreakLine, offersUndo } from "../src/keep-streak.ts";
import { RESOURCES } from "../src/language-files.ts";

const at = (date, time = "12:00") => Date.parse(`${date}T${time}:00`);
const DAY = "2026-11-30";
const base = { profile: JAKE_PROFILE, age: 32, foods: [], water: [], workouts: [], nowMs: at(DAY, "21:00") };
const kept = (input) => replayGame({ ...base, ...input }).streakLastSecuredOn === DAY;

describe("Keep your streak line", () => {
  test("names the streak while today is not kept", () => {
    const line = keepStreakLine({ streakDays: 4, securedOn: "2026-11-29", today: DAY, loaded: true });
    expect(line).toBe("Keep your 4-day streak: log a meal, hit your water target or finish a workout today.");
  });

  test("with no streak yet it asks to start one", () => {
    expect(keepStreakLine({ streakDays: 0, securedOn: null, today: DAY, loaded: true })).toBe("Start a streak today: log a meal, hit your water target or finish a workout.");
    expect(keepStreakLine({ streakDays: null, securedOn: undefined, today: DAY, loaded: true })).toMatch(/^Start a streak/);
  });

  test("goes once today is kept, and never shows before the game state loads", () => {
    expect(keepStreakLine({ streakDays: 5, securedOn: DAY, today: DAY, loaded: true })).toBeNull();
    expect(keepStreakLine({ streakDays: 5, securedOn: null, today: DAY, loaded: false })).toBeNull();
  });

  test("one day reads as a 1-day streak", () => {
    expect(keepStreakLine({ streakDays: 1, securedOn: null, today: DAY, loaded: true })).toMatch(/^Keep your 1-day streak:/);
  });

  test("the words are true to game-replay: food, the water target or a finished workout keeps a day, a can alone does not", () => {
    expect(KEEPS_A_DAY).toEqual(["food", "water-target", "workout"]);
    // Food (a snack counts too).
    expect(kept({ foods: [{ id: "f", date: DAY, meal: "snacks", kind: "food", protein: 5, qty: 1, recordedAt: at(DAY, "10:00") }] })).toBe(true);
    // A 4Core can on its own does not.
    expect(kept({ foods: [{ id: "c", date: DAY, meal: "snacks", kind: "4core", protein: 0, qty: 1, recordedAt: at(DAY, "10:00") }] })).toBe(false);
    // Water below the target does not; reaching it does.
    expect(kept({ water: [{ id: "w1", date: DAY, ml: 500, recordedAt: at(DAY, "10:00") }] })).toBe(false);
    expect(kept({ water: [{ id: "w2", date: DAY, ml: 4000, recordedAt: at(DAY, "10:00") }] })).toBe(true);
    // A finished workout does.
    expect(kept({ workouts: [{ id: "k", date: DAY, prs: 0, volumeKg: 0, recordedAt: at(DAY, "18:00") }] })).toBe(true);
    // The line names each of the three, and nothing else.
    const words = RESOURCES["en-GB"].game.keepStreak;
    for (const line of [words.keep_one, words.keep_other, words.start]) {
      expect(line).toMatch(/log a meal/);
      expect(line).toMatch(/water target/);
      expect(line).toMatch(/finish a workout/);
      expect(line).not.toMatch(/rest|can|scan|sleep|step/i);
      expect(line).not.toMatch(/—|forever/);
    }
  });
});

describe("Undo after a log", () => {
  test("food and water offer Undo", () => {
    expect(offersUndo({ kind: "food" })).toBe(true);
    expect(offersUndo({ kind: "water" })).toBe(true);
  });

  test("a quick activity or own session offers Undo; a workout with feedback, shared, imported or trained together does not", () => {
    const plain = { kind: "workout", feedback: false, shared: false, imported: false, together: false };
    expect(offersUndo(plain)).toBe(true);
    expect(offersUndo({ ...plain, feedback: true })).toBe(false);
    expect(offersUndo({ ...plain, shared: true })).toBe(false);
    expect(offersUndo({ ...plain, imported: true })).toBe(false);
    expect(offersUndo({ ...plain, together: true })).toBe(false);
  });

  test("body readings, sleep and posts never offer Undo", () => {
    expect(offersUndo({ kind: "body" })).toBe(false);
    expect(offersUndo({ kind: "sleep" })).toBe(false);
    expect(offersUndo({ kind: "post" })).toBe(false);
  });
});
