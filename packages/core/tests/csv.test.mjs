import { describe, expect, it } from "bun:test";
import { ACTIVITIES, activityById, activityEntry } from "../src/activities.ts";
import { describedStrengthEntry } from "../src/ai-logging.ts";
import { exerciseById } from "../src/exercises.ts";
import { addExercise, finishLiveWorkout, removeSet, startWorkout, tickSet, updateSet } from "../src/workout-session.ts";
import { IMPORT_KINDS, importedEntry, isStrava } from "../src/activity-sources.ts";
import { CSV_BOM, clockDuration, csvCell, csvFileName, csvText, emptyLine, EXPORT_KINDS, EXPORT_RANGES, exportDates, foodCsv, foodHeadings, importNoteLines, importNotes, isPlaceholderSet, isStravaWorkout, workoutHeadings, workoutsCsv, workoutSource, workoutType } from "../src/csv.ts";
import { addFix, GPS_KINDS, runEntry, startRun } from "../src/gps-run.ts";
import { OWN_KINDS, ownSessionEntry } from "../src/own-sessions.ts";
import { wallClock } from "../src/time-zones.ts";
import { METRIC } from "../src/units.ts";

const IMPERIAL = { ...METRIC, weight: "lb", distance: "mi", liquid: "fl-oz", energy: "kj" };
const T0 = Date.UTC(2026, 11, 12, 8, 0, 0);
/** An activity as an import brings it in: 30:34 and 7.77 km, so 31 minutes. */
const activity = (over = {}) => ({ source: "Google Health", externalId: "x1", kind: "run", startedAt: Date.UTC(2026, 2, 29, 7, 0), durationSec: 1834, distanceKm: 7.77, avgHr: 0, maxHr: 0, calories: 0, steps: 0, elevationGainM: null, title: null, ...over });

/** Splits CSV text into rows of raw fields, honouring quotes, so tests read what a spreadsheet would. */
function parse(text) {
  expect(text.startsWith(CSV_BOM)).toBe(true);
  const body = text.slice(1);
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\r" && body[i + 1] === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; }
    else field += ch;
  }
  expect(field).toBe("");
  expect(row).toEqual([]);
  return rows;
}

const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 0, done: true, ...extra });
const workout = (over = {}) => ({ id: "w1", date: "2026-12-01", week: 1, programmeId: "p", dayId: "d", title: "Upper A", durationMin: 52, volumeKg: 0, prs: [], exercises: [], ...over });
const cardio = (over = {}) => ({ trackingType: "cardio", distanceKm: 5, durationSec: 1530, avgPaceSecKm: 306, avgHr: 0, maxHr: 0, heartRateZones: [], steps: 0, calories: 0, splits: [], route: [], source: "GPS", ...over });
const nutrients = (over = {}) => ({ kcal: 450, protein: 30.26, carbs: 50, sugar: 0, fat: 12.04, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0, ...over });
const food = (over = {}) => ({ id: "f1", date: "2026-12-01", time: "12:30:00", meal: "lunch", kind: "food", name: "Chicken wrap", servingLabel: "1 wrap", qty: 1, nutrients: nutrients(), source: "search", pts: 0, unit: "serving", ...over });

