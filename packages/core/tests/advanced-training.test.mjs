import { describe, expect, it } from "bun:test";
import { ADVANCED_TERMS, termsShown, e1rmLine, e1rmTrend, failureGuidance, isDeloadWeek, pct1rmFor, weeklySetsByMuscle, weeklySetsText } from "../src/advanced-training.ts";
import { buildEnginePlan, defaultPlanAnswers } from "../src/plan-engine.ts";
import { plainRir, targetHint, targetHintSpoken, targetSummary } from "../src/workout-session.ts";

const bench = { id: "bench-press", name: "Barbell bench press" };

describe("plain words and Advanced mode", () => {
  it("plain words by default, RIR and RPE in Advanced mode", () => {
    expect([0, 1, 2, 3, 4, 5].map(plainRir)).toEqual(["All you’ve got, with good form", "Stop with 1 rep left", "Stop with 2 reps left", "Stop with 3 reps left", "Easy, plenty left", "Easy, plenty left"]);
    expect(targetHint({ ...bench, targetRpe: 8 })).toBe("Stop with 2 reps left");
    expect(targetHint({ ...bench, targetRpe: 8 }, "advanced")).toBe("2 RIR · RPE 8");
    expect(targetHintSpoken({ ...bench, targetRpe: 9 })).toBe("Stop with 1 rep left.");
    expect(targetHintSpoken({ ...bench, targetRpe: 9 }, "advanced")).toBe("Keep 1 rep in reserve, RPE 9.");
    expect(targetSummary({ ...bench, reps: "6-8", sets: 3, restSec: 150, targetRpe: 8 })).toBe("3 sets · 6 to 8 reps · Rest\u00a02\u00a0min\u00a030\u00a0s · Stop with 2 reps left");
  });
  it("plain words never use the advanced terms", () => {
    for (let rpe = 1; rpe <= 10; rpe++) expect(targetHint({ ...bench, targetRpe: rpe })).not.toMatch(/RIR|RPE|1RM/);
  });
  it("every number has an explanation, in short plain copy", () => {
    expect(Object.keys(ADVANCED_TERMS).sort()).toEqual(["deload", "e1rm", "failure", "pct1rm", "rir", "rpe", "weekly-sets"]);
    for (const t of Object.values(ADVANCED_TERMS)) {
      expect(t.body.length).toBeLessThan(260);
      expect(`${t.title} ${t.body}`).not.toMatch(/[—'"]/);
    }
  });
});

describe("%1RM", () => {
  it("comes from reps plus RIR (Epley), to 5%", () => {
    // 5 reps at 2 RIR: 1 / (1 + 7/30) = 81%, to 80.
    expect(pct1rmFor({ ...bench, reps: "5", targetRpe: 8 })).toBe(80);
    expect(pct1rmFor({ ...bench, reps: "8-12", targetRpe: 8 })).toBe(75);
    expect(pct1rmFor({ ...bench, reps: "1", targetRpe: 9 })).toBe(95);
  });
  it("has none for timed or distance work, or very high reps", () => {
    expect(pct1rmFor({ id: "run-distance", name: "Run", reps: "800", targetRpe: 8 })).toBeNull();
    expect(pct1rmFor({ ...bench, reps: "15-20", targetRpe: 8 })).toBeNull();
  });
});

describe("e1RM trend", () => {
  const w = (date, weightKg, reps, extra = {}) => ({ id: date, date, week: 1, programmeId: "p", dayId: "d", title: "Upper", durationMin: 60, volumeKg: 0, prs: [], exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [{ weightKg, reps, rpe: 8, done: true, setType: "working", ...extra }] }] });
  it("compares the best of the last 4 weeks with the 4 before", () => {
    const t = e1rmTrend([w("2026-12-10", 90, 5), w("2026-11-05", 85, 5), w("2026-12-01", 80, 8)], "bench-press", "2026-12-13");
    expect(t).toEqual({ kg: 105, changeKg: 6 });
    expect(e1rmLine(t)).toBe("Est. 1RM 105 kg, up 6 kg on the 4 weeks before");
  });
  it("ignores warm-ups, sets not done, sets over 10 reps and anything older than 8 weeks", () => {
    expect(e1rmTrend([w("2026-12-10", 100, 5, { setType: "warmup" }), w("2026-12-10", 100, 5, { done: false }), w("2026-12-10", 60, 15), w("2026-09-01", 100, 5)], "bench-press", "2026-12-13")).toBeNull();
    expect(e1rmLine({ kg: 100, changeKg: null })).toBe("Est. 1RM 100 kg");
    expect(e1rmLine({ kg: 100, changeKg: -5 })).toBe("Est. 1RM 100 kg, down 5 kg on the 4 weeks before");
  });
});

describe("weekly sets, deloads and failure", () => {
  const answers = { ...defaultPlanAnswers(), goal: "build", days: 4, experience: "intermediate", age: 30 };
  it("counts hard sets per muscle, half for helpers, most first", () => {
    const rows = weeklySetsByMuscle({ days: [{ exercises: [{ ...bench, sets: 4, reps: "6-8", restSec: 150, targetRpe: 8 }, { id: "run-distance", name: "Run", sets: 4, reps: "800", restSec: 120, targetRpe: 8 }] }] });
    expect(rows[0]).toMatchObject({ muscle: "chest", label: "Chest", sets: 4 });
    // Bench: chest 1 a set, triceps and front shoulders 0.5. The run counts 0.
    expect(rows.find((r) => r.muscle === "shoulders")?.sets).toBe(2);
    expect(rows.find((r) => r.muscle === "quads")).toBeUndefined();
    expect(rows.every((r) => r.sets >= 1)).toBe(true);
    expect(weeklySetsText(12)).toBe("12 sets");
    expect(weeklySetsText(6.5)).toBe("about 7 sets");
  });
  it("knows a deload week from the plan", () => {
    // Week 4 from a 23 Nov start is a deload for an intermediate (every 4 weeks); week 3 is not.
    const deload = buildEnginePlan(answers, { today: "2026-12-14", startDate: "2026-11-23" });
    const normal = buildEnginePlan(answers, { today: "2026-12-07", startDate: "2026-11-23" });
    expect(deload.deload).toBe(true);
    expect(isDeloadWeek(deload.programme)).toBe(true);
    expect(isDeloadWeek(normal.programme)).toBe(false);
  });
  it("guides a set to failure in either mode, and no other set", () => {
    expect(failureGuidance({ ...bench, targetRpe: 10 }, "advanced")).toBe("Last set to failure. Stop when form breaks.");
    expect(failureGuidance({ ...bench, targetRpe: 10 }, "plain")).toMatch(/as many good reps/);
    expect(failureGuidance({ ...bench, targetRpe: 9 }, "advanced")).toBeNull();
  });
});

describe("terms explained in Training settings", () => {
  it("leaves out the one-rep max terms under 18, and while the age is unknown", () => {
    expect(termsShown(30)).toEqual(["rir", "rpe", "pct1rm", "e1rm", "weekly-sets", "deload", "failure"]);
    expect(termsShown(16)).toEqual(["rir", "rpe", "weekly-sets", "deload", "failure"]);
    expect(termsShown(0)).not.toContain("e1rm");
  });
});
