import { describe, expect, it } from "bun:test";
import { MemberError, OfflineError, quietSignOut, SignedOutError, memberMessage, sessionGoneFromPhone } from "../src/member-error.ts";
import { planSaveAfterError, planSaveView, SIGNING_OUT_GRACE_MS } from "../src/plan-save.ts";

// A plan save that meets a session already off the phone is no one's failure. Anything else fails as on main.

describe("a session already off the phone", () => {
  it("is the auth library's “Auth session missing!”", () => {
    // Auth took the session off the phone a moment before the save asked (as seen on the simulator).
    expect(sessionGoneFromPhone({ status: 400, message: "Auth session missing!" })).toBe(true);
  });

  it("is not a 401 or 403 the library answers while keeping the session, offline, a server fault or no error", () => {
    expect(sessionGoneFromPhone({ status: 403, message: "User from sub claim in JWT does not exist" })).toBe(false);
    expect(sessionGoneFromPhone({ status: 401, message: "invalid JWT" })).toBe(false);
    expect(sessionGoneFromPhone({ status: 404, message: "User not found" })).toBe(false);
    expect(sessionGoneFromPhone({ message: "Network request failed" })).toBe(false);
    expect(sessionGoneFromPhone({ status: 500, message: "Internal error" })).toBe(false);
    expect(sessionGoneFromPhone(null)).toBe(false);
    expect(sessionGoneFromPhone(undefined)).toBe(false);
  });

  it("keeps the signed-out words a member sees", () => {
    const e = new SignedOutError(true);
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe(memberMessage(new SignedOutError(false)));
    expect(memberMessage(e)).toMatch(/signed out/i);
  });

  it("is quiet only when the session is already off the phone", () => {
    expect(quietSignOut(new SignedOutError(true))).toBe(true);
    expect(quietSignOut(new SignedOutError(false))).toBe(false);
    expect(quietSignOut(new OfflineError())).toBe(false);
    expect(quietSignOut(new MemberError("Something went wrong"))).toBe(false);
    expect(quietSignOut(new Error("boom"))).toBe(false);
    expect(quietSignOut(null)).toBe(false);
  });
});

describe("where the plan save stands, and what the layout is told", () => {
  it("signs out quietly only for a session already off the phone; anything else fails", () => {
    expect(planSaveAfterError(new SignedOutError(true))).toBe("signingOut");
    expect(planSaveAfterError(new SignedOutError(false))).toBe("failed");
    expect(planSaveAfterError(new OfflineError())).toBe("failed");
    expect(planSaveAfterError(new Error("boom"))).toBe("failed");
  });

  it("shows “Saving your plan” while due and running, the error with Retry once failed, neither while signing out", () => {
    expect(planSaveView(true, "idle")).toEqual({ saving: true, failed: false });
    expect(planSaveView(true, "saving")).toEqual({ saving: true, failed: false });
    expect(planSaveView(true, "failed")).toEqual({ saving: false, failed: true });
    expect(planSaveView(true, "signingOut")).toEqual({ saving: false, failed: false });
    for (const s of ["idle", "saving", "failed", "signingOut"]) expect(planSaveView(false, s)).toEqual({ saving: false, failed: false });
  });

  it("waits a few seconds at most for the sign-out", () => {
    expect(SIGNING_OUT_GRACE_MS).toBeGreaterThan(0);
    expect(SIGNING_OUT_GRACE_MS).toBeLessThanOrEqual(5000);
  });
});
