import { describe, expect, it } from "bun:test";
import {
  PAST_DAY_EDIT_DAYS,
  PAST_DAY_VIEW_DAYS,
  canChange,
  canStep,
  dayAccess,
  dayLine,
  dayMealMenu,
  daySpoken,
  daySubtitle,
  dayFullDate,
  daysBefore,
  dayTitle,
  earliestDay,
  emptyLine,
  isDateKey,
  logDay,
  logSheetNote,
  logToLabel,
  mealsHeading,
  shownDay,
  showDayHint,
  stepDay,
} from "../src/fuel-past-day.ts";
import { replayGame } from "../src/game-replay.ts";
import { FRESH_PROFILE } from "../src/goals.ts";
import en from "../languages/en-GB/fuelPastDay.json" with { type: "json" };

const TODAY = "2026-12-22";

describe("which days Fuel shows and which can be changed", () => {
  it("proposes 30 days to look back and yesterday to change", () => {
    expect(PAST_DAY_VIEW_DAYS).toBe(30);
    expect(PAST_DAY_EDIT_DAYS).toBe(1);
  });

  it("gives today, yesterday, older days and the rest their own access", () => {
    expect(dayAccess(TODAY, TODAY)).toBe("today");
    expect(dayAccess("2026-12-21", TODAY)).toBe("edit");
    expect(dayAccess("2026-12-20", TODAY)).toBe("view");
    expect(dayAccess(earliestDay(TODAY), TODAY)).toBe("view");
    expect(earliestDay(TODAY)).toBe("2026-11-22");
    expect(dayAccess("2026-11-21", TODAY)).toBe("outside");
    expect(dayAccess("2026-12-23", TODAY)).toBe("outside");
    expect(dayAccess("not a day", TODAY)).toBe("outside");
    expect(canChange(TODAY, TODAY)).toBe(true);
    expect(canChange("2026-12-21", TODAY)).toBe(true);
    expect(canChange("2026-12-20", TODAY)).toBe(false);
  });

  it("reads only real calendar dates", () => {
    expect(isDateKey("2026-02-28")).toBe(true);
    expect(isDateKey("2026-02-29")).toBe(false);
    expect(isDateKey("2028-02-29")).toBe(true);
    expect(isDateKey("2026-1-01")).toBe(false);
    expect(isDateKey(20261222)).toBe(false);
  });

  it("counts whole days across the clock changes and the new year", () => {
    // UK clocks go forward on 28 March 2027 and back on 31 October 2027.
    expect(daysBefore("2027-03-28", "2027-03-29")).toBe(1);
    expect(daysBefore("2027-03-27", "2027-03-29")).toBe(2);
    expect(daysBefore("2027-10-31", "2027-11-01")).toBe(1);
    expect(daysBefore("2026-12-31", "2027-01-01")).toBe(1);
    expect(dayAccess("2027-03-28", "2027-03-29")).toBe("edit");
    expect(stepDay("2027-03-29", "2027-03-29", -1)).toBe("2027-03-28");
    expect(stepDay("2027-10-31", "2027-11-01", 1)).toBe("2027-11-01");
  });
});

describe("stepping through days", () => {
  it("steps back and forward a day at a time", () => {
    expect(stepDay(TODAY, TODAY, -1)).toBe("2026-12-21");
    expect(stepDay("2026-12-21", TODAY, -1)).toBe("2026-12-20");
    expect(stepDay("2026-12-20", TODAY, 1)).toBe("2026-12-21");
  });

  it("never goes past today or before the earliest day", () => {
    expect(canStep(TODAY, TODAY, 1)).toBe(false);
    expect(stepDay(TODAY, TODAY, 1)).toBe(TODAY);
    const first = earliestDay(TODAY);
    expect(canStep(first, TODAY, -1)).toBe(false);
    expect(stepDay(first, TODAY, -1)).toBe(first);
    let day = TODAY;
    for (let i = 0; i < 100; i += 1) day = stepDay(day, TODAY, -1);
    expect(day).toBe(first);
  });

  it("shows today for nothing picked, a bad value or a day out of range", () => {
    expect(shownDay(null, TODAY)).toBe(TODAY);
    expect(shownDay("2026-12-21", TODAY)).toBe("2026-12-21");
    expect(shownDay("2026-12-25", TODAY)).toBe(TODAY);
    expect(shownDay("2026-10-01", TODAY)).toBe(TODAY);
    expect(shownDay("yesterday", TODAY)).toBe(TODAY);
  });

  it("keeps a day picked before midnight, now one further back", () => {
    // Picked on the 22nd as yesterday; after midnight it is two days back and can only be seen.
    expect(shownDay("2026-12-21", "2026-12-23")).toBe("2026-12-21");
    expect(dayAccess("2026-12-21", "2026-12-23")).toBe("view");
  });
});

