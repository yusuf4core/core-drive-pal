import { describe, expect, it } from "bun:test";
import {
  ACTIVITIES, ACTIVITY_DAY_KCAL_CAP, activityEntry, activityKcal, checkActivity, dayActivityKcal, effortFromRpe, extraActivityKcal, FULL_ACTIVITY_MINUTES,
  isLoggedActivity, isLoggedInApp, matchActivity, searchActivities,
} from "../src/activities.ts";
import { exerciseById } from "../src/exercises.ts";
import { entryCredit } from "../src/workout-credit.ts";

const ASKED = ["swim", "cycle", "row", "walk", "hike", "yoga", "pilates", "climbing", "football", "rugby", "basketball", "tennis", "padel", "squash", "boxing", "martial arts", "dance", "hiit class", "spin class", "ski", "snowboard", "surf", "other"];

describe("the activity list", () => {
  it("has every activity asked for, each logged as a real exercise", () => {
    expect(ACTIVITIES.map((a) => a.label.toLowerCase())).toEqual(ASKED);
    for (const a of ACTIVITIES) expect(`${a.id} ${exerciseById(a.exerciseId) ? "ok" : "missing"}`).toBe(`${a.id} ok`);
  });
  it("METs rise with effort and stay in the Compendium's range", () => {
    for (const a of ACTIVITIES) {
      expect(a.met.easy).toBeLessThanOrEqual(a.met.moderate);
      expect(a.met.moderate).toBeLessThanOrEqual(a.met.hard);
      expect(a.met.easy).toBeGreaterThanOrEqual(1.5);
      expect(a.met.hard).toBeLessThanOrEqual(13);
    }
  });
  it("every MET comes from a 2024 Compendium code, except Other", () => {
    for (const a of ACTIVITIES.filter((x) => x.id !== "other")) for (const e of ["easy", "moderate", "hard"]) expect(`${a.id} ${e} ${a.codes[e]}`).toMatch(/ \d{5}$/);
    // Moderate laps: code 18292, 5.8 MET.
    expect([ACTIVITIES[0].met.moderate, ACTIVITIES[0].codes.moderate]).toEqual([5.8, "18292"]);
  });
  it("search finds by name and by other words, and always offers something", () => {
    expect(searchActivities("").length).toBe(ACTIVITIES.length);
    expect(searchActivities("swi").map((a) => a.id)).toEqual(["swim"]);
    expect(searchActivities("bouldering").map((a) => a.id)).toEqual(["climbing"]);
    expect(searchActivities("racket").map((a) => a.id)).toEqual(["tennis", "padel", "squash"]);
    expect(searchActivities("JUDO").map((a) => a.id)).toEqual(["martial-arts"]);
    expect(searchActivities("underwater basket weaving").map((a) => a.id)).toEqual(["other"]);
  });
  it("search words are generic: no brand names", () => {
    const words = ACTIVITIES.flatMap((a) => [a.label, ...a.words]).join(" ").toLowerCase();
    expect(words).not.toMatch(/peloton|zwift|concept2|parkrun|hyrox|crossfit|orangetheory|f45|les mills|strava/);
  });
});

describe("effort", () => {
  it("RPE in Advanced mode maps to the same three efforts", () => {
    expect([1, 4, 5, 6, 7, 10].map(effortFromRpe)).toEqual(["easy", "easy", "moderate", "moderate", "hard", "hard"]);
    expect(effortFromRpe(0)).toBe("easy");
    expect(effortFromRpe(12)).toBe("hard");
  });
});

describe("energy", () => {
  it("is (MET - 1) x kg x hours, net of rest, to 5 kcal", () => {
    // Swim, moderate laps (5.8 METs), 80 kg, 45 min: 4.8 x 80 x 0.75 = 288.
    expect(activityKcal("swim", "moderate", 45, 80)).toBe(290);
    // Yoga, Hatha (2.3), 60 kg, 60 min: 78.
    expect(activityKcal("yoga", "easy", 60, 60)).toBe(80);
    expect(activityKcal("swim", "hard", 45, 80)).toBeGreaterThan(activityKcal("swim", "easy", 45, 80));
  });
  it("uses a typical weight when none is saved, and counts at most 5 hours", () => {
    expect(activityKcal("walk", "moderate", 60, null, "female")).toBe(activityKcal("walk", "moderate", 60, 65));
    expect(activityKcal("walk", "moderate", 60, 0)).toBe(activityKcal("walk", "moderate", 60, 80));
    expect(activityKcal("hike", "hard", 900, 80)).toBe(activityKcal("hike", "hard", 300, 80));
    expect(activityKcal("nope", "hard", 60, 80)).toBe(0);
  });
});