describe("CSV cells (RFC 4180)", () => {
  it("leaves plain text alone", () => {
    expect(csvCell("Bench press")).toBe("Bench press");
    expect(csvCell("")).toBe("");
  });
  it("quotes commas, quotes and line breaks, doubling quotes", () => {
    expect(csvCell("Rice, white")).toBe('"Rice, white"');
    expect(csvCell('The "big" one')).toBe('"The ""big"" one"');
    expect(csvCell("Line one\nline two")).toBe('"Line one\nline two"');
    expect(csvCell("a\r\nb")).toBe('"a\r\nb"');
  });
  it("keeps typographic quotes and accents as they are", () => {
    expect(csvCell("Crème brûlée “light”")).toBe("Crème brûlée “light”");
  });
  it("writes numbers plainly and blanks for nothing", () => {
    expect(csvCell(0)).toBe("0");
    expect(csvCell(1234.5)).toBe("1234.5");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(Number.NaN)).toBe("");
    expect(csvCell(Number.POSITIVE_INFINITY)).toBe("");
  });
  it("never escapes a negative number", () => {
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(-0.25)).toBe("-0.25");
  });
  it("stops typed text running as a formula", () => {
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("+44 shake")).toBe("'+44 shake");
    expect(csvCell("-2 protein bar")).toBe("'-2 protein bar");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("\tcmd")).toBe("'\tcmd");
    expect(csvCell("\rcmd")).toBe('"\'\rcmd"');
    expect(csvCell("=cmd,x")).toBe('"\'=cmd,x"');
  });
  it("also catches spaces before a formula and full-width signs", () => {
    expect(csvCell(" =1+1")).toBe("' =1+1");
    expect(csvCell("   @SUM(A1)")).toBe("'   @SUM(A1)");
    expect(csvCell("\uFF1D1+1")).toBe("'\uFF1D1+1");
    expect(csvCell("\uFF0B44")).toBe("'\uFF0B44");
    expect(csvCell("\uFF0D2")).toBe("'\uFF0D2");
    expect(csvCell("\uFF20x")).toBe("'\uFF20x");
    expect(csvCell(" Oats")).toBe(" Oats");
  });
  it("only looks at the first character", () => {
    expect(csvCell("Protein + oats")).toBe("Protein + oats");
    expect(csvCell("me@home")).toBe("me@home");
  });
});

describe("CSV text", () => {
  it("starts with a byte order mark and ends every line in CRLF", () => {
    expect(csvText([["a", 1], ["b", null]])).toBe("﻿a,1\r\nb,\r\n");
  });
  it("is empty apart from the mark with no rows", () => {
    expect(csvText([])).toBe(CSV_BOM);
  });
  it("reads back to the same fields", () => {
    const rows = [["Rice, white", 'A "quote"', "two\nlines", "=bad", -3]];
    expect(parse(csvText(rows))).toEqual([["Rice, white", 'A "quote"', "two\nlines", "'=bad", "-3"]]);
  });
});

describe("dates and file names", () => {
  it("covers each range, both ends included", () => {
    expect(exportDates("all", "2026-12-21")).toEqual({ from: "2000-01-01", to: "2026-12-21" });
    expect(exportDates("year", "2026-12-21")).toEqual({ from: "2026-01-01", to: "2026-12-21" });
    expect(exportDates("30d", "2026-12-21")).toEqual({ from: "2026-11-22", to: "2026-12-21" });
    expect(exportDates("30d", "2026-03-01")).toEqual({ from: "2026-01-31", to: "2026-03-01" });
  });
  it("has the three ranges and two kinds the screen offers", () => {
    expect(EXPORT_RANGES).toEqual(["all", "year", "30d"]);
    expect(EXPORT_KINDS).toEqual(["workouts", "food"]);
  });
  it("names files by kind and day, so they sort", () => {
    expect(csvFileName("workouts", "2026-12-21")).toBe("4core-workouts-2026-12-21.csv");
    expect(csvFileName("food", "2026-12-21")).toBe("4core-food-and-water-2026-12-21.csv");
  });
  it("refuses anything that isn't a date", () => {
    expect(() => csvFileName("food", "21/12/2026")).toThrow();
    expect(() => exportDates("all", "today")).toThrow();
  });
  it("writes times as h:mm:ss", () => {
    expect(clockDuration(1530)).toBe("0:25:30");
    expect(clockDuration(3 * 3600 + 5)).toBe("3:00:05");
    expect(clockDuration(-4)).toBe("0:00:00");
  });
});

