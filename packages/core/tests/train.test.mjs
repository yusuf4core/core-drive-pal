import { describe, expect, it } from "bun:test";
import { historyRows, ordinal, planReasoning, trainWeek, weekItemDetail, workoutDateLabel } from "../src/train.ts";
import { demoJakePlan } from "../src/training-plan.ts";

// Thursday 10 December 2026.
const now = new Date(2026, 11, 10, 12);
const day = (id, dayLabel, exercises = 3, estMinutes = 55) => ({ id, dayLabel, title: id, estMinutes, load: "moderate", exercises: Array.from({ length: exercises }, (_, i) => ({ id: `e${i}`, name: `E${i}`, sets: 3, reps: "8-12", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] })) });
const prog = { id: "p", days: [day("sat", "Sat"), day("mon", "Mon"), day("thu", "Thu"), day("tue", "Tue")] };
const done = (dayId, date, id = `w-${dayId}`) => ({ id, programmeId: "p", dayId, date });

describe("this week", () => {
  it("lists the plan's sessions by day as done, today, upcoming or missed", () => {
    const week = trainWeek(prog, [done("mon", "2026-12-07"), done("thu", "2026-12-10"), done("tue", "2026-12-01")], now);
    expect(week.items.map((i) => [i.day.id, i.status])).toEqual([["mon", "done"], ["tue", "missed"], ["thu", "done"], ["sat", "upcoming"]]);
    expect(week.label).toBe("2 of 4 done");
    expect(week.items[0].workoutId).toBe("w-mon");
    expect(trainWeek(prog, [], now).items.find((i) => i.day.id === "thu").status).toBe("today");
  });

  it("ignores other plans' workouts", () => {
    expect(trainWeek(prog, [{ ...done("mon", "2026-12-07"), programmeId: "other" }], now).done).toBe(0);
  });

  it("describes each session", () => {
    expect(weekItemDetail(day("x", "Mon", 8, 58))).toBe("8 exercises · 58 min");
    expect(weekItemDetail({ ...day("x", "Wed", 0, 35), title: "Easy run", exercises: [] })).toMatch(/min/);
  });
});

describe("why this plan", () => {
  it("explains the split, weekly sets and rules from the plan", () => {
    const plan = demoJakePlan();
    const why = planReasoning(plan, { split: "upper-lower", details: { muscleSets: plan.muscleSets, targetBand: plan.targetBand, issues: [] }, age: 32 });
    expect(why.splitName).toBe("Upper / lower");
    expect(why.splitWhy).toBe("Upper and lower body each twice weekly.");
    expect(why.muscles.find((m) => m.muscle === "chest").sets).toBe(plan.muscleSets.chest);
    expect(why.rules.some((r) => r.includes("top of its range"))).toBe(true);
    expect(why.rules.at(-1)).toBe("Every 6th week is a deload: lighter weights, same reps.");
    expect(why.youth).toBeNull();
    expect(why.evidence.length).toBeGreaterThan(2);
  });

  it("works it out without stored details, and adds the under 18 rules", () => {
    const why = planReasoning({ name: "Mine", daysPerWeek: 4, deloadEvery: 5, days: prog.days }, { age: 16 });
    expect(why.splitName).toBe("Mine");
    expect(why.targetBand).toEqual([10, 24]);
    expect(why.youth).toMatch(/Under 18/);
    expect(ordinal(2)).toBe("2nd");
    expect(ordinal(11)).toBe("11th");
    expect(ordinal(23)).toBe("23rd");
  });
});

describe("history", () => {
  it("shows date, duration, sets, volume and PRs, newest first", () => {
    const w = (id, date, prs, extra = {}) => ({ id, date, week: 1, programmeId: "p", dayId: "mon", title: "Upper A", durationMin: 52, volumeKg: 8400, prs, exercises: [{ exerciseId: "bench-press", name: "Bench", isLower: false, sets: [{ weightKg: 80, reps: 8, rpe: 8, done: true }, { weightKg: 40, reps: 8, rpe: 5, done: true, setType: "warmup" }] }], ...extra });
    const rows = historyRows([w("a", "2026-12-01", []), w("b", "2026-12-10", ["x", "y"], { autoFinished: true }), w("c", "2026-12-09", ["x"])], now);
    expect(rows.map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(rows[0]).toMatchObject({ date: "Today", detail: "Today · 52 min · 1 set", volume: "8,400 kg", prs: "2 PRs", autoFinished: true });
    expect(rows[1].date).toBe("Yesterday");
    expect(rows[1].prs).toBe("1 PR");
    expect(rows[2].prs).toBeNull();
    expect(workoutDateLabel("2026-12-01", now)).toBe("Tue 1 Dec");
  });

  it("shows volume in the member's weight unit, as the workout screen does", async () => {
    const { formatTonnage } = await import("../src/units.ts");
    const w = { id: "a", date: "2026-12-10", week: 1, programmeId: "p", dayId: "mon", title: "Upper A", durationMin: 52, volumeKg: 8400, prs: [], exercises: [] };
    expect(historyRows([w], now, "lb")[0].volume).toBe("18,519 lb");
    expect(historyRows([w], now, "lb")[0].volume).toBe(formatTonnage(8400, "lb"));
    expect(historyRows([w], now, "kg")[0].volume).toBe("8,400 kg");
    // No unit given: kilograms, as before.
    expect(historyRows([w], now)[0].volume).toBe("8,400 kg");
    expect(historyRows([{ ...w, volumeKg: 0 }], now, "lb")[0].volume).toBeNull();
  });
});

describe("plan facts", async () => {
  const { equipmentForPreference, planWeek } = await import("../src/train.ts");
  it("maps the equipment choice", () => {
    expect(equipmentForPreference("bodyweight")).toEqual(["bodyweight", "band"]);
    expect(equipmentForPreference("dumbbells")).toContain("dumbbell");
    expect(equipmentForPreference(null)).toContain("barbell");
  });
  it("counts plan weeks from the Monday it started", () => {
    expect(planWeek(new Date(2026, 11, 7, 9).getTime(), now)).toBe(1);
    expect(planWeek(new Date(2026, 11, 6, 9).getTime(), now)).toBe(2);
    expect(planWeek(new Date(2026, 10, 9).toISOString(), now)).toBe(5);
    expect(planWeek("nonsense", now)).toBe(1);
  });
});
