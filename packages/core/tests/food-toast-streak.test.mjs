// “Your streak starts today.” shows exactly when game-sync starts a streak at 1 with this food log. The phone only has
// the game state saved at the last sync, so the missed days since are worked out with game-sync's own rule. Checked
// against game-replay itself, over generated histories.
import { describe, expect, test } from "bun:test";
import { logStartsStreak, streakBeforeLog } from "../src/food-toast.ts";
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
const says = (row, nowMs, loggedOn) => logStartsStreak({ loaded: true, ...row, nowMs, timeZone: LONDON, loggedOn, kinds: ["food"] });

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
    cases.push({ n, today, row, log, expected });
  }

  test("every case: the toast says it exactly when game-sync starts the streak at 1", () => {
    const wrong = cases.filter((c) => says(c.row, c.log.recordedAt, c.today) !== c.expected).map((c) => ({ n: c.n, today: c.today, row: c.row, expected: c.expected }));
    expect(wrong).toEqual([]);
  });

  test("the histories cover the first day ever, a restart after a break, a frozen gap, an earlier log today and an ordinary day", () => {
    for (const k of Object.keys(kinds)) expect(kinds[k]).toBeGreaterThan(3);
  });
});
