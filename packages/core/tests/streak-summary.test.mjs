import { describe, expect, it } from "bun:test";
import { MAX_FREEZES, STREAK_MILESTONES, streakSummary } from "../src/game.ts";

const base = { streakDays: 15, bestStreak: 20, freezes: 1, securedOn: "2026-12-09", today: "2026-12-10" };

describe("streak summary", () => {
  it("says how to keep a streak that today has not secured", () => {
    const s = streakSummary(base);
    expect(s.title).toBe("15 days in a row");
    expect(s.securedToday).toBe(false);
    expect(s.status).toBe("Log a meal, hit your water target or finish a workout today to keep it going.");
    expect(s.best).toBe("Best: 20 days");
    expect(s.freezes).toBe(`1 of ${MAX_FREEZES} freezes. A freeze covers one missed day.`);
  });

  it("says when today is secured", () => {
    const s = streakSummary({ ...base, securedOn: "2026-12-10" });
    expect(s.securedToday).toBe(true);
    expect(s.status).toBe("Today is secured. Log again tomorrow to keep it going.");
  });

  it("counts down to the next milestone", () => {
    expect(streakSummary(base).next).toMatchObject({ title: "30-day streak", remaining: 15, pct: 50, line: "15 days to your 30-day streak" });
    expect(streakSummary({ ...base, streakDays: 6 }).next?.line).toBe("1 day to your 7-day streak");
  });

  it("starts from nothing", () => {
    const s = streakSummary({ streakDays: 0, bestStreak: 0, freezes: 0, securedOn: null, today: "2026-12-10" });
    expect(s.title).toBe("No streak yet");
    expect(s.status).toBe("Log a meal, hit your water target or finish a workout today to start one.");
    expect(s.best).toBe("Best: 0 days");
  });

  it("uses one day and a best never below the current run", () => {
    const s = streakSummary({ ...base, streakDays: 1, bestStreak: 0 });
    expect(s.title).toBe("1 day in a row");
    expect(s.best).toBe("Best: 1 day");
  });

  it("has no next milestone after the last one", () => {
    const last = STREAK_MILESTONES[STREAK_MILESTONES.length - 1].days;
    expect(streakSummary({ ...base, streakDays: last, bestStreak: last }).next).toBeNull();
  });
});
