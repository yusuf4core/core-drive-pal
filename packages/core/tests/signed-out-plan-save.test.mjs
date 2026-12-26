import { describe, expect, it } from "bun:test";
import { accountGone, MemberError, OfflineError, quietSignOut, SignedOutError, memberMessage } from "../src/member-error.ts";

// A plan save that meets a session whose account is gone is no one's failure.

describe("a session whose account is gone", () => {
  it("is the server refusing the session or not knowing the user", () => {
    expect(accountGone({ status: 403, message: "User from sub claim in JWT does not exist" })).toBe(true);
    expect(accountGone({ status: 401, message: "invalid JWT" })).toBe(true);
    expect(accountGone({ message: "User not found" })).toBe(true);
    // Auth took the session off the phone a moment before the save asked (as seen on the simulator).
    expect(accountGone({ status: 400, message: "Auth session missing!" })).toBe(true);
  });

  it("is not being offline, a server fault or no error", () => {
    expect(accountGone({ message: "Network request failed" })).toBe(false);
    expect(accountGone({ status: 0, message: "Failed to fetch" })).toBe(false);
    expect(accountGone({ status: 500, message: "Internal error" })).toBe(false);
    expect(accountGone(null)).toBe(false);
    expect(accountGone(undefined)).toBe(false);
  });

  it("keeps the signed-out words a member sees", () => {
    const e = new SignedOutError(true);
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe(memberMessage(new SignedOutError(false)));
    expect(memberMessage(e)).toMatch(/signed out/i);
  });

  it("is quiet only when the account is gone", () => {
    expect(quietSignOut(new SignedOutError(true))).toBe(true);
    expect(quietSignOut(new SignedOutError(false))).toBe(false);
    expect(quietSignOut(new OfflineError())).toBe(false);
    expect(quietSignOut(new MemberError("Something went wrong"))).toBe(false);
    expect(quietSignOut(new Error("boom"))).toBe(false);
    expect(quietSignOut(null)).toBe(false);
  });
});