describe("Strava", () => {
  it("uses the one shared check", () => {
    for (const s of ["Strava", "strava", "STRAVA", " Strava "]) expect(isStrava(s)).toBe(true);
    for (const s of ["Google Health", "Health Connect", "GPS", "Manual", "", null, undefined]) expect(isStrava(s)).toBe(false);
  });
  it("knows a Strava workout by its own mark or by its cardio", () => {
    expect(isStravaWorkout({ importedFrom: "Strava" })).toBe(true);
    expect(isStravaWorkout({ importedFrom: null, cardio: cardio({ source: "STRAVA" }) })).toBe(true);
    expect(isStravaWorkout({ importedFrom: "Google Health", cardio: cardio({ source: "Google Health" }) })).toBe(false);
    expect(isStravaWorkout({})).toBe(false);
  });
  // As the import writes it: importedEntry's workout, marked imported_from, with its placeholder set and cardio.
  const imported = (over = {}) => ({ ...importedEntry(activity({ source: "Strava", title: "Morning Run" }), { id: "s", date: "2026-03-29", week: 1 }), importedFrom: "Strava", ...over });
  it("leaves out a whole Strava import", () => {
    const out = workoutsCsv([imported(), workout({ id: "k" })], METRIC);
    expect(out.leftOut).toBe(1);
    expect(out.text).not.toContain("Morning Run");
  });
  it("leaves out half a Strava import whose cardio row never landed", () => {
    const out = workoutsCsv([imported({ cardio: undefined })], METRIC);
    expect(out.leftOut).toBe(1);
    expect(out.rows).toBe(0);
    expect(out.text).not.toContain("Morning Run");
  });
  it("leaves out older Strava cardio saved on its own, and keeps the rest", () => {
    const out = workoutsCsv([], METRIC, [{ id: "c1", date: "2026-01-02", source: "Strava", activity: "run", distanceKm: 5, durationSec: 1500 }, { id: "c2", date: "2026-01-03", source: "Manual", activity: "swim", distanceKm: 1, durationSec: 1800 }]);
    expect(out.leftOut).toBe(1);
    expect(parse(out.text).slice(1)).toEqual([["2026-01-03", "Swim", "Swim", "4Core", "30", "", "", "", "", "", "1", "0:30:00"]]);
  });
  it("leaves Strava workouts out and counts them", () => {
    const out = workoutsCsv([workout({ id: "s", title: "Morning Run", cardio: cardio({ source: "strava" }) }), workout({ id: "k" })], METRIC);
    expect(out.leftOut).toBe(1);
    expect(out.rows).toBe(1);
    expect(out.text).not.toContain("Morning Run");
  });
  it("keeps Google Health and Health Connect, marked with their source", () => {
    const out = workoutsCsv([workout({ id: "g", title: "Walk", cardio: cardio({ source: "Google Health" }) }), workout({ id: "h", title: "Ride", cardio: cardio({ source: "Health Connect" }) })], METRIC);
    const rows = parse(out.text);
    expect(out.leftOut).toBe(0);
    expect(rows.slice(1).map((r) => r[3])).toEqual(["Google Health", "Health Connect"]);
  });
  it("names the source from the workout's own mark when there is no cardio", () => {
    expect(workoutSource(workout({ importedFrom: "Health Connect" }))).toBe("Health Connect");
  });
});

