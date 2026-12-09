import { describe, expect, it } from "bun:test";
import { cleanEmailCode, codeSentLine, emailLinkType, isCompleteEmailCode, resendLabel, resendSecondsLeft, RESEND_COOLDOWN_SECONDS } from "../src/email-code.ts";

describe("email codes", () => {
  it("keeps only the digits from typed or pasted text", () => {
    expect(cleanEmailCode("123 456")).toBe("123456");
    expect(cleanEmailCode("Your code: 987654.")).toBe("987654");
    expect(cleanEmailCode("12345678")).toBe("123456");
    expect(cleanEmailCode("abc")).toBe("");
  });
  it("knows a complete code", () => {
    expect(isCompleteEmailCode("123456")).toBe(true);
    expect(isCompleteEmailCode("12345")).toBe(false);
    expect(isCompleteEmailCode("12345a")).toBe(false);
  });
  it("counts down the resend wait", () => {
    expect(resendSecondsLeft(null, 5000)).toBe(0);
    expect(resendSecondsLeft(0, 0)).toBe(RESEND_COOLDOWN_SECONDS);
    expect(resendSecondsLeft(0, 59_500)).toBe(1);
    expect(resendSecondsLeft(0, 60_000)).toBe(0);
    expect(resendSecondsLeft(10_000, 0)).toBe(RESEND_COOLDOWN_SECONDS);
    expect(resendLabel(12)).toBe("Resend code in 12 s");
    expect(resendLabel(0)).toBe("Resend code");
  });
  it("says where the code went", () => {
    expect(codeSentLine("sam@example.com")).toBe("We sent a 6-digit code to sam@example.com.");
  });
  it("reads the link type", () => {
    expect(emailLinkType("recovery")).toBe("recovery");
    expect(emailLinkType("signup")).toBe("signup");
    expect(emailLinkType(undefined)).toBe("signup");
  });
});
