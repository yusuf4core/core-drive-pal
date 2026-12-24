// Onboarding in plain words changed the words, the order and added a beginner answer. A member who gives the same
// answers as before must get exactly the same plan: 1,260 seeded answer sets, fingerprinted on main before the change.
import { describe, expect, it } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { gridAnswers, gridFingerprints, GRID_SIZE } from "./onboarding-plan-grid.mjs";

const FILE = new URL("./onboarding-plans.json", import.meta.url);
// The same sample with every member 16 (born 14 March 2010), written from main as a second snapshot.
const FILE_16 = new URL("./onboarding-plans-16.json", import.meta.url);

describe("the same answers give the same plan", () => {
  it(`matches the plans main built for ${GRID_SIZE} answer sets`, () => {
    const now = gridFingerprints();
    if (process.env.WRITE_ONBOARDING_PLANS === "1") writeFileSync(FILE, `${JSON.stringify(now, null, 2)}\n`);
    const before = JSON.parse(readFileSync(FILE, "utf8"));
    expect(now).toEqual(before);
  }, 60_000);

  it(`matches the plans main built for the same ${GRID_SIZE} answer sets at 16`, () => {
    const now = gridFingerprints("2010");
    if (process.env.WRITE_ONBOARDING_PLANS === "1") writeFileSync(FILE_16, `${JSON.stringify(now, null, 2)}\n`);
    const before = JSON.parse(readFileSync(FILE_16, "utf8"));
    expect(now).toEqual(before);
  }, 60_000);

  it("covers every goal, Starter and cardio choice", () => {
    const keys = new Set(gridAnswers().map((a) => `${a.goal ?? "skipped"}/${a.cardio}`));
    expect(keys.size).toBe(42);
  });
});
