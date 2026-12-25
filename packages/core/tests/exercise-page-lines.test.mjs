// The exercise page explains a move to a beginner: every stretch has its own how-to, and the history card's words
// fit the kind of move (no best set or 1RM where there is no load).
import { describe, expect, it } from "bun:test";
import { customExerciseFromRow } from "../src/custom-exercises.ts";
import { EXERCISES, exerciseById, hasOwnCues } from "../src/exercises.ts";
import { exerciseStats, historyKind, historyLines, howTo } from "../src/exercise-library.ts";
import { t } from "../src/i18n.ts";

const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 8, done: true, setType: "working", ...extra });
const workout = (exerciseId, sets, date = "2026-12-08") => ({ id: exerciseId, date, week: 1, programmeId: "p", dayId: "d", title: "Day", durationMin: 30, volumeKg: 0, prs: [], exercises: [{ exerciseId, name: exerciseId, isLower: false, sets }] });
const stretches = EXERCISES.filter((e) => e.type === "mobility" || e.movementPattern === "mobility");
const NO_LOAD_WORDS = /best set|1RM|max/i;
// Words a beginner would not know, unless explained where they appear.
const JARGON = /thoracic|end range|posterior chain|mobilis|hip flexor|\blats?\b|glute|hamstring|quad/i;

describe("stretch how-tos", () => {
  it("every stretch and mobility move has its own cues, not the general ones", () => {
    expect(stretches.length).toBeGreaterThanOrEqual(11);
    for (const ex of stretches) {
      expect([ex.id, hasOwnCues(ex.id)]).toEqual([ex.id, true]);
      const how = howTo(ex);
      expect([ex.id, how.general]).toEqual([ex.id, false]);
      expect(how.cues.length).toBeGreaterThanOrEqual(2);
      expect(how.cues.length).toBeLessThanOrEqual(4);
    }
  });

  it("is in plain words, with the kit named first and no promises", () => {
    for (const ex of stretches) {
      const lines = [...ex.cues, ...ex.mistakes];
      for (const line of lines) {
        expect([ex.id, line]).not.toEqual([ex.id, expect.stringMatching(JARGON)]);
        expect(line).not.toMatch(/—|–|'|"/);
        expect(line).not.toMatch(/fix|cure|injur|posture|weight|burn|tone/i);
      }
    }
    // A move that needs a wall, a sofa or a band says so in its first line.
    for (const id of ["couch-stretch", "ankle-knee-to-wall", "band-shoulder-dislocate"]) expect(exerciseById(id).cues[0]).toMatch(/^You need a/);
    // The page's two examples now say where to start.
    expect(exerciseById("90-90-hip-switch").cues[0]).toMatch(/^Sit on the floor/);
    expect(exerciseById("couch-stretch").cues[0]).toMatch(/sofa or a wall/);
  });

  it("labels the general cues as general, and only those", () => {
    // Main showed general cues with no label: a library exercise's cues fall back to its movement's.
    expect(howTo(exerciseById("lat-pulldown")).general).toBe(true);
    expect(howTo(exerciseById("bench-press")).general).toBe(false);
    expect(howTo(exerciseById("couch-stretch")).general).toBe(false);
    const own = customExerciseFromRow({ id: "11111111-1111-1111-1111-111111111111", name: "Prowler", primary_muscles: ["quads"], secondary_muscles: [], equipment: "machine", kind: "weight_reps" });
    expect(howTo(own)).toEqual({ cues: [], mistakes: [], general: false, own: true });
  });
});

describe("history lines", () => {
  it("knows the kind of record each move keeps", () => {
    expect(["bench-press", "weighted-push-up", "assisted-pullup", "push-up", "band-row", "front-plank", "farmers-carry", "run-z2", "row-distance", "row-calories", "run-minutes", "couch-stretch", "mobility-flow"].map((id) => historyKind(exerciseById(id)))).toEqual([
      "lift", "lift", "assisted", "reps", "reps", "time", "time", "time", "distance", "count", "time", "stretch", "stretch",
    ]);
  });

  it("keeps what adults and under 18s saw on loaded lifts", () => {
    const bench = exerciseById("bench-press");
    expect(historyLines(bench, 30)).toEqual({ empty: "Not done yet. Your best set and estimated one-rep max show here once you log it.", best: "Best set" });
    expect(historyLines(bench, 16)).toEqual({ empty: "Not done yet. Your best set shows here once you log it.", best: "Best set" });
    // An unknown age counts as under 18.
    expect(historyLines(bench, 0).empty).not.toMatch(/1RM/);
  });

  it("never mentions a best set or a 1RM for a stretch or a move with no load", () => {
    for (const ex of EXERCISES) {
      const kind = historyKind(ex);
      if (kind === "lift" || kind === "assisted") continue;
      for (const age of [30, 16]) {
        const lines = historyLines(ex, age);
        expect([ex.id, lines.empty]).not.toEqual([ex.id, expect.stringMatching(NO_LOAD_WORDS)]);
        expect([ex.id, lines.best]).not.toEqual([ex.id, expect.stringMatching(NO_LOAD_WORDS)]);
      }
    }
    expect(historyLines(exerciseById("couch-stretch"), 30)).toEqual({ empty: "Not done yet. Your time and sessions show here once you log it.", best: "Longest time" });
    expect(historyLines(exerciseById("front-plank"), 30)).toEqual({ empty: "Not done yet. Your longest time shows here once you log it.", best: "Longest time" });
    expect(historyLines(exerciseById("row-distance"), 30)).toEqual({ empty: "Not done yet. Your longest distance shows here once you log it.", best: "Longest distance" });
    expect(historyLines(exerciseById("push-up"), 30)).toEqual({ empty: "Not done yet. Your most reps show here once you log it.", best: "Most reps" });
  });

  it("no line anywhere promises an under 18 a 1RM", () => {
    for (const ex of EXERCISES) expect([ex.id, historyLines(ex, 16).empty]).not.toEqual([ex.id, expect.stringMatching(/1RM/)]);
    expect(t("train:exerciseLibrary.empty.count")).toBe("Not done yet. Your best shows here once you log it.");
  });

  it("a carry shows its longest time and load, never a 1RM from seconds", () => {
    const carry = exerciseById("farmers-carry");
    const stats = exerciseStats(carry, [workout("farmers-carry", [set(24, 40), set(20, 60), set(32, 8)])], 30);
    expect(stats).toMatchObject({ bestSet: "60 sec · 20 kg", est1RM: null });
    // A loaded lift is unchanged.
    expect(exerciseStats(exerciseById("bench-press"), [workout("bench-press", [set(80, 5)])], 30)).toMatchObject({ bestSet: "80 kg × 5", est1RM: 93 });
  });

  it("a logged stretch shows its time", () => {
    expect(exerciseStats(exerciseById("couch-stretch"), [workout("couch-stretch", [set(0, 45), set(0, 60)])], 30)).toMatchObject({ bestSet: "60 sec", est1RM: null, sessions: 1 });
  });
});