describe("sessions logged only in minutes (placeholder sets)", () => {
  const only = (w) => parse(workoutsCsv([w], METRIC).text).slice(1);
  it("writes an imported run, walk, hike or ride as one line of distance and time", () => {
    for (const kind of ["run", "walk", "hike", "ride"]) {
      const w = { ...importedEntry(activity({ kind }), { id: `g-${kind}`, date: "2026-03-29", week: 1 }), importedFrom: "Google Health" };
      const rows = only(w);
      expect(rows).toHaveLength(1);
      expect(rows[0].slice(3)).toEqual(["Google Health", "31", "", "", "", "", "", "7.77", "0:30:34"]);
    }
  });
  it("writes 4Core's own GPS run as one line", () => {
    let r = addFix(startRun({ id: "r1", kind: "run", unit: "km", now: T0 }), { lat: 51.5, lng: -0.12, t: T0, accuracy: 8 });
    for (let s = 2; s <= 1200; s += 2) r = addFix(r, { lat: 51.5 + (3 * s) / 111_195.08, lng: -0.12, t: T0 + s * 1000, accuracy: 8 });
    const rows = only(runEntry(r, { now: T0 + 1_200_000, date: "2026-12-12", programme: null, day: null, week: 1 }));
    expect(rows).toHaveLength(1);
    expect(rows[0].slice(0, 5)).toEqual(["2026-12-12", "Run", "Run", "4Core", "20"]);
    expect(rows[0].slice(5, 10)).toEqual(["", "", "", "", ""]);
    expect(Number(rows[0][10])).toBeCloseTo(3.6, 1);
    expect(rows[0][11]).toBe("0:20:00");
  });
  it("writes Log activity as one line with its distance", () => {
    const w = activityEntry({ id: "a1", activityId: "walk", minutes: 45, effort: "moderate", distanceKm: 4.2, kcal: 200, date: "2026-12-02", now: T0, programme: null, day: null, targetShare: null, week: 1 });
    expect(only(w)).toEqual([["2026-12-02", "Walk", "Walk", "4Core", "45", "", "", "", "", "", "4.2", "0:45:00"]]);
    const spin = activityEntry({ id: "a2", activityId: "spin", minutes: 40, effort: "hard", kcal: 400, date: "2026-12-02", now: T0, programme: null, day: null, targetShare: null, week: 1 });
    expect(only(spin)).toEqual([["2026-12-02", "Spin class", "Spin class", "4Core", "40", "", "", "", "", "", "", "0:40:00"]]);
  });
  it("writes a class from Log a session as one line of its minutes, typed by its name", () => {
    const w = ownSessionEntry({ id: "o1", exerciseId: "sport-class", title: "Fitness class", minutes: 60, effort: "steady", date: "2026-12-03", now: T0, programme: null, day: null, week: 1 });
    expect(only(w)).toEqual([["2026-12-03", "Fitness class", w.exercises[0].name, "4Core", "60", "", "", "", "", "", "", ""]]);
    expect(workoutType(w)).not.toBe("Strength");
    // A club run from Log a session, on the plan's run day, is the same shape.
    const club = ownSessionEntry({ id: "o2", exerciseId: "run-minutes", title: "Club run", minutes: 50, effort: "hard", distanceKm: 8, date: "2026-12-04", now: T0, programme: { id: "p" }, day: { id: "d1", title: "Easy run" }, week: 2 });
    expect(only(club)).toHaveLength(1);
    expect(only(club)[0].slice(4, 6)).toEqual(["50", ""]);
  });
  it("keeps one timed set from the workout logger: Run for Time, 30 minutes, finished after 2", () => {
    const empty = { id: "empty", dayLabel: "Thu", title: "Workout", estMinutes: 0, load: "moderate", exercises: [] };
    const ctx = { history: [], feedback: [], age: 30, equipment: ["bodyweight"], week: 1, deloadEvery: 6 };
    for (const id of ["run-minutes", "sport-swim"]) {
      let live = startWorkout({ id: "live", programme: { id: "free", deloadEvery: 6 }, day: empty, date: "2026-12-10", week: 1, now: T0, ctx });
      live = addExercise(live, exerciseById(id), ctx);
      const sets = live.exercises[0].sets;
      for (const s of sets.slice(1)) live = removeSet(live, s.id);
      live = updateSet(live, sets[0].id, { reps: 30, weightKg: 0 });
      live = tickSet(live, sets[0].id, T0 + 60_000);
      const { entry } = finishLiveWorkout(live, { history: [], age: 30, now: T0 + 2 * 60_000 });
      expect(entry.durationMin).toBe(2);
      expect(isPlaceholderSet(entry, entry.exercises[0])).toBe(false);
      const rows = only(entry);
      expect(rows).toHaveLength(1);
      expect(rows[0].slice(4, 10)).toEqual(["2", entry.exercises[0].name, "1", "Working", "30", "0"]);
      expect(rows[0][2]).toBe("Strength");
    }
  });
  it("keeps an AI-described set of a minutes exercise, whose workout minutes are an estimate", () => {
    const items = [{ kind: "exercise", said: "swim", exercise: exerciseById("sport-swim"), score: 1, confidence: "high", sets: 1, reps: 40, weightKg: 0 }];
    const entry = describedStrengthEntry(items, { id: "d1", date: "2026-12-11", now: T0, week: 1 });
    expect(entry.durationMin).not.toBe(40);
    expect(isPlaceholderSet(entry, entry.exercises[0])).toBe(false);
    expect(only(entry).map((r) => r[8])).toEqual(["40"]);
  });
  it("leaves out only a set that matches Log a session exactly: 0 kg, reps equal to the workout minutes", () => {
    const ex = (sets) => ({ exerciseId: "sport-class", name: "Class", isLower: false, sets });
    expect(isPlaceholderSet(workout({ durationMin: 45, exercises: [ex([set(0, 45)])] }), ex([set(0, 45)]))).toBe(true);
    expect(isPlaceholderSet(workout({ durationMin: 45, exercises: [ex([set(0, 30)])] }), ex([set(0, 30)]))).toBe(false);
    expect(isPlaceholderSet(workout({ durationMin: 45, exercises: [ex([set(5, 45)])] }), ex([set(5, 45)]))).toBe(false);
    expect(isPlaceholderSet(workout({ durationMin: 45, exercises: [ex([set(0, 45), set(0, 45)])] }), ex([set(0, 45), set(0, 45)]))).toBe(false);
  });
  it("names a GPS open-water swim, as the other GPS kinds", () => {
    for (const k of GPS_KINDS) expect(workoutType({ cardio: cardio({ activity: k.id }) })).toBe(activityById(k.id)?.label ?? k.label);
    expect(workoutType({ cardio: cardio({ activity: "swim-open" }) })).toBe("Open-water swim");
  });
  it("knows a placeholder from every list that writes one, and nothing else", () => {
    const ids = [...Object.values(IMPORT_KINDS).map((k) => k.exerciseId), ...GPS_KINDS.map((k) => k.exerciseId), ...OWN_KINDS.map((k) => k.exerciseId), ...ACTIVITIES.map((a) => a.exerciseId)];
    for (const id of ids) {
      expect(isPlaceholderSet({ cardio: cardio(), exercises: [] }, { exerciseId: id, sets: [set(0, 30)] })).toBe(true);
    }
    expect(ids).toContain("run-minutes");
    expect(isPlaceholderSet({ cardio: cardio(), exercises: [] }, { exerciseId: "bench", sets: [set(80, 8)] })).toBe(false);
    expect(isPlaceholderSet({ cardio: cardio(), exercises: [] }, { exerciseId: "custom-1234", sets: [set(0, 8)] })).toBe(false);
  });
  it("keeps a minutes exercise logged with the workout logger alongside other work", () => {
    const run = { exerciseId: "run-minutes", name: "Run", isLower: true, sets: [set(0, 10)] };
    const w = workout({ exercises: [{ exerciseId: "bench", name: "Barbell bench press", isLower: false, sets: [set(80, 8)] }, run] });
    expect(isPlaceholderSet(w, run)).toBe(false);
    expect(only(w).map((r) => r[5])).toEqual(["Barbell bench press", "Run"]);
  });
});

