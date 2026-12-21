import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { earnsXp, isImported, isStrava, mayGoToAi, PRIVATE_SOURCES, PROVIDER_SOURCE, sharedWithOthers } from "../src/activity-sources.ts";
import { coachMaySee } from "../src/coach.ts";
import { coachContext, coachSystemPrompt, STRAVA_RULE } from "../src/coach-prompt.ts";
import { importChoices, summaryLines } from "../src/together.ts";

// Strava's API Agreement: a member's Strava data is shown only to them and never sent to AI. Imports save
// imported_from (and the cardio source) as 'Strava'; the column only takes 'Strava', 'Google Health' or
// 'Health Connect'. Every rule asks the one check, isStrava, whatever the case or spacing of the value.

const STRAVA = ["Strava", "strava", "STRAVA", " Strava "];
const NOT_STRAVA = [null, undefined, "Google Health", "Health Connect"];

describe("isStrava, the one Strava check", () => {
  it("matches Strava whatever the case or spacing", () => {
    for (const v of STRAVA) expect(isStrava(v)).toBe(true);
  });
  it("is null-safe and leaves the other sources alone", () => {
    for (const v of NOT_STRAVA) expect(isStrava(v)).toBe(false);
    for (const v of ["", "GPS", "Manual", "Apple Health", "Logged", "Stravaa", "not strava"]) expect(isStrava(v)).toBe(false);
  });
  it("the stored source is Strava, and Strava is the only private source", () => {
    expect(PROVIDER_SOURCE.strava).toBe("Strava");
    expect(isStrava(PROVIDER_SOURCE.strava)).toBe(true);
    expect([...PRIVATE_SOURCES]).toEqual(["Strava"]);
  });
});

describe("every privacy rule goes through it", () => {
  const helpers = { sharedWithOthers, mayGoToAi, earnsXp, coachMaySee };
  for (const [name, fn] of Object.entries(helpers)) {
    it(`${name}: no for Strava in any case`, () => {
      for (const v of STRAVA) expect(fn(v)).toBe(false);
    });
    it(`${name}: yes for no source, Google Health and Health Connect`, () => {
      for (const v of NOT_STRAVA) expect(fn(v)).toBe(true);
    });
  }

  it("earnsXp gives the same answer as before for every value the column can hold (no scoring change)", () => {
    // Before: !["Strava"].includes(source). Stored values: null, 'Strava', 'Google Health', 'Health Connect'.
    for (const v of [null, "Strava", "Google Health", "Health Connect"]) expect(earnsXp(v)).toBe(!["Strava"].includes(v));
  });

  it("isImported: Strava in any case, the other apps as stored", () => {
    for (const v of STRAVA) expect(isImported(v)).toBe(true);
    expect(isImported("Google Health")).toBe(true);
    expect(isImported("Health Connect")).toBe(true);
    for (const v of ["GPS", "Manual", "Apple Health"]) expect(isImported(v)).toBe(false);
  });

  it("training together: never offers a Strava workout and never shows its numbers", () => {
    const row = (id, source) => ({ id, title: id, source, startedAt: 1_000_000, durationMin: 30, cardioSec: 1800, distanceM: 5000, linked: false });
    const rows = [...STRAVA.map((s, i) => row(`s${i}`, s)), row("g", "Google Health"), row("h", "Health Connect")];
    expect(importChoices(rows, 1_000_000, 2_000_000).map((r) => r.id).sort()).toEqual(["g", "h"]);
    for (const source of STRAVA) {
      const lines = summaryLines([true, false].map((me) => ({ firstName: "Sam", me, activity: "run", sec: 1800, distanceM: 5000, source, finished: true })), "km");
      expect(lines).toHaveLength(2);
      for (const line of lines) {
        expect(line.time).toBeNull();
        expect(line.distance).toBeNull();
        expect(line.measure).toBeNull();
      }
      expect(lines[0].note).not.toEqual(lines[1].note);
    }
    const google = summaryLines([{ firstName: "Sam", me: false, activity: "run", sec: 1800, distanceM: 5000, source: "Google Health", finished: true }], "km");
    expect(google[0].time).not.toBeNull();
  });
});

describe("no other Strava comparison in core", () => {
  const src = join(import.meta.dir, "..", "src");
  const files = readdirSync(src, { recursive: true }).filter((f) => /\.(ts|tsx|mts)$/.test(String(f)));
  // A comparison with a Strava string: ==, !=, ===, !==, includes, indexOf, case, startsWith, endsWith.
  const q = "[\"'`]";
  const lit = `${q}\\s*strava\\s*${q}`;
  const patterns = [
    new RegExp(`[!=]==?\\s*${lit}`, "i"),
    new RegExp(`${lit}\\s*[!=]==?`, "i"),
    new RegExp(`\\.(includes|indexOf|startsWith|endsWith)\\(\\s*${lit}`, "i"),
    new RegExp(`\\bcase\\s+${lit}\\s*:`, "i"),
    new RegExp(`${lit}\\s*\\]\\s*\\.(includes|indexOf|some)\\(`, "i"),
    /PRIVATE_SOURCES\s*\.\s*(includes|indexOf)\(/,
  ];

  it("finds the files", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it("every file uses isStrava instead of comparing with a Strava string", () => {
    const found = [];
    for (const f of files) {
      const lines = readFileSync(join(src, String(f)), "utf8").split("\n");
      lines.forEach((line, i) => {
        if (String(f) === "activity-sources.ts" && /export const isStrava\b/.test(line)) return;
        if (patterns.some((p) => p.test(line))) found.push(`${f}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(found).toEqual([]);
  });

  it("the check catches the old ways", () => {
    const caught = (line) => patterns.some((p) => p.test(line));
    expect(caught(`source === "Strava"`)).toBe(true);
    expect(caught(`(x ?? "").toLowerCase() !== "strava"`)).toBe(true);
    expect(caught(`["Strava"].includes(source)`)).toBe(true);
    expect(caught(`PRIVATE_SOURCES.includes(source as ActivitySource)`)).toBe(true);
    expect(caught(`list.includes("Strava")`)).toBe(true);
    expect(caught(`case 'Strava':`)).toBe(true);
    expect(caught(`const s = "Strava";`)).toBe(false);
  });
});

describe("the coach is told why it cannot see a Strava workout", () => {
  it("a general rule, for every age, with the youth rules unchanged", () => {
    for (const age of [16, 17, 30]) expect(coachSystemPrompt(age)).toContain(STRAVA_RULE);
    expect(STRAVA_RULE).toContain("missed or skipped a session");
    expect(STRAVA_RULE).toContain("private");
    // Never invents a workout either way.
    expect(STRAVA_RULE).toContain("never guess that they trained");
    // No standing Strava caveat: only when the member raises it, or asks why a session counts as missed.
    expect(STRAVA_RULE).toContain("Do not mention Strava unless the member does");
    expect(STRAVA_RULE).toContain("asks why you think they missed a session");
    expect(STRAVA_RULE).toContain("in one line");
    expect(STRAVA_RULE).not.toMatch(/—|–/);
    expect(coachSystemPrompt(17)).toContain("This member is under 18");
    expect(coachSystemPrompt(30)).not.toContain("This member is under 18");
  });

  it("the member data says nothing about Strava", () => {
    const days = [{ date: "2026-12-20", kcal: 2000, protein: 120, waterMl: 2000, sleepHours: 7, workouts: [] }];
    const text = coachContext({ age: 30, goal: "strength", experience: null, equipment: null, trainingDays: 3, targets: null, plan: null, days }, { nutrition: true, training: true });
    expect(text.toLowerCase()).not.toContain("strava");
  });
});
