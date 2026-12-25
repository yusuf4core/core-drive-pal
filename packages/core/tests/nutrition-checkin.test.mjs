import { describe, expect, test } from "bun:test";
import { CHECKIN_MAX_STEP, CHECKIN_MAX_TOTAL, PACE_TOLERANCE_KG, checkInDue, checkInNeedsCounts, checkInNotReadyLine, checkInWeek, weeklyCheckIn } from "../src/nutrition-checkin.ts";
import { t } from "../src/i18n.ts";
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

  test("the progress line names the windows the rule uses, and never more than is needed", () => {
    // Slots: b and d are the recent window, a and c the earlier one. 8 to 14 days ago: 3 logged days and 1 weigh-in.
    // The 7 days before today: all 7 logged. Weigh-ins today and in the 7 days before: 3 (5 days ago, yesterday, today).
    const r = run({ intake: intake(2500, [8, 9, 10, 11]), weighIns: [{ date: back(13), kg: 80 }, { date: back(5), kg: 80 }, { date: back(1), kg: 80 }, { date: TODAY, kg: 80 }] });
    expect(r.status).toBe("not-enough");
    expect(r.loggedDays).toEqual([3, 7]);
    expect(r.weighIns).toEqual([1, 3]);
    const counts = checkInNeedsCounts(r);
    expect(counts).toEqual({ a: 3, b: 5, c: 1, d: 2, days: 5, weighIns: 2 });
    expect(checkInNotReadyLine(r)).toBe(
      "Your check-in needs 2 weeks with at least 5 logged days and 2 weigh-ins in each. \nLogged days: 5 of 5 in the 7 days before today, and 3 of 5 in the 7 days before that. \nWeigh-ins: 2 of 2 today and in the 7 days before, and 1 of 2 in the 7 days before that.",
    );
    // The weigh-in windows the words name: today and the 7 days before (days 0 to 7) is recent; days 8 to 14 the 7 days
    // before that; day 15 is in neither. Food logged today does not count yet.
    // (Days 1 to 3 not logged, so the check-in is still not ready and the counts are given.)
    const edges = run({ intake: [...intake(2500, [1, 2, 3]), { date: TODAY, kg: 0, kcal: 2500 }], weighIns: [{ date: TODAY, kg: 80 }, { date: back(7), kg: 80 }, { date: back(8), kg: 80 }, { date: back(14), kg: 80 }, { date: back(15), kg: 80 }] });
    expect(edges.status).toBe("not-enough");
    expect(edges.loggedDays).toEqual([7, 4]);
    expect(edges.weighIns).toEqual([2, 2]);
    // Nothing yet.
    expect(checkInNeedsCounts({ loggedDays: [0, 0], weighIns: [0, 0] })).toMatchObject({ a: 0, b: 0, c: 0, d: 0 });
  });

  test("every count met but not ready for another reason: that reason, never “needs more”", () => {
    // Plenty logged, but too little eaten for the weight trend: the logs look incomplete.
    const r = run({ intake: intake(700), weighIns: scales(1.5) });
    expect(r.status).toBe("not-enough");
    expect(r.loggedDays.every((n) => n >= 5) && r.weighIns.every((n) => n >= 2)).toBe(true);
    expect(checkInNotReadyLine(r)).toBe("We couldn’t get a clear picture from your recent logs, so we’ve left your calories as they are.");
    expect(checkInNotReadyLine(r)).toBe(t("plan:checkIn.logsLookIncomplete"));
    expect(checkInNotReadyLine(r)).not.toContain("needs");
  });

  test("weigh-ins are part of “every count met”: days met but a weigh-in short still says what is needed", () => {
    const reason = t("plan:checkIn.logsLookIncomplete");
    expect(checkInNotReadyLine({ reason, loggedDays: [5, 5], weighIns: [2, 2] })).toBe(reason);
    for (const weighIns of [[1, 2], [2, 1], [0, 0]]) {
      const line = checkInNotReadyLine({ reason, loggedDays: [5, 5], weighIns });
      expect(line).not.toBe(reason);
      expect(line).toContain("Weigh-ins:");
    }
    // And logged days, the same way.
    expect(checkInNotReadyLine({ reason, loggedDays: [4, 5], weighIns: [2, 2] })).not.toBe(reason);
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
    expect(r.reason).toMatch(/up about 0\.5 kg a week/);
  });
});