describe("anti-cheat limits", () => {
  it("minutes run from 5 to 300", () => {
    expect(checkActivity({ activityId: "swim", minutes: 4 })).toEqual({ minutes: "At least 5 minutes." });
    expect(checkActivity({ activityId: "swim", minutes: 301 }).minutes).toMatch(/5 hours at most/);
    expect(checkActivity({ activityId: "swim", minutes: 60 })).toEqual({});
  });
  it("a distance must be believable for the time, and only where a distance makes sense", () => {
    expect(checkActivity({ activityId: "swim", minutes: 30, distanceKm: 1.5 })).toEqual({});
    expect(checkActivity({ activityId: "swim", minutes: 30, distanceKm: 5 }).distance).toMatch(/faster than 6 km\/h/);
    expect(checkActivity({ activityId: "cycle", minutes: 60, distanceKm: 35 })).toEqual({});
    expect(checkActivity({ activityId: "cycle", minutes: 60, distanceKm: 90 }).distance).toMatch(/faster than 60/);
    expect(checkActivity({ activityId: "walk", minutes: 30, distanceKm: 10 }).distance).toMatch(/faster than 8/);
    expect(checkActivity({ activityId: "yoga", minutes: 60, distanceKm: 1 }).distance).toBe("No distance for this one.");
    expect(checkActivity({ activityId: "row", minutes: 20, distanceKm: 0 }).distance).toMatch(/Enter a distance/);
  });
  it("energy added to a day is capped, and only extra sessions add it", () => {
    expect(extraActivityKcal([{ dayId: "own-session", activityKcal: 400 }, { dayId: "own-session", activityKcal: 300 }])).toBe(700);
    expect(extraActivityKcal([{ dayId: "own-session", activityKcal: 900 }, { dayId: "own-session", activityKcal: 900 }])).toBe(ACTIVITY_DAY_KCAL_CAP);
    expect(extraActivityKcal([{ dayId: "d3", activityKcal: 500 }])).toBe(0);
  });
  it("XP and Performance go through the workout rules: a short extra session earns its share and never closes", () => {
    const e = (minutes, share) => activityEntry({ id: "a", activityId: "walk", minutes, effort: "easy", kcal: 50, date: "2026-12-14", now: 0, programme: null, day: null, targetShare: share, week: 1 });
    const short = matchActivity(null, [], "walk", 10, new Date(2026, 11, 14), null);
    expect(short.targetShare).toBe(10 / FULL_ACTIVITY_MINUTES);
    const credit = entryCredit(e(10, short.targetShare));
    expect(credit.xp).toBe(25);
    expect(credit.closes).toBe(false);
    const full = entryCredit(e(40, matchActivity(null, [], "walk", 40, new Date(2026, 11, 14), null).targetShare));
    expect(full.xp).toBe(50);
    expect(full.closes).toBe(true);
  });
});

describe("matching a planned session", () => {
  const day = { id: "d2", dayLabel: "Tue", title: "Swim technique", estMinutes: 50, exercises: [{ id: "sport-swim", sets: 1, reps: "50", restSec: 0 }] };
  const prog = { id: "p", days: [day] };
  const tue = new Date(2026, 11, 15, 12);
  it("counts as the session at 80% of its time", () => {
    const m = matchActivity(prog, [], "swim", 40, tue, "2026-12-01", day);
    expect(m.day?.id).toBe("d2");
    expect(m.targetShare).toBeNull();
    expect(m.line).toBe("Counts as Swim technique in your plan.");
  });
  it("short of 80% it is an extra session with the share it reached", () => {
    const m = matchActivity(prog, [], "swim", 30, tue, "2026-12-01", day);
    expect(m.day).toBeNull();
    expect(m.targetShare).toBe(0.6);
    expect(m.line).toBe("40 minutes or more counts as Swim technique. This counts as 60% of it.");
  });
});

describe("the saved entry", () => {
  const base = { id: "x", activityId: "swim", minutes: 45, effort: "moderate", kcal: 440, date: "2026-12-14", now: Date.UTC(2026, 11, 14, 9), programme: null, day: null, targetShare: null, week: 1 };
  it("is a finished one-set session with a manual cardio summary carrying the energy", () => {
    const e = activityEntry({ ...base, distanceKm: 1.8, notes: "  Lengths, felt good.  " });
    expect(e.title).toBe("Swim");
    expect(e.dayId).toBe("own-session");
    expect(e.durationMin).toBe(45);
    expect(e.exercises[0]).toMatchObject({ exerciseId: "sport-swim", note: "Lengths, felt good.", sets: [{ reps: 45, rpe: 6, done: true, setType: "working" }] });
    expect(e.cardio).toMatchObject({ source: "Manual", activity: "swim", calories: 440, distanceKm: 1.8, durationSec: 2700 });
    expect(isLoggedActivity(e)).toBe(true);
    expect(dayActivityKcal([e])).toBe(440);
  });
  it("keeps the RPE from Advanced mode, drops a distance where none belongs, and cuts long notes", () => {
    const e = activityEntry({ ...base, activityId: "yoga", rpe: 3, distanceKm: 5, notes: "x".repeat(400) });
    expect(e.exercises[0].sets[0].rpe).toBe(3);
    expect(e.cardio.distanceKm).toBe(0);
    expect(e.exercises[0].note.length).toBe(280);
  });
  it("a GPS or imported session is not a logged activity", () => {
    expect(isLoggedActivity({ cardio: { source: "GPS", activity: "run" } })).toBe(false);
    expect(isLoggedInApp({ cardio: { source: "GPS", activity: "run" } })).toBe(true);
    expect(isLoggedInApp({ cardio: { source: "Strava", activity: "run" } })).toBe(false);
    expect(isLoggedActivity({ cardio: { source: "Manual", activity: "made-up" } })).toBe(false);
  });
});
