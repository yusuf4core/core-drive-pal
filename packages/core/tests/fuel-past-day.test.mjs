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
  BACK_TO_TODAY_MS,
  backToToday,
  closedWords,
  dayDate,
  dayLoad,
  loadFailed,
  daySelectorValue,
  dayView,
  logToLabel,
  addedLater,
  forgottenMeal,
  laterLast,
  loggedToLabel,
  afterLog,
  mealHint,
  waterSheetLine,
  removedFrom,
  stampAddedLater,
  tabTapToToday,
  mealsHeading,
  plusLogPill,
  recentCovers,
  shownDay,
  showDayHint,
  stepDay,
  writeCheck,
} from "../src/fuel-past-day.ts";
import { foodLoggedToast } from "../src/food-toast.ts";
import { ageOn, replayGame } from "../src/game-replay.ts";
import { copyMenu, liveCores, previousDay } from "../src/fuel.ts";
import { formatWater, spokenWater } from "../src/water-units.ts";
import { FRESH_PROFILE } from "../src/goals.ts";
import { t } from "../src/i18n.ts";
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

  it("says Changing, not Adding, when an entry already on that day is edited", () => {
    expect(logToLabel("2026-12-21", TODAY, "change")).toBe("Changing yesterday");
    expect(logToLabel(TODAY, TODAY, "change")).toBeNull();
  });

  it("puts the + Log line up only when + Log is opened from Fuel while Fuel is on yesterday", () => {
    expect(plusLogPill("2026-12-21", true, TODAY)).toEqual({ text: "Adding to today", action: "Add food to yesterday instead", day: "2026-12-21" });
    expect(plusLogPill("2026-12-21", false, TODAY)).toBeNull();
    expect(plusLogPill(null, true, TODAY)).toBeNull();
    expect(plusLogPill(TODAY, true, TODAY)).toBeNull();
    expect(plusLogPill("2026-12-14", true, TODAY)).toBeNull();
  });

  it("shows the first-use tip from the second day of use, until dismissed", () => {
    expect(showDayHint(false, "2026-12-21", TODAY)).toBe(true);
    expect(showDayHint(false, "2026-01-01", TODAY)).toBe(true);
    // The first day: there is no yesterday to go back to.
    expect(showDayHint(false, TODAY, TODAY)).toBe(false);
    expect(showDayHint(true, "2026-12-01", TODAY)).toBe(false);
    expect(showDayHint(null, "2026-12-01", TODAY)).toBe(false);
    expect(showDayHint(false, null, TODAY)).toBe(false);
  });
});

