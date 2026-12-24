import { describe, expect, test } from "bun:test";
import { isNetworkFailure, isUnderAgeRefusal, isUniqueViolation, MemberError, memberErrorFrom, memberMessage, OfflineError, trustedWords, UnderAgeError } from "../src/member-error.ts";

const TRY = "That didn’t work. Try again in a moment.";
const OFFLINE = "You’re offline or the signal dropped. Try again when you’re connected.";

describe("refusals written for us, not for members", () => {
  test("the plan functions' “No generated plan to update” and “No event plan to update” become the general line", () => {
    for (const message of ["No generated plan to update", "No event plan to update"]) {
      expect(trustedWords({ code: "42501", message }, "rpc")).toBeNull();
      const e = memberErrorFrom({ code: "42501", message }, "rpc");
      expect(e.message).toBe(TRY);
      expect(memberMessage(e)).toBe(TRY);
      expect(memberMessage(e, "Your own words")).toBe(TRY);
    }
    // Other rpc refusals keep their words.
    expect(trustedWords({ code: "42501", message: "Admins only." }, "rpc")).toBe("Admins only.");
  });
});

describe("trusted database words", () => {
  test("P0001 and P0002 are the database's words for members, on any path", () => {
    for (const path of ["table", "rpc"]) {
      expect(trustedWords({ code: "P0001", message: "That group is full. It has 20 of 20." }, path)).toBe("That group is full. It has 20 of 20.");
      expect(trustedWords({ code: "P0002", message: "We couldn’t find that member." }, path)).toBe("We couldn’t find that member.");
    }
  });

  test("42501 is trusted only from a squad function, never from a plain table write", () => {
    expect(trustedWords({ code: "42501", message: "Admins only." }, "rpc")).toBe("Admins only.");
    expect(trustedWords({ code: "42501", message: "Admins only." }, "table")).toBeNull();
    expect(trustedWords({ code: "42501", message: "new row violates row-level security policy for table \"blocks\"" }, "table")).toBeNull();
  });

  test("raw Postgres, PostgREST and network text is never trusted, whatever the code", () => {
    const raw = [
      "new row violates row-level security policy for table \"posts\"",
      "duplicate key value violates unique constraint \"profiles_username_key\"",
      "TypeError: Network request failed",
      "Failed to fetch",
      "permission denied for table profiles",
      "JWT expired",
      "relation \"public.nope\" does not exist",
      "null value in column \"name\" violates not-null constraint",
      "together:closed",
      "query returned no rows",
      "   ",
    ];
    for (const message of raw) for (const code of ["P0001", "42501"]) expect(trustedWords({ code, message }, "rpc")).toBeNull();
  });

  test("other codes and no code are never trusted", () => {
    expect(trustedWords({ code: "23505", message: "That name is taken." }, "rpc")).toBeNull();
    expect(trustedWords({ message: "Something" }, "rpc")).toBeNull();
    expect(trustedWords({ code: "", message: "Something" }, "rpc")).toBeNull();
    expect(trustedWords(null, "rpc")).toBeNull();
  });

  test("refusals worded by age are made neutral, so no one learns a member is under 18", () => {
    expect(trustedWords({ code: "P0001", message: "They need to turn Squad on first." }, "rpc")).toBe("They don’t have Squad on.");
    expect(trustedWords({ code: "42501", message: "Under 18s can only challenge friends who have accepted." }, "rpc")).toBe("You can only challenge friends.");
    // The adult wording is the same words, so the two cases read alike.
    expect(trustedWords({ code: "P0001", message: "They don’t have Squad on." }, "rpc")).toBe("They don’t have Squad on.");
    expect(trustedWords({ code: "42501", message: "You can only challenge friends." }, "rpc")).toBe("You can only challenge friends.");
  });
});

