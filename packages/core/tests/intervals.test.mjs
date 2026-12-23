import { describe, expect, it } from "bun:test";
import {
  canNudgeUp, clampSetup, INTERVAL_DEFAULTS, intervalAt, intervalCue, intervalsForDay, intervalsSummary, intervalsTotalSec, intervalVoiceOn,
  isRunDone, liveFields, maxHeartRate, maxRounds, nextLine, nudgeSeconds, nudgeSetup, observeIntervals, partLength, pauseIntervals, phaseLine,
  phaseWord, positionMs, resumeIntervals, roundLine, runningMs, setupLine, skipPart, startIntervals, targetZones, timeInZones, zoneFor, zoneRows,
  WORK_LIMITS,
} from "../src/intervals.ts";
import { quickCardioPlan, cardioEntryId } from "../src/cardio-entry.ts";
import { buildEnginePlan, defaultPlanAnswers } from "../src/plan-engine.ts";

const S = { workSec: 60, restSec: 30, rounds: 8 };
const sec = (n) => n * 1000;

describe("setup", () => {
  it("starts from the quick Intervals entry already in core", () => {
    const q = quickCardioPlan(cardioEntryId("Intervals", false));
    expect(INTERVAL_DEFAULTS).toEqual({ workSec: q.workSec, restSec: q.restSec, rounds: q.rounds });
    expect(INTERVAL_DEFAULTS).toEqual(S);
  });
  it("has no rest after the last round", () => {
    expect(intervalsTotalSec(S)).toBe(8 * 60 + 7 * 30);
    expect(intervalsTotalSec({ workSec: 20, restSec: 10, rounds: 1 })).toBe(20);
  });
  it("steps in 15 seconds, then 30, then a minute, inside the limits", () => {
    expect(nudgeSeconds(60, 1, WORK_LIMITS)).toBe(75);
    expect(nudgeSeconds(60, -1, WORK_LIMITS)).toBe(45);
    expect(nudgeSeconds(120, 1, WORK_LIMITS)).toBe(150);
    expect(nudgeSeconds(120, -1, WORK_LIMITS)).toBe(105);
    expect(nudgeSeconds(300, 1, WORK_LIMITS)).toBe(360);
    expect(nudgeSeconds(300, -1, WORK_LIMITS)).toBe(270);
    expect(nudgeSeconds(15, -1, WORK_LIMITS)).toBe(10);
    expect(nudgeSeconds(10, -1, WORK_LIMITS)).toBe(10);
    expect(nudgeSeconds(600, 1, WORK_LIMITS)).toBe(600);
    // An odd value from a plan steps to the grid.
    expect(nudgeSeconds(50, 1, WORK_LIMITS)).toBe(60);
    expect(nudgeSeconds(50, -1, WORK_LIMITS)).toBe(45);
  });
  it("keeps rounds from 1 to 30", () => {
    expect(nudgeSetup({ ...S, rounds: 1 }, "rounds", -1, 30).rounds).toBe(1);
    expect(nudgeSetup({ ...S, rounds: 30 }, "rounds", 1, 30).rounds).toBe(30);
    expect(canNudgeUp({ ...S, rounds: 30 }, "rounds", 30)).toBe(false);
    expect(clampSetup({ workSec: 2, restSec: -5, rounds: 0 }, 30)).toEqual({ workSec: 10, restSec: 0, rounds: 1 });
  });
  it("never lets an under 18 go past 60 minutes", () => {
    const long = { workSec: 240, restSec: 120, rounds: 30 };
    const held = clampSetup(long, 16);
    expect(intervalsTotalSec(held)).toBeLessThanOrEqual(3600);
    expect(held.rounds).toBe(maxRounds(long, 16));
    expect(intervalsTotalSec({ ...held, rounds: held.rounds + 1 })).toBeGreaterThan(3600);
    expect(canNudgeUp(held, "rounds", 16)).toBe(false);
    // A longer hard part brings the rounds down with it.
    const s = clampSetup({ workSec: 300, restSec: 60, rounds: 10 }, 16);
    expect(intervalsTotalSec(nudgeSetup(s, "work", 1, 16))).toBeLessThanOrEqual(3600);
    // Adults are not capped by time.
    expect(clampSetup(long, 18)).toEqual(long);
    // 0 is the age before the profile loads: treated as under 18.
    expect(intervalsTotalSec(clampSetup(long, 0))).toBeLessThanOrEqual(3600);
  });
});

