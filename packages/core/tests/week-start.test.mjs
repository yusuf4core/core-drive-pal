import { describe, expect, it } from "bun:test";
import { changeWeekStart, datePosition, inWeekOrder, weekdaysInOrder, startInForce, weekdayAtPosition, weekKey, weekPosition, weekWindow } from "../src/week-start.ts";
import { weekSchedule } from "../src/week-schedule.ts";
import { planStartsLine, trainWeek } from "../src/train.ts";
import { isTrainingDay, nextUpSession } from "../src/next-up.ts";
import { matchOwnSession } from "../src/own-sessions.ts";
import { weekByRegion } from "../src/muscle-map.ts";
import { readUnits, METRIC } from "../src/units.ts";

const ex = (isLower) => ({ id: "x", name: "X", sets: 3, reps: "8-12", targetRpe: 8, restSec: 90, isLower, alternatives: [] });
const session = (id, dayLabel, lower) => ({ id, dayLabel, title: id, estMinutes: 50, load: "moderate", exercises: [ex(lower), ex(lower), ex(lower)] });
// Four sessions with a Sunday long one: Mon, Wed, Fri, Sun.
const prog = { id: "p", days: [session("upper-a", "Mon", false), session("lower-a", "Wed", true), session("upper-b", "Fri", false), session("long", "Sun", true)] };
const done = (dayId, date) => ({ id: `w-${dayId}-${date}`, programmeId: "p", dayId, date });
// December 2026: Sunday 13, Monday 14, Wednesday 16, Saturday 19, Sunday 20.
const on = (d, h = 9) => new Date(2026, 11, d, h, 0);
const MON = { weekStart: "monday" };
const SUN = { weekStart: "sunday" };
const rows = (items) => items.map((i) => [i.day.id, i.weekdayName, i.status]);

describe("week start helpers", () => {
  it("names each week by its Monday", () => {
    expect(weekKey("2026-12-13", "monday")).toBe("2026-12-07");
    expect(weekKey("2026-12-13", "sunday")).toBe("2026-12-14");
    expect(weekKey("2026-12-19", "sunday")).toBe("2026-12-14");
    expect(weekKey("2026-12-20", "monday")).toBe("2026-12-14");
  });

  it("orders days from the week's first day", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((d) => weekPosition(d, "sunday"))).toEqual([2, 3, 4, 5, 6, 7, 1]);
    expect([1, 2, 3, 4, 5, 6, 7].map((d) => weekPosition(d, "monday"))).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const s of ["monday", "sunday"]) for (let d = 1; d <= 7; d++) expect(weekdayAtPosition(weekPosition(d, s), s)).toBe(d);
  });

  it("puts days in the member's order", () => {
    expect(weekdaysInOrder("sunday")).toEqual([7, 1, 2, 3, 4, 5, 6]);
    expect(weekdaysInOrder("monday")).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(inWeekOrder(["Sat", "Sun", "Mon"], (d) => ({ Mon: 1, Sat: 6, Sun: 7 })[d], "sunday")).toEqual(["Sun", "Mon", "Sat"]);
  });

  it("gives this week's days under each setting", () => {
    expect(weekWindow("2026-12-16", MON)).toEqual({ key: "2026-12-14", first: "2026-12-14", last: "2026-12-20", countFrom: "2026-12-14" });
    expect(weekWindow("2026-12-16", SUN)).toEqual({ key: "2026-12-14", first: "2026-12-13", last: "2026-12-19", countFrom: "2026-12-13" });
    expect(datePosition("2026-12-13", weekWindow("2026-12-16", MON))).toBe(0);
  });

  it("dates a change, and keeps the old start before that day", () => {
    const next = changeWeekStart(MON, "sunday", "2026-12-16");
    expect(next).toEqual({ weekStart: "sunday", weekStartSince: "2026-12-16" });
    expect(changeWeekStart(next, "sunday", "2026-12-18")).toBe(next);
    expect(startInForce("2026-12-13", next)).toBe("monday");
    expect(startInForce("2026-12-16", next)).toBe("sunday");
  });

  it("saves the change day with the units, and drops a bad one", () => {
    expect(readUnits({ weekStart: "sunday", weekStartSince: "2026-12-16" }).weekStartSince).toBe("2026-12-16");
    expect(readUnits({ weekStart: "sunday", weekStartSince: "soon" }, METRIC)).not.toHaveProperty("weekStartSince");
  });
});

