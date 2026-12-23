// Follow-ups 10: the logger's way in to a move's page, planned cardio named for what it is, the logged effort from the
// plan, the rest clock's first second, and plainer plan lines.
import { describe, expect, it } from "bun:test";
import { EXERCISES } from "../src/exercises.ts";
import { exercisePageFor, liveExerciseMenu } from "../src/exercise-library.ts";
import { cardioActivityBesideTitle, cardioActivityName, isCardioDay, isMinutesCardio, loggedSetLabel } from "../src/cardio-entry.ts";
import { sessionSummary } from "../src/next-up.ts";
import { weekItemDetail } from "../src/train.ts";
import { EFFORTS, ownSessionEntry, plannedEffort } from "../src/own-sessions.ts";
import { restRemainingSec } from "../src/workout-session.ts";

const day = (title, exercises, estMinutes = 40) => ({ id: "d1", dayLabel: "Wed", title, estMinutes, load: "low", exercises: exercises.map(([id, name, targetRpe = 4, sets = 1]) => ({ id, name, sets, reps: "40 min", targetRpe, restSec: 0, isLower: true, alternatives: [] })) });

describe("the logger's menu opens a move's page", () => {
  it("puts How to do it first for every library move, with the page it opens", () => {
    for (const ex of EXERCISES) {
      const menu = liveExerciseMenu(ex.id, ex.name, false);
      expect(menu[0].action).toBe("how-to");
      expect(menu[0].label).toBe("How to do it");
      expect(menu[0].pageId).toBe(exercisePageFor(ex.id, ex.name).id);
    }
  });

  it("gives a member's own exercise no page, so no dead link", () => {
    const menu = liveExerciseMenu("custom-abc123", "Grandad’s log lift", false);
    expect(menu.some((m) => m.action === "how-to")).toBe(false);
    expect(menu.map((m) => m.action)).toEqual(["swap", "add-set", "add-warm-up", "note", "remove"]);
  });

  it("keeps the rest of the menu as it was, in order", () => {
    expect(liveExerciseMenu("bench-press", "Barbell bench press", false).map((m) => m.label)).toEqual(["How to do it", "Swap exercise", "Add set", "Add warm-up set", "Add note", "Remove exercise"]);
    expect(liveExerciseMenu("bench-press", "Barbell bench press", true)[4].label).toBe("Edit note");
  });
});

describe("a planned cardio session says what it is", () => {
  const walk = day("Easy cardio", [["walk-minutes", "Brisk walk"]]);

  it("names the activity on Train", () => {
    expect(weekItemDetail(walk)).toBe("Brisk walk · 40 min");
    expect(weekItemDetail(day("Brick", [["ride-minutes", "Bike ride", 6], ["run-minutes", "Run", 6]], 70))).toBe("Bike ride · Run · 70 min");
  });

  it("names the activity on Today, unless the title already does", () => {
    expect(sessionSummary(walk).detail.startsWith("Brisk walk · ")).toBe(true);
    expect(sessionSummary(walk).detail.endsWith("about 40 min")).toBe(true);
    const run = day("Easy run", [["run-minutes", "Run"]], 30);
    expect(cardioActivityBesideTitle(run)).toBe("");
    expect(sessionSummary(run).detail.startsWith("Run")).toBe(false);
  });

  it("leaves lifting days alone", () => {
    const lift = day("Full body", [["bench-press", "Barbell bench press", 8, 3]]);
    expect(isCardioDay(lift)).toBe(false);
    expect(cardioActivityName(lift)).toBe("");
    expect(weekItemDetail(lift)).toBe("1 exercise · 40 min");
  });

  it("never calls a timed walk or ride a set", () => {
    expect(isMinutesCardio("walk-minutes")).toBe(true);
    expect(isMinutesCardio("sport-walk")).toBe(true);
    expect(isMinutesCardio("bench-press")).toBe(false);
    expect(isMinutesCardio("front-plank")).toBe(false);
    expect(loggedSetLabel("walk-minutes", "working", 1, 1)).toBe("Time");
    expect(loggedSetLabel("ride-minutes", "working", 2, 4)).toBe("Round 2");
    expect(loggedSetLabel("bench-press", "working", 2, 3)).toBe("Set 2");
    expect(loggedSetLabel("bench-press", "warmup", 1, 3)).toBe("Warm-up");
  });
});

describe("logging a planned session starts at the plan's effort", () => {
  it("maps the plan's effort to the same word", () => {
    expect(plannedEffort(day("Easy cardio", [["walk-minutes", "Brisk walk", 4]]))).toBe("easy");
    expect(plannedEffort(day("Tempo", [["run-minutes", "Run", 6]]))).toBe("steady");
    expect(plannedEffort(day("Intervals", [["run-minutes", "Run", 8, 6]]))).toBe("hard");
    // A brick: its hardest part.
    expect(plannedEffort(day("Brick", [["ride-minutes", "Bike ride", 4], ["run-minutes", "Run", 6]]))).toBe("steady");
  });

  it("is Steady with no plan, as before", () => {
    expect(plannedEffort(null)).toBe("steady");
    expect(plannedEffort(day("Class", []))).toBe("steady");
  });

  it("saves the same effort the plan set, as an unchanged entry", () => {
    for (const e of EFFORTS) {
      const entry = ownSessionEntry({ id: "x", exerciseId: "walk-minutes", title: "Walk", minutes: 40, effort: e.id, distanceKm: null, date: "2026-12-23", now: 0, programme: null, day: null, week: 1 });
      expect(entry.exercises[0].sets[0].rpe).toBe(e.rpe);
    }
  });
});

describe("the rest clock's first second", () => {
  const rest = (startedAt, totalSec) => ({ rest: { afterSetId: "s", startedAt, endsAt: startedAt + totalSec * 1000, totalSec } });

  it("shows 2:30, not 2:31, when the screen's clock is up to a second old", () => {
    const at = 1_000_000;
    for (const stale of [0, 1, 250, 999]) expect(restRemainingSec(rest(at, 150), at - stale)).toBe(150);
  });

  it("counts down as before and ends at zero at the same moment", () => {
    const at = 1_000_000;
    expect(restRemainingSec(rest(at, 150), at + 1)).toBe(150);
    expect(restRemainingSec(rest(at, 150), at + 1000)).toBe(149);
    expect(restRemainingSec(rest(at, 150), at + 149_001)).toBe(1);
    expect(restRemainingSec(rest(at, 150), at + 150_000)).toBe(0);
    expect(restRemainingSec({ rest: null }, at)).toBe(0);
  });

  it("keeps the plain count for a rest saved without a length", () => {
    expect(restRemainingSec({ rest: { afterSetId: "s", startedAt: 0, endsAt: 150_000 } }, -500)).toBe(151);
  });
});