describe("the check at the moment of a write", () => {
  const Y = "2026-12-21";

  it("lets a sheet opened on yesterday at 23:59 save before midnight, and refuses it at 00:01", () => {
    expect(writeCheck(Y, "2026-12-22", true)).toBe("ok");
    expect(writeCheck(Y, "2026-12-23", true)).toBe("closed");
  });

  it("refuses a Fuel screen left on yesterday across midnight, and lets the new yesterday through", () => {
    expect(writeCheck(Y, "2026-12-23", true)).toBe("closed");
    expect(writeCheck("2026-12-22", "2026-12-23", true)).toBe("ok");
  });

  it("holds across the UK clock changes", () => {
    expect(writeCheck("2027-03-27", "2027-03-28", true)).toBe("ok");
    expect(writeCheck("2027-03-27", "2027-03-29", true)).toBe("closed");
    expect(writeCheck("2027-10-30", "2027-10-31", true)).toBe("ok");
    expect(writeCheck("2027-10-30", "2027-11-01", true)).toBe("closed");
  });

  it("refuses a day still to come, a day 2 back and anything unreadable", () => {
    expect(writeCheck("2026-12-23", TODAY, true)).toBe("closed");
    expect(writeCheck("2026-12-20", TODAY, true)).toBe("closed");
    expect(writeCheck("soon", TODAY, true)).toBe("closed");
  });

  it("lets every write through with the feature off, as on main", () => {
    for (const day of [TODAY, Y, "2026-12-20", "2026-12-23", "2025-01-01"]) expect(writeCheck(day, "2026-12-23", false)).toBe("ok");
  });

  it("says plainly what happened, and offers yesterday for a new entry", () => {
    expect(closedWords(Y, "2026-12-23", true)).toEqual({ title: "It’s past midnight", body: "Mon 21 Dec can’t be changed now. Add this to Tue 22 Dec instead?", move: "Add to Tue 22 Dec", moveTo: "2026-12-22" });
    expect(closedWords(Y, "2026-12-23", false).body).toBe("Mon 21 Dec can’t be changed now. Nothing was changed.");
  });

  it("says the time once: the title, not the body", () => {
    for (const offer of [true, false]) expect(closedWords(Y, "2026-12-23", offer).body).not.toMatch(/midnight/i);
  });

  it("moves the entry to the day its button names, never to today", () => {
    for (const today of ["2026-12-23", "2027-01-01", "2027-03-29", "2027-11-01", "2028-03-01"]) {
      const w = closedWords(previousDay(today, 2), today, true);
      expect(w.moveTo).toBe(previousDay(today));
      expect(w.moveTo).not.toBe(today);
      expect(w.move).toBe(`Add to ${dayDate(w.moveTo)}`);
    }
  });

  it("names every day by its date, never yesterday, as that word has just changed meaning", () => {
    // Just after midnight on the 22nd the closed day is the 21st (“yesterday” a minute ago) and the offer is the 22nd.
    const w = closedWords("2026-12-21", "2026-12-23", true);
    for (const s of [w.body, w.move]) expect(s).not.toMatch(/yesterday|today/i);
    expect(closedWords("2026-12-22", "2026-12-24", false).body).toContain("Tue 22 Dec");
    expect(closedWords("2027-03-27", "2027-03-29", true).move).toBe("Add to Sun 28 Mar");
  });
});

describe("loading a day", () => {
  it("keeps a day that is showing when a refresh fails over it", () => {
    // TanStack Query: a failed refetch with cached data is isError with data still there.
    const cached = [{ id: "a" }];
    expect(loadFailed({ isError: true, data: cached })).toBe(false);
    expect(loadFailed({ isError: true, data: [] })).toBe(false);
    expect(loadFailed({ isError: true, data: null })).toBe(false);
    expect(dayLoad(false, loadFailed({ isError: true, data: cached }))).toBe("ready");
  });

  it("shows the error only for a day that never loaded", () => {
    expect(loadFailed({ isError: true, data: undefined })).toBe(true);
    expect(loadFailed({ isError: false, data: undefined })).toBe(false);
    expect(dayLoad(false, loadFailed({ isError: true, data: undefined }))).toBe("failed");
  });

  it("shows the skeleton while loading, before any error or figures", () => {
    expect(dayLoad(true, false)).toBe("loading");
    expect(dayLoad(true, true)).toBe("loading");
    expect(dayLoad(false, false)).toBe("ready");
  });
});

