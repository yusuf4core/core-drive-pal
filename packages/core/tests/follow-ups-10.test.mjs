// Follow-ups 10: the logger's way in to a move's page, planned cardio named for what it is, the logged effort from the
// plan, the rest clock's first second, and plainer plan lines.
import { describe, expect, it } from "bun:test";
import { EXERCISES } from "../src/exercises.ts";
import { exercisePageFor, liveExerciseMenu } from "../src/exercise-library.ts";
import { cardioActivityBesideTitle, cardioActivityName, isCardioDay, isMinutesCardio, loggedSetLabel, pastSetLabels } from "../src/cardio-entry.ts";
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

  it("puts the red Remove row where the list has it, not at a fixed place", () => {
    // With How to do it it is sixth; without (a member's own move) it is fifth. The logger finds it in the list.
    expect(liveExerciseMenu("bench-press", "Barbell bench press", false).findIndex((m) => m.action === "remove")).toBe(5);
    expect(liveExerciseMenu("custom-abc123", "Own lift", false).findIndex((m) => m.action === "remove")).toBe(4);
    for (const menu of [liveExerciseMenu("bench-press", "Barbell bench press", false), liveExerciseMenu("custom-abc123", "Own lift", true)]) {
      expect(menu.at(-1).action).toBe("remove");
      expect(menu.at(-1).label).toBe("Remove exercise");
    }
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

  // On main every row of a past workout read "Set n" (or "Warm-up"). Only blocks of minutes changed.
  const mainLabel = (setType, n) => (setType === "warmup" ? "Warm-up" : `Set ${n}`);

  it("leaves distance and calorie moves as they were on main", () => {
    const counted = ["run-distance", "row-distance", "ski-distance", "shuttle-run", "row-calories", "bike-calories"];
    for (const id of counted) {
      expect(isMinutesCardio(id)).toBe(false);
      expect(loggedSetLabel(id, "working", 1, 1)).toBe(mainLabel("working", 1));
      expect(loggedSetLabel(id, "working", 2, 4)).toBe(mainLabel("working", 2));
    }
    // Every cardio move that is not counted in minutes keeps "Set n".
    for (const ex of EXERCISES.filter((e) => e.type === "cardio" && e.unit !== "minutes")) {
      expect(isMinutesCardio(ex.id)).toBe(false);
      expect(loggedSetLabel(ex.id, "working", 3, 3)).toBe("Set 3");
    }
  });

  it("does not widen to interval moves", () => {
    for (const id of ["run-thresh", "hill-sprints", "assault-bike-intervals", "rowing-erg", "ski-erg"]) {
      expect(isMinutesCardio(id)).toBe(false);
      expect(loggedSetLabel(id, "working", 2, 6)).toBe("Set 2");
    }
    for (const ex of EXERCISES.filter((e) => e.trackingType === "intervals")) expect(isMinutesCardio(ex.id)).toBe(false);
  });

  it("only blocks of minutes are Time or Round", () => {
    for (const ex of EXERCISES) expect(isMinutesCardio(ex.id)).toBe(ex.type === "cardio" && ex.trackingType === "cardio" && ex.unit === "minutes");
  });

  // History labels a workout through pastSetLabels (Follow-ups 14), which numbers working sets from 1 without warm-ups,
  // as the logger does. With no warm-ups that is main's numbering; only the minutes walk reads differently.
  it("labels a mixed workout's rows: warm-ups apart, working sets from 1, the minutes walk as Time", () => {
    const workout = [
      { id: "bench-press", sets: ["warmup", "working", "working", "working"] },
      { id: "run-distance", sets: ["working", "working"] },
      { id: "row-calories", sets: ["working"] },
      { id: "walk-minutes", sets: ["working"] },
    ];
    const now = workout.map((e) => pastSetLabels(e.id, e.sets));
    const main = workout.map((e) => e.sets.map((s, i) => mainLabel(s, i + 1)));
    expect(now.slice(1, 3)).toEqual(main.slice(1, 3));
    expect(now).toEqual([["Warm-up", "Set 1", "Set 2", "Set 3"], ["Set 1", "Set 2"], ["Set 1"], ["Time"]]);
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

  it("starts a plan's RPE 5 on Easy and 7 on Steady (a tie goes to the easier word)", () => {
    expect(plannedEffort(day("Steady cardio", [["walk-minutes", "Brisk walk", 5]]))).toBe("easy");
    expect(plannedEffort(day("Tempo", [["run-minutes", "Run", 7]]))).toBe("steady");
    expect(plannedEffort(day("Hard", [["run-minutes", "Run", 9]]))).toBe("hard");
    expect(plannedEffort(day("Max", [["run-minutes", "Run", 10]]))).toBe("max");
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