describe("workouts", () => {
  it("has headings from the language files, in the member's units", () => {
    expect(workoutHeadings(METRIC)).toEqual(["Date", "Workout", "Type", "Source", "Workout minutes", "Exercise", "Set", "Set type", "Reps", "Weight (kg)", "Distance (km)", "Cardio time (h:mm:ss)"]);
    expect(workoutHeadings(IMPERIAL)).toContain("Weight (lb)");
    expect(workoutHeadings(IMPERIAL)).toContain("Distance (mi)");
  });
  it("writes one line per ticked set, numbered per exercise", () => {
    const w = workout({ exercises: [
      { exerciseId: "bench", name: "Barbell bench press", isLower: false, sets: [set(40, 10, { setType: "warmup" }), set(80, 8), set(80, 7), set(80, 0, { done: false })] },
      { exerciseId: "row", name: "Cable row", isLower: false, sets: [set(50, 12)] },
    ] });
    const rows = parse(workoutsCsv([w], METRIC).text);
    expect(rows).toHaveLength(5);
    expect(rows[1]).toEqual(["2026-12-01", "Upper A", "Strength", "4Core", "52", "Barbell bench press", "1", "Warm-up", "10", "40", "", ""]);
    expect(rows[2].slice(5, 10)).toEqual(["Barbell bench press", "2", "Working", "8", "80"]);
    expect(rows[3].slice(6, 9)).toEqual(["3", "Working", "7"]);
    expect(rows[4].slice(5, 10)).toEqual(["Cable row", "1", "Working", "12", "50"]);
  });
  it("converts weight to pounds when the member uses pounds", () => {
    const w = workout({ exercises: [{ exerciseId: "x", name: "Deadlift", isLower: true, sets: [set(100, 5)] }] });
    expect(parse(workoutsCsv([w], IMPERIAL).text)[1][9]).toBe("220.46");
  });
  it("writes cardio as distance and time, in the member's distance unit", () => {
    const run = workout({ title: "Run", durationMin: 25.5, cardio: cardio({ activity: "run" }) });
    const km = parse(workoutsCsv([run], METRIC).text)[1];
    expect(km).toEqual(["2026-12-01", "Run", "Run", "4Core", "26", "", "", "", "", "", "5", "0:25:30"]);
    expect(parse(workoutsCsv([run], IMPERIAL).text)[1][10]).toBe("3.11");
  });
  it("names the type from the activity, or Cardio", () => {
    expect(workoutType(workout())).toBe("Strength");
    expect(workoutType(workout({ cardio: cardio({ source: "Manual", activity: "swim" }) }))).toBe("Swim");
    expect(workoutType(workout({ cardio: cardio({ activity: "hike" }) }))).toBe("Hike");
    expect(workoutType(workout({ cardio: cardio({ source: "Google Health" }) }))).toBe("Cardio");
    expect(workoutType(workout({ cardio: cardio({ activity: "unknown-thing" }) }))).toBe("Cardio");
  });
  it("says where each workout came from", () => {
    expect(workoutSource(workout())).toBe("4Core");
    expect(workoutSource(workout({ cardio: cardio({ source: "Manual" }) }))).toBe("4Core");
    expect(workoutSource(workout({ cardio: cardio({ source: "Some Import" }) }))).toBe("Some Import");
  });
  it("keeps a workout with nothing ticked as one line", () => {
    const rows = parse(workoutsCsv([workout({ exercises: [{ exerciseId: "x", name: "Squat", isLower: true, sets: [set(60, 5, { done: false })] }] })], METRIC).text);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(["2026-12-01", "Upper A", "Strength", "4Core", "52", "", "", "", "", "", "", ""]);
  });
  it("puts workouts oldest first, so the file reads in order", () => {
    const out = parse(workoutsCsv([workout({ id: "b", date: "2026-12-03", title: "B" }), workout({ id: "a", date: "2026-11-30", title: "A" }), workout({ id: "c", date: "2026-12-03", title: "C", startedAt: 1 })], METRIC).text);
    expect(out.slice(1).map((r) => r[1])).toEqual(["A", "B", "C"]);
  });
  it("makes a member-typed title safe without touching numbers", () => {
    const rows = parse(workoutsCsv([workout({ title: "=cmd|' /C calc'!A0", exercises: [{ exerciseId: "x", name: "-Custom", isLower: false, sets: [set(-5, 3)] }] })], METRIC).text);
    expect(rows[1][1]).toBe("'=cmd|' /C calc'!A0");
    expect(rows[1][5]).toBe("'-Custom");
    expect(rows[1][9]).toBe("-5");
  });
  it("is only headings with nothing logged", () => {
    const out = workoutsCsv([], METRIC);
    expect(out.rows).toBe(0);
    expect(parse(out.text)).toHaveLength(1);
  });
});

