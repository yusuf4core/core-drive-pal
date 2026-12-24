// Profile > Body metrics row: its subtitle names only what the member can log, from metricsFor.
import { describe, expect, test } from "bun:test";
import { bodyRowDetail, metricsFor } from "../src/body-metrics.ts";

const WORDS = { weight: /weight/i, bodyFat: /body fat/i, muscle: /muscle/i, waist: /waist/i };

describe("Body metrics row subtitle", () => {
  test("adults see main’s words", () => {
    for (const age of [18, 30, 80]) expect(bodyRowDetail(age)).toBe("Weight, body fat, muscle and waist");
  });

  test("under 18s, and an unknown age, see only weight and muscle", () => {
    for (const age of [0, 13, 16, 17]) expect(bodyRowDetail(age)).toBe("Weight and muscle");
  });

  test("names exactly the metrics metricsFor allows, at every age", () => {
    for (let age = 0; age <= 100; age++) {
      const allowed = metricsFor(age);
      const line = bodyRowDetail(age);
      for (const [m, re] of Object.entries(WORDS)) expect([age, m, re.test(line)]).toEqual([age, m, allowed.includes(m)]);
    }
  });
});