describe("from a planned session", () => {
  const day = (reps, sets, restSec, id = "row-minutes") => ({ id: "d", dayLabel: "Mon", title: "Intervals", estMinutes: 30, load: "high", exercises: [{ id, name: "Row", sets, reps, targetRpe: 8, restSec, isLower: true, alternatives: [] }] });
  it("reads rounds, the hard part and the rest", () => {
    expect(intervalsForDay(day("4 min", 5, 90))).toEqual({ workSec: 240, restSec: 90, rounds: 5 });
    expect(intervalsForDay(day("1 min", 8, 90, "run-minutes"))).toEqual({ workSec: 60, restSec: 90, rounds: 8 });
    expect(intervalsForDay(day("45 sec", 6, 30))).toEqual({ workSec: 45, restSec: 30, rounds: 6 });
  });
  it("leaves steady sessions, distances and strength alone", () => {
    expect(intervalsForDay(day("30 min", 1, 0))).toBeNull();
    expect(intervalsForDay(day("400", 8, 90, "run-distance"))).toBeNull();
    expect(intervalsForDay(day("8", 3, 90, "back-squat"))).toBeNull();
  });
  it("matches what the plan engine writes for an intervals day", () => {
    const plan = buildEnginePlan({ ...defaultPlanAnswers(), goal: "perform", days: 5, cardio: "row", age: 30 }, { today: "2026-12-14", startDate: "2026-12-07" });
    const found = Object.fromEntries(plan.programme.days.map((d) => [d.title, intervalsForDay(d)]));
    expect(found.Intervals).toEqual({ workSec: 120, restSec: 90, rounds: 5 });
    expect(found.Conditioning).toEqual({ workSec: 60, restSec: 90, rounds: 10 });
  });
});

describe("where it is", () => {
  it("goes work, rest, work and finishes on the last hard part", () => {
    expect(intervalAt(S, 0)).toMatchObject({ phase: "work", round: 1, leftSec: 60, lastRound: false });
    expect(intervalAt(S, sec(59.5)).leftSec).toBe(1);
    expect(intervalAt(S, sec(60))).toMatchObject({ phase: "rest", round: 1, leftSec: 30 });
    expect(intervalAt(S, sec(90))).toMatchObject({ phase: "work", round: 2 });
    const last = intervalAt(S, sec(7 * 90 + 1));
    expect(last).toMatchObject({ phase: "work", round: 8, lastRound: true, next: { phase: "done" } });
    expect(intervalAt(S, sec(intervalsTotalSec(S)))).toMatchObject({ phase: "done", round: 8, leftSec: 0 });
  });
  it("says what comes next", () => {
    expect(nextLine(intervalAt(S, 0))).toBe("Next: rest 30 sec");
    expect(nextLine(intervalAt(S, sec(61)))).toBe("Next: round 2, go 1 min");
    expect(nextLine(intervalAt(S, sec(7 * 90 + 1)))).toBe("Next: finish");
    expect(roundLine(intervalAt(S, sec(91)))).toBe("Round 2 of 8");
    expect(roundLine(intervalAt(S, sec(7 * 90 + 1)))).toBe("Last round");
    // With no rest, one hard part runs into the next.
    expect(intervalAt({ workSec: 20, restSec: 0, rounds: 3 }, sec(21))).toMatchObject({ phase: "work", round: 2 });
  });
  it("words each part plainly", () => {
    expect(phaseWord("work")).toBe("Go");
    expect(phaseWord("rest")).toBe("Rest");
    expect(partLength(90)).toBe("1 min 30 sec");
    expect(partLength(45)).toBe("45 sec");
    expect(partLength(120)).toBe("2 min");
    expect(setupLine(S)).toBe("About 12 minutes in all.");
    for (const p of ["work", "rest", "done"]) expect(phaseLine(p)).not.toMatch(/max|all out|flat out/i);
  });
});

