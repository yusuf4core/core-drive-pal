import { describe, expect, it } from "bun:test";
import { nextUpSession, weekRange } from "../src/next-up.ts";

const day = (id, dayLabel) => ({ id, dayLabel, title: id, estMinutes: 50, load: "moderate", exercises: [] });
const prog = { id: "ul", goal: "strength", name: "Upper Lower", daysPerWeek: 3, deloadEvery: 5, summary: "", days: [day("upper-a", "Mon"), day("lower-a", "Wed"), day("upper-b", "Fri")] };
const done = (dayId, date, programmeId = "ul") => ({ programmeId, dayId, date });
// Wednesday 9 December 2026, local time. The week runs Monday 7 to Sunday 13.
const wed = new Date(2026, 11, 9, 9, 0);

describe("weekRange", () => {
  it("runs Monday to Sunday", () => {
    expect(weekRange(wed)).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(weekRange(new Date(2026, 11, 13))).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(weekRange(new Date(2026, 11, 7))).toEqual({ from: "2026-12-07", to: "2026-12-13" });
  });
});

describe("nextUpSession", () => {
  it("shows today's session when it is not done", () => {
    const next = nextUpSession(prog, [done("upper-a", "2026-12-07")], wed);
    expect(next).toEqual({ day: prog.days[1], when: "Today", isToday: true, doneThisWeek: 1, sessionsThisWeek: 3 });
  });

  it("moves to the next day once today is done, naming the weekday", () => {
    const next = nextUpSession(prog, [done("upper-a", "2026-12-07"), done("lower-a", "2026-12-09")], wed);
    expect(next?.day.id).toBe("upper-b");
    expect(next?.when).toBe("Friday");
  });

  it("says tomorrow for the next day", () => {
    expect(nextUpSession(prog, [], new Date(2026, 11, 10))?.when).toBe("Tomorrow");
  });

  it("offers a missed session when nothing is left ahead", () => {
    const sat = new Date(2026, 11, 12);
    const next = nextUpSession(prog, [done("lower-a", "2026-12-09"), done("upper-b", "2026-12-11")], sat);
    expect(next?.day.id).toBe("upper-a");
    expect(next?.when).toBe("Catch up");
  });

  it("points at next week once the week is done", () => {
    const sat = new Date(2026, 11, 12);
    const all = [done("upper-a", "2026-12-07"), done("lower-a", "2026-12-09"), done("upper-b", "2026-12-11")];
    expect(nextUpSession(prog, all, sat)).toEqual({ day: prog.days[0], when: "Next week", isToday: false, doneThisWeek: 3, sessionsThisWeek: 3 });
  });

  it("ignores last week, future dates and other programmes", () => {
    const next = nextUpSession(prog, [done("lower-a", "2026-12-02"), done("lower-a", "2026-12-10"), done("lower-a", "2026-12-09", "other")], wed);
    expect(next?.when).toBe("Today");
    expect(next?.doneThisWeek).toBe(0);
  });

  it("returns null for a plan with no sessions", () => {
    expect(nextUpSession({ ...prog, days: [] }, [], wed)).toBeNull();
  });
});
