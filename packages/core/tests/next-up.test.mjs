import { describe, expect, it } from "bun:test";
import { isTrainingDay, logWorkoutTile, nextUpLine, nextUpSession, weekRange } from "../src/next-up.ts";

const day = (id, dayLabel) => ({ id, dayLabel, title: id, estMinutes: 50, load: "moderate", exercises: [] });
const prog = { id: "ul", goal: "strength", name: "Upper Lower", daysPerWeek: 3, deloadEvery: 5, summary: "", days: [day("upper-a", "Mon"), day("lower-a", "Wed"), day("upper-b", "Fri")] };
const done = (dayId, date, programmeId = "ul") => ({ programmeId, dayId, date });
// Wednesday 9 December 2026, local time. The week runs Monday 7 to Sunday 13.
const wed = new Date(2026, 11, 9, 9, 0);

describe("weekRange", () => {
  it("runs Monday to Sunday, loading the Sunday before too", () => {
    expect(weekRange(wed)).toEqual({ from: "2026-12-06", to: "2026-12-13" });
    expect(weekRange(new Date(2026, 11, 13))).toEqual({ from: "2026-12-06", to: "2026-12-13" });
    expect(weekRange(new Date(2026, 11, 7))).toEqual({ from: "2026-12-06", to: "2026-12-13" });
  });

  it("runs Sunday to Saturday for a Sunday week", () => {
    const sunday = { weekStart: "sunday" };
    expect(weekRange(wed, sunday)).toEqual({ from: "2026-12-06", to: "2026-12-12" });
    // Sunday 13 starts the next week.
    expect(weekRange(new Date(2026, 11, 13), sunday)).toEqual({ from: "2026-12-13", to: "2026-12-19" });
    expect(weekRange(new Date(2026, 11, 12), sunday)).toEqual({ from: "2026-12-06", to: "2026-12-12" });
  });
});