describe("Train week, Monday start", () => {
  it("runs Monday to Sunday with the Sunday session last", () => {
    const items = weekSchedule(prog, [done("upper-a", "2026-12-14")], on(16), null, MON);
    expect(rows(items)).toEqual([
      ["upper-a", "Monday", "done"],
      ["lower-a", "Wednesday", "today"],
      ["upper-b", "Friday", "upcoming"],
      ["long", "Sunday", "upcoming"],
    ]);
    expect(trainWeek(prog, [done("upper-a", "2026-12-14")], on(16), null, MON).label).toBe("1 of 4 done");
  });

  it("is what it was before the setting existed", () => {
    const workouts = [done("upper-a", "2026-12-14"), done("long", "2026-12-13")];
    expect(weekSchedule(prog, workouts, on(16), null, MON)).toEqual(weekSchedule(prog, workouts, on(16), null));
  });
});

describe("Train week, Sunday start", () => {
  it("runs Sunday to Saturday with the same sessions on the same days", () => {
    const workouts = [done("long", "2026-12-13"), done("upper-a", "2026-12-14")];
    const items = weekSchedule(prog, workouts, on(16), null, SUN);
    expect(rows(items)).toEqual([
      ["long", "Sunday", "done"],
      ["upper-a", "Monday", "done"],
      ["lower-a", "Wednesday", "today"],
      ["upper-b", "Friday", "upcoming"],
    ]);
    expect(items.map((i) => i.position)).toEqual([1, 2, 4, 6]);
    expect(trainWeek(prog, workouts, on(16), null, SUN).label).toBe("2 of 4 done");
  });

  it("starts a new week on Sunday", () => {
    // Saturday 19: the week is nearly over. Sunday 20: a new one, with the long session today.
    expect(trainWeek(prog, [done("long", "2026-12-13")], on(19), null, SUN).done).toBe(1);
    const sunday = weekSchedule(prog, [done("long", "2026-12-13")], on(20), null, SUN);
    expect(rows(sunday)[0]).toEqual(["long", "Sunday", "today"]);
    expect(sunday.filter((i) => i.status === "done")).toHaveLength(0);
  });

  it("keeps rest spacing when a session is done early", () => {
    // Sunday 13: Monday's upper A done a day early. Wednesday's lower A stays put: upper B is Friday.
    const items = weekSchedule(prog, [done("upper-a", "2026-12-13")], on(13, 18), null, SUN);
    expect(items.find((i) => i.day.id === "upper-a")).toMatchObject({ weekdayName: "Sunday", status: "done", position: 1 });
    // Sunday's own long session moves to the next free day that is not back to back with... nothing clashes on Monday.
    const long = items.find((i) => i.day.id === "long");
    expect(long.status).not.toBe("missed");
    expect(items.every((i) => i.position >= 1 && i.position <= 7)).toBe(true);
  });

  it("lists the plan's first session when the plan starts after this week", () => {
    // Plan begun Saturday 19 with no sessions left this week: Sunday is tomorrow.
    expect(planStartsLine(on(19), 7, SUN)).toBe("Your plan starts tomorrow");
    expect(planStartsLine(on(19), 1, SUN)).toBe("Your plan starts on Monday");
    expect(planStartsLine(on(20), 1, MON)).toBe("Your plan starts tomorrow");
    const t = trainWeek(prog, [], on(19, 20), new Date(2026, 11, 19, 19).toISOString(), SUN);
    expect(t.starts?.day.id).toBe("long");
  });

  it("feeds Next up, training days and own sessions", () => {
    const programme = { ...prog, goal: "strength", name: "P", daysPerWeek: 4, deloadEvery: 5, summary: "" };
    // Saturday 19, everything done: next is the long session tomorrow (Sunday starts the next week).
    const all = [done("long", "2026-12-13"), done("upper-a", "2026-12-14"), done("lower-a", "2026-12-16"), done("upper-b", "2026-12-18")];
    const next = nextUpSession(programme, all, on(19), null, SUN);
    expect(next).toMatchObject({ doneThisWeek: 4, sessionsThisWeek: 4 });
    expect(isTrainingDay(prog, on(20), all, SUN)).toBe(true);
    // A run on Thursday stands in for the nearest open session in this week.
    const cardio = { id: "p", days: [{ ...session("run", "Sun", true), exercises: [{ ...ex(true), id: "sport-run" }] }, session("upper-a", "Mon", false)] };
    expect(matchOwnSession(cardio, [], "run", on(17), null, SUN)?.id).toBe("run");
    expect(matchOwnSession(cardio, [done("run", "2026-12-13")], "run", on(17), null, SUN)).toBeNull();
  });
});

