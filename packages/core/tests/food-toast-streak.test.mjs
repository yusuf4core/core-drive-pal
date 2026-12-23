// “Your streak starts today.” shows exactly when game-sync starts a streak at 1 with this food log. The phone only has
// the game state saved at the last sync, so the missed days since are worked out with game-sync's own rule. Checked
// against game-replay itself, over generated histories.
import { describe, expect, test } from "bun:test";
import { phoneAheadOfGame, logStartsStreak, streakBeforeLog } from "../src/food-toast.ts";
import { effectiveStreakDate } from "../src/game.ts";
import { replayGame } from "../src/game-replay.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { addDays } from "../src/time-zones.ts";

const LONDON = "Europe/London";
// November and December are GMT in the UK, so these UTC times are the wall clock there.
const at = (date, hh = 12, mm = 0) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)), hh, mm);
const zones = [{ from: 0, zone: LONDON }];
const replay = (foods, nowMs) => replayGame({ profile: JAKE_PROFILE, age: 32, foods, water: [], workouts: [], zones, nowMs });
const food = (id, date, recordedAt, kind = "food") => ({ id, date, meal: "breakfast", kind, protein: 5, qty: 1, recordedAt, kcal: 300 });

/** What the phone knows: the row game-sync saved at `syncAt`. */
const saved = (foods, syncAt) => {
  const s = replay(foods, syncAt);
  return { streakDays: s.streakDays, securedOn: s.streakLastSecuredOn, freezes: s.freezes, syncedAtMs: syncAt };
};
/** The toast's answer, from the saved row and the food already in the phone's cache (`phone`), not counting `ids`. */
const says = (row, nowMs, loggedOn, phone = [], ids = ["now"]) => {
  const phoneAhead = phoneAheadOfGame({ day: effectiveStreakDate(nowMs, 0, LONDON), securedOn: row.securedOn, foods: phone, loggingIds: ids });
  return logStartsStreak({ loaded: true, ...row, nowMs, timeZone: LONDON, loggedOn, kinds: ["food"], phoneAhead });
};

/** Whether game-sync starts a streak at 1 with this log: not kept today before it, and 1 after it. */
const gameSyncStarts = (prior, log) => {
  const today = log.date;
  const before = replay(prior, log.recordedAt);
  const after = replay([...prior, log], log.recordedAt);
  return before.streakLastSecuredOn !== today && after.streakDays === 1 && after.streakLastSecuredOn === today;
};

/** A streak kept every day from `from` for `days` days, a food at 09:00. */
const run = (from, days, prefix = "r") => Array.from({ length: days }, (_, i) => food(`${prefix}${i}`, addDays(from, i), at(addDays(from, i), 9)));

describe("the streak as game-sync will find it", () => {
  test("the reviewer's case: saved 5, last kept 5 days ago, no freezes, food logged at noon: the streak starts again", () => {
    const row = { streakDays: 5, securedOn: "2026-12-15", freezes: 0, syncedAtMs: at("2026-12-15", 9) };
    expect(streakBeforeLog({ ...row, nowMs: at("2026-12-20"), timeZone: LONDON })).toBe(0);
    expect(says(row, at("2026-12-20"), "2026-12-20")).toBe(true);
    // 1 or 2 freezes do not cover 4 missed days.
    expect(says({ ...row, freezes: 2 }, at("2026-12-20"), "2026-12-20")).toBe(true);
  });

  test("freezes that cover the gap keep the streak going: no line", () => {
    const row = { streakDays: 5, securedOn: "2026-12-17", freezes: 2, syncedAtMs: at("2026-12-17", 9) };
    expect(streakBeforeLog({ ...row, nowMs: at("2026-12-20"), timeZone: LONDON })).toBe(5);
    expect(says(row, at("2026-12-20"), "2026-12-20")).toBe(false);
  });

  test("days a later sync already froze are not counted twice", () => {
    // Kept the 15th with 2 freezes; a sync on the 17th froze the 16th (1 left). On the 18th the 17th uses the last.
    const row = { streakDays: 5, securedOn: "2026-12-15", freezes: 1, syncedAtMs: at("2026-12-17", 10) };
    expect(says(row, at("2026-12-18"), "2026-12-18")).toBe(false);
    // On the 19th the 18th is missed with none left.
    expect(says(row, at("2026-12-19"), "2026-12-19")).toBe(true);
  });

  test("yesterday kept: the streak carries on", () => {
    expect(says({ streakDays: 3, securedOn: "2026-12-19", freezes: 0, syncedAtMs: at("2026-12-19") }, at("2026-12-20"), "2026-12-20")).toBe(false);
  });
});

