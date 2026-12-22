import { describe, expect, it } from "bun:test";
import { ownErrorWords } from "../src/own-words.ts";
import { MemberError, memberErrorFrom } from "../src/member-error.ts";

const ours = ["The photo did not upload. Try again.", "Try again."];
const fallback = "That didn’t work. Try again.";

describe("only our own words reach a member when something fails", () => {
  it("keeps a message that is one of ours", () => {
    expect(ownErrorWords(new Error(ours[0]), ours, fallback)).toBe(ours[0]);
  });

  it("never shows a raw message", () => {
    for (const raw of ["new row violates row-level security policy", "Network request failed", "TypeError: undefined is not an object", ""]) {
      expect(ownErrorWords(new Error(raw), ours, fallback)).toBe(fallback);
    }
  });

  it("keeps a MemberError's words, as memberMessage does, and refuses raw text through it", () => {
    expect(ownErrorWords(new MemberError("You’re signed out. Sign in again to carry on."), ours, fallback)).toBe("You’re signed out. Sign in again to carry on.");
    expect(ownErrorWords(memberErrorFrom({ code: "", message: "TypeError: Network request failed" }, "table"), ours, fallback)).toBe("You’re offline or the signal dropped. Try again when you’re connected.");
    expect(ownErrorWords(memberErrorFrom({ code: "42501", message: "new row violates row-level security policy" }, "table"), ours, fallback)).toBe("That didn’t work. Try again in a moment.");
    expect(ownErrorWords(new MemberError("  "), ours, fallback)).toBe(fallback);
  });

  it("gives the fallback for anything that is not an Error", () => {
    for (const e of [ours[0], null, undefined, { message: ours[0] }, 42]) expect(ownErrorWords(e, ours, fallback)).toBe(fallback);
  });
});