describe("what each day draws", () => {
  it("keeps today as Fuel on main", () => {
    expect(dayView(TODAY, TODAY)).toEqual({ today: true, editable: true, overNote: true, caffeineWarning: true, editTargets: true, recovery: true });
  });

  it("lets yesterday be changed, with nothing that speaks about today", () => {
    expect(dayView("2026-12-21", TODAY)).toEqual({ today: false, editable: true, overNote: false, caffeineWarning: false, editTargets: false, recovery: true });
  });

  it("never lets an older day be changed", () => {
    for (let back = 2; back <= 30; back += 1) {
      const v = dayView(earlier(back), TODAY);
      expect(v.editable).toBe(false);
      expect(v.overNote).toBe(false);
      expect(v.editTargets).toBe(false);
      expect(v.recovery).toBe(false);
    }
  });

  it("goes back to today after 15 minutes away, not before", () => {
    expect(BACK_TO_TODAY_MS).toBe(900_000);
    expect(backToToday(null, 1_000_000)).toBe(false);
    expect(backToToday(0, 899_999)).toBe(false);
    expect(backToToday(0, 900_000)).toBe(true);
  });

  it("tells a screen reader what can be done on an earlier day, in the same value", () => {
    expect(daySelectorValue(TODAY, TODAY)).toBe("Today, Tuesday 22 December");
    expect(daySelectorValue("2026-12-21", TODAY)).toBe("Yesterday, Monday 21 December. Add, change or remove anything you had on this day.");
    expect(daySelectorValue("2026-12-15", TODAY)).toBe("Tuesday 15 December. This day is to look back on. You can change today and yesterday.");
  });

  it("clamps a step from a day out of range back to today first", () => {
    expect(stepDay("2026-10-01", TODAY, -1)).toBe("2026-12-21");
    expect(stepDay("2026-12-30", TODAY, 1)).toBe(TODAY);
  });
});

describe("reading a day from the recent food list", () => {
  const recent = (dates, limit = 300) => ({ days: 15, limit, dates });

  it("trusts the list for any day in its window when it was not cut short", () => {
    expect(recentCovers("2026-12-08", TODAY, recent(["2026-12-22", "2026-12-21"]))).toBe(true);
    expect(recentCovers("2026-12-06", TODAY, recent(["2026-12-22"]))).toBe(false);
    expect(recentCovers("2026-12-23", TODAY, recent([]))).toBe(false);
    expect(recentCovers(TODAY, TODAY, null)).toBe(false);
  });

  it("trusts only the days after the oldest one when the list hit its limit", () => {
    const full = recent(["2026-12-22", "2026-12-21", "2026-12-12", "2026-12-12"], 4);
    expect(recentCovers("2026-12-21", TODAY, full)).toBe(true);
    expect(recentCovers("2026-12-13", TODAY, full)).toBe(true);
    // The oldest day may be missing entries, and anything before it is not in the list at all.
    expect(recentCovers("2026-12-12", TODAY, full)).toBe(false);
    expect(recentCovers("2026-12-10", TODAY, full)).toBe(false);
  });
});

function earlier(back) {
  let d = TODAY;
  for (let i = 0; i < back; i += 1) d = stepDay(d, TODAY, -1);
  return d;
}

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


// Yesterday's 4 Cores row is saved again after a change to yesterday (refreshDayProgress in the app), with the same
// rules as today's: worked out for that day, so the age is the age on that day and the under-18 rules follow it.
describe("yesterday's saved row, worked out for yesterday", () => {
  const noon = (day) => new Date(`${day}T12:00:00`).getTime();
  const input = (age) => ({ profile: FRESH_PROFILE, age, entries: [], waterMl: 0, trainingDay: false, workoutLoggedToday: false, importedKcal: 400, addImported: true });

  it("uses the age on that day: a member who turns 18 today was 17 yesterday", () => {
    expect(ageOn("2008-12-22", noon("2026-12-21"))).toBe(17);
    expect(ageOn("2008-12-22", noon("2026-12-22"))).toBe(18);
  });

  it("keeps watch calories off an under-18 day, as on today's row", () => {
    const none = (age) => liveCores({ ...input(age), addImported: false }).targets.kcal;
    expect(liveCores(input(17)).targets.kcal).toBe(none(17));
    expect(liveCores(input(18)).targets.kcal).toBeGreaterThan(none(18));
  });
});

