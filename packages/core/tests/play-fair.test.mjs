import { describe, expect, it } from "bun:test";
import { beforeAction, isLoggingRoute, NOT_BUSY, PLAY_FAIR_COPY, PLAY_FAIR_MIN_SESSIONS, shouldAskPlayFair } from "../src/play-fair.ts";

const today = (over = {}) => ({ moment: "today", promisedAt: null, firstDay: "2026-12-16", today: "2026-12-17", sessions: 2, busy: NOT_BUSY, ...over });

describe("Play fair on Today", () => {
  it("asks on the second day of use after 2 logged sessions", () => {
    expect(shouldAskPlayFair(today())).toBe(true);
    expect(PLAY_FAIR_MIN_SESSIONS).toBe(2);
  });

  it("asks on any later day too", () => {
    expect(shouldAskPlayFair(today({ firstDay: "2026-11-01", sessions: 40 }))).toBe(true);
  });

  it("waits on the first day, however many sessions", () => {
    expect(shouldAskPlayFair(today({ firstDay: "2026-12-17", sessions: 5 }))).toBe(false);
  });

  it("waits for the second logged session", () => {
    expect(shouldAskPlayFair(today({ sessions: 1 }))).toBe(false);
    expect(shouldAskPlayFair(today({ sessions: 0 }))).toBe(false);
  });

  it("waits while the first day is not known", () => {
    expect(shouldAskPlayFair(today({ firstDay: null }))).toBe(false);
  });

  it("dates compare across months and years", () => {
    expect(shouldAskPlayFair(today({ firstDay: "2026-12-31", today: "2027-01-01" }))).toBe(true);
  });

  it("never again once promised", () => {
    expect(shouldAskPlayFair(today({ promisedAt: "2026-12-16T09:00:00Z" }))).toBe(false);
  });
});

describe("never in the middle of something", () => {
  for (const key of ["logging", "workout", "onboarding", "together"]) {
    it(`not while ${key}`, () => {
      const busy = { ...NOT_BUSY, [key]: true };
      expect(shouldAskPlayFair(today({ busy }))).toBe(false);
      expect(beforeAction({ moment: "one-on-one", promisedAt: null, busy })).toBe("go");
      expect(beforeAction({ moment: "squad", promisedAt: null, busy })).toBe("go");
    });
  }

  it("log, logger, session, timer, workout and run screens are logging", () => {
    for (const r of ["log", "logger", "session", "timer", "workout", "run"]) expect(isLoggingRoute(r)).toBe(true);
    for (const r of ["(tabs)", "squad", "profile", "together"]) expect(isLoggingRoute(r)).toBe(false);
  });
});

describe("before a first 1v1 or group", () => {
  it("asks first when not promised, on any day and with no sessions", () => {
    expect(beforeAction({ moment: "one-on-one", promisedAt: null, busy: NOT_BUSY })).toBe("ask");
    expect(beforeAction({ moment: "squad", promisedAt: null, busy: NOT_BUSY })).toBe("ask");
  });

  it("goes straight on once promised", () => {
    expect(beforeAction({ moment: "one-on-one", promisedAt: "2026-12-01T10:00:00Z", busy: NOT_BUSY })).toBe("go");
    expect(beforeAction({ moment: "squad", promisedAt: "2026-12-01T10:00:00Z", busy: NOT_BUSY })).toBe("go");
  });
});

describe("the words", () => {
  it("are exactly the pledge, one button", () => {
    expect(PLAY_FAIR_COPY).toEqual({ title: "Play fair.", body: "Log what you really did. Your XP only means something if it’s true.", button: "I promise" });
  });
});
