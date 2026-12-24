import { describe, expect, test } from "vitest";
import { JAKE_PROFILE } from "../src/goals.ts";
import { replayGame } from "../src/game-replay.ts";
import { KEEPS_A_DAY, keepStreakLine, offersUndo } from "../src/keep-streak.ts";
import { TOAST_AFTER_SHEET_MS, toastDuration } from "../src/display.ts";
import { RESOURCES } from "../src/language-files.ts";

const LONDON = "Europe/London";
// December is GMT in the UK, so these UTC times are the wall clock there.
const utc = (date, time) => Date.parse(`${date}T${time}:00Z`);
const line = (securedOn, nowMs, streakDays = 28) => keepStreakLine({ streakDays, securedOn, nowMs, timeZone: LONDON, loaded: true });

const at = (date, time = "12:00") => utc(date, time);
const DAY = "2026-11-30";
const zones = [{ from: 0, zone: LONDON }];
const base = { profile: JAKE_PROFILE, age: 32, foods: [], water: [], workouts: [], zones, nowMs: at(DAY, "21:00") };
const kept = (input) => replayGame({ ...base, ...input }).streakLastSecuredOn === DAY;
const food = (id, date, time) => ({ id, date, meal: "snacks", kind: "food", protein: 5, qty: 1, recordedAt: utc(date, time) });