describe("member messages", () => {
  test("a MemberError's words are shown; anything else gets our general words", () => {
    expect(memberMessage(new MemberError("That group is full."))).toBe("That group is full.");
    expect(memberMessage(new Error("new row violates row-level security policy"))).toBe(TRY);
    expect(memberMessage(new TypeError("Network request failed"))).toBe(OFFLINE);
    expect(memberMessage("oops")).toBe(TRY);
    expect(memberMessage(undefined)).toBe(TRY);
    expect(memberMessage(new MemberError("  "))).toBe(TRY);
  });

  test("a screen's own words stand in for anything that is not a MemberError", () => {
    expect(memberMessage(new Error("JWT expired"), "That didn’t send. Try again.")).toBe("That didn’t send. Try again.");
    expect(memberMessage(new MemberError("That group is full."), "That didn’t send. Try again.")).toBe("That group is full.");
    expect(memberMessage(new Error("x"), "")).toBe(TRY);
  });

  test("memberErrorFrom keeps the code and swaps untrusted words for ours", () => {
    const taken = memberErrorFrom({ code: "23505", message: "duplicate key value violates unique constraint" }, "table");
    expect(taken).toBeInstanceOf(MemberError);
    expect(taken.message).toBe(TRY);
    expect(taken.code).toBe("23505");
    expect(memberErrorFrom({ code: "P0001", message: "Pick an item." }, "table").message).toBe("Pick an item.");
    expect(memberErrorFrom({ message: "TypeError: Network request failed" }, "table").code).toBeUndefined();
  });

  test("a taken value is told apart by its code, not its words", () => {
    expect(isUniqueViolation(memberErrorFrom({ code: "23505", message: "duplicate key" }, "table"))).toBe(true);
    expect(isUniqueViolation(memberErrorFrom({ code: "P0001", message: "duplicate" }, "table"))).toBe(false);
    expect(isUniqueViolation(new Error("duplicate key value violates unique constraint"))).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });
});

describe("offline or not", () => {
  test("a network failure gets the offline line; anything else never blames the connection", () => {
    const lost = memberErrorFrom({ code: "", message: "TypeError: Network request failed" }, "table");
    expect(lost).toBeInstanceOf(OfflineError);
    expect(lost).toBeInstanceOf(MemberError);
    expect(lost.message).toBe(OFFLINE);
    expect(memberErrorFrom({ message: "Failed to send a request to the Edge Function" }, "rpc").message).toBe(OFFLINE);
    for (const message of ["new row violates row-level security policy", "Internal Server Error", "boom"]) {
      expect(memberErrorFrom({ code: "42501", message }, "table").message).toBe(TRY);
      expect(memberMessage(new Error(message))).toBe(TRY);
    }
    expect(TRY).not.toMatch(/connection/);
    expect(isNetworkFailure(new Error("Failed to fetch"))).toBe(true);
    expect(isNetworkFailure(new TypeError("undefined is not an object"))).toBe(false);
    // Our own words never count as a network failure, whatever they say.
    expect(isNetworkFailure(new MemberError("You’re offline."))).toBe(false);
    expect(memberMessage(new OfflineError(), "That didn’t send.")).toBe(OFFLINE);
  });
});

describe("the 16+ refusal", () => {
  test("is an UnderAgeError by its code and words together, on any path", () => {
    for (const path of ["table", "rpc"]) {
      const e = memberErrorFrom({ code: "23514", message: "You must be 16 or over to use 4Core." }, path);
      expect(e).toBeInstanceOf(UnderAgeError);
      expect(e).toBeInstanceOf(MemberError);
      expect(memberMessage(e)).toBe("You must be 16 or over to use 4Core.");
    }
    expect(isUnderAgeRefusal({ code: "23514", message: "You must be 16 or over to use 4Core." })).toBe(true);
    expect(isUnderAgeRefusal({ code: "P0001", message: "You must be 16 or over to use 4Core." })).toBe(false);
    expect(isUnderAgeRefusal({ code: "23514", message: "A date of birth is required to use 4Core." })).toBe(false);
    expect(isUnderAgeRefusal(null)).toBe(false);
  });
});
