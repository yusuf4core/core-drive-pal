import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { offersPostToSquad, socialDefaults, SOCIAL_DEFAULTS_UNDER_18 } from "../src/squad.ts";

// Post to Squad on the finish screens. Adults always see it, as before. Under 18s, and anyone whose age is not known,
// see it only once they have turned Squad and posting on themselves.
const SWITCHES = [true, false, null, undefined];
const offers = (age, squadOn, postsOn) => offersPostToSquad({ age, squadOn, postsOn });

describe("offersPostToSquad", () => {
  for (const age of [18, 30]) {
    test(`at ${age} it is always offered, whatever the switches say or whether they have loaded`, () => {
      for (const squadOn of SWITCHES) for (const postsOn of SWITCHES) expect(offers(age, squadOn, postsOn)).toBe(true);
    });
  }

  for (const age of [15, 16, 17, null, undefined, 0, Number.NaN]) {
    test(`at ${String(age)} it is offered only with Squad and posting both on`, () => {
      for (const squadOn of SWITCHES) {
        for (const postsOn of SWITCHES) expect(offers(age, squadOn, postsOn)).toBe(squadOn === true && postsOn === true);
      }
    });
  }

  test("an under 18 with the switches they start with is not offered it", () => {
    for (const age of [16, 17, null]) {
      const d = socialDefaults(age);
      expect(d).toEqual(SOCIAL_DEFAULTS_UNDER_18);
      expect(offers(age, d.squad_on, d.posts_on)).toBe(false);
    }
  });

  test("an adult with the switches they start with, or with Squad turned off, is offered it", () => {
    const d = socialDefaults(30);
    expect(offers(30, d.squad_on, d.posts_on)).toBe(true);
    expect(offers(30, false, d.posts_on)).toBe(true);
  });

  test("the birthday that makes them 18 is when it changes", () => {
    expect(offers(17.99, false, false)).toBe(false);
    expect(offers(18, false, false)).toBe(true);
  });

  test("uses the one under-18 test from body-metrics, not a second definition", () => {
    const src = readFileSync(join(import.meta.dir, "..", "src", "squad.ts"), "utf8");
    expect(src).toContain('import { isYouth } from "./body-metrics.ts";');
    const rule = src.slice(src.indexOf("export const offersPostToSquad"));
    expect(rule.slice(0, rule.indexOf(";\n"))).toContain("isYouth(");
  });
});
