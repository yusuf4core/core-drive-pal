// A new member is never told about weeks they have not had. Found by a first-time-member test on 23 December 2026:
// a minute after sign-up, Train said “You’ve trained about 2 days a week for 3 weeks, not 3.”
//
// Every adaptive rule is run as the app runs it, for a member who joined on day 0, on days 0, 1, 6, 20 and 21, at 16
// and as an adult, joining on a Monday and on a Sunday (the first day of the week under each Week starts on setting).
// The app passes the plan’s creation day as `since` (apps/mobile/src/data/body.ts), and only what was logged since.
import { describe, expect, test } from "bun:test";
import { bigChange, lighterSession, missedStreak, muscleMapTrim, recentMuscleSets, REDUCE_AFTER_MISSES } from "../src/adaptive-training.ts";
import { prefillSets } from "../src/workout-session.ts";
import { weeklyCheckIn } from "../src/nutrition-checkin.ts";
import { t } from "../src/i18n.ts";

const MONDAY = "2026-12-21";
const SUNDAY = "2026-12-20";
const DAYS = [0, 1, 6, 20, 21];
const AGES = [16, 30];
const plus = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

const workout = (date, sets = 3, reps = 10, kg = 20) => ({
  id: `w-${date}`, date, week: 1, programmeId: "p", dayId: "d1", title: "Full body", durationMin: 40, volumeKg: 0, prs: [],
  finishedAt: Date.parse(`${date}T18:00:00Z`),
  exercises: [{ exerciseId: "bench-press", name: "Bench press", isLower: false, sets: Array.from({ length: sets }, () => ({ weightKg: kg, reps, rpe: 8, done: true, setType: "working" })) }],
});
const template = { id: "bench-press", name: "Bench press", sets: 3, reps: "8-10", targetRpe: 8, isLower: false };

/** What a member who joined on `join` has logged by day `n`: nothing, or the given days since joining. */
const loggedOn = (join, n, days) => days.filter((d) => d <= n).map((d) => plus(join, d));

/** Everything the app would show for a member on day `n`. */
function rulesFor({ join, n, age, planDays, history, feedback = [], recovery = [], intake = [], weighIns = [] }) {
  const today = plus(join, n);
  const recent = recentMuscleSets(history, today);
  const lighter = lighterSession({ today, feedback, recovery, history });
  return {
    bigChange: bigChange({ today, planDays, history, since: join }),
    lighter,
    missed: missedStreak(history, "bench-press", 8),
    trim: muscleMapTrim("bench-press", 3, recent),
    prefill: prefillSets(template, { history, feedback: [], age, equipment: ["barbell"], week: 1, deloadEvery: 0, lighter, recentMuscles: recent }),
    checkIn: weeklyCheckIn({ weighIns, intake, currentKcal: 2200, adjustedSoFar: 0, goal: "lose", sex: "male", age, today }),
  };
}

const TUESDAY = "2026-12-22";

/** Monday and Sunday joiners on every day; a Tuesday joiner on days 20 and 21, a day either side of 3 whole weeks. */
const each = (fn) => {
  for (const [label, join, days] of [["Monday", MONDAY, DAYS], ["Sunday", SUNDAY, DAYS], ["Tuesday", TUESDAY, [20, 21]]]) {
    for (const age of AGES) for (const n of days) fn({ label, join, age, n });
  }
};

describe("a member with nothing logged gets no adaptive change on any day", () => {
  each(({ label, join, age, n }) => {
    test(`joined on a ${label}, age ${age}, day ${n}`, () => {
      // The Starter plan is 3 days; the plan the 16 year old was given in the test was 5.
      for (const planDays of [3, 5]) {
        const r = rulesFor({ join, n, age, planDays, history: [] });
        expect(r.bigChange).toBeNull();
        expect(r.lighter).toBeNull();
        expect(r.missed).toBe(0);
        expect(r.trim).toBeNull();
        expect(r.prefill.sets).toHaveLength(3);
        expect(r.prefill.pickWeight).toBe(true);
        expect(r.checkIn.status).toBe("not-enough");
      }
    });
  });
});

