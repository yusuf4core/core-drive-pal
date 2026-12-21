import { describe, expect, test } from "bun:test";
import { bandShortfall, shortMuscles } from "../src/band-shortfall.ts";
import { buildEnginePlan, defaultPlanAnswers } from "../src/plan-engine.ts";
import { EXERCISES, HOME_SAFETY } from "../src/exercises.ts";
import { allowedPlanExercise } from "../src/training-plan.ts";

const today = "2026-12-14";
const answers = (x) => ({ ...defaultPlanAnswers(), age: 30, ...x });

describe("band shortfall", () => {
  test("names each short muscle in plain words", () => {
    const s = bandShortfall(answers({ goal: "build", experience: "intermediate", days: 3, equipment: "gym", sessionMinutes: 45 }), { today });
    expect(s).not.toBeNull();
    expect(s.muscles.map((m) => m.text)).toContain("Chest gets 8 sets a week. Research suggests 10 or more for your goal.");
    expect(s.muscles.find((m) => m.muscle === "shoulders").text).toStartWith("Shoulders get ");
  });

  test("offers only fixes that reach the floor when the plan is rebuilt", () => {
    const a = answers({ goal: "build", experience: "intermediate", days: 3, equipment: "gym", sessionMinutes: 45 });
    const s = bandShortfall(a, { today });
    expect(s.fixes.map((f) => f.label)).toEqual(["Make sessions 60 min", "Train 4 days a week"]);
    expect(s.fixText).toBe("Adding 15 minutes a session or one more day gets you there.");
    expect(s.upgrade).toBeUndefined();
    for (const f of s.fixes) {
      const p = buildEnginePlan({ ...a, ...f }, { today });
      for (const m of s.muscles) expect(p.volume.sets[m.muscle]).toBeGreaterThanOrEqual(p.volume.band[0]);
    }
  });

  test("a single fix when only one works", () => {
    const s = bandShortfall(answers({ goal: "maintain", experience: "beginner", days: 3, equipment: "gym", sessionMinutes: 45 }), { today });
    expect(s.fixes.map((f) => f.label)).toEqual(["Make sessions 60 min"]);
    expect(s.fixText).toBe("Adding 15 minutes a session gets you there.");
  });

  test("half sets show as halves", () => {
    const m = shortMuscles({ volume: { band: [6, 8], sets: { chest: 6, back: 5.5, shoulders: 0, quads: 7, hamstrings: 7, glutes: 7 } } });
    expect(m.map((x) => x.text)).toEqual(["Back gets 5.5 sets a week. Research suggests 6 or more for your goal."]);
  });

  test("nothing to say when every main muscle is in its band", () => {
    expect(bandShortfall(answers({ goal: "build", experience: "intermediate", days: 4, equipment: "gym", sessionMinutes: 60 }), { today })).toBeNull();
  });

  test("never offers more than 60 minutes under 18", () => {
    for (const days of [2, 3, 4]) {
      const s = bandShortfall(answers({ age: 16, goal: "build", experience: "beginner", days, equipment: "gym", sessionMinutes: 60 }), { today });
      for (const f of s?.fixes ?? []) expect(f.sessionMinutes ?? 60).toBeLessThanOrEqual(60);
    }
  });
});

describe("at-home options", () => {
  const bw = { split: "auto", experience: "intermediate", equipment: "bodyweight", minutes: 60, injuries: [] };
  test("bodyweight plans can train back and hamstrings, each with a safety note", () => {
    const ok = EXERCISES.filter((e) => allowedPlanExercise(e, bw, 30));
    const back = ok.filter((e) => e.primaryMuscles.includes("upper_back") || e.primaryMuscles.includes("lats"));
    const hams = ok.filter((e) => e.primaryMuscles[0] === "hamstrings");
    // The door frame, table and towel door rows are out of plans (21 December 2026): the three floor exercises
    // (prone Y-T-W raise, prone back extension, reverse snow angel) are the back work.
    expect(back.length).toBeGreaterThanOrEqual(3);
    expect(hams.length).toBeGreaterThanOrEqual(4);
    for (const e of [...back, ...hams]) expect(e.safety).toBeTruthy();
  });
  test("bodyweight plans still skip pull-up bars, dips, hanging raises and partner Nordics", () => {
    const ids = EXERCISES.filter((e) => allowedPlanExercise(e, bw, 30)).map((e) => e.id);
    for (const id of ["neutral-pullup", "chin-up", "bench-dip", "hanging-knee-raise", "nordic-curl", "ab-wheel-rollout"]) expect(ids).not.toContain(id);
    for (const id of ["prone-ytw-raise", "prone-back-extension", "reverse-snow-angel", "nordic-negative", "sliding-leg-curl", "hamstring-walkout", "bw-single-leg-rdl", "glute-bridge"]) expect(ids).toContain(id);
  });
  test("every safety note is short, with no em dash", () => {
    for (const note of Object.values(HOME_SAFETY)) {
      expect(note.length).toBeLessThanOrEqual(120);
      expect(note).not.toContain("—");
    }
  });
  test("a bodyweight plan with a short muscle suggests a resistance band", () => {
    for (const goal of ["build", "lose", "perform"]) for (const days of [2, 3, 4, 5, 6]) for (const sessionMinutes of [30, 45, 60, 90]) {
      const s = bandShortfall(answers({ goal, experience: "intermediate", days, equipment: "bodyweight", sessionMinutes }), { today });
      if (s) expect(s.upgrade).toContain("resistance band");
    }
  });
});

describe("at-home options with kit", () => {
  test("gym and dumbbell plans never pick them", () => {
    for (const equipment of ["gym", "dumbbells"]) {
      const p = { split: "auto", experience: "intermediate", equipment, minutes: 60, injuries: [] };
      expect(EXERCISES.filter((e) => e.home && allowedPlanExercise(e, p, 30)).map((e) => e.id)).toEqual([]);
    }
  });
});
