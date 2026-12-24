import { describe, expect, it } from "bun:test";
import { coachTodaySession } from "../src/coach-session.ts";
import { nextUpSession } from "../src/next-up.ts";
import { addDays } from "../src/goal-phases.ts";

const ex = (id, isLower) => ({ id, name: id, sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower, alternatives: [] });
const UPPER = [ex("bench-press", false), ex("barbell-row", false)];
const LOWER = [ex("back-squat", true), ex("romanian-deadlift", true)];
const day = (label, minutes, exercises = UPPER) => ({ id: `day-${label.toLowerCase()}`, dayLabel: label, title: "Session", estMinutes: minutes, load: "normal", exercises });
const prog = (days) => ({ id: "plan-1", goal: "build", name: "Plan", daysPerWeek: days.length, deloadEvery: 4, summary: "", days });
const done = (dayId, date, programmeId = "plan-1") => ({ programmeId, dayId, date });
const MONDAY = { weekStart: "monday" };
const SUNDAY = { weekStart: "sunday" };
// Monday 15 March 2027.
const MON = "2027-03-15";
const WED = addDays(MON, 2);
const upperLowerUpper = prog([day("Mon", 40, UPPER), day("Wed", 50, LOWER), day("Fri", 30, UPPER)]);

describe("the session a coach push names", () => {
  it("is today's planned session, or null on a rest day", () => {
    expect(coachTodaySession(upperLowerUpper, [], MON, MONDAY)).toEqual({ dayId: "day-mon", minutes: 40 });
    expect(coachTodaySession(upperLowerUpper, [], addDays(MON, 1), MONDAY)).toBeNull();
  });

  it("never moves a missed earlier session to today; a later one moves forward, as Train shows", () => {
    // Monday skipped, Wednesday's done on Tuesday: Friday's moves to Wednesday. Monday stays missed.
    expect(coachTodaySession(upperLowerUpper, [done("day-wed", addDays(MON, 1))], WED, MONDAY)).toEqual({ dayId: "day-fri", minutes: 30 });
    // Monday done too: still Friday's, on Wednesday.
    expect(coachTodaySession(upperLowerUpper, [done("day-wed", addDays(MON, 1)), done("day-mon", MON)], WED, MONDAY)).toEqual({ dayId: "day-fri", minutes: 30 });
    // Full-body days clash back to back, so Friday's stays on Friday and Wednesday is free.
    const full = prog([day("Mon", 40, [...UPPER, ...LOWER]), day("Wed", 50, [...UPPER, ...LOWER]), day("Fri", 30, [...UPPER, ...LOWER])]);
    expect(coachTodaySession(full, [done("day-wed", addDays(MON, 1))], WED, MONDAY)).toBeNull();
  });

  it("matches sessions by plan day, so a repeated session never hides today's", () => {
    const twoDay = prog([day("Mon", 40), day("Wed", 50, LOWER)]);
    expect(coachTodaySession(twoDay, [done("day-mon", addDays(MON, 1)), done("day-mon", MON)], WED, MONDAY)).toEqual({ dayId: "day-wed", minutes: 50 });
  });

  it("is null once today's is done, and counts only this plan's workouts", () => {
    expect(coachTodaySession(upperLowerUpper, [done("day-mon", MON)], MON, MONDAY)).toBeNull();
    expect(coachTodaySession(upperLowerUpper, [done("day-mon", MON, "another-plan")], MON, MONDAY)).toEqual({ dayId: "day-mon", minutes: 40 });
  });

  it("follows a Sunday week start", () => {
    const sun = prog([day("Sun", 35), day("Tue", 45, LOWER)]);
    // Sunday 14 March starts the week: its session is today's.
    expect(coachTodaySession(sun, [], addDays(MON, -1), SUNDAY)).toEqual({ dayId: "day-sun", minutes: 35 });
    // A week later, last Sunday's workout belongs to last week: Sunday's is today's again.
    expect(coachTodaySession(sun, [done("day-sun", addDays(MON, -1))], addDays(MON, 6), SUNDAY)).toEqual({ dayId: "day-sun", minutes: 35 });
  });

  it("is always the session Today shows as today's", () => {
    const plans = [upperLowerUpper, prog([day("Mon", 40), day("Tue", 45, LOWER), day("Thu", 50), day("Sat", 60, LOWER)]), prog([day("Sun", 30), day("Wed", 30)])];
    for (const p of plans) {
      for (const week of [MONDAY, SUNDAY]) {
        for (let i = -1; i < 8; i++) {
          const date = addDays(MON, i);
          for (const logged of [[], [done(p.days[0].id, addDays(MON, -1))], [done(p.days[p.days.length - 1].id, MON)], p.days.map((d, j) => done(d.id, addDays(MON, j)))]) {
            const [y, m, d] = date.split("-").map(Number);
            const next = nextUpSession(p, logged, new Date(y, m - 1, d, 12), null, week);
            const want = next?.isToday ? { dayId: next.day.id, minutes: next.day.estMinutes } : null;
            expect(coachTodaySession(p, logged, date, week)).toEqual(want);
          }
        }
      }
    }
  });
});
