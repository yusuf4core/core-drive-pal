import { describe, expect, it } from "bun:test";
import { afterEmailChangeCode, afterEmailChangeResend, emailChangeCodeAddress, emailChangeCodeLine } from "../src/email-change.ts";

const s = { current: "old@example.com", newEmail: "new@example.com" };

describe("changing email with codes", () => {
  it("asks for the new address's code first, then the current address's", () => {
    expect(emailChangeCodeAddress("new-code", s)).toBe("new@example.com");
    expect(emailChangeCodeAddress("old-code", s)).toBe("old@example.com");
  });
  it("is done only when the account has the new email", () => {
    expect(afterEmailChangeCode({ step: "new-code", emailNow: "new@example.com", newEmail: s.newEmail })).toBe("done");
    expect(afterEmailChangeCode({ step: "new-code", emailNow: "NEW@example.com ", newEmail: s.newEmail })).toBe("done");
    expect(afterEmailChangeCode({ step: "old-code", emailNow: "new@example.com", newEmail: s.newEmail })).toBe("done");
  });
  it("with Secure email change on, a correct first code leaves the email as it was: ask the current address next", () => {
    expect(afterEmailChangeCode({ step: "new-code", emailNow: "old@example.com", newEmail: s.newEmail })).toBe("old-code");
    expect(afterEmailChangeCode({ step: "new-code", emailNow: null, newEmail: s.newEmail })).toBe("old-code");
  });
  it("never says it changed when it did not", () => {
    expect(afterEmailChangeCode({ step: "old-code", emailNow: "old@example.com", newEmail: s.newEmail })).toBe("not-changed");
    expect(afterEmailChangeCode({ step: "old-code", emailNow: undefined, newEmail: s.newEmail })).toBe("not-changed");
    expect(afterEmailChangeCode({ step: "old-code", emailNow: "", newEmail: "" })).toBe("not-changed");
  });
  it("a new code starts again at the new address: every code is sent again", () => {
    expect(afterEmailChangeResend()).toBe("new-code");
  });
  it("says which inbox to look in", () => {
    expect(emailChangeCodeLine("new-code", s)).toBe("Enter the 6-digit code we sent to your new address, new@example.com.");
    expect(emailChangeCodeLine("old-code", s)).toBe("One more code. We sent it to your current address, old@example.com. Enter it to finish changing to new@example.com.");
  });
});