describe("the first glass of water or a first workout on day 0 changes nothing", () => {
  each(({ label, join, age, n }) => {
    test(`joined on a ${label}, age ${age}, day ${n}`, () => {
      // One light first session today (water is not a workout and is not passed to these rules at all).
      const history = n === 0 ? [workout(join, 1, 12)] : [];
      const r = rulesFor({ join, n, age, planDays: 3, history, recovery: [{ date: plus(join, n), pct: 70 }] });
      expect(r.bigChange).toBeNull();
      expect(r.lighter).toBeNull();
      expect(r.trim).toBeNull();
    });
  });
});

describe("fewer days is suggested only after 3 full weeks on the plan", () => {
  // One short session a week from the day they joined, on a 3-day plan: under the plan every week.
  each(({ label, join, age, n }) => {
    test(`joined on a ${label}, age ${age}, day ${n}`, () => {
      const history = loggedOn(join, n, [0, 7, 14, 21]).map((d) => workout(d));
      const c = rulesFor({ join, n, age, planDays: 3, history }).bigChange;
      // Weeks run Monday to Sunday. Only a Monday joiner on day 21 has had 3 whole weeks on the plan; a Sunday joiner
      // on day 21 has had 2 and a day, and a Tuesday joiner 2 weeks and a short first week.
      if (label === "Monday" && n === 21) expect(c).toMatchObject({ kind: "fewer-days", from: 3, to: 2 });
      else expect(c).toBeNull();
    });
  });

  test("a Tuesday joiner is judged once 3 whole weeks from the next Monday are done", () => {
    const history = loggedOn(TUESDAY, 27, [0, 7, 14, 21]).map((d) => workout(d));
    expect(bigChange({ today: plus(TUESDAY, 26), planDays: 3, history, since: TUESDAY })).toBeNull();
    expect(bigChange({ today: plus(TUESDAY, 27), planDays: 3, history, since: TUESDAY })).toMatchObject({ kind: "fewer-days", to: 2 });
  });

  test("workouts brought in from before the plan never count, at any age or day", () => {
    each(({ join, n }) => {
      const before = [1, 2, 3, 4, 5].map((w) => workout(plus(join, -7 * w)));
      expect(bigChange({ today: plus(join, n), planDays: 4, history: before, since: join })).toBeNull();
    });
  });

  test("an unknown or unreadable plan start means no suggestion, never a judgement", () => {
    const history = [1, 2, 3, 4].map((w) => workout(plus(MONDAY, -7 * w)));
    for (const since of [null, undefined, "", "not a date", "2026-13-45"]) {
      expect(bigChange({ today: MONDAY, planDays: 3, history, since })).toBeNull();
    }
    // A start after today (a phone clock ahead of the server) is no suggestion too.
    expect(bigChange({ today: MONDAY, planDays: 3, history, since: plus(MONDAY, 2) })).toBeNull();
  });

  test("a plan rebuilt today (Getting started, fine-tune, an event plan) starts the count again", () => {
    // Three short weeks on the old plan, then the plan was made again today.
    const history = [1, 2, 3].map((w) => workout(plus(MONDAY, -7 * w)));
    expect(bigChange({ today: MONDAY, planDays: 3, history, since: plus(MONDAY, -60) })).not.toBeNull();
    expect(bigChange({ today: MONDAY, planDays: 3, history, since: MONDAY })).toBeNull();
  });
});

describe("a lighter week after 2 hard weeks needs 2 whole weeks of answers", () => {
  // Two sessions a week from joining, each answered “hard”.
  each(({ label, join, age, n }) => {
    test(`joined on a ${label}, age ${age}, day ${n}`, () => {
      const days = loggedOn(join, n, [0, 2, 7, 9, 14, 16, 21]).filter((d) => d < plus(join, n));
      const history = days.map((d) => workout(d));
      const feedback = days.map((d) => ({ id: d, workoutId: d, dayId: "d1", date: d, feeling: "hard" }));
      const l = rulesFor({ join, n, age, planDays: 3, history, feedback }).lighter;
      // Days 0 to 6 have no whole week of answers behind them. By day 20 both joiners have had 2 whole weeks that felt
      // hard, which is what the rule is for.
      if (n >= 20) expect(l).toMatchObject({ kind: "week" });
      else expect(l).toBeNull();
    });
  });
});