describe("the clock", () => {
  it("counts from the clock, less pauses, whatever the ticks", () => {
    let r = startIntervals(1_000);
    expect(positionMs(r, 61_000)).toBe(60_000);
    r = pauseIntervals(r, 61_000);
    expect(positionMs(r, 500_000)).toBe(60_000);
    r = resumeIntervals(r, 500_000);
    expect(positionMs(r, 510_000)).toBe(70_000);
    expect(pauseIntervals(pauseIntervals(r, 520_000), 530_000)).toEqual(pauseIntervals(r, 520_000));
    expect(resumeIntervals(r, 999_000)).toBe(r);
  });
  it("comes back right after the app was in the background", () => {
    const r = startIntervals(0);
    // No ticks for four minutes: it is simply four minutes in.
    expect(intervalAt(S, positionMs(r, sec(240)))).toMatchObject({ phase: "rest", round: 3 });
  });
  it("keeps a pause across midnight", () => {
    const before = Date.parse("2026-12-23T23:58:00Z");
    let r = startIntervals(before);
    r = pauseIntervals(r, before + sec(60));
    r = resumeIntervals(r, Date.parse("2026-12-24T00:10:00Z"));
    expect(positionMs(r, Date.parse("2026-12-24T00:10:30Z"))).toBe(90_000);
  });
  it("is not moved by the clocks going back for winter", () => {
    // 25 October 2026, 01:59 BST to 01:00 GMT. Time since the start is the same.
    const start = Date.parse("2026-10-25T00:55:00Z");
    const r = startIntervals(start);
    expect(positionMs(r, Date.parse("2026-10-25T01:05:00Z"))).toBe(sec(600));
  });
  it("carries on when the phone’s clock is set back mid-session", () => {
    let r = startIntervals(sec(1000));
    r = observeIntervals(r, sec(1100));
    expect(runningMs(r, sec(1100))).toBe(sec(100));
    // The clock jumps back an hour: the session holds at 100 seconds, then counts on.
    expect(runningMs(r, sec(1100 - 3600))).toBe(sec(100));
    r = observeIntervals(r, sec(1100 - 3600));
    expect(runningMs(r, sec(1110 - 3600))).toBe(sec(110));
  });
  it("carries on when the clock is set back during a pause", () => {
    let r = startIntervals(sec(1000));
    r = pauseIntervals(r, sec(1060));
    r = resumeIntervals(r, sec(1060 - 3600));
    expect(runningMs(r, sec(1070 - 3600))).toBe(sec(70));
  });
});

describe("skip and finish", () => {
  it("skips the rest of a part", () => {
    let r = startIntervals(0);
    r = skipPart(r, S, sec(10));
    expect(intervalAt(S, positionMs(r, sec(10)))).toMatchObject({ phase: "rest", round: 1, leftSec: 30 });
    r = skipPart(r, S, sec(12));
    expect(intervalAt(S, positionMs(r, sec(12)))).toMatchObject({ phase: "work", round: 2, leftSec: 60 });
  });
  it("counts a skipped hard part as not done", () => {
    let r = startIntervals(0);
    r = skipPart(r, S, sec(10));
    // Round 2 in full, then stop in its rest.
    const s = intervalsSummary(S, r, sec(10 + 28 + 60 + 5));
    expect(s.roundsDone).toBe(1);
    expect(s.workSec).toBe(10 + 60);
    expect(s.totalSec).toBe(103);
    expect(s.minutes).toBe(2);
  });
  it("sums a full session", () => {
    const r = startIntervals(0);
    const end = sec(intervalsTotalSec(S));
    expect(isRunDone(S, r, end)).toBe(true);
    expect(intervalsSummary(S, r, end + sec(60))).toEqual({ roundsDone: 8, rounds: 8, workSec: 480, totalSec: 750, minutes: 13 });
  });
  it("skipping when done changes nothing", () => {
    const r = startIntervals(0);
    expect(skipPart(r, S, sec(10_000))).toEqual(observeIntervals(r, sec(10_000)));
  });
});

