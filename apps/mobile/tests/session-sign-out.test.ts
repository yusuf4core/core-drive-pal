// What a sign-out does to sessions (src/lib/session-sign-out.ts), with the recorder, the outside-app surfaces and the
// rest alert replaced by recorders of what was called, in order.
import { beforeEach, describe, expect, it, mock } from "bun:test";

const calls: string[] = [];
mock.module("../src/lib/gps-recorder", () => ({
  parkGpsSession: async () => void calls.push("park"),
  endGpsSession: async (finished: unknown) => void calls.push(finished === null ? "discard" : "finish"),
}));
mock.module("../src/lib/outside-app", () => ({
  hideOutside: () => void calls.push("hide"),
  showOutside: () => void calls.push("show"),
}));
mock.module("../src/lib/rest-timer", () => ({
  cancelRestEnd: async () => void calls.push("cancelRest"),
}));

const { discardSessionsOnSignOut, leaveSessionsOnSignOut, showSessionsOnSignIn } = await import("../src/lib/session-sign-out");

describe("sessions on sign-out", () => {
  beforeEach(() => void (calls.length = 0));

  it("hides everything outside the app first, cancels the rest alert and keeps the run, paused", async () => {
    await leaveSessionsOnSignOut();
    expect(calls).toEqual(["hide", "cancelRest", "park"]);
  });

  it("throws the run away when the account is gone, then does the same", async () => {
    await discardSessionsOnSignOut();
    expect(calls).toEqual(["discard", "hide", "cancelRest", "park"]);
  });

  it("shows them again on sign-in", () => {
    showSessionsOnSignIn();
    expect(calls).toEqual(["show"]);
  });
});