describe("Keep your streak line", () => {
  test("names the streak while today is not kept", () => {
    expect(line("2026-12-21", utc("2026-12-22", "12:00"), 4)).toBe("Log any food, reach your water target or finish a workout today to keep your 4-day streak.");
  });

  test("with no streak yet it asks to start one", () => {
    expect(keepStreakLine({ streakDays: 0, securedOn: null, nowMs: utc("2026-12-22", "12:00"), timeZone: LONDON, loaded: true })).toBe("Start a streak: log any food, reach your water target or finish a workout today.");
    expect(keepStreakLine({ streakDays: null, securedOn: undefined, nowMs: utc("2026-12-22", "12:00"), timeZone: LONDON, loaded: true })).toMatch(/^Start a streak:/);
  });

  test("never shows before the game state loads", () => {
    expect(keepStreakLine({ streakDays: 5, securedOn: null, nowMs: utc("2026-12-22", "12:00"), timeZone: LONDON, loaded: false })).toBeNull();
  });

  test("one day reads as a 1-day streak", () => {
    expect(line(null, utc("2026-12-22", "12:00"), 1)).toMatch(/keep your 1-day streak\.$/);
  });

  test("around midnight and 3am: until 3am the streak's day is still yesterday", () => {
    // Yesterday (the 21st) kept, nothing yet on the 22nd.
    expect(line("2026-12-21", utc("2026-12-21", "23:59"))).toBeNull();
    expect(line("2026-12-21", utc("2026-12-22", "00:01"))).toBeNull();
    expect(line("2026-12-21", utc("2026-12-22", "02:59"))).toBeNull();
    expect(line("2026-12-21", utc("2026-12-22", "03:00"))).not.toBeNull();
    expect(line("2026-12-21", utc("2026-12-22", "03:01"))).not.toBeNull();
    // The 21st not kept: the line shows up to 3am on the 22nd, for the 21st.
    expect(line("2026-12-20", utc("2026-12-21", "23:59"))).not.toBeNull();
    expect(line("2026-12-20", utc("2026-12-22", "02:59"))).not.toBeNull();
  });

  test("a second log after midnight, which keeps the new date, never brings the line back", () => {
    // Kept on the 22nd (dated a day past the streak's day, the 21st, at 00:19).
    expect(line("2026-12-22", utc("2026-12-22", "00:19"))).toBeNull();
    expect(line("2026-12-22", utc("2026-12-22", "02:59"))).toBeNull();
    expect(line("2026-12-22", utc("2026-12-22", "03:01"))).toBeNull();
  });

  test("first and second log after midnight, through game-replay", () => {
    // A streak kept on the 21st by day; then, after midnight, two foods dated the 22nd.
    const evening = food("a", "2026-12-21", "18:00");
    const first = food("b", "2026-12-22", "00:10");
    const second = food("c", "2026-12-22", "00:18");
    const afterFirst = replayGame({ ...base, foods: [evening, first], nowMs: utc("2026-12-22", "00:12") });
    expect(line(afterFirst.streakLastSecuredOn, utc("2026-12-22", "00:12"), afterFirst.streakDays)).toBeNull();
    const afterSecond = replayGame({ ...base, foods: [evening, first, second], nowMs: utc("2026-12-22", "00:19") });
    expect(line(afterSecond.streakLastSecuredOn, utc("2026-12-22", "00:19"), afterSecond.streakDays)).toBeNull();
    // From 3am the 22nd is the streak's day, and the second log already kept it.
    expect(line(afterSecond.streakLastSecuredOn, utc("2026-12-22", "03:01"), afterSecond.streakDays)).toBeNull();
    // A first log after midnight when the 21st was not kept: it keeps the 21st, so the line goes until 3am.
    const lateOnly = replayGame({ ...base, foods: [first], nowMs: utc("2026-12-22", "00:12") });
    expect(line(lateOnly.streakLastSecuredOn, utc("2026-12-22", "00:12"), lateOnly.streakDays)).toBeNull();
    expect(line(lateOnly.streakLastSecuredOn, utc("2026-12-22", "03:01"), lateOnly.streakDays)).not.toBeNull();
  });

  test("UK clock changes: 3am is the wall clock, in summer time and back", () => {
    // 28 March 2027: clocks go forward at 01:00 UTC. 01:30 UTC is 02:30 BST, still the 27th's day; 02:00 UTC is 03:00 BST.
    expect(line("2027-03-27", Date.parse("2027-03-28T01:30:00Z"))).toBeNull();
    expect(line("2027-03-27", Date.parse("2027-03-28T02:00:00Z"))).not.toBeNull();
    // 25 October 2026: clocks go back at 01:00 UTC. 02:30 UTC is 02:30 GMT, still the 24th's; 03:00 UTC is the 25th's.
    expect(line("2026-10-24", Date.parse("2026-10-25T02:30:00Z"))).toBeNull();
    expect(line("2026-10-24", Date.parse("2026-10-25T03:00:00Z"))).not.toBeNull();
    // 01:30 comes twice that night (BST, then GMT): both are still the 24th's day.
    expect(line("2026-10-24", Date.parse("2026-10-25T00:30:00Z"))).toBeNull();
    expect(line("2026-10-24", Date.parse("2026-10-25T01:30:00Z"))).toBeNull();
  });

  test("the words are true to game-replay: food, the water target or a finished workout keeps a day, a can alone does not", () => {
    expect(KEEPS_A_DAY).toEqual(["food", "water-target", "workout"]);
    // Any food (a snack counts too).
    expect(kept({ foods: [food("f", DAY, "10:00")] })).toBe(true);
    // A 4Core can on its own does not.
    expect(kept({ foods: [{ id: "c", date: DAY, meal: "snacks", kind: "4core", protein: 0, qty: 1, recordedAt: at(DAY, "10:00") }] })).toBe(false);
    // Water below the target does not; reaching it does.
    expect(kept({ water: [{ id: "w1", date: DAY, ml: 500, recordedAt: at(DAY, "10:00") }] })).toBe(false);
    expect(kept({ water: [{ id: "w2", date: DAY, ml: 4000, recordedAt: at(DAY, "10:00") }] })).toBe(true);
    // A finished workout does.
    expect(kept({ workouts: [{ id: "k", date: DAY, prs: 0, volumeKg: 0, recordedAt: at(DAY, "18:00") }] })).toBe(true);
    // The line names each of the three, in plain words, and nothing else.
    const words = RESOURCES["en-GB"].game.keepStreak;
    for (const text of [words.keep_one, words.keep_other, words.start]) {
      expect(text).toMatch(/log any food/i);
      expect(text).toMatch(/reach your water target/);
      expect(text).toMatch(/finish a workout/);
      expect(text).not.toMatch(/meal|hit|rest|scan|sleep|step|eat/i);
      expect(text).not.toMatch(/—|forever/);
    }
  });
});

describe("Undo after a log", () => {
  test("food and water offer Undo", () => {
    expect(offersUndo({ kind: "food" })).toBe(true);
    expect(offersUndo({ kind: "water" })).toBe(true);
  });

  test("a workout logged from + Log does, when nothing else points at it", () => {
    const plain = { kind: "workout", feedback: false, shared: false, imported: false, together: false };
    expect(offersUndo(plain)).toBe(true);
    for (const k of ["feedback", "shared", "imported", "together"]) expect(offersUndo({ ...plain, [k]: true })).toBe(false);
  });

  test("body readings, sleep and posts do not", () => {
    for (const kind of ["body", "sleep", "post"]) expect(offersUndo({ kind })).toBe(false);
  });

  test("for the toast's own window: 8 seconds as a sheet closes, until used or dismissed with a screen reader", () => {
    expect(toastDuration({ action: true, screenReader: false, afterSheet: true })).toBe(TOAST_AFTER_SHEET_MS);
    expect(TOAST_AFTER_SHEET_MS).toBe(8000);
    expect(toastDuration({ action: true, screenReader: true, afterSheet: true })).toBeNull();
  });
});