describe("every file is rectangular", () => {
  it("gives every line as many cells as its headings", () => {
    let r = addFix(startRun({ id: "r1", kind: "swim-open", unit: "km", now: T0 }), { lat: 51.5, lng: -0.12, t: T0, accuracy: 8 });
    for (let s = 2; s <= 600; s += 2) r = addFix(r, { lat: 51.5 + s / 111_195.08, lng: -0.12, t: T0 + s * 1000, accuracy: 8 });
    const workouts = [
      workout({ id: "a", exercises: [{ exerciseId: "bench", name: "Bench", isLower: false, sets: [set(80, 8), set(60, 10, { setType: "warmup" })] }] }),
      workout({ id: "b", exercises: [] }),
      workout({ id: "c", exercises: [{ exerciseId: "x", name: "Squat", isLower: true, sets: [set(60, 5, { done: false })] }] }),
      workout({ id: "d", title: "Run", cardio: cardio({ activity: "run" }), exercises: [{ exerciseId: "push-up", name: "Push-up", isLower: false, sets: [set(0, 20)] }] }),
      { ...importedEntry(activity(), { id: "e", date: "2026-03-29", week: 1 }), importedFrom: "Google Health" },
      ownSessionEntry({ id: "f", exerciseId: "sport-class", title: "Class", minutes: 60, effort: "steady", date: "2026-12-03", now: T0, programme: null, day: null, week: 1 }),
      activityEntry({ id: "g", activityId: "spin", minutes: 40, effort: "hard", kcal: 400, date: "2026-12-02", now: T0, programme: null, day: null, targetShare: null, week: 1 }),
      runEntry(r, { now: T0 + 600_000, date: "2026-12-12", programme: null, day: null, week: 1 }),
    ];
    const files = [
      workoutsCsv(workouts, METRIC, [{ id: "l", date: "2026-01-02", source: "Manual", activity: "swim", distanceKm: 1, durationSec: 1800 }]),
      workoutsCsv([], METRIC),
      foodCsv([food(), food({ id: "f2", brand: "Brand, Ltd", name: "Say \"hi\"" })], [{ date: "2026-12-01", ml: 250, loggedAt: null }, { date: "2026-12-01", ml: 500, loggedAt: T0 }], METRIC),
      foodCsv([], [], IMPERIAL),
    ];
    for (const f of files) {
      const rows = parse(f.text);
      for (const row of rows) expect(row).toHaveLength(rows[0].length);
    }
    expect(parse(files[0].text).length).toBeGreaterThan(8);
  });
});

