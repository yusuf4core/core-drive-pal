// Under 18, no session is over 60 minutes (CLAUDE.md: never over 60 under 18), however the plan is built: onboarding,
// a rebuild from the profile, Fine-tune or a skipped question answered (all through buildOnboardingResult), every week
// of an event plan with missed weeks, and the goal plans in goal-plans.ts. A combined session counts as one: an easy run
// and a full body session on the same day add up. Adults' plans are pinned by a hash of the same grids from main.
import { describe, expect, it } from "bun:test";
import { buildOnboardingResult } from "../src/onboarding-flow.ts";
import { RUNNING_LEVELS, YOUTH_MAX_MINUTES } from "../src/plan-engine.ts";
import { adultGridHash, eventWeeksGrid, goalPlanGrid, lengthGrid, missedWeeksGrid, NON_EVENT_GOALS_UNDER_18, onboardingAnswers, onboardingGrid, TODAY, TRAINING_DAYS, UNDER_18_LENGTHS } from "./plan-grid.mjs";

const LONG = 120_000;

/** Every session over 60 minutes, and every session whose minutes are not what its parts add up to. */
function checker() {
  const over = [];
  const mismatched = [];
  const sessions = { n: 0 };
  const label = (cell, d) => `${cell.age} ${cell.goal} ${cell.running ?? ""} days ${cell.days}${cell.week ? ` week ${cell.week}` : ""} ${d.dayLabel} “${d.title}” ${d.estMinutes} min`;
  const engineWeek = (cell, week) => {
    for (const day of week) {
      const d = day.session;
      if (!d) continue;
      sessions.n++;
      if (d.estMinutes > YOUTH_MAX_MINUTES) over.push(label(cell, d));
      const sum = day.parts.reduce((n, p) => n + p.minutes, 0);
      if (day.parts.length && sum !== d.estMinutes) mismatched.push(`${label(cell, d)}: parts add up to ${sum}`);
      // A timed cardio part (one “N min” item) says the minutes it counts.
      const cardioParts = day.parts.filter((p) => p.kind !== "strength");
      const timed = d.exercises.filter((e) => /-minutes$/.test(e.id) && e.sets === 1 && /^\d+ min$/.test(e.reps));
      if (cardioParts.length === 1 && timed.length === 1 && d.exercises.filter((e) => /-minutes$/.test(e.id)).length === 1) {
        const said = Number(timed[0].reps.split(" ")[0]);
        if (said !== cardioParts[0].minutes) mismatched.push(`${label(cell, d)}: says ${said} min, counts ${cardioParts[0].minutes}`);
      }
    }
  };
  const programme = (cell, p) => {
    for (const d of p.days) {
      sessions.n++;
      if (d.estMinutes > YOUTH_MAX_MINUTES) over.push(label(cell, d));
    }
  };
  return { over, mismatched, sessions, engineWeek, programme };
}

describe("under 18, every session is 60 minutes or less", () => {
  it("onboarding (and every rebuild through it): every goal and event, experience, equipment, days and weekly distance, at 16 and 17", () => {
    const c = checker();
    onboardingGrid([16, 17], NON_EVENT_GOALS_UNDER_18, (cell, r) => {
      expect(r).not.toBeNull();
      c.engineWeek(cell, r.engine.week);
      for (const w of r.week) if (w.minutes > YOUTH_MAX_MINUTES) c.over.push(`${cell.goal}: the plan reveal says ${w.minutes} min`);
    });
    expect(c.sessions.n).toBeGreaterThan(30_000);
    expect(c.over).toEqual([]);
    expect(c.mismatched).toEqual([]);
  }, LONG);

  it("every session length offered under 18 (30, 45, 60 or from the goal), for every goal and event", () => {
    const c = checker();
    lengthGrid([16, 17], NON_EVENT_GOALS_UNDER_18, UNDER_18_LENGTHS, (cell, r) => c.engineWeek(cell, r.engine.week));
    expect(c.over).toEqual([]);
    expect(c.mismatched).toEqual([]);
  }, LONG);

  it("every week of every event plan: every phase, the growth through it and the taper", () => {
    const c = checker();
    eventWeeksGrid([16], TRAINING_DAYS, RUNNING_LEVELS, (cell, p) => c.engineWeek(cell, p.week));
    expect(c.over).toEqual([]);
    expect(c.mismatched).toEqual([]);
  }, LONG);

  it("the weekly rebuild after missed weeks", () => {
    const c = checker();
    missedWeeksGrid([17], (cell, p) => c.engineWeek(cell, p.week));
    expect(c.over).toEqual([]);
    expect(c.mismatched).toEqual([]);
  }, LONG);

  it("the goal plans (hybrid race, functional fitness, fight camp) as the weekly apply_goal_week rebuild saves them", () => {
    const c = checker();
    goalPlanGrid([16], (cell, p) => c.programme(cell, p));
    expect(c.over).toEqual([]);
  }, LONG);
});

describe("the case the review found", () => {
  it("a 16 year old on a 10K plan who runs over 40 km a week: the shared day is a shorter run, the lifting as before", () => {
    const r = buildOnboardingResult(onboardingAnswers({ age: 16, goal: "10k", experience: "intermediate", equipment: "gym", days: 4, running: "40-plus", length: null }), TODAY);
    const thu = r.engine.week.find((d) => d.dayLabel === "Thu");
    expect(thu.session.title).toBe("Easy run + Full body");
    // On main: a 50 minute run and 14 minutes of lifting, 64 in all.
    expect(thu.parts.map((p) => [p.kind, p.minutes])).toEqual([["strength", 14], ["easy-run", 45]]);
    expect(thu.session.estMinutes).toBe(59);
    expect(thu.session.exercises.map((e) => `${e.name} ${e.sets}x${e.reps}`)).toEqual(["Run 1x45 min", "Back squat 1x6-10", "Romanian deadlift 1x6-10", "Barbell bench press 1x6-10"]);
    // At 17 the same; at 18 the adult plan, unchanged.
    expect(buildOnboardingResult(onboardingAnswers({ age: 17, goal: "10k", experience: "intermediate", equipment: "gym", days: 4, running: "40-plus", length: null }), TODAY).engine.week.find((d) => d.dayLabel === "Thu").session.estMinutes).toBe(59);
  });
});

describe("adults' plans", () => {
  it("are byte for byte as on main before the under-18 fix", () => {
    expect(adultGridHash()).toEqual({ plans: 16062, hash: "142891bfccd5ad37d80ad7324d5c3774cd05f8d4084401695a73e9ff8b12b07f" });
  }, LONG);
});
