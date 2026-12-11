import { describe, expect, test } from "bun:test";
import { JAKE_PROFILE } from "../src/goals.ts";
import { replayGame, replayInputFromRows } from "../src/game-replay.ts";
import { addDays, dayStart, isTimeZone, streakDay, ukWeekStart, wallClock, zoneAt, zoneChanges, zonesOver } from "../src/time-zones.ts";
import { countsInLeague } from "../src/scoring.ts";

const UK = "Europe/London";
const ms = (iso) => Date.parse(iso);
const base = { profile: JAKE_PROFILE, age: 32, water: [], workouts: [] };
let n = 0;
/** A meal dated as the phone dates it, recorded at a moment. */
const meal = (date, iso) => ({ id: `m${n++}`, date, meal: "lunch", kind: "food", protein: 10, qty: 1, recordedAt: ms(iso) });
const play = (foods, now, zones = [{ zone: UK, from: 0 }]) => replayGame({ ...base, foods, zones, nowMs: ms(now) });

describe("the day in a zone", () => {
  test("starts at local midnight, with logs until 3am counting for the day before", () => {
    expect(wallClock(ms("2026-07-01T23:30:00Z"), UK)).toMatchObject({ date: "2026-07-02", hour: 0, minute: 30 });
    expect(streakDay(ms("2026-07-02T01:59:59Z"), UK)).toBe("2026-07-01");
    expect(streakDay(ms("2026-07-02T02:00:00Z"), UK)).toBe("2026-07-02");
    expect(streakDay(ms("2026-12-02T02:59:59Z"), UK)).toBe("2026-12-01");
    expect(streakDay(ms("2026-12-02T03:00:00Z"), UK)).toBe("2026-12-02");
    expect(streakDay(ms("2026-12-01T12:00:00Z"), "Pacific/Auckland")).toBe("2026-12-01");
    expect(streakDay(ms("2026-12-01T14:00:00Z"), "Pacific/Auckland")).toBe("2026-12-02");
  });

  test("knows when a date begins, on the days the clocks change too", () => {
    expect(dayStart("2026-07-01", UK)).toBe(ms("2026-06-30T23:00:00Z"));
    expect(dayStart("2026-10-25", UK)).toBe(ms("2026-10-24T23:00:00Z"));
    expect(dayStart("2026-10-26", UK)).toBe(ms("2026-10-26T00:00:00Z"));
    expect(dayStart("2027-03-28", UK)).toBe(ms("2027-03-28T00:00:00Z"));
    expect(dayStart("2027-03-29", UK)).toBe(ms("2027-03-28T23:00:00Z"));
    expect(dayStart("2026-12-25", "Asia/Kathmandu")).toBe(ms("2026-12-24T18:15:00Z"));
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  test("the UK league week turns over on Monday at midnight in the UK", () => {
    expect(ukWeekStart(ms("2026-12-13T23:59:59Z"))).toBe(ms("2026-12-07T00:00:00Z"));
    expect(ukWeekStart(ms("2026-12-14T00:00:00Z"))).toBe(ms("2026-12-14T00:00:00Z"));
    // In summer that is 23:00 UTC on Sunday, and the clocks going back does not move it.
    expect(ukWeekStart(ms("2026-07-05T23:00:00Z"))).toBe(ms("2026-07-05T23:00:00Z"));
    expect(ukWeekStart(ms("2026-10-25T20:00:00Z"))).toBe(ms("2026-10-18T23:00:00Z"));
    expect(ukWeekStart(ms("2026-10-26T00:00:00Z"))).toBe(ms("2026-10-26T00:00:00Z"));
  });

  test("reads the zones saved on a profile, and drops bad ones", () => {
    expect(zoneChanges("Asia/Tokyo", [])).toEqual([{ zone: "Asia/Tokyo", from: 0 }]);
    expect(zoneChanges(null, null)).toEqual([{ zone: UK, from: 0 }]);
    const list = zoneChanges("Asia/Tokyo", [{ zone: "Asia/Tokyo", from: "2026-12-05T10:00:00Z" }, { zone: UK, from: "1970-01-01T00:00:00Z" }, { zone: "Mars/Base", from: "2026-12-06T00:00:00Z" }, null, { zone: UK }]);
    expect(list).toEqual([{ zone: UK, from: 0 }, { zone: "Asia/Tokyo", from: ms("2026-12-05T10:00:00Z") }]);
    expect(zoneAt(ms("2026-12-05T09:59:59Z"), list)).toBe(UK);
    expect(zoneAt(ms("2026-12-05T10:00:00Z"), list)).toBe("Asia/Tokyo");
    expect(zonesOver(ms("2026-12-06T09:00:00Z"), list)).toEqual(["Asia/Tokyo", UK]);
    expect(zonesOver(ms("2026-12-06T11:00:00Z"), list)).toEqual(["Asia/Tokyo"]);
    expect(isTimeZone("Europe/London")).toBe(true);
    for (const bad of ["", "Nowhere/Here", 4, null, "x".repeat(80)]) expect(isTimeZone(bad)).toBe(false);
    expect(replayInputFromRows({ profile: { time_zone: "Asia/Tokyo" }, foods: [], water: [], workouts: [] }, 0).zones).toEqual([{ zone: "Asia/Tokyo", from: 0 }]);
  });
});

describe("streaks over the clock changes", () => {
  test("the clocks going back (25 October 2026)", () => {
    // Just after midnight BST on Saturday night is still Saturday's log, then Sunday and Monday.
    const foods = [meal("2026-10-23", "2026-10-23T11:00:00Z"), meal("2026-10-25", "2026-10-24T23:30:00Z"), meal("2026-10-25", "2026-10-25T20:00:00Z"), meal("2026-10-26", "2026-10-26T22:30:00Z")];
    expect(play(foods, "2026-10-26T23:00:00Z")).toMatchObject({ streakDays: 4, streakLastSecuredOn: "2026-10-26" });
  });

  test("the clocks going forward (28 March 2027)", () => {
    const foods = [meal("2027-03-27", "2027-03-27T12:00:00Z"), meal("2027-03-28", "2027-03-28T21:30:00Z"), meal("2027-03-29", "2027-03-29T21:30:00Z")];
    expect(play(foods, "2027-03-29T22:00:00Z")).toMatchObject({ streakDays: 3, streakLastSecuredOn: "2027-03-29" });
    // 01:30 UTC is 02:30 BST: still in the grace for the day before. 02:00 UTC is 3am, and the day is gone.
    const one = [meal("2027-03-27", "2027-03-27T12:00:00Z")];
    expect(play([...one, meal("2027-03-28", "2027-03-29T01:30:00Z")], "2027-03-29T01:40:00Z").streakDays).toBe(2);
    expect(play([...one, meal("2027-03-28", "2027-03-29T02:00:00Z")], "2027-03-29T02:10:00Z").streakDays).toBe(0);
  });

  test("a summer log after 11pm UTC belongs to the UK day it was made in", () => {
    // 00:30 BST on 2 July, then 22:00 BST on 2 July: one for the 1st, one for the 2nd.
    const foods = [meal("2026-07-01", "2026-07-01T09:00:00Z"), meal("2026-07-02", "2026-07-02T21:00:00Z"), meal("2026-07-03", "2026-07-03T22:30:00Z")];
    expect(play(foods, "2026-07-03T22:40:00Z").streakDays).toBe(3);
  });
});

describe("the 3am grace", () => {
  const first = meal("2026-12-01", "2026-12-01T12:00:00Z");

  test("a late log saves the day before, whichever day the phone dates it", () => {
    for (const date of ["2026-12-02", "2026-12-03"]) {
      expect(play([first, meal(date, "2026-12-03T02:30:00Z")], "2026-12-03T02:31:00Z")).toMatchObject({ streakDays: 2, streakLastSecuredOn: "2026-12-02" });
    }
  });

  test("a day is not missed until 3am, and no freeze goes before then", () => {
    expect(play([first], "2026-12-03T02:59:00Z").streakDays).toBe(1);
    expect(play([first], "2026-12-03T03:00:00Z").streakDays).toBe(0);
  });

  test("once the day before is safe, an early log counts for the new day", () => {
    const foods = [first, meal("2026-12-02", "2026-12-02T20:00:00Z"), meal("2026-12-03", "2026-12-03T01:00:00Z")];
    expect(play(foods, "2026-12-03T12:00:00Z")).toMatchObject({ streakDays: 3, streakLastSecuredOn: "2026-12-03" });
  });

  test("a log for an older day still secures nothing", () => {
    expect(play([first, meal("2026-12-01", "2026-12-03T10:00:00Z")], "2026-12-03T11:00:00Z").streakDays).toBe(0);
  });
});

describe("a member who travels", () => {
  test("keeps the days they had at home, worked out in the zone they were in", () => {
    // Late evenings in London, then Tokyo from the 4th. In Tokyo's time those evenings would be the next morning.
    const zones = [{ zone: UK, from: 0 }, { zone: "Asia/Tokyo", from: ms("2026-12-04T12:00:00Z") }];
    const foods = [meal("2026-12-01", "2026-12-01T23:00:00Z"), meal("2026-12-02", "2026-12-02T23:00:00Z"), meal("2026-12-03", "2026-12-03T23:00:00Z"), meal("2026-12-04", "2026-12-04T13:00:00Z"), meal("2026-12-05", "2026-12-05T03:00:00Z"), meal("2026-12-06", "2026-12-06T03:00:00Z")];
    expect(play(foods, "2026-12-06T04:00:00Z", zones)).toMatchObject({ streakDays: 6, streakLastSecuredOn: "2026-12-06" });
  });

  test("a day that ends early on the way east is missed only once it is over at home too", () => {
    // Into Tokyo at 03:30 on the 4th, with nothing logged on the 3rd yet. It is 18:30 on the 3rd in London.
    const zones = [{ zone: UK, from: 0 }, { zone: "Asia/Tokyo", from: ms("2026-12-03T18:30:00Z") }];
    const foods = [meal("2026-12-01", "2026-12-01T12:00:00Z"), meal("2026-12-02", "2026-12-02T12:00:00Z")];
    expect(play(foods, "2026-12-03T20:00:00Z", zones).streakDays).toBe(2);
    expect(play([...foods, meal("2026-12-03", "2026-12-03T20:00:00Z")], "2026-12-03T20:30:00Z", zones).streakDays).toBe(3);
  });

  test("loses nothing crossing the date line either way", () => {
    const east = [{ zone: "America/Los_Angeles", from: 0 }, { zone: "Pacific/Auckland", from: ms("2026-12-03T17:00:00Z") }];
    // LA on the 2nd, landing in Auckland on the 4th: the 3rd barely existed.
    const out = [meal("2026-12-01", "2026-12-01T20:00:00Z"), meal("2026-12-02", "2026-12-02T20:00:00Z"), meal("2026-12-04", "2026-12-03T20:00:00Z"), meal("2026-12-05", "2026-12-05T04:00:00Z")];
    expect(play(out, "2026-12-05T05:00:00Z", east)).toMatchObject({ streakDays: 4, streakLastSecuredOn: "2026-12-05" });
    const west = [{ zone: "Pacific/Auckland", from: 0 }, { zone: "America/Los_Angeles", from: ms("2026-12-05T10:00:00Z") }];
    // Auckland on the 5th, then the 5th again in LA, then the 6th.
    const back = [meal("2026-12-04", "2026-12-03T22:00:00Z"), meal("2026-12-05", "2026-12-04T22:00:00Z"), meal("2026-12-05", "2026-12-05T20:00:00Z"), meal("2026-12-06", "2026-12-06T20:00:00Z")];
    expect(play(back, "2026-12-06T21:00:00Z", west)).toMatchObject({ streakDays: 3, streakLastSecuredOn: "2026-12-06" });
  });

  test("a log made as they land, before the app has the new zone, still counts", () => {
    const zones = [{ zone: UK, from: 0 }, { zone: "Australia/Sydney", from: ms("2026-12-02T20:05:00Z") }];
    const foods = [meal("2026-12-01", "2026-12-01T12:00:00Z"), meal("2026-12-03", "2026-12-02T20:00:00Z"), meal("2026-12-03", "2026-12-02T20:10:00Z")];
    expect(play(foods, "2026-12-02T21:00:00Z", zones).streakDays).toBe(2);
  });

  test("still misses a day they really missed", () => {
    const zones = [{ zone: UK, from: 0 }, { zone: "Asia/Tokyo", from: ms("2026-12-03T12:00:00Z") }];
    expect(play([meal("2026-12-01", "2026-12-01T12:00:00Z"), meal("2026-12-05", "2026-12-05T03:00:00Z")], "2026-12-05T04:00:00Z", zones).streakDays).toBe(1);
  });
});

test("league XP is what was earned since Monday in the UK, wherever the member is", () => {
  const zones = [{ zone: "Pacific/Auckland", from: 0 }];
  // Monday morning in Auckland is still Sunday in the UK.
  const s = play([meal("2026-12-14", "2026-12-13T20:00:00Z"), meal("2026-12-14", "2026-12-14T01:00:00Z")], "2026-12-14T02:00:00Z", zones);
  expect(s.weeklyXp).toBe(10);
  expect(countsInLeague(s.ledger[0])).toBe(true);
});
