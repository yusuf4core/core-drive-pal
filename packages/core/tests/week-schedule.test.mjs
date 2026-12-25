import { describe, expect, it } from "bun:test";
import { sessionDayText, sessionFocus, weekSchedule } from "../src/week-schedule.ts";
import { isTrainingDay, nextUpSession } from "../src/next-up.ts";

const ex = (isLower) => ({ id: "x", name: "X", sets: 3, reps: "8-12", targetRpe: 8, restSec: 90, isLower, alternatives: [] });
const session = (id, dayLabel, lower) => ({ id, dayLabel, title: id, estMinutes: 50, load: "moderate", exercises: [ex(lower), ex(lower), ex(lower)] });
// Upper/lower on Mon, Tue, Thu, Sat.
const prog = { id: "ul", days: [session("upper-a", "Mon", false), session("lower-a", "Tue", true), session("upper-b", "Thu", false), session("lower-b", "Sat", true)] };
const done = (dayId, date) => ({ id: `w-${dayId}`, programmeId: "ul", dayId, date });
// Week of Monday 7 December 2026.
const on = (d) => new Date(2026, 11, d, 9, 0);

describe("week schedule", () => {
  it("keeps the plan's days when nothing is done early", () => {
    const items = weekSchedule(prog, [done("upper-a", "2026-12-07")], on(8));
    expect(items.map((i) => [i.day.id, i.weekdayName, i.status, i.moved])).toEqual([
      ["upper-a", "Monday", "done", false],
      ["lower-a", "Tuesday", "today", false],
      ["upper-b", "Thursday", "upcoming", false],
      ["lower-b", "Saturday", "upcoming", false],
    ]);
  });

  it("moves the rest of the week forward when a session is done early", () => {
    // Mon upper A, Tue lower A, then Thursday's upper B done on Wednesday.
    const workouts = [done("upper-a", "2026-12-07"), done("lower-a", "2026-12-08"), done("upper-b", "2026-12-09")];
    const items = weekSchedule(prog, workouts, on(9));
    const lowerB = items.find((i) => i.day.id === "lower-b");
    // Thursday is free: lower B (legs last trained Tuesday) moves up from Saturday.
    expect(lowerB).toMatchObject({ weekdayName: "Thursday", plannedWeekday: 6, moved: true, status: "upcoming" });
    expect(sessionDayText(lowerB)).toBe("Planned for Thursday");
  });

  it("never puts two sessions for the same muscles on back-to-back days", () => {
    // Tuesday's lower A done on Monday, before Monday's upper A.
    const items = weekSchedule(prog, [done("lower-a", "2026-12-07")], on(7));
    expect(items.map((i) => [i.day.id, i.weekdayName, i.status])).toEqual([
      ["lower-a", "Monday", "done"],
      ["upper-a", "Tuesday", "upcoming"],
      ["upper-b", "Thursday", "upcoming"],
      ["lower-b", "Saturday", "upcoming"],
    ]);
    // Legs on Wednesday, then lower B could take Thursday, but upper sessions keep their spacing too.
    const wed = weekSchedule({ id: "ul", days: [session("lower-a", "Mon", true), session("lower-b", "Thu", true), session("upper-a", "Sat", false)] }, [done("lower-a", "2026-12-07"), done("upper-a", "2026-12-09")], on(9));
    expect(wed.find((i) => i.day.id === "lower-b")).toMatchObject({ weekdayName: "Thursday", moved: false });
    const clash = weekSchedule({ id: "ul", days: [session("upper-a", "Mon", false), session("lower-a", "Thu", true), session("lower-b", "Sat", true)] }, [done("lower-a", "2026-12-08")], on(8));
    // Lower A done Tuesday: lower B stays off Thursday (two days later is fine) and never lands Wednesday.
    expect(clash.find((i) => i.day.id === "lower-b")).toMatchObject({ weekdayName: "Thursday", moved: true });
  });

  it("labels sessions for the detail screen", () => {
    const items = weekSchedule(prog, [], on(8));
    expect(items.map(sessionDayText)).toEqual(["Planned for Monday", "Today", "Planned for Thursday", "Planned for Saturday"]);
  });

  it("knows what a session trains", () => {
    expect(sessionFocus(prog.days[0])).toBe("upper");
    expect(sessionFocus(prog.days[1])).toBe("lower");
    expect(sessionFocus({ ...prog.days[0], exercises: [ex(true), ex(false)] })).toBe("full");
  });

  it("Next up follows the moved session", () => {
    const workouts = [done("upper-a", "2026-12-07"), done("lower-a", "2026-12-08"), done("upper-b", "2026-12-09")];
    const next = nextUpSession({ ...prog, goal: "build", name: "UL", daysPerWeek: 4, deloadEvery: 6, summary: "" }, workouts, on(9));
    expect(next).toMatchObject({ when: "Tomorrow", doneThisWeek: 3 });
    expect(next.day.id).toBe("lower-b");
  });
});

describe("training day", () => {
  it("follows a session moved forward", () => {
    const workouts = [done("upper-a", "2026-12-07"), done("lower-a", "2026-12-08"), done("upper-b", "2026-12-09")];
    // Lower B moved up to Thursday from Saturday.
    expect(isTrainingDay(prog, on(10), workouts)).toBe(true);
    // Missed on Thursday, it falls back to its own day: Friday is free, Saturday is a training day again.
    expect(isTrainingDay(prog, on(11), workouts)).toBe(false);
    expect(isTrainingDay(prog, on(12), workouts)).toBe(true);
  });
});

describe("a plan that began this week", () => {
  it("does not count sessions from before it began as missed", () => {
    // Plan made on Thursday 10 December: Monday and Tuesday came before it.
    const items = weekSchedule(prog, [], on(10), new Date(2026, 11, 10, 8, 0).toISOString());
    expect(items.map((i) => [i.day.id, i.status])).toEqual([
      ["upper-a", "before"],
      ["lower-a", "before"],
      ["upper-b", "today"],
      ["lower-b", "upcoming"],
    ]);
  });

  it("still marks days missed once the plan was live", () => {
    // Began on Tuesday: Monday is before it, nothing on Tuesday was done.
    const items = weekSchedule(prog, [], on(10), new Date(2026, 11, 8, 8, 0).toISOString());
    expect(items.slice(0, 2).map((i) => i.status)).toEqual(["before", "missed"]);
  });

  it("ignores a start date from an earlier week", () => {
    const items = weekSchedule(prog, [], on(10), new Date(2026, 10, 1).toISOString());
    expect(items[0].status).toBe("missed");
  });

  it("leaves them out of the week's total", async () => {
    const { trainWeek } = await import("../src/train.ts");
    const week = trainWeek(prog, [], on(10), new Date(2026, 11, 10, 8, 0).toISOString());
    expect(week.label).toBe("0 of 2 done since your plan began");
  });
});