describe("the day in words", () => {
  it("says Today, Yesterday, or a short date through the language in use", () => {
    expect(dayTitle(TODAY, TODAY)).toBe("Today");
    expect(dayTitle("2026-12-21", TODAY)).toBe("Yesterday");
    expect(dayTitle("2026-12-14", TODAY)).toBe("Mon 14 Dec");
    expect(dayTitle("2026-11-30", TODAY)).toBe("Mon 30 Nov");
  });

  it("puts the full date under Yesterday, and nothing under a day already named by its date", () => {
    expect(daySubtitle("2026-12-21", TODAY)).toBe("Monday 21 December");
    expect(daySubtitle("2026-12-14", TODAY)).toBeNull();
    expect(dayFullDate("2026-12-14")).toBe("Monday 14 December");
  });

  it("gives a screen reader the full date too", () => {
    expect(daySpoken(TODAY, TODAY)).toBe("Today, Tuesday 22 December");
    expect(daySpoken("2026-12-21", TODAY)).toBe("Yesterday, Monday 21 December");
    expect(daySpoken("2026-12-14", TODAY)).toBe("Monday 14 December");
  });

  it("names the meals and the empty state for the day, and offers to add only where that is allowed", () => {
    expect(mealsHeading("2026-12-21", TODAY)).toBe("Yesterday’s meals");
    expect(mealsHeading("2026-12-14", TODAY)).toBe("Meals on Mon 14 Dec");
    expect(emptyLine("2026-12-21", TODAY)).toBe("Nothing logged on this day. Add what you had.");
    expect(emptyLine("2026-12-14", TODAY)).toBe("Nothing logged on this day.");
    expect(dayLine(TODAY, TODAY)).toBeNull();
    expect(dayLine("2026-12-21", TODAY)).toBe("Add, change or remove anything you had on this day.");
    expect(dayLine("2026-12-14", TODAY)).toContain("You can change today and yesterday");
  });

  it("copies from the day before on an earlier day, and says so", () => {
    expect(dayMealMenu(1, TODAY, TODAY).map((p) => p.label)).toEqual(["Copy from yesterday", "Copy a past meal", "Save as a meal"]);
    expect(dayMealMenu(1, "2026-12-21", TODAY).map((p) => p.label)).toEqual(["Copy from the day before", "Copy a past meal", "Save as a meal"]);
    expect(dayMealMenu(0, "2026-12-21", TODAY).map((p) => p.key)).toEqual(["copyYesterday", "copyPast"]);
  });
});

describe("which day a log sheet writes to", () => {
  it("writes to yesterday only when asked, and only with the feature on", () => {
    expect(logDay("2026-12-21", TODAY, true)).toBe("2026-12-21");
    expect(logDay(["2026-12-21"], TODAY, true)).toBe("2026-12-21");
    expect(logDay("2026-12-21", TODAY, false)).toBe(TODAY);
  });

  it("falls back to today for anything else", () => {
    for (const bad of [undefined, "", "2026-12-20", "2026-12-23", "2026-02-30", "tomorrow", 5]) expect(logDay(bad, TODAY, true)).toBe(TODAY);
  });

  it("tags a sheet that writes to an earlier day, and leaves today's alone", () => {
    expect(logToLabel(TODAY, TODAY)).toBeNull();
    expect(logToLabel("2026-12-21", TODAY)).toBe("Adding to yesterday");
  });

  it("tells + Log users it adds to today while Fuel shows yesterday", () => {
    expect(logSheetNote(null, TODAY)).toBeNull();
    expect(logSheetNote(TODAY, TODAY)).toBeNull();
    expect(logSheetNote("2026-12-14", TODAY)).toBeNull();
    expect(logSheetNote("2026-12-21", TODAY)).toBe("This adds to today. To add to yesterday, use Add on Fuel.");
  });

  it("shows the first-use tip only once it is known not to be dismissed", () => {
    expect(showDayHint(false)).toBe(true);
    expect(showDayHint(true)).toBe(false);
    expect(showDayHint(null)).toBe(false);
  });
});