describe("the line matches game-sync over generated histories", () => {
  // A small fixed random source, so a failure can be run again.
  let seed = 20261220;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (n) => Math.floor(rand() * n);

  const kinds = { firstEver: 0, restart: 0, frozenGap: 0, earlierToday: 0, ordinary: 0 };
  const cases = [];
  for (let n = 0; n < 160; n++) {
    const today = addDays("2026-12-10", pick(10));
    const shape = n % 5;
    let prior = [];
    if (shape === 0) {
      prior = [];
    } else if (shape === 1) {
      // A streak, then a break of 2 to 6 days.
      const len = 1 + pick(20);
      const gap = 2 + pick(5);
      prior = run(addDays(today, -(len + gap)), len);
    } else if (shape === 2) {
      // A long streak (freezes earned), then a short break of 1 to 3 days.
      const len = 7 + pick(14);
      const gap = 2 + pick(3);
      prior = run(addDays(today, -(len + gap)), len);
    } else if (shape === 3) {
      // Logged earlier today already.
      const len = pick(6);
      prior = [...run(addDays(today, -len - pick(3)), len), food("early", today, at(today, 8))];
    } else {
      // Random days over the last three weeks.
      for (let d = 21; d >= 1; d--) if (rand() < 0.6) prior.push(food(`x${d}`, addDays(today, -d), at(addDays(today, -d), 7 + pick(14))));
    }
    const log = food("now", today, at(today, 12, pick(60)));
    const last = prior.length ? Math.max(...prior.map((f) => f.recordedAt)) : at(addDays(today, -30));
    // The last sync: straight after the last log, or later (a water or workout write), before this log.
    const syncAt = rand() < 0.5 ? last + 60_000 : last + Math.floor(rand() * (log.recordedAt - last - 60_000));
    const row = saved(prior, syncAt);
    const expected = gameSyncStarts(prior, log);
    const before = replay(prior, log.recordedAt);
    if (prior.length === 0) kinds.firstEver++;
    else if (prior.some((f) => f.date === today)) kinds.earlierToday++;
    else if (expected && row.streakDays > 0) kinds.restart++;
    else if (!expected && before.streakLastSecuredOn !== addDays(today, -1) && before.streakDays > 0) kinds.frozenGap++;
    else kinds.ordinary++;
    cases.push({ n, today, row, log, expected, prior });
  }

  test("every case: the toast says it exactly when game-sync starts the streak at 1", () => {
    const wrong = cases.filter((c) => says(c.row, c.log.recordedAt, c.today, c.prior) !== c.expected).map((c) => ({ n: c.n, today: c.today, row: c.row, expected: c.expected }));
    expect(wrong).toEqual([]);
  });

  test("the histories cover the first day ever, a restart after a break, a frozen gap, an earlier log today and an ordinary day", () => {
    for (const k of Object.keys(kinds)) expect(kinds[k]).toBeGreaterThan(3);
  });
});