describe("something added after its day ended", () => {
  // Local times (no zone), as the phone reads them.
  it("is later only when it was added on a day after its own", () => {
    expect(addedLater("2026-12-21", "2026-12-22T01:30:00")).toBe(true);
    expect(addedLater("2026-12-21", "2026-12-21T23:59:00")).toBe(false);
    expect(addedLater("2026-12-21", "2026-12-21T01:30:00")).toBe(false);
    expect(addedLater(TODAY, "2026-12-22T09:00:00")).toBe(false);
    expect(addedLater("2026-12-21", undefined)).toBe(false);
    expect(addedLater("2026-12-21", "soon")).toBe(false);
  });

  it("comes last, and everything else keeps its order", () => {
    const rows = [
      { id: "late", at: "2026-12-22T01:30:00" },
      { id: "breakfast", at: "2026-12-21T07:50:00" },
      { id: "dinner", at: "2026-12-21T19:30:00" },
      { id: "later still", at: "2026-12-22T08:00:00" },
    ];
    const later = (r) => addedLater("2026-12-21", r.at);
    expect(laterLast(rows, later).map((r) => r.id)).toEqual(["breakfast", "dinner", "late", "later still"]);
    expect(laterLast(rows.slice(1, 3), later).map((r) => r.id)).toEqual(["breakfast", "dinner"]);
  });

  it("knows a forgotten item by its time matching its save, so a row put back by Undo keeps its time", () => {
    // Typed at 01:30 the next morning: its time is the moment it was saved.
    expect(addedLater("2026-12-21", "2026-12-22T01:31:00", "01:30")).toBe(true);
    expect(addedLater("2026-12-21", "2026-12-22T00:01:00", "00:00")).toBe(true);
    // Eaten at 19:30, removed and put back with Undo at 09:00 the next day: saved again, but its time is its own.
    expect(addedLater("2026-12-21", "2026-12-22T09:00:00", "19:30")).toBe(false);
    expect(addedLater("2026-12-21", "2026-12-21T19:30:00", "19:30")).toBe(false);
  });

  it("allows up to 5 minutes between an item’s time and its save, either way", () => {
    expect(addedLater("2026-12-21", "2026-12-22T01:34:00", "01:30")).toBe(true);
    expect(addedLater("2026-12-21", "2026-12-22T01:35:00", "01:30")).toBe(true);
    expect(addedLater("2026-12-21", "2026-12-22T01:36:00", "01:30")).toBe(false);
    expect(addedLater("2026-12-21", "2026-12-22T01:25:00", "01:30")).toBe(true);
    expect(addedLater("2026-12-21", "2026-12-22T01:24:00", "01:30")).toBe(false);
  });

  it("counts the gap the short way round midnight", () => {
    // Typed at 23:58, saved at 00:01 two days on: 3 minutes apart, not 23 hours 57.
    expect(addedLater("2026-12-21", "2026-12-23T00:01:00", "23:58")).toBe(true);
    // The mirror: typed at 00:01, saved at 23:58 on a later day.
    expect(addedLater("2026-12-20", "2026-12-21T23:58:00", "00:01")).toBe(true);
    // Exactly 5 minutes across midnight still counts, 6 does not.
    expect(addedLater("2026-12-21", "2026-12-23T00:02:00", "23:57")).toBe(true);
    expect(addedLater("2026-12-21", "2026-12-23T00:03:00", "23:57")).toBe(false);
  });

  it("is marked on the phone only for an earlier day, and only once", () => {
    const now = "2026-12-22T01:30:00.000Z";
    const entries = [{ id: "y", date: "2026-12-21" }, { id: "t", date: TODAY }, { id: "s", date: "2026-12-21", addedAt: "2026-12-21T19:30:00" }];
    const stamped = stampAddedLater(entries, TODAY, now);
    expect(stamped[0]).toEqual({ id: "y", date: "2026-12-21", addedAt: now });
    expect(stamped[1]).toBe(entries[1]);
    expect(stamped[2]).toBe(entries[2]);
  });
});

