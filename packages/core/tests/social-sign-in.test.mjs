import { describe, expect, it } from "bun:test";
import { abandonAfterSignInError, finishProfileError, keepNewAccount, providerFirstName, socialSignInError, socialSignInMessage, socialSignInStep } from "../src/social-sign-in.ts";
import { MemberError, memberErrorFrom, OfflineError, UnderAgeError } from "../src/member-error.ts";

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
  it("says why finishing the profile failed, and spots the server's 16+ check by its type", () => {
    // What startProfile throws for the profile trigger's check_violation.
    const refused = memberErrorFrom({ code: "23514", message: "You must be 16 or over to use 4Core." }, "rpc");
    expect(refused).toBeInstanceOf(UnderAgeError);
    expect(finishProfileError(refused)).toEqual({ message: "You must be 16 or over to use 4Core.", underAge: true });
    expect(finishProfileError(new UnderAgeError()).underAge).toBe(true);
    expect(finishProfileError(new Error("Network request failed")).underAge).toBe(false);
    expect(finishProfileError(new Error("Network request failed")).message).toContain("connection");
    // A network failure that came through unwrap is an OfflineError: still said as a connection problem.
    expect(finishProfileError(memberErrorFrom({ code: "", message: "TypeError: Network request failed" }, "rpc")).message).toContain("connection");
    expect(finishProfileError(new Error("boom"))).toEqual({ message: "Couldn’t finish your account. Try again.", underAge: false });
    // Never mistaken for the age check: that deletes the account. Words alone are not the check.
    expect(finishProfileError(new Error("Could not parse the message")).underAge).toBe(false);
    expect(finishProfileError(new MemberError("You must be 16 or over to use 4Core.")).underAge).toBe(false);
    // Another check_violation is not the age check either.
    expect(memberErrorFrom({ code: "23514", message: "A date of birth is required to use 4Core." }, "rpc")).not.toBeInstanceOf(UnderAgeError);
  });
  it("is deleted only if they are under 16 or stop onboarding", () => {
    expect(keepNewAccount("finished")).toBe(true);
    expect(keepNewAccount("under-16")).toBe(false);
    expect(keepNewAccount("cancelled")).toBe(false);
  });
  it("removes a new account the server refused as under 16 while making its profile from the answers", () => {
    const refused = memberErrorFrom({ code: "23514", message: "You must be 16 or over to use 4Core." }, "rpc");
    expect(abandonAfterSignInError("create-profile", refused)).toBe("under-16");
    expect(abandonAfterSignInError("create-profile", new UnderAgeError())).toBe("under-16");
    expect(keepNewAccount(abandonAfterSignInError("create-profile", refused))).toBe(false);
  });
  it("only signs out on the phone for anything else: an account with a profile is never removed", () => {
    // An existing account (a linked password account too) is never removed, whatever went wrong.
    expect(abandonAfterSignInError("signed-in", new UnderAgeError())).toBeNull();
    // A sign-in that failed before the step was known.
    expect(abandonAfterSignInError(null, new UnderAgeError())).toBeNull();
    // Kept for onboarding, which removes it itself if they are under 16.
    expect(abandonAfterSignInError("finish-profile", new UnderAgeError())).toBeNull();
    // Other failures, and the age words without the type, keep the account.
    expect(abandonAfterSignInError("create-profile", new OfflineError())).toBeNull();
    expect(abandonAfterSignInError("create-profile", new Error("boom"))).toBeNull();
    expect(abandonAfterSignInError("create-profile", new MemberError("You must be 16 or over to use 4Core."))).toBeNull();
    expect(abandonAfterSignInError("create-profile", memberErrorFrom({ code: "23514", message: "A date of birth is required to use 4Core." }, "rpc"))).toBeNull();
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
    expect(socialSignInError(new UnderAgeError(), "apple")).toContain("16 or over");
    expect(socialSignInError(new OfflineError(), "google")).toContain("connection");
    expect(socialSignInError("boom", "apple")).toContain("Apple");
  });
});
