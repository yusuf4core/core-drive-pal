// What a sign-out does to sessions (src/lib/session-sign-out-steps.ts), with the recorder, the outside-app surfaces and
// the rest alert passed in as recorders of what was called, in order. No module stand-ins (tests/setup-guard.test.ts).
import { beforeEach, describe, expect, it } from "bun:test";
import { discardSessions, leaveSessions, showSessions, type SessionSurfaces } from "../src/lib/session-sign-out-steps";

const calls: string[] = [];
const surfaces: SessionSurfaces = {
  parkGpsSession: async () => void calls.push("park"),
  endGpsSession: async (finished: unknown) => void calls.push(finished === null ? "discard" : "finish"),
  hideOutside: () => void calls.push("hide"),
  showOutside: () => void calls.push("show"),
  clearRestAlerts: async () => void calls.push("clearRest"),
};

describe("sessions on sign-out", () => {
  beforeEach(() => void (calls.length = 0));

  it("hides everything outside the app first, cancels the rest alert and keeps the run, paused", async () => {
    await leaveSessions(surfaces);
    expect(calls).toEqual(["hide", "clearRest", "park"]);
  });

  it("throws the run away when the account is gone, then does the same", async () => {
    await discardSessions(surfaces);
    expect(calls).toEqual(["discard", "hide", "clearRest", "park"]);
  });

  it("still parks the run when cancelling the rest alert fails", async () => {
    await leaveSessions({ ...surfaces, clearRestAlerts: async () => Promise.reject(new Error("no")) });
    expect(calls).toEqual(["hide", "park"]);
  });

  it("shows them again on sign-in", () => {
    showSessions(surfaces);
    expect(calls).toEqual(["show"]);
  });
});