describe("screen lines", () => {
  it("says no workouts yet, or no food or water yet, for All time", () => {
    expect(emptyLine("workouts", "all", 0)).toBe("No workouts logged yet.");
    expect(emptyLine("food", "all", 0)).toBe("No food or water logged yet.");
  });
  it("suggests All time only when another range is chosen, naming what was empty", () => {
    expect(emptyLine("workouts", "year", 0)).toBe("No workouts in these dates. Try All time.");
    expect(emptyLine("workouts", "30d", 0)).toBe("No workouts in these dates. Try All time.");
    expect(emptyLine("food", "year", 0)).toBe("No food or water in these dates. Try All time.");
    expect(emptyLine("food", "30d", 0)).toBe("No food or water in these dates. Try All time.");
  });
  it("says when every workout was Strava's, in any range", () => {
    expect(emptyLine("workouts", "all", 3)).toBe("All your workouts are from Strava, so there’s nothing to export.");
    expect(emptyLine("workouts", "year", 3)).toBe("All your workouts in these dates are from Strava, so there’s nothing to export.");
    expect(emptyLine("workouts", "30d", 1)).toBe("All your workouts in these dates are from Strava, so there’s nothing to export.");
    // Said once: the empty line says why, only the note says where to get them.
    for (const range of EXPORT_RANGES) expect(emptyLine("workouts", range, 1)).not.toContain("export them");
    // Food never has Strava rows, so a count there changes nothing.
    expect(emptyLine("food", "all", 1)).toBe("No food or water logged yet.");
  });
  it("says each app only to members who linked it", () => {
    expect(importNotes([])).toEqual({ strava: false, googleHealth: false, healthConnect: false });
    expect(importNotes([{ provider: "strava", status: null }, { provider: "google_health", status: "not_linked" }])).toEqual({ strava: false, googleHealth: false, healthConnect: false });
    expect(importNotes([{ provider: "strava", status: "connected" }])).toEqual({ strava: true, googleHealth: false, healthConnect: false });
    const hcPhone = { healthConnect: true };
    expect(importNotes([{ provider: "strava", status: "needs_reconnect" }, { provider: "health_connect", status: "connected" }], hcPhone)).toEqual({ strava: true, googleHealth: false, healthConnect: true });
    expect(importNotes([{ provider: "google_health", status: "off" }], hcPhone)).toEqual({ strava: false, googleHealth: true, healthConnect: false });
  });
  it("never names Health Connect on a phone that cannot connect it (iPhone, or its flag off)", () => {
    const apps = [{ provider: "google_health", status: "connected" }, { provider: "health_connect", status: "connected" }];
    expect(importNotes(apps).healthConnect).toBe(false);
    expect(importNotes(apps, { healthConnect: false }).healthConnect).toBe(false);
    expect(importNoteLines(importNotes(apps)).join(" ")).not.toContain("Health Connect");
    expect(importNoteLines(importNotes(apps, { healthConnect: true })).join(" ")).toContain("Health Connect");
  });
  it("names Google Health alone, Health Connect alone, or both only when both are linked", () => {
    const none = { strava: false, googleHealth: false, healthConnect: false };
    expect(importNoteLines(none)).toEqual([]);
    expect(importNoteLines({ ...none, googleHealth: true })).toEqual(["Workouts from Google Health are included."]);
    expect(importNoteLines({ ...none, healthConnect: true })).toEqual(["Workouts from Health Connect are included."]);
    expect(importNoteLines({ ...none, googleHealth: true, healthConnect: true })).toEqual(["Workouts from Google Health and Health Connect are included."]);
    expect(importNoteLines({ ...none, strava: true })).toEqual(["Strava workouts are not included. You can export them from Strava."]);
    expect(importNoteLines({ strava: true, googleHealth: true, healthConnect: false })).toEqual(["Workouts from Google Health are included.", "Strava workouts are not included. You can export them from Strava."]);
  });
});