describe("sheets and toasts while Fuel shows an earlier day", () => {
  it("tags a today sheet opened from + Log on an earlier day, and nothing else that adds to today", () => {
    expect(logToLabel(TODAY, TODAY, "add", true)).toBe("Adding to today");
    expect(logToLabel(TODAY, TODAY, "add", false)).toBeNull();
    expect(logToLabel(TODAY, TODAY, "change", true)).toBeNull();
    expect(logToLabel("2026-12-21", TODAY, "add", true)).toBe("Adding to yesterday");
  });

  it("says the food went to today after + Log from an earlier day, in the sheet's own words", () => {
    expect(loggedToLabel("Snacks", true, TODAY, TODAY)).toBe("today’s Snacks");
    expect(loggedToLabel("Lunch", true, TODAY, TODAY)).toBe("today’s Lunch");
    expect(loggedToLabel("Snacks", false, TODAY, TODAY)).toBe("Snacks");
    expect(loggedToLabel("Snacks", true, "2026-12-21", TODAY)).toBe("Snacks");
    // In the log sheets' own toast (foodLoggedToast, #133): “{{name}} logged to {{label}}”, with the streak line too.
    expect(foodLoggedToast({ names: ["Flat white"], label: loggedToLabel("Snacks", true, TODAY, TODAY), startsStreak: false })).toBe("Flat white logged to today’s Snacks");
    expect(foodLoggedToast({ names: ["Toast", "Eggs", "Tea"], label: loggedToLabel("Lunch", true, TODAY, TODAY), startsStreak: false })).toBe("3 items logged to today’s Lunch");
    expect(foodLoggedToast({ names: ["Flat white"], label: loggedToLabel("Snacks", true, TODAY, TODAY), startsStreak: true })).toBe("Flat white logged to today’s Snacks. Your streak starts today.");
  });

  it("offers Undo on a log only while its day can be changed, and the streak line only for today", () => {
    const yesterday = "2026-12-21";
    expect(afterLog(TODAY, TODAY, true)).toEqual({ undo: true, streakLine: true });
    // Yesterday: Undo, which writeCheck checks again on the tap; never today's streak line.
    expect(afterLog(yesterday, TODAY, true)).toEqual({ undo: true, streakLine: false });
    expect(writeCheck(yesterday, TODAY, true)).toBe("ok");
    // After midnight the same log is two days back: no Undo, and the tap is refused.
    expect(afterLog(yesterday, "2026-12-23", true)).toEqual({ undo: false, streakLine: false });
    expect(writeCheck(yesterday, "2026-12-23", true)).toBe("closed");
    expect(afterLog("2026-12-15", TODAY, true)).toEqual({ undo: false, streakLine: false });
    // With the feature off: main, for any day.
    for (const day of [TODAY, yesterday, "2026-12-15"]) expect(afterLog(day, TODAY, false)).toEqual({ undo: true, streakLine: true });
  });

  it("starts a forgotten item on the first main meal with nothing logged that day", () => {
    const e = (date, meal) => ({ date, meal });
    expect(forgottenMeal([e("2026-12-21", "breakfast"), e("2026-12-21", "lunch"), e(TODAY, "dinner")], "2026-12-21")).toBe("dinner");
    expect(forgottenMeal([e("2026-12-21", "breakfast")], "2026-12-21")).toBe("lunch");
    expect(forgottenMeal([], "2026-12-21")).toBe("breakfast");
    expect(forgottenMeal([e("2026-12-21", "breakfast"), e("2026-12-21", "lunch"), e("2026-12-21", "dinner")], "2026-12-21")).toBe("snacks");
    // Before and after training count as snacks, as Fuel shows them.
    expect(forgottenMeal([e("2026-12-21", "after-training")], "2026-12-21")).toBe("breakfast");
  });

  it("shows the meal hint on an earlier day only", () => {
    expect(mealHint("2026-12-21", TODAY)).toBe("Not the right meal? Pick another above.");
    expect(mealHint(TODAY, TODAY)).toBeNull();
  });

  it("names the day something was removed from", () => {
    expect(removedFrom("2026-12-21", TODAY)).toBe("Removed from yesterday");
    expect(removedFrom("2026-12-21", TODAY, "250 ml")).toBe("Removed 250 ml water from yesterday");
    expect(removedFrom("2026-12-19", TODAY)).toBe("Removed from Sat 19 Dec");
    expect(removedFrom(TODAY, TODAY)).toBeNull();
    expect(removedFrom(TODAY, TODAY, "250 ml")).toBeNull();
  });

  it("goes back to today on a second tap of the Fuel tab only", () => {
    expect(tabTapToToday("2026-12-21", true)).toBe(true);
    expect(tabTapToToday("2026-12-21", false)).toBe(false);
    expect(tabTapToToday(null, true)).toBe(false);
  });
});