describe("the phone's game state is behind: the line is never said again", () => {
  const day = "2026-12-20";
  const none = { streakDays: 0, securedOn: null, freezes: 0, syncedAtMs: at("2026-12-01") };
  const porridge = food("p", day, at(day, 8));

  test("two quick logs: the first says it, the second (before game-sync comes back) does not", () => {
    expect(says(none, at(day, 8), day, [], ["p"])).toBe(true);
    // The food cache already has the porridge; the game state still says no streak.
    expect(says(none, at(day, 8, 0) + 5_000, day, [porridge], ["b"])).toBe(false);
    expect(gameSyncStarts([porridge], food("b", day, at(day, 8) + 5_000))).toBe(false);
  });

  test("a log a minute after the first does not say it again", () => {
    expect(says(none, at(day, 8, 1), day, [porridge], ["b"])).toBe(false);
    expect(gameSyncStarts([porridge], food("b", day, at(day, 8, 1)))).toBe(false);
  });

  test("several logs offline: only the first says it", () => {
    const logs = [8, 10, 13, 19].map((h, i) => food(`o${i}`, day, at(day, h)));
    const answers = logs.map((log, i) => says(none, log.recordedAt, day, logs.slice(0, i), [log.id]));
    expect(answers).toEqual([true, false, false, false]);
  });

  test("the entries being logged now do not count as already on the phone", () => {
    expect(says(none, at(day, 8), day, [food("x", day, at(day, 8))], ["x"])).toBe(true);
  });

  test("a 4Core can alone earlier does not keep the day, so a first real food still starts it", () => {
    expect(says(none, at(day, 9), day, [food("can", day, at(day, 8), "4core")], ["f"])).toBe(true);
    expect(gameSyncStarts([food("can", day, at(day, 8), "4core")], food("f", day, at(day, 9)))).toBe(true);
  });

  test("a workout or the water target earlier today kept the day: not said", () => {
    expect(phoneAheadOfGame({ day, securedOn: "2026-12-18", foods: [], loggingIds: [], workoutDates: [day] })).toBe(true);
    expect(phoneAheadOfGame({ day, securedOn: "2026-12-18", foods: [], loggingIds: [], waterTargetMet: true })).toBe(true);
    // Already counted by the game state (kept the 19th): nothing new on the phone.
    expect(phoneAheadOfGame({ day, securedOn: "2026-12-19", foods: [food("y", "2026-12-19", at("2026-12-19"))], loggingIds: [], workoutDates: ["2026-12-19"] })).toBe(false);
    expect(logStartsStreak({ loaded: true, ...none, nowMs: at(day), timeZone: LONDON, loggedOn: day, kinds: ["food"], phoneAhead: true })).toBe(false);
  });

  test("food from yesterday that game-sync has not seen yet (a streak kept offline): not said", () => {
    const yesterday = food("y", "2026-12-19", at("2026-12-19", 18));
    expect(says(none, at(day, 9), day, [yesterday])).toBe(false);
    expect(gameSyncStarts([yesterday], food("now", day, at(day, 9)))).toBe(false);
  });

  test("the reviewer's restart case still says it: the phone has only what the game state counted", () => {
    const row = { streakDays: 5, securedOn: "2026-12-15", freezes: 0, syncedAtMs: at("2026-12-15", 9) };
    expect(says(row, at(day), day, run("2026-12-11", 5))).toBe(true);
  });

  test("nothing known about the phone (food cache not loaded): not said", () => {
    expect(logStartsStreak({ loaded: true, ...none, nowMs: at(day), timeZone: LONDON, loggedOn: day, kinds: ["food"] })).toBe(false);
  });

  test("midnight to 3am: the streak's day is still yesterday, so “starts today” is not said", () => {
    const night = "2026-12-21";
    for (const [h, m] of [[0, 1], [1, 0], [2, 59]]) expect(says(none, at(night, h, m), night)).toBe(false);
    expect(says(none, at(night, 3, 1), night)).toBe(true);
  });

  test("generated: a game state older than the last log never makes the line untrue", () => {
    let seed = 1002;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = (n) => Math.floor(rand() * n);
    let wrong = 0;
    let stale = 0;
    let said = 0;
    for (let n = 0; n < 300; n++) {
      const today = addDays("2026-12-10", pick(10));
      const prior = [];
      // Days of logs, then often a break of a few days before today.
      const gap = rand() < 0.6 ? 2 + pick(4) : 1;
      for (let d = 12; d >= gap; d--) if (rand() < 0.6) prior.push(food(`x${d}`, addDays(today, -d), at(addDays(today, -d), 7 + pick(14))));
      // Earlier today, not yet seen by game-sync: sometimes food, sometimes only 4Core cans.
      const canOnly = rand() < 0.5;
      const todays = Array.from({ length: pick(4) }, (_, i) => food(`t${i}`, today, at(today, 6 + i, pick(60)), canOnly || rand() < 0.2 ? "4core" : "food"));
      const all = [...prior, ...todays];
      const log = food("now", today, at(today, 11, pick(60)));
      // The phone's game state: from a sync before some of those logs, or a day or more back.
      const cut = all.length ? all[pick(all.length)].recordedAt - 1 : at(addDays(today, -1));
      const syncAt = rand() < 0.5 ? cut : cut - pick(3) * 86_400_000;
      const synced = all.filter((f) => f.recordedAt <= syncAt);
      if (synced.length < all.length) stale++;
      const row = saved(synced, syncAt);
      const answer = says(row, log.recordedAt, today, all);
      if (answer) said++;
      if (answer && !gameSyncStarts(all, log)) wrong++;
    }
    expect(stale).toBeGreaterThan(100);
    expect(said).toBeGreaterThan(10);
    expect(wrong).toBe(0);
  });
});