describe("weekly check-in: the trend against the pace the goal needs", () => {
  // Jake: 80 kg, target 78 kg in 16 weeks (about 0.11 kg a week), losing 0.4 kg a week on about 2,190 kcal.
  const jake = (o = {}) => run({ goal: "lose", targetPerWeekKg: -0.11, weighIns: scales(-0.4), intake: intake(2190), ...o });

  test("losing faster than the target needs never lowers calories", () => {
    for (let kcal = 1500; kcal <= 3500; kcal += 50) expect(jake({ currentKcal: kcal }).change).toBeGreaterThanOrEqual(0);
  });

  test("faster than needed, calories already allow the pace: kept, and it says to eat up to them", () => {
    const r = jake({ currentKcal: 2700 });
    expect(r.status).toBe("on-track");
    expect(r.change).toBe(0);
    expect(r.reason).toContain("Eating up to them");
    expect(r.reason).toContain("down about 0.4 kg a week");
    expect(r.reason).toContain("Your goal needs a loss of 0.1 kg a week");
  });

  test("faster than needed on a target that is too low: raised, within the step", () => {
    const r = jake({ currentKcal: 2200 });
    expect(r.status).toBe("change");
    expect(r.change).toBeGreaterThan(0);
    expect(r.change).toBeLessThanOrEqual(CHECKIN_MAX_STEP);
    expect(r.reason).toContain("raising your calories");
  });

  test("on pace: kept, whatever the target says", () => {
    for (const kcal of [1800, 2400, 3200]) {
      const r = jake({ weighIns: scales(-0.11 + PACE_TOLERANCE_KG / 2), currentKcal: kcal });
      expect(r.change).toBe(0);
      expect(r.reason).toContain("You’re on track");
    }
  });

  test("losing slower than needed: lowered, never raised, within the step and the floor", () => {
    const slow = (o = {}) => run({ goal: "lose", targetPerWeekKg: -0.5, weighIns: scales(0), intake: intake(2500), ...o });
    for (let kcal = SAFE_MIN_KCAL.male + CHECKIN_MAX_STEP; kcal <= 3500; kcal += 50) expect(slow({ currentKcal: kcal }).change).toBeLessThanOrEqual(0);
    const r = slow({ currentKcal: 2500 });
    expect(r.change).toBe(-CHECKIN_MAX_STEP);
    expect(r.reason).toContain("lowering your calories");
    const low = slow({ sex: "female", intake: intake(1300), currentKcal: 1300 });
    expect(low.suggestedKcal).toBeGreaterThanOrEqual(SAFE_MIN_KCAL.female);
  });

  test("slower than needed, but already eating over the calories: kept, and it says to stick to them", () => {
    // Needs 0.5 kg a week down, steady at 2,500 kcal eaten, but the target is already 1,900.
    const r = run({ goal: "lose", targetPerWeekKg: -0.5, weighIns: scales(0), intake: intake(2500), currentKcal: 1900 });
    expect(r.change).toBe(0);
    expect(r.reason).toContain("Sticking to them");
  });

  test("building: gaining faster than needed never raises, slower never lowers", () => {
    for (let kcal = 2000; kcal <= 3500; kcal += 100) {
      expect(run({ goal: "build", weighIns: scales(0.6), intake: intake(3000), currentKcal: kcal }).change).toBeLessThanOrEqual(0);
      expect(run({ goal: "build", weighIns: scales(-0.2), intake: intake(2500), currentKcal: kcal }).change).toBeGreaterThanOrEqual(0);
    }
  });

  test("Hide numbers: the keep reasons have no figures", () => {
    const r = jake({ currentKcal: 2700, hideNumbers: true });
    expect(r.reason).not.toMatch(/[0-9]/);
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