describe("copying a meal to yesterday", () => {
  const meal = (date, meal) => ({ id: date + meal, date, time: "08:00", meal, kind: "food", name: "Oats", qty: 1, nutrients: { kcal: 300, protein: 10, carbs: 50, fat: 5, fibre: 5, sugar: 1, salt: 0, satFat: 1 } });
  const log = [meal(TODAY, "breakfast"), meal("2026-12-21", "breakfast"), meal("2026-12-20", "breakfast")];
  const shown = (into, day) => copyMenu(log, TODAY, into, 14, day).meals.map((m) => m.date + " " + m.slot);

  it("leaves out the meal it copies into, on the day it copies to", () => {
    // To yesterday's breakfast: today's breakfast can go, yesterday's own cannot.
    expect(shown("breakfast", "2026-12-21")).toEqual([TODAY + " breakfast", "2026-12-20 breakfast"]);
    // To today, exactly as copyMenu without the day.
    expect(copyMenu(log, TODAY, "breakfast", 14, TODAY)).toEqual(copyMenu(log, TODAY, "breakfast"));
    expect(shown("breakfast", TODAY)).toEqual(["2026-12-21 breakfast", "2026-12-20 breakfast"]);
  });

  it("says “only this meal” when yesterday's own meal is the only one", () => {
    expect(copyMenu([meal("2026-12-21", "lunch")], TODAY, "lunch", 14, "2026-12-21")).toEqual({ meals: [], empty: "only-this-meal" });
  });
});

describe("the water sheet's line on an earlier day", () => {
  const days = ["2026-12-21", "2026-12-15"];
  const ways = [
    (ml) => formatWater(ml, "ml"),
    (ml) => formatWater(ml, "fl-oz"),
    (ml) => spokenWater(ml, "ml"),
    (ml) => spokenWater(ml, "fl-oz"),
  ];

  it("never says “today” about another day, with or without cans, in ml and fl oz, written or spoken", () => {
    for (const day of days) {
      for (const say of ways) {
        for (const cans of [undefined, say(330)]) {
          const line = waterSheetLine(day, TODAY, say(2500), cans);
          expect(line.toLowerCase()).not.toContain("today");
          expect(line).toContain(say(2500));
          if (cans) expect(line).toContain(cans);
        }
      }
    }
    expect(waterSheetLine("2026-12-21", TODAY, "2.5 L")).toBe("of 2.5 L");
    expect(waterSheetLine("2026-12-21", TODAY, "117 fl oz", "11 fl oz")).toBe("of 117 fl oz, including 11 fl oz from 4Core cans");
  });

  it("is main's own words on today", () => {
    expect(waterSheetLine(TODAY, TODAY, "2.5 L")).toBe(t("screens:log.water.ofTarget", { target: "2.5 L" }));
    expect(waterSheetLine(TODAY, TODAY, "2.5 L", "330 ml")).toBe(t("screens:log.water.ofTargetCans", { target: "2.5 L", liquid: "330 ml" }));
    expect(waterSheetLine(TODAY, TODAY, "2.5 L")).toBe("of 2.5 L today");
  });
});
