import { describe, expect, it } from "bun:test";
import { providerFirstName, socialSignInError, socialSignInMessage, socialSignInStep } from "../src/social-sign-in.ts";

describe("after a Google sign-in", () => {
  it("an existing account (a linked password account too) just signs in", () => {
    expect(socialSignInStep({ hasProfile: true, hasAnswers: false })).toBe("signed-in");
    // Answers on the phone never overwrite an account that already exists.
    expect(socialSignInStep({ hasProfile: true, hasAnswers: true })).toBe("signed-in");
  });
  it("a new account with onboarding answers gets its profile from them", () => {
    expect(socialSignInStep({ hasProfile: false, hasAnswers: true })).toBe("create-profile");
  });
  it("a new account without answers goes through onboarding first", () => {
    expect(socialSignInStep({ hasProfile: false, hasAnswers: false })).toBe("needs-onboarding");
    expect(socialSignInMessage("needs-onboarding", "google")).toContain("Answer a few questions");
    expect(socialSignInMessage("signed-in", "google")).toBeNull();
  });
});

describe("provider names and errors", () => {
  it("keeps the first name only", () => {
    expect(providerFirstName("Sam", "Sam Jones")).toBe("Sam");
    expect(providerFirstName(null, "Alex Smith")).toBe("Alex");
    expect(providerFirstName("", "")).toBe("");
    expect(providerFirstName("x".repeat(60)).length).toBe(40);
  });
  it("explains failures in plain words", () => {
    expect(socialSignInError("Network request failed", "google")).toContain("connection");
    expect(socialSignInError("Unsupported provider: provider is not enabled", "google")).toBe("Google sign-in isn’t switched on yet.");
    expect(socialSignInError("You must be 16 or over to use 4Core.", "apple")).toContain("16 or over");
    expect(socialSignInError("boom", "apple")).toContain("Apple");
  });
});
