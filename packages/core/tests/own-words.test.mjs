import { describe, expect, it } from "bun:test";
import { ownErrorWords } from "../src/own-words.ts";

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

  it("gives the fallback for anything that is not an Error", () => {
    for (const e of [ours[0], null, undefined, { message: ours[0] }, 42]) expect(ownErrorWords(e, ours, fallback)).toBe(fallback);
  });
});