describe("the words", () => {
  const all = [];
  const walk = (o) => {
    for (const v of Object.values(o)) typeof v === "string" ? all.push(v) : walk(v);
  };
  walk(en);

  it("never blame, warn about going over, or talk about deficits and weight loss", () => {
    for (const s of all) expect(s).not.toMatch(/\bover\b|went|should have|missed|failed|deficit|cut|weight|lose|diet|ideal|forever|Plus/i);
  });

  it("use typographic apostrophes and no em dashes or exclamation marks", () => {
    for (const s of all) {
      expect(s).not.toContain("'");
      expect(s).not.toContain("—");
      expect(s).not.toContain("!");
    }
  });
});

// What the game does today with a meal added to yesterday. Nothing in this PR changes these rules: the tests pin the
// behaviour the editing limit is built on, so a change to the game shows up here.
describe("a meal added to an earlier day, as the game replays it now", () => {
  const at = (date, hour) => Date.parse(`${date}T${String(hour).padStart(2, "0")}:00:00Z`);
  const meal = (id, date, recordedAt) => ({ id, date, meal: "dinner", kind: "food", protein: 20, qty: 1, recordedAt, kcal: 600 });
  const replay = (foods, nowMs) => replayGame({ profile: FRESH_PROFILE, age: 30, foods, water: [], workouts: [], nowMs, zones: [{ zone: "Europe/London", from: 0 }] });

  it("earns the meal's XP when added to yesterday, as a late log does", () => {
    const now = at("2026-12-22", 9);
    const g = replay([meal("m1", "2026-12-21", now)], now);
    expect(g.ledger.some((e) => e.id === "meal-m1" && e.date === "2026-12-21")).toBe(true);
  });

  it("earns nothing for a day two or more back", () => {
    const now = at("2026-12-22", 9);
    const g = replay([meal("m1", "2026-12-20", now)], now);
    expect(g.ledger.filter((e) => e.date === "2026-12-20")).toEqual([]);
    expect(g.xp).toBe(0);
  });

  it("does not secure yesterday's streak day after 3am", () => {
    const now = at("2026-12-22", 9);
    const g = replay([meal("m1", "2026-12-21", now)], now);
    expect(g.streakLastSecuredOn).not.toBe("2026-12-21");
    expect(g.streakDays).toBe(0);
  });

  it("still secures yesterday before 3am, by the late-night grace that already applies", () => {
    const now = at("2026-12-22", 1);
    const g = replay([meal("m1", "2026-12-21", now)], now);
    expect(g.streakLastSecuredOn).toBe("2026-12-21");
  });

  it("puts a Sunday meal added on Monday into the new league week, never the closed one", () => {
    // 2026-12-20 is a Sunday; the UK league week turned over at midnight.
    const now = at("2026-12-21", 9);
    const g = replay([meal("m1", "2026-12-20", now)], now);
    const earned = g.ledger.filter((e) => e.date === "2026-12-20").reduce((n, e) => n + e.xp, 0);
    expect(earned).toBeGreaterThan(0);
    expect(g.weekKey).toBe("2026-W52");
    expect(g.weeklyXp).toBe(earned);
  });

  it("counts an older day's closed Energy for challenges, which is why older days are read-only", () => {
    const now = at("2026-12-22", 9);
    const g = replay([meal("m1", "2026-12-18", now), { ...meal("m2", "2026-12-18", now), kcal: 4000, protein: 300 }], now);
    expect(g.days["2026-12-18"]?.cores ?? []).toContain("energy");
    expect(g.xp).toBe(0);
  });
});

