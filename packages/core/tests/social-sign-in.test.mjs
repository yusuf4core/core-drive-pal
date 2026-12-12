import { describe, expect, it } from "bun:test";
import { finishProfileError, keepNewAccount, providerFirstName, socialSignInError, socialSignInMessage, socialSignInStep } from "../src/social-sign-in.ts";

describe("after a Google sign-in", () => {
  it("an existing account (a linked password account too) just signs in", () => {
    expect(socialSignInStep({ hasProfile: true, hasAnswers: false })).toBe("signed-in");
    // Answers on the phone never overwrite an account that already exists.
    expect(socialSignInStep({ hasProfile: true, hasAnswers: true })).toBe("signed-in");
  });
  it("a new account with onboarding answers gets its profile from them", () => {
    expect(socialSignInStep({ hasProfile: false, hasAnswers: true })).toBe("create-profile");
  });
  it("a new account from Sign in is kept, and onboarding finishes its profile", () => {
    expect(socialSignInStep({ hasProfile: false, hasAnswers: false })).toBe("finish-profile");
    expect(socialSignInMessage("finish-profile", "google")).toBe("Your Google account is new to 4Core. Answer a few questions to finish.");
    expect(socialSignInMessage("signed-in", "google")).toBeNull();
    expect(socialSignInMessage("create-profile", "google")).toBeNull();
  });
  it("says why finishing the profile failed, and spots the server's 16+ check", () => {
    expect(finishProfileError("You must be 16 or over to use 4Core.")).toEqual({ message: "You must be 16 or over to use 4Core.", underAge: true });
    expect(finishProfileError("Network request failed").underAge).toBe(false);
    expect(finishProfileError("Network request failed").message).toContain("connection");
    expect(finishProfileError("boom")).toEqual({ message: "Couldn’t finish your account. Try again.", underAge: false });
    // Never mistaken for the age check: that deletes the account.
    expect(finishProfileError("Could not parse the message").underAge).toBe(false);
  });
  it("is deleted only if they are under 16 or stop onboarding", () => {
    expect(keepNewAccount("finished")).toBe(true);
    expect(keepNewAccount("under-16")).toBe(false);
    expect(keepNewAccount("cancelled")).toBe(false);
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
