import { describe, expect, it } from "bun:test";
import { pauseTimer, resumeTimer, startTimer, timerMinutes, timerSeconds, timerShare } from "../src/session-timer.ts";

describe("session timer", () => {
  it("counts from the start, less pauses", () => {
    let t = startTimer(0);
    expect(timerSeconds(t, 90_000)).toBe(90);
    t = pauseTimer(t, 90_000);
    expect(timerSeconds(t, 200_000)).toBe(90);
    t = resumeTimer(t, 200_000);
    expect(timerSeconds(t, 230_000)).toBe(120);
    // Pausing twice, or resuming while running, changes nothing.
    expect(pauseTimer(pauseTimer(t, 240_000), 250_000)).toEqual(pauseTimer(t, 240_000));
    expect(resumeTimer(t, 999_000)).toBe(t);
  });
  it("logs whole minutes, at least one", () => {
    expect(timerMinutes(0)).toBe(1);
    expect(timerMinutes(89)).toBe(1);
    expect(timerMinutes(91)).toBe(2);
    expect(timerMinutes(30 * 60)).toBe(30);
  });
  it("shows how far through the plan", () => {
    expect(timerShare(15 * 60, 30)).toBe(0.5);
    expect(timerShare(45 * 60, 30)).toBe(1);
    expect(timerShare(10, 0)).toBe(0);
  });
});