describe("nextUpSession", () => {
  it("shows today's session when it is not done", () => {
    const next = nextUpSession(prog, [done("upper-a", "2026-12-07")], wed);
    expect(next).toEqual({ day: prog.days[1], when: "Today", isToday: true, doneThisWeek: 1, sessionsThisWeek: 3, todayDone: false });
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
    expect(nextUpSession(prog, all, sat)).toEqual({ day: prog.days[0], when: "Next week", isToday: false, doneThisWeek: 3, sessionsThisWeek: 3, todayDone: false });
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

describe("todayDone and sessionSummary", async () => {
  const { sessionSummary } = await import("../src/next-up.ts");

  it("flags when today's session is already done, and moves on with its day", () => {
    const next = nextUpSession(prog, [done("lower-a", "2026-12-09")], wed);
    expect(next?.todayDone).toBe(true);
    expect(next?.when).toBe("Friday");
    expect(nextUpSession(prog, [], wed)?.todayDone).toBe(false);
  });

  it("gives distance and time for a run", () => {
    const run = { id: "easy", dayLabel: "Wed", title: "Easy run 5 km", estMinutes: 30, load: "low", exercises: [{ id: "run-z2", name: "Easy run", sets: 1, reps: "30 min", targetRpe: 5, restSec: 0, isLower: true, alternatives: [] }] };
    expect(sessionSummary(run)).toEqual({ kind: "cardio", title: "Easy run", detail: "5 km · about 30 min" });
  });

  it("drops a distance or time the detail line already shows", () => {
    const run = { id: "r", dayLabel: "Wed", title: "Tempo run 6.5 km", estMinutes: 40, load: "high", exercises: [{ id: "run-z2", name: "Run", sets: 1, reps: "40 min", targetRpe: 7, restSec: 0, isLower: true, alternatives: [] }] };
    expect(sessionSummary(run).title).toBe("Tempo run");
    expect(sessionSummary({ ...run, title: "Long run (10k, 60 min)" }).title).toBe("Long run");
    expect(sessionSummary({ ...run, title: "5 km" }).title).toBe("5 km");
    const lift = { id: "u", dayLabel: "Mon", title: "Full body 45 min", estMinutes: 45, load: "high", exercises: [] };
    expect(sessionSummary(lift).title).toBe("Full body");
    expect(sessionSummary({ ...lift, estMinutes: 0 }).title).toBe("Full body 45 min");
    expect(sessionSummary({ ...lift, title: "Upper A" }).title).toBe("Upper A");
  });

  it("gives exercise count and time for lifting", () => {
    const lift = { id: "upper", dayLabel: "Mon", title: "Upper A", estMinutes: 55, load: "high", exercises: [{ id: "bench-press", name: "Bench", sets: 3, reps: "8", targetRpe: 8, restSec: 120, isLower: false, alternatives: [] }, { id: "barbell-row", name: "Row", sets: 3, reps: "8", targetRpe: 8, restSec: 120, isLower: false, alternatives: [] }] };
    expect(sessionSummary(lift)).toEqual({ kind: "strength", title: "Upper A", detail: "2 exercises · 55 min" });
    expect(sessionSummary({ ...lift, exercises: [] })).toEqual({ kind: "strength", title: "Upper A", detail: "55 min" });
  });
});

describe("isTrainingDay", () => {
  it("is true on a weekday with a session", () => {
    expect(isTrainingDay(prog, wed)).toBe(true);
    expect(isTrainingDay(prog, new Date(2026, 11, 10))).toBe(false);
  });
});

describe("a plan that began this week", async () => {
  const { trainWeek } = await import("../src/train.ts");
  const at = (d) => new Date(2026, 11, d, 9, 0).toISOString();

  it("never suggests a session from before it began", () => {
    // Began Friday 11 December: Monday and Wednesday came before it. Friday is done.
    const sat = new Date(2026, 11, 12);
    expect(nextUpSession(prog, [done("upper-b", "2026-12-11")], sat, at(11))).toMatchObject({ when: "Next week", doneThisWeek: 1, sessionsThisWeek: 1 });
    // Began on Saturday, with nothing left this week.
    expect(nextUpSession(prog, [], sat, at(12))).toMatchObject({ when: "Next week", sessionsThisWeek: 0 });
    // Began on Sunday: Monday's session is tomorrow.
    const sun = new Date(2026, 11, 13, 9, 0);
    expect(nextUpSession(prog, [], sun, at(13))).toMatchObject({ when: "Tomorrow", sessionsThisWeek: 0 });
  });

  it("never says 0 of 0 done", () => {
    expect(nextUpLine({ doneThisWeek: 1, sessionsThisWeek: 3, when: "Today" }, "Build muscle")).toBe("Build muscle. 1 of 3 done this week.");
    expect(nextUpLine({ doneThisWeek: 0, sessionsThisWeek: 0, when: "Tomorrow" }, "Build muscle")).toBe("Build muscle. Your plan starts tomorrow.");
    expect(nextUpLine({ doneThisWeek: 0, sessionsThisWeek: 0, when: "Next week" }, "Marathon")).toBe("Marathon. Your plan starts next week.");
  });

  it("says a part week is the first week, so 0 of 2 never reads as wrong against a 3-day plan", () => {
    // Began Tuesday 8 December: Monday’s session came before it, so this week holds 2 of the plan’s 3.
    const tue = new Date(2026, 11, 8, 12, 0);
    const next = nextUpSession(prog, [], tue, at(8));
    expect(next).toMatchObject({ sessionsThisWeek: 2, doneThisWeek: 0, firstWeek: true, weekFrom: "2026-12-07" });
    // A member who joined this week (Monday or the Tuesday itself) is told why.
    expect(nextUpLine(next, "Build muscle", "2026-12-08")).toBe("Build muscle. 0 of 2 done this week. This week counts from the day your plan started.");
    expect(nextUpLine(next, "Build muscle", "2026-12-07")).toMatch(/counts from the day your plan started/);
    // A long-standing member whose plan was rebuilt on the Tuesday sees the plain count, as does one whose join day
    // is not known yet or is not a date.
    expect(nextUpLine(next, "Build muscle", "2026-12-06")).toBe("Build muscle. 0 of 2 done this week.");
    expect(nextUpLine(next, "Build muscle", "2025-03-01")).toBe("Build muscle. 0 of 2 done this week.");
    expect(nextUpLine(next, "Build muscle", null)).toBe("Build muscle. 0 of 2 done this week.");
    expect(nextUpLine(next, "Build muscle")).toBe("Build muscle. 0 of 2 done this week.");
    expect(nextUpLine(next, "Build muscle", "soon")).toBe("Build muscle. 0 of 2 done this week.");
    // Joined this week but the plan covers the whole week: no part-way words.
    expect(nextUpLine({ ...next, firstWeek: undefined, weekFrom: undefined }, "Build muscle", "2026-12-08")).toBe("Build muscle. 0 of 2 done this week.");
    // A Sunday week starts on the Sunday before.
    expect(nextUpSession(prog, [], tue, at(8), { weekStart: "sunday" }).weekFrom).toBe("2026-12-06");
    // A full week has no first-week words.
    expect(nextUpSession(prog, [], tue, at(1)).firstWeek).toBeUndefined();
    expect(nextUpLine(nextUpSession(prog, [], tue, at(1)), "Build muscle")).toBe("Build muscle. 0 of 3 done this week.");
  });

  it("with no sessions left in a part week, says when the plan starts, never 0 of 0", () => {
    // Began Saturday 12 December, after Friday’s session: nothing this week.
    const sat = new Date(2026, 11, 12, 12, 0);
    const next = nextUpSession(prog, [], sat, at(12));
    expect(next).toMatchObject({ sessionsThisWeek: 0, firstWeek: true });
    expect(nextUpLine(next, "Build muscle")).toBe("Build muscle. Your plan starts next week.");
    expect(nextUpLine(next, "Build muscle", "2026-12-12")).toBe("Build muscle. Your plan starts next week.");
  });

  it("shows a plan begun mid-week from its first day, and when it starts", () => {
    const sun = new Date(2026, 11, 13, 9, 0);
    const late = trainWeek(prog, [], sun, at(13));
    expect(late).toMatchObject({ items: [], label: null, total: 0 });
    expect(late.starts.line).toBe("Your plan starts tomorrow");
    expect(late.starts.day.id).toBe(prog.days.find((d) => d.dayLabel === "Mon").id);
    const sat = new Date(2026, 11, 12, 9, 0);
    expect(trainWeek(prog, [], sat, at(12)).starts.line).toBe("Your plan starts on Monday");
    const wed = trainWeek(prog, [], new Date(2026, 11, 9, 9, 0), at(9));
    expect(wed.items.every((i) => i.status !== "before")).toBe(true);
    expect(wed.label).toBe(`0 of ${wed.total} done since your plan began`);
    expect(wed.starts).toBe(null);
  });

  it("still suggests one missed since it began", () => {
    const next = nextUpSession(prog, [done("upper-b", "2026-12-11")], new Date(2026, 11, 12), at(8));
    expect(next.day.id).toBe("lower-a");
    expect(next.when).toBe("Catch up");
  });

  it("agrees with the week view, whatever day it is, whenever the plan began and whatever is done", () => {
    const days = ["upper-a", "lower-a", "upper-b"];
    for (let today = 7; today <= 13; today++) {
      for (const start of [null, undefined, "2026-11-02T09:00:00Z", ...Array.from({ length: today - 6 }, (_, i) => at(7 + i))]) {
        for (let mask = 0; mask < 8; mask++) {
          const workouts = days.flatMap((id, i) => (mask & (1 << i) ? [{ id: `w${i}`, ...done(id, `2026-12-${String(Math.min(today, 7 + i * 2)).padStart(2, "0")}`) }] : []));
          const now = new Date(2026, 11, today, 9, 0);
          const next = nextUpSession(prog, workouts, now, start);
          const week = trainWeek(prog, workouts, now, start);
          const tag = JSON.stringify({ today, start, mask, when: next.when });
          expect([tag, next.doneThisWeek, next.sessionsThisWeek]).toEqual([tag, week.done, week.total]);
          const status = week.items.find((i) => i.day.id === next.day.id)?.status;
          // A plan with nothing left this week starts next week: tomorrow, from a Sunday.
          if (next.when === "Next week" || (next.when === "Tomorrow" && next.sessionsThisWeek === 0)) expect([tag, week.items.filter((i) => ["today", "upcoming", "missed"].includes(i.status)).length]).toEqual([tag, 0]);
          else expect([tag, status]).toEqual([tag, next.when === "Today" ? "today" : next.when === "Catch up" ? "missed" : "upcoming"]);
        }
      }
    }
  });
});

describe("the Start workout tile in + Log", () => {
  const day = { id: "d2", title: "Lower body" };
  it("opens Train until the plan and the week have loaded, never an empty workout", () => {
    expect(logWorkoutTile(null, null, false)).toEqual({ kind: "train", dayId: null, title: "Start workout", detail: "Opens your plan" });
    expect(logWorkoutTile({ day, when: "Today", isToday: true, todayDone: false }, null, false).kind).toBe("train");
    // A running workout is known without the plan: resume it.
    expect(logWorkoutTile(null, { title: "Push" }, false).kind).toBe("resume");
  });
  it("opens today’s planned session by name", () => {
    expect(logWorkoutTile({ day, when: "Today", isToday: true, todayDone: false }, null, true)).toEqual({ kind: "today", dayId: "d2", title: "Start workout", detail: "Today: Lower body" });
  });
  it("on a rest day offers the next planned session by name", () => {
    expect(logWorkoutTile({ day, when: "Tomorrow", isToday: false, todayDone: false }, null, true)).toEqual({ kind: "next", dayId: "d2", title: "Start workout", detail: "Rest day. Next up: Lower body" });
  });
  it("offers a missed session to catch up", () => {
    expect(logWorkoutTile({ day, when: "Catch up", isToday: false, todayDone: false }, null, true)).toMatchObject({ kind: "catch-up", dayId: "d2", detail: "Catch up: Lower body" });
  });
  it("starts an empty workout with no plan, or once today’s session is done", () => {
    expect(logWorkoutTile(null, null, true)).toEqual({ kind: "empty", dayId: null, title: "Start workout", detail: "Pick your own exercises" });
    expect(logWorkoutTile({ day, when: "Tomorrow", isToday: false, todayDone: true }, null, true).kind).toBe("empty");
  });
  it("resumes a workout already running", () => {
    expect(logWorkoutTile({ day, when: "Today", isToday: true, todayDone: false }, { title: "Push" }, true)).toEqual({ kind: "resume", dayId: null, title: "Resume workout", detail: "Push" });
  });
});