describe("food and water", () => {
  it("has headings from the language files, in the member's units", () => {
    expect(foodHeadings(METRIC)).toEqual(["Date", "Time", "Meal", "Food", "Brand", "Amount", "Energy (kcal)", "Protein (g)", "Carbs (g)", "Fat (g)", "Water (ml)"]);
    expect(foodHeadings(IMPERIAL)).toContain("Energy (kJ)");
    expect(foodHeadings(IMPERIAL)).toContain("Water (fl oz)");
  });
  it("writes each food with its meal, portion and nutrients", () => {
    const rows = parse(foodCsv([food({ brand: "Deli, Co" })], [], METRIC).text);
    expect(rows[1]).toEqual(["2026-12-01", "12:30", "Lunch", "Chicken wrap", "Deli, Co", "1 wrap", "450", "30.3", "50", "12", ""]);
  });
  it("writes portions in grams as grams", () => {
    expect(parse(foodCsv([food({ unit: "g", amount: 150 })], [], METRIC).text)[1][5]).toBe("150 g");
  });
  it("converts energy and water to the member's units", () => {
    const rows = parse(foodCsv([food()], [{ date: "2026-12-01", ml: 500, loggedAt: null }], IMPERIAL).text);
    // Water with no time sorts first in its day.
    expect(rows[1][10]).toBe("17");
    expect(rows[2][6]).toBe("1883");
  });
  it("writes water as its own line, at the time it was logged", () => {
    const at = Date.parse("2026-12-01T08:05:00Z");
    const rows = parse(foodCsv([], [{ date: "2026-12-01", ml: 250, loggedAt: at }], METRIC, "Europe/London").text);
    expect(rows[1]).toEqual(["2026-12-01", "08:05", "Water", "", "", "", "", "", "", "", "250"]);
    const local = wallClock(at);
    expect(parse(foodCsv([], [{ date: "2026-12-01", ml: 250, loggedAt: at }], METRIC).text)[1][1]).toBe(`${String(local.hour).padStart(2, "0")}:${String(local.minute).padStart(2, "0")}`);
  });
  it("orders food and water together by day and time", () => {
    const water = [{ date: "2026-12-01", ml: 300, loggedAt: Date.parse("2026-12-01T09:00:00Z") }, { date: "2026-11-30", ml: 200, loggedAt: null }];
    const rows = parse(foodCsv([food({ time: "07:45:00", meal: "breakfast", name: "Oats" }), food()], water, METRIC, "UTC").text);
    expect(rows.slice(1).map((r) => [r[0], r[1], r[2]])).toEqual([["2026-11-30", "", "Water"], ["2026-12-01", "07:45", "Breakfast"], ["2026-12-01", "09:00", "Water"], ["2026-12-01", "12:30", "Lunch"]]);
  });
  it("makes a typed food name safe", () => {
    expect(parse(foodCsv([food({ name: "@evil" })], [], METRIC).text)[1][3]).toBe("'@evil");
  });
  it("counts rows", () => {
    expect(foodCsv([food(), food({ id: "f2" })], [{ date: "2026-12-01", ml: 1 }], METRIC).rows).toBe(3);
  });
});
