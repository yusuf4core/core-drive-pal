import { describe, expect, it } from "bun:test";
import { buildEnginePlan, defaultPlanAnswers } from "../src/plan-engine.ts";
import { averageSessionMinutes, plannedStrengthMinutes, sessionLengthNote } from "../src/session-length.ts";
import { planReasoning } from "../src/train.ts";

const day = (estMinutes, id = "bench-press") => ({ id: "d", dayLabel: "Mon", title: "Upper", estMinutes, exercises: [{ id, name: "x", sets: 3, reps: "8", restSec: 90, targetRpe: 8 }] });

describe("session length", () => {
  it("says when sessions come out well under the chosen length, and why", () => {
    expect(averageSessionMinutes([day(47), day(40), day(39), day(40)])).toBe(40);
    expect(sessionLengthNote([day(47), day(40), day(39), day(40)], 60)).toBe("Your plan needs about 40 min a session, not the 60 you chose. That is enough for the sets each muscle needs this week. More would add tiredness, not growth.");
    expect(sessionLengthNote([day(30)], 60, true)).toMatch(/lighter week/);
  });
  it("says nothing near the chosen length, with no choice, or for runs", () => {
    expect(sessionLengthNote([day(55)], 60)).toBeNull();
    expect(sessionLengthNote([day(40)], null)).toBeNull();
    expect(sessionLengthNote([day(30, "run-minutes")], 60)).toBeNull();
  });
  it("the Build muscle test member's plan says it, and Why this plan agrees", () => {
    const p = buildEnginePlan({ ...defaultPlanAnswers(), goal: "build", days: 4, sessionMinutes: 60, experience: "intermediate", equipment: "gym", age: 32 }, { today: "2026-12-14" });
    expect(p.lengthNote).toMatch(/^Your plan needs about \d+ min a session, not the 60 you chose\./);
    const why = planReasoning(p.programme, { age: 32, chosenMinutes: 60 });
    expect(why.lengthNote).toBe(p.lengthNote);
    expect(planReasoning(p.programme, { age: 32 }).lengthNote).toBeNull();
  });
  it("says nothing when the length was set from the goal, not picked", () => {
    const p = buildEnginePlan({ ...defaultPlanAnswers(), goal: "build", days: 4, sessionMinutes: 60, sessionMinutesChosen: false, experience: "intermediate", equipment: "gym", age: 32 }, { today: "2026-12-14" });
    expect(p.lengthNote).toBeNull();
  });
  it("plannedStrengthMinutes leaves runs out", () => {
    expect(plannedStrengthMinutes([day(47), day(40), day(30, "run-minutes")])).toBe(44);
    expect(plannedStrengthMinutes([day(30, "run-minutes")])).toBeNull();
  });
  it("under 18 compares with the 60 minute cap, not the answer", () => {
    expect(planReasoning({ name: "x", daysPerWeek: 1, deloadEvery: 0, summary: "", days: [day(55)] }, { age: 16, chosenMinutes: 75 }).lengthNote).toBeNull();
  });
});

describe("Why this plan uses the engine's band", () => {
  it("Some experience, Build muscle: 10 to 14, not the old 12 to 24", async () => {
    const { engineSetsBand } = await import("../src/onboarding-flow.ts");
    const prefs = { experience: "intermediate", engine: { goal: "build", sessionMinutes: 60 } };
    expect(engineSetsBand(prefs, 32)).toEqual([10, 14]);
    expect(engineSetsBand({ ...prefs, experience: "beginner" }, 32)).toEqual([8, 10]);
    expect(engineSetsBand({ ...prefs, experience: "advanced" }, 16)).toEqual([12, 12]);
    expect(engineSetsBand({ experience: "beginner" }, 30)).toBeNull();
    const why = planReasoning({ name: "x", daysPerWeek: 1, deloadEvery: 0, summary: "", days: [] }, { age: 32, band: engineSetsBand(prefs, 32) });
    expect(why.targetBand).toEqual([10, 14]);
  });
});