describe("cues", () => {
  it("speaks once at each change, never on a tick", () => {
    const a = intervalAt(S, 0);
    expect(intervalCue(null, a)).toEqual({ kind: "work", text: "Go. Round 1 of 8. 1 minute." });
    expect(intervalCue(a, intervalAt(S, sec(30)))).toBeNull();
    expect(intervalCue(a, intervalAt(S, sec(60)))).toEqual({ kind: "rest", text: "Rest. 30 seconds." });
    expect(intervalCue(intervalAt(S, sec(7 * 90 - 1)), intervalAt(S, sec(7 * 90)))).toEqual({ kind: "work", text: "Last round. Go. 1 minute." });
    expect(intervalCue(intervalAt(S, sec(689)), intervalAt(S, sec(690)))).toEqual({ kind: "done", text: "All done. 8 rounds." });
  });
  it("after the background, says only where it is now", () => {
    expect(intervalCue(intervalAt(S, 0), intervalAt(S, sec(240)))).toEqual({ kind: "rest", text: "Rest. 30 seconds." });
  });
  it("speaks aloud only with spoken splits and sounds both on", () => {
    expect(intervalVoiceOn({ spokenSplits: true, sounds: false })).toBe(false);
    expect(intervalVoiceOn({ spokenSplits: false, sounds: true })).toBe(false);
    expect(intervalVoiceOn({ spokenSplits: true, sounds: true })).toBe(true);
  });
});

describe("heart rate zones", () => {
  it("works out a maximum from age, or uses one set", () => {
    expect(maxHeartRate(30)).toBe(190);
    expect(maxHeartRate(30, 182)).toBe(182);
    expect(maxHeartRate(30, 400)).toBe(190);
  });
  it("puts a heart rate in its zone", () => {
    expect(zoneFor(90, 200)).toBe(0);
    expect(zoneFor(100, 200)).toBe(1);
    expect(zoneFor(139, 200)).toBe(2);
    expect(zoneFor(140, 200)).toBe(3);
    expect(zoneFor(165, 200)).toBe(4);
    expect(zoneFor(185, 200)).toBe(5);
    expect(zoneFor(0, 200)).toBe(0);
  });
  it("adds up time in each zone, leaving out gaps", () => {
    const samples = [{ at: 0, bpm: 150 }, { at: 10_000, bpm: 170 }, { at: 20_000, bpm: 185 }, { at: 25_000, bpm: 120 }, { at: 125_000, bpm: 120 }];
    expect(timeInZones(samples, 200)).toEqual([0, 0, 10, 10, 5]);
  });
  it("aims under 18s below the top zone, and shows them no energy burned", () => {
    expect(targetZones("work", 30)).toEqual([4, 5]);
    expect(targetZones("work", 16)).toEqual([3, 4]);
    expect(targetZones("rest", 16)).toEqual([1, 2]);
    expect(liveFields(16)).toEqual(["heartRate", "steps"]);
    expect(liveFields(18)).toContain("calories");
  });
  it("shows only zones with time in them, and nothing without heart rate data", () => {
    expect(zoneRows(null)).toBeNull();
    expect(zoneRows({ heartRateZones: [] })).toBeNull();
    expect(zoneRows({ heartRateZones: [0, 0, 0, 0, 0] })).toBeNull();
    const rows = zoneRows({ heartRateZones: [2, 0, 6, 8, 4] });
    expect(rows.map((r) => r.zone)).toEqual([1, 3, 4, 5]);
    expect(rows[2]).toMatchObject({ name: "Hard", minutes: 8, share: 0.4 });
    for (const r of rows) expect(`${r.name} ${r.line}`).not.toMatch(/max|ideal|healthy|burn|fat|should/i);
  });
});