describe("loads only move on sessions that were logged", () => {
  each(({ label, join, age, n }) => {
    test(`joined on a ${label}, age ${age}, day ${n}`, () => {
      // A first session that missed the bottom of the range: held once, never cut, until a second miss.
      const history = n === 0 ? [] : [workout(join, 3, 6, 20)];
      const r = rulesFor({ join, n, age, planDays: 3, history });
      // One miss logged: counted as one, which holds the weight and never cuts it.
      expect(r.missed).toBe(n === 0 ? 0 : 1);
      expect(r.missed).toBeLessThan(REDUCE_AFTER_MISSES);
      // A 3-set first session is nowhere near a busy muscle, even the day after, inside the 2 days looked at.
      expect(r.trim).toBeNull();
      if (n === 0) expect(r.lighter).toBeNull();
      else if (n < 10) {
        expect(r.lighter).toBeNull();
        expect(r.prefill.sets.every((s) => s.weightKg === 20)).toBe(true);
      } else {
        // 20 or more days with no workout since that first one: the break rule is earned, and says so.
        expect(r.lighter).toMatchObject({ kind: "today", reason: expect.stringMatching(/2\d days/) });
      }
    });
  });
});

describe("the muscle map trim needs a lot of sets in the 2 days before today", () => {
  // Days 2 and 3 as well as the usual days, so the 2-day window is pinned at both ends.
  const eachWithWindow = (fn) => {
    each(fn);
    for (const [label, join] of [["Monday", MONDAY], ["Sunday", SUNDAY]]) {
      for (const age of AGES) for (const n of [2, 3]) fn({ label, join, age, n });
    }
  };
  eachWithWindow(({ label, join, age, n }) => {
    test(`joined on a ${label}, age ${age}, day ${n}`, () => {
      // A long first session on day 0: 12 sets for the chest.
      const history = [workout(join, 12)];
      const r = rulesFor({ join, n, age, planDays: 3, history });
      // Today’s own sets never count, and after 2 days they drop out. Day 1 and day 2 trim, and say why; day 3 is
      // outside the window.
      if (n === 1 || n === 2) {
        expect(r.trim).toMatchObject({ sets: 2, reason: expect.any(String) });
        expect(r.prefill.sets).toHaveLength(2);
      } else {
        expect(r.trim).toBeNull();
        expect(r.prefill.sets).toHaveLength(3);
      }
    });
  });
});

describe("low Recovery on day 0 with nothing logged", () => {
  for (const [label, join] of [["Monday", MONDAY], ["Sunday", SUNDAY]]) {
    for (const age of AGES) {
      test(`joined on a ${label}, age ${age}`, () => {
        // A short night’s sleep logged on day 0 gives a low Recovery reading today: the rule may say so, but with no
        // weights logged there is nothing to take down, and the first session reads as a first session.
        const r = rulesFor({ join, n: 0, age, planDays: 3, history: [], recovery: [{ date: join, pct: 25 }] });
        expect(r.lighter).toMatchObject({ kind: "today", reason: t("plan:adaptive.lighterRecovery") });
        expect(r.prefill.pickWeight).toBe(true);
        expect(r.prefill.sets.every((s) => s.weightKg === 0)).toBe(true);
        expect(r.prefill.suggestion).toMatch(/^First time\?/);
        // The Recovery line is never added to a first session’s “First time?” line.
        expect(r.prefill.suggestion).not.toContain(t("plan:adaptive.lighterRecovery"));
        expect(r.prefill.suggestion).not.toContain("Recovery");
        expect(r.bigChange).toBeNull();
        expect(r.trim).toBeNull();
      });
    }
  }
});

describe("the weekly nutrition check-in needs 2 whole weeks of logs", () => {
  // Food logged every day from joining, and weighed every 3 days from joining.
  each(({ label, join, age, n }) => {
    test(`joined on a ${label}, age ${age}, day ${n}`, () => {
      const all = Array.from({ length: n + 1 }, (_, d) => d);
      const intake = loggedOn(join, n, all).map((date) => ({ date, kcal: 2100 }));
      const weighIns = loggedOn(join, n, all.filter((d) => d % 3 === 0)).map((date, i) => ({ date, kg: 80 - i * 0.05 }));
      const c = rulesFor({ join, n, age, planDays: 3, history: [], intake, weighIns }).checkIn;
      if (n < 20) expect(c.status).toBe("not-enough");
      else {
        // Earned: 2 whole weeks, 5 or more logged days and 2 weigh-ins in each.
        expect(c.status).not.toBe("not-enough");
        if (age < 18) expect(c.change).toBeGreaterThanOrEqual(0);
      }
    });
  });
});