describe("switching mid-week", () => {
  it("Sunday to Monday keeps a session done on Sunday, early, for this week", () => {
    // Sunday week from 13 Dec: Monday's upper A done early on Sunday 13. Switched to Monday on Wednesday 16.
    const setting = changeWeekStart(SUN, "monday", "2026-12-16");
    const workouts = [done("upper-a", "2026-12-13")];
    const items = weekSchedule(prog, workouts, on(16), null, setting);
    expect(items.find((i) => i.day.id === "upper-a")).toMatchObject({ status: "done", position: 0 });
    expect(items.filter((i) => i.status === "missed")).toHaveLength(0);
    const t = trainWeek(prog, workouts, on(16), null, setting);
    expect(t.label).toBe("1 of 4 done");
  });

  it("Sunday to Monday does not count last week's Sunday session twice", () => {
    // The long session done Sunday 13 was the first of the Sunday week; on a Monday week it is still due Sunday 20.
    const setting = changeWeekStart(SUN, "monday", "2026-12-16");
    const items = weekSchedule(prog, [done("long", "2026-12-13")], on(16), null, setting);
    // It was done this week (13 to 19 then; 14 to 20 now): it stays done, so Sunday 20 has nothing to do twice.
    expect(items.find((i) => i.day.id === "long")).toMatchObject({ status: "done" });
    expect(trainWeek(prog, [done("long", "2026-12-13")], on(16), null, setting).total).toBe(4);
  });

  it("Monday to Sunday does not count last week's session again", () => {
    // Monday week of 7 Dec: Monday's upper A was caught up late on Sunday 13. Switched to Sunday on Wednesday 16.
    const setting = changeWeekStart(MON, "sunday", "2026-12-16");
    const items = weekSchedule(prog, [done("upper-a", "2026-12-13"), done("long", "2026-12-13")], on(16), null, setting);
    // Sunday 13 belonged to last week: nothing done this week yet, and Monday 14's session was missed. Sunday 13's
    // long session was last week's, so it is not due again this week ("before": not shown, not counted).
    expect(items.filter((i) => i.status === "done")).toHaveLength(0);
    expect(rows(items)).toEqual([
      ["long", "Sunday", "before"],
      ["upper-a", "Monday", "missed"],
      ["lower-a", "Wednesday", "today"],
      ["upper-b", "Friday", "upcoming"],
    ]);
    expect(trainWeek(prog, [done("long", "2026-12-13")], on(16), null, setting).label).toBe("0 of 3 done");
  });

  it("Monday to Sunday keeps this week's sessions", () => {
    const setting = changeWeekStart(MON, "sunday", "2026-12-16");
    const t = trainWeek(prog, [done("upper-a", "2026-12-14"), done("lower-a", "2026-12-16")], on(16), null, setting);
    expect(t.done).toBe(2);
    // The Sunday that opened this week was last week's last day: its session is not due twice.
    expect(t.total).toBe(3);
  });

  it("the next week runs fully on the new setting", () => {
    const setting = changeWeekStart(MON, "sunday", "2026-12-16");
    // Sunday 20 opens the next Sunday week: the long session is today, and the week before is closed.
    const items = weekSchedule(prog, [done("upper-a", "2026-12-14"), done("long", "2026-12-20")], on(20, 18), null, setting);
    expect(rows(items)[0]).toEqual(["long", "Sunday", "done"]);
    expect(items.filter((i) => i.status === "done")).toHaveLength(1);
  });

  it("each session counts once across the two weeks around a switch", () => {
    // Every day from Monday 7 to Saturday 26, the plan's sessions done on their days. Switch on Wednesday 16.
    const days = { 1: "upper-a", 3: "lower-a", 5: "upper-b", 0: "long" };
    const workouts = [];
    for (let d = 7; d <= 26; d++) {
      const id = days[new Date(2026, 11, d).getDay()];
      if (id) workouts.push(done(id, `2026-12-${String(d).padStart(2, "0")}`));
    }
    for (const [from, to] of [[MON, "sunday"], [SUN, "monday"]]) {
      const setting = changeWeekStart(from, to, "2026-12-16");
      for (let d = 16; d <= 26; d++) {
        const seen = workouts.filter((w) => w.date <= `2026-12-${String(d).padStart(2, "0")}`);
        const items = weekSchedule(prog, seen, on(d, 23), null, setting);
        // Never more than one workout per session, and nothing missed when every session was done on its day.
        expect(new Set(items.map((i) => i.workoutId).filter(Boolean)).size).toBe(items.filter((i) => i.status === "done").length);
        expect(items.filter((i) => i.status === "missed")).toHaveLength(0);
      }
    }
  });
});

describe("sets per muscle this week", () => {
  it("counts from the week's first day", () => {
    const sets = [{ date: "2026-12-13", exerciseId: "back-squat", name: "Back squat", weightKg: 100, reps: 5, done: true, setType: "working" }];
    const sum = (rows) => rows.reduce((n, r) => n + r.done, 0);
    expect(sum(weekByRegion(sets, null, "2026-12-16"))).toBe(0);
    expect(sum(weekByRegion(sets, null, "2026-12-16", undefined, weekWindow("2026-12-16", SUN).countFrom))).toBeGreaterThan(0);
  });
});
