import { describe, expect, test } from "bun:test";
import { CHECKIN_MAX_STEP, CHECKIN_MAX_TOTAL, checkInDue, checkInWeek, weeklyCheckIn } from "../src/nutrition-checkin.ts";
import { SAFE_MIN_KCAL } from "../src/body-response.ts";

const TODAY = "2026-12-21"; // a Monday
const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
/** Logged days: the 14 days before today, all of them unless `skip` says otherwise. */
const intake = (kcal, skip = []) => Array.from({ length: 14 }, (_, i) => i + 1).filter((b) => !skip.includes(b)).map((b) => ({ date: back(b), kcal }));
/** Weigh-ins every other day, moving by perWeek kg a week. */
const scales = (perWeek, kg = 80) => [14, 12, 10, 8, 6, 4, 2, 0].map((b) => ({ date: back(b), kg: Math.round((kg - (b / 7) * perWeek) * 10) / 10 }));
const run = (o = {}) => weeklyCheckIn({ weighIns: scales(0), intake: intake(2500), currentKcal: 2500, adjustedSoFar: 0, goal: "maintain", sex: "male", age: 30, today: TODAY, ...o });

describe("weekly check-in: enough data", () => {
  test("needs 5 logged days in each of the 2 weeks", () => {
    expect(run({ intake: intake(2500, [1, 2, 3]) }).status).toBe("not-enough");
    expect(run({ intake: intake(2500, [1, 2]) }).status).not.toBe("not-enough");
    expect(run({ intake: intake(2500, [8, 9, 10]) }).status).toBe("not-enough");
  });

  test("needs 2 weigh-ins in each week", () => {
    const r = run({ weighIns: [{ date: back(13), kg: 80 }, { date: back(1), kg: 80 }, { date: TODAY, kg: 80 }] });
    expect(r.status).toBe("not-enough");
    expect(r.weighIns).toEqual([1, 2]);
  });

  test("partial days do not count as logged", () => {
    expect(run({ intake: intake(400) }).status).toBe("not-enough");
  });

  test("an implausible estimate is left alone", () => {
    expect(run({ intake: intake(700), weighIns: scales(1.5) }).status).toBe("not-enough");
  });
});

describe("weekly check-in: estimating real energy use", () => {
  test("steady weight at 2,500 kcal means about 2,500 kcal used, and maintenance is on track", () => {
    const r = run();
    expect(r.status).toBe("on-track");
    expect(r.estimateKcal).toBe(2500);
    expect(r.change).toBe(0);
  });

  test("losing 0.5 kg a week on 2,000 kcal means about 2,550 used", () => {
    const r = run({ intake: intake(2000), weighIns: scales(-0.5), currentKcal: 2000 });
    expect(Math.abs(r.estimateKcal - 2550)).toBeLessThanOrEqual(20);
  });
});

describe("weekly check-in: safe limits", () => {
  test("never more than 150 kcal at once", () => {
    // Gaining 0.5 kg a week on a maintenance goal: wants to drop ~550.
    const down = run({ weighIns: scales(0.5) });
    expect(down.change).toBe(-CHECKIN_MAX_STEP);
    const up = run({ goal: "build", weighIns: scales(-0.5) });
    expect(up.change).toBe(CHECKIN_MAX_STEP);
  });

  test("never below the safe minimum, and a target under it is raised", () => {
    const r = run({ goal: "lose", sex: "female", intake: intake(1300), currentKcal: 1250, weighIns: scales(0) });
    expect(r.suggestedKcal).toBeGreaterThanOrEqual(SAFE_MIN_KCAL.female);
    const low = run({ goal: "lose", sex: "female", intake: intake(1400), currentKcal: 1100, weighIns: scales(0) });
    expect(low.change).toBeGreaterThan(0);
  });

  test("losing more than 1% a week never lowers calories", () => {
    const r = run({ goal: "lose", intake: intake(1800), currentKcal: 1800, weighIns: scales(-1.2) });
    expect(r.change).toBeGreaterThanOrEqual(0);
    expect(r.reason).toMatch(/1%/);
  });

  test("a target weight cannot ask for more than 1% a week", () => {
    const fast = run({ goal: "lose", targetPerWeekKg: -2, weighIns: scales(-0.8), intake: intake(2000), currentKcal: 2000 });
    const capped = run({ goal: "lose", targetPerWeekKg: -0.8, weighIns: scales(-0.8), intake: intake(2000), currentKcal: 2000 });
    expect(fast.change).toBe(capped.change);
  });

  test("all changes together stay within the total", () => {
    const r = run({ weighIns: scales(0.5), adjustedSoFar: -CHECKIN_MAX_TOTAL + 50 });
    expect(r.change).toBe(-50);
  });

  test("under 18s: never below maintenance, never aimed down", () => {
    const r = run({ age: 16, goal: "lose", weighIns: scales(0.3), intake: intake(2600), currentKcal: 2600 });
    expect(r.suggestedKcal).toBeGreaterThanOrEqual(r.estimateKcal - 10);
    const steady = run({ age: 16, goal: "lose", currentKcal: 2500 });
    expect(steady.change).toBe(0);
  });

  test("Hide numbers: the reason has no figures", () => {
    const r = run({ weighIns: scales(0.5), hideNumbers: true });
    expect(r.status).toBe("change");
    expect(r.reason).not.toMatch(/\d/);
  });

  test("the reason says why", () => {
    const r = run({ weighIns: scales(0.5) });
    expect(r.reason).toMatch(/lowering your calories by 150 kcal/);
    expect(r.reason).toMatch(/up 0\.5 kg a week/);
  });
});

describe("weekly check-in: once a week", () => {
  test("weeks start on Monday", () => {
    expect(checkInWeek("2026-12-21")).toBe("2026-12-21");
    expect(checkInWeek("2026-12-27")).toBe("2026-12-21");
    expect(checkInWeek("2026-12-28")).toBe("2026-12-28");
  });

  test("due until answered this week", () => {
    expect(checkInDue([], "2026-12-23")).toBe(true);
    expect(checkInDue(["2026-12-21"], "2026-12-23")).toBe(false);
    expect(checkInDue(["2026-12-14"], "2026-12-23")).toBe(true);
  });
});
