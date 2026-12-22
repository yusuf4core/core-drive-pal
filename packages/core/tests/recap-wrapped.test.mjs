import { describe, expect, it } from "bun:test";
import { recapToday, isRecapDay, liftComparison, periodStats, recapWeek, weekLabel, weeklyRecap, weeklyTip } from "../src/recap.ts";
import { isWrappedDay, monthRange, previousMonth, wrappedStats, wrappedStory, HABIT_MIN_DAYS } from "../src/wrapped.ts";
import { emptyNutrients } from "../src/foods.ts";
import { importedEntry } from "../src/activity-sources.ts";
import { addDays as addDaysTest } from "../src/goal-phases.ts";
import { t } from "../src/i18n.ts";
import { readFileSync } from "node:fs";

describe("a count and its unit stay on one line", () => {
  it("joins the number and “days” with a non-breaking space, so large text never leaves “days.” alone", () => {
    expect(t("recap:cores.perfect", { count: 10 })).toBe("All 4 closed on 10\u00a0days.");
    expect(t("recap:cores.perfect", { count: 1 })).toBe("All 4 closed on 1\u00a0day.");
    expect(t("recap:sessions.activeDays", { count: 6 })).toBe("Something logged on 6\u00a0days.");
  });
  it("leaves no slot and day unit apart in the recap language file", () => {
    const file = readFileSync(new URL("../languages/en-GB/recap.json", import.meta.url), "utf8");
    expect(file).not.toMatch(/\}\} days?\b/);
    expect(JSON.parse(file).cores.perfect_other).toBe("All 4 closed on {{count}}\u00a0days.");
  });
});

const set = (weightKg, reps, done = true, setType = "working") => ({ weightKg, reps, done, setType, rpe: 7 });
const lift = (date, sets, exerciseId = "bench-press", name = "Barbell bench press") => ({ id: `w-${date}-${exerciseId}`, date, week: 1, programmeId: "p", dayId: "d", title: "Upper A", durationMin: 45, volumeKg: 99999, prs: [], exercises: [{ exerciseId, name, isLower: false, sets }] });
const cardio = (date, distanceKm, source) => ({ id: `c-${date}-${source}`, date, week: 1, programmeId: "", dayId: "", title: "Run", durationMin: 30, volumeKg: 0, prs: [], exercises: [], cardio: { trackingType: "cardio", distanceKm, durationSec: 1800, avgPaceSecKm: 360, avgHr: 0, maxHr: 0, heartRateZones: [], steps: 0, calories: 300, splits: [], route: [], source } });
const xp = (event_on, amount = 10, type = "meal_logged") => ({ event_on, xp: amount, type });
const cores = (day, e, p, h, r) => ({ day, energy_pct: e, performance_pct: p, hydration_pct: h, recovery_pct: r });
const food = (date, time, name) => ({ id: `${date}-${time}-${name}`, date, time, meal: "breakfast", kind: "food", name, servingLabel: "1 bowl", qty: 1, nutrients: emptyNutrients(), source: "manual", pts: 0 });
const ADULT = { firstName: "Jake Smith", age: 30 };
const TEEN = { firstName: "Sam", age: 16 };
const KID = { firstName: "Alex", age: 15 };
const MON = { weekStart: "monday" };
const SUN = { weekStart: "sunday" };

// Week of Monday 14 to Sunday 20 December 2026.
const WEEK = { from: "2026-12-14", to: "2026-12-20" };
const fullWeek = {
  ...WEEK,
  workouts: [lift("2026-12-14", [set(60, 8), set(80, 5), set(100, 1, false), set(40, 10, true, "warmup")]), lift("2026-12-16", [set(100, 5)], "back-squat", "Back squat"), cardio("2026-12-17", 5, "GPS"), cardio("2026-12-19", 10, "Strava"), lift("2026-12-21", [set(200, 1)])],
  earlier: [lift("2026-12-07", [set(75, 5)]), lift("2026-12-09", [set(110, 5)], "back-squat", "Back squat")],
  xp: [xp("2026-12-14"), xp("2026-12-15", 20, "core_closed"), xp("2026-12-16"), xp("2026-12-17", 5), xp("2026-12-22", 999)],
  cores: [cores("2026-12-14", 100, 100, 100, 100), cores("2026-12-15", 100, 40, 100, 20), cores("2026-12-16", 10, 100, 0, 0), cores("2026-12-25", 100, 100, 100, 100)],
};

describe("weekly recap numbers", () => {
  it("counts only the week, with Strava kept out of anything shared", () => {
    const s = periodStats(fullWeek);
    expect(s.sessions).toBe(4);
    expect(s.shared.sessions).toBe(3);
    expect(s.distanceKm).toBe(15);
    expect(s.shared.distanceKm).toBe(5);
    expect(s.xp).toBe(45);
    expect(s.activeDays).toBe(5);
    expect(s.longestRun).toBe(4);
    // 4 + 2 + 1 from the saved rings; the core_closed event on the 15th does not add to its saved 2.
    expect(s.coresClosed).toBe(7);
    expect(s.perfectDays).toBe(1);
    expect(s.closedDays).toEqual({ energy: 2, performance: 2, hydration: 2, recovery: 1 });
  });

  it("finds the strongest set and whether it beats the best before the week", () => {
    const s = periodStats(fullWeek);
    // Squat 100 × 5 beats bench 80 × 5, but not the squat's 110 × 5 the week before. Warm-ups and undone sets never count.
    expect(s.bestLift).toMatchObject({ name: "Back squat", weightKg: 100, reps: 5, isBest: false, gainKg: -10 });
    expect(s.mostImproved).toMatchObject({ name: "Barbell bench press", gainKg: 5 });
  });

  it("reads XP core_closed events when a day has no saved rings", () => {
    const s = periodStats({ ...WEEK, workouts: [], earlier: [], cores: [], xp: [xp("2026-12-15", 20, "core_closed"), xp("2026-12-15", 20, "core_closed")] });
    expect(s.coresClosed).toBe(2);
    expect(s.hasCores).toBe(true);
  });
});

describe("which week the recap tells", () => {
  it("is last week under a Monday start", () => {
    expect(recapWeek("2026-12-21", MON)).toEqual({ from: "2026-12-14", to: "2026-12-20" });
    expect(recapWeek("2026-12-24", MON)).toEqual({ from: "2026-12-14", to: "2026-12-20" });
  });
  it("is Sunday to Saturday under a Sunday start", () => {
    expect(recapWeek("2026-12-20", SUN)).toEqual({ from: "2026-12-13", to: "2026-12-19" });
    expect(recapWeek("2026-12-26", SUN)).toEqual({ from: "2026-12-13", to: "2026-12-19" });
  });
  it("counts the boundary Sunday once after a switch mid-week", () => {
    // Switched to a Sunday start on Wednesday 16 December: the Sunday 20th belongs to this week, not last week.
    const switched = { weekStart: "sunday", weekStartSince: "2026-12-16" };
    const r = recapWeek("2026-12-21", switched);
    expect(r.to).toBe("2026-12-19");
    expect(r.from).toBe("2026-12-14");
  });
  it("goes by the UK date", () => {
    // 23:30 UTC on Sunday 20 December is still Sunday in London; 00:30 BST on 1 June is already Monday 1 June.
    expect(recapToday(Date.UTC(2026, 11, 20, 23, 30))).toBe("2026-12-20");
    expect(recapToday(Date.UTC(2026, 4, 31, 23, 30))).toBe("2026-06-01");
  });
  it("is offered on the first day of the member's week", () => {
    expect(isRecapDay("2026-12-21", MON)).toBe(true);
    expect(isRecapDay("2026-12-20", MON)).toBe(false);
    expect(isRecapDay("2026-12-20", SUN)).toBe(true);
  });
  it("labels the week across a year", () => {
    expect(weekLabel("2026-12-14", "2026-12-20")).toBe("14 Dec to 20 Dec 2026");
    expect(weekLabel("2026-12-28", "2027-01-03")).toBe("28 Dec 2026 to 3 Jan 2027");
  });
});

describe("weekly recap cards", () => {
  it("tells a full week in 5 cards and a tip", () => {
    const story = weeklyRecap({ ...fullWeek, who: ADULT, streakDays: 12, plannedDays: 4 });
    expect(story.level).toBe("full");
    expect(story.cards.map((c) => c.id)).toEqual(["cores", "sessions", "lift", "streak", "xp", "tip"]);
    const sessions = story.cards.find((c) => c.id === "sessions");
    expect(sessions.value).toBe("4");
    // The picture leaves the Strava run out.
    expect(sessions.share.value).toBe("3");
    expect(sessions.share.firstName).toBe("Jake");
    expect(story.cards.find((c) => c.id === "tip").share).toBeNull();
    expect(story.cards.find((c) => c.id === "lift").value).toBe("100 kg × 5");
  });

  it("reads each card as one sentence", () => {
    for (const c of weeklyRecap({ ...fullWeek, who: ADULT, streakDays: 12 }).cards) {
      expect(c.sentence).toContain(c.value);
      expect(c.sentence.split(/\.\s/).length).toBeLessThanOrEqual(3);
    }
  });

  it("is one honest card and a tip when nothing was logged", () => {
    const story = weeklyRecap({ ...WEEK, workouts: [], earlier: [], xp: [], cores: [], who: ADULT, streakDays: 0 });
    expect(story.level).toBe("empty");
    expect(story.cards.map((c) => c.id)).toEqual(["empty", "tip"]);
    expect(story.cards.every((c) => c.share === null)).toBe(true);
  });

  it("is a short set for a one-day week, with no made-up cards", () => {
    const story = weeklyRecap({ ...WEEK, workouts: [], earlier: [], xp: [xp("2026-12-15")], cores: [], who: ADULT, streakDays: 1 });
    expect(story.level).toBe("sparse");
    expect(story.cards.map((c) => c.id)).toEqual(["streak", "xp", "tip"]);
    expect(story.cards.at(-1).value).toBe("Log as you go");
  });

  it("shows under 18s a lift only as their own progress", () => {
    const teen = weeklyRecap({ ...fullWeek, who: TEEN, streakDays: 3 }).cards.find((c) => c.id === "lift");
    expect(teen.value).toBe("+5 kg");
    expect(teen.title).toBe("Barbell bench press");
    expect(teen.sentence).not.toContain("100 kg");
    // No progress yet: the sets done, never a max.
    const none = weeklyRecap({ ...fullWeek, earlier: [], who: TEEN, streakDays: 3 }).cards.find((c) => c.id === "lift");
    expect(none.eyebrow).toBe("Sets done");
    expect(none.value).toBe("3");
  });

  it("puts no name on an under 16's picture", () => {
    for (const c of weeklyRecap({ ...fullWeek, who: KID, streakDays: 3 }).cards) if (c.share) expect(c.share.firstName).toBeNull();
  });

  it("shows lifts in pounds for a member who uses them", () => {
    const c = weeklyRecap({ ...fullWeek, who: { ...ADULT, units: { weight: "lb", distance: "mi", height: "cm", liquid: "ml", energy: "kcal", weekStart: "monday" } }, streakDays: 3 }).cards.find((x) => x.id === "lift");
    expect(c.value).toBe("220.5 lb × 5");
  });
});

describe("weekly tip", () => {
  const base = periodStats(fullWeek);
  it("picks the first rule that holds", () => {
    expect(weeklyTip({ ...base, activeDays: 0 }, null)).toBe("start");
    expect(weeklyTip({ ...base, activeDays: 1 }, null)).toBe("logMore");
    expect(weeklyTip({ ...base, activeDays: 7, sessions: 6 }, null)).toBe("rest");
    expect(weeklyTip(base, 4)).toBe("hydration");
    expect(weeklyTip({ ...base, closedDays: { energy: 5, performance: 5, hydration: 5, recovery: 1 } }, 4)).toBe("recovery");
    expect(weeklyTip({ ...base, closedDays: { energy: 5, performance: 5, hydration: 5, recovery: 5 } }, 5)).toBe("plan");
    expect(weeklyTip({ ...base, closedDays: { energy: 1, performance: 5, hydration: 5, recovery: 5 } }, 3)).toBe("energy");
    expect(weeklyTip({ ...base, closedDays: { energy: 5, performance: 5, hydration: 5, recovery: 5 } }, 3)).toBe("steady");
  });
});

describe("Wrapped", () => {
  it("is last month, across the year", () => {
    expect(previousMonth("2026-12-01")).toBe("2026-11");
    expect(previousMonth("2027-01-01")).toBe("2026-12");
    expect(monthRange("2026-11")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(monthRange("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(() => monthRange("2026-13")).toThrow();
    expect(isWrappedDay("2026-12-01")).toBe(true);
    expect(isWrappedDay("2026-12-02")).toBe(false);
  });

  // November 2026: an early start most days, a session every few days, and porridge most often.
  const days = Array.from({ length: 20 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
  const november = {
    month: "2026-11",
    workouts: [...days.filter((_, i) => i % 3 === 0).map((d) => lift(d, [set(70, 8), set(80, 5)])), cardio("2026-11-02", 8, "Strava"), lift("2026-12-01", [set(300, 1)])],
    earlier: [lift("2026-10-20", [set(75, 5)])],
    xp: days.map((d) => xp(d)),
    cores: days.map((d) => cores(d, 100, 50, 100, 50)),
    foods: [...days.map((d) => food(d, "07:10", "Porridge oats")), food("2026-11-03", "12:00", "Chicken wrap"), food("2026-10-31", "07:00", "Cake")],
  };

  it("works out the month from real rows", () => {
    const s = wrappedStats(november);
    expect(s.sessions).toBe(8);
    expect(s.shared.sessions).toBe(7);
    expect(s.longestRun).toBe(20);
    expect(s.coresClosed).toBe(40);
    expect(s.topFood).toBe("Porridge oats");
    expect(s.topMuscle).toBe("chest");
    expect(s.habit).toBe("earlyRiser");
    expect(s.bestLift).toMatchObject({ weightKg: 80, reps: 5, isBest: true });
  });

  it("never shares the top food, and leaves Strava out of the shared total", () => {
    const story = wrappedStory(wrappedStats(november), ADULT);
    expect(story.level).toBe("full");
    expect(story.cards.map((c) => c.id)).toEqual(["sessions", "moved", "muscle", "lift", "streak", "cores", "food", "habit"]);
    expect(story.cards.find((c) => c.id === "food").share).toBeNull();
    const moved = story.cards.find((c) => c.id === "moved");
    expect(moved.value).toBe("6,720 kg");
    expect(moved.detail).toBe("That’s about the weight of an African elephant.");
    expect(moved.art).toBe("adult-elephant");
    expect(story.cards.find((c) => c.id === "habit").value).toBe("The Early Riser");
  });

  it("says “in a row” once on the streak card, not in every line", () => {
    const streak = wrappedStory(wrappedStats(november), ADULT).cards.find((c) => c.id === "streak");
    expect(streak.detail).toBe("With something logged each day.");
    const said = [streak.eyebrow, streak.title, streak.detail].join(" ").match(/in a row/gi) ?? [];
    expect(said.length).toBeLessThanOrEqual(2);
  });

  it("shares no total at all when only Strava was moved", () => {
    const story = wrappedStory(wrappedStats({ month: "2026-11", workouts: [cardio("2026-11-02", 8, "Strava")], earlier: [], xp: [xp("2026-11-02")], cores: [], foods: [] }), ADULT);
    expect(story.cards.find((c) => c.id === "moved").share).toBeNull();
    expect(story.cards.find((c) => c.id === "sessions").share).toBeNull();
    expect(story.level).toBe("sparse");
  });

  it("gives a habit label only after enough days to be true", () => {
    const few = wrappedStats({ ...november, xp: november.xp.slice(0, HABIT_MIN_DAYS - 1), workouts: [], cores: [] });
    expect(few.habit).toBeNull();
    // Hydration Hero counts the core_closed XP events (never Strava), not the saved rings.
    const water = wrappedStats({ ...november, foods: [], xp: [...november.xp, ...days.map((d) => ({ event_on: d, xp: 10, type: "core_closed", event_key: `core-hydration-${d}` }))] });
    expect(water.habit).toBe("hydrationHero");
    const steady = wrappedStats({ ...november, foods: [], cores: [] });
    expect(steady.habit).toBe("consistent");
  });

  it("is one honest card for an empty month", () => {
    const story = wrappedStory(wrappedStats({ month: "2026-11", workouts: [], earlier: [], xp: [], cores: [], foods: [] }), ADULT);
    expect(story.level).toBe("empty");
    expect(story.cards).toHaveLength(1);
    expect(story.cards[0].share).toBeNull();
  });

  it("compares a big total to the heaviest object it covers", () => {
    expect(liftComparison(450).what).toBe("a grand piano");
    expect(liftComparison(25000).what).toBe("2 double-decker buses");
    expect(liftComparison(50).what).toContain("motorbike");
  });

  it("never mentions calories, weight or bodies on a picture", () => {
    const pictures = wrappedStory(wrappedStats(november), ADULT).cards.flatMap((c) => (c.share ? [JSON.stringify(c.share)] : []));
    for (const p of pictures) expect(p).not.toMatch(/kcal|calorie|protein|carb|fat\b|body|bmi|waist|ideal|porridge/i);
  });
});

// Strava imports as they really are: importedEntry gives one exercise (run minutes) with one finished working set, and
// a cardio session with source "Strava". The workouts row also carries imported_from, in any case.
const strava = (date, i = 0, importedFrom = "Strava") => ({
  ...importedEntry({ source: "Strava", externalId: `s-${date}-${i}`, kind: "run", startedAt: Date.parse(`${date}T07:00:00Z`), durationSec: 1800, distanceKm: 6, avgHr: 0, maxHr: 0, calories: 300, steps: 0, elevationGainM: null, title: null }, { id: `strava-${date}-${i}`, date, week: 1 }),
  importedFrom,
});
const pictures = (story) => story.cards.flatMap((c) => (c.share ? [c.share] : []));

describe("Strava never reaches a picture", () => {
  const nov = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"];

  it("is shaped as a real import", () => {
    const w = strava("2026-11-02");
    expect(w.exercises).toHaveLength(1);
    expect(w.exercises[0].sets).toHaveLength(1);
    expect(w.exercises[0].sets[0].done).toBe(true);
    expect(w.cardio.source).toBe("Strava");
  });

  it("keeps Strava out of an under 18's weekly pictures", () => {
    const story = weeklyRecap({ ...WEEK, workouts: ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"].map((d) => strava(d)), earlier: [], xp: [], cores: [], who: TEEN, streakDays: 0 });
    // On the member's own screen the sets show; none of it goes on a picture.
    expect(story.cards.find((c) => c.id === "lift").value).toBe("5");
    expect(pictures(story)).toEqual([]);
  });

  it("keeps Strava days out of an adult's weekly pictures", () => {
    const story = weeklyRecap({ ...WEEK, workouts: [...["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"].map((d) => strava(d)), cardio("2026-12-20", 5, "GPS")], earlier: [], xp: [xp("2026-12-20")], cores: [], who: ADULT, streakDays: 2 });
    const sessions = story.cards.find((c) => c.id === "sessions");
    expect(sessions.value).toBe("6");
    expect(sessions.detail).toBe("Something logged on 6\u00a0days.");
    expect(sessions.share).toMatchObject({ value: "1", title: "session finished", detail: "Something logged on 1\u00a0day." });
    expect(sessions.stravaLeftOut).toBe(true);
    expect(story.cards.find((c) => c.id === "streak").share.detail).toBe("1\u00a0day logged that week.");
  });

  it("gives the same weekly pictures with or without Strava", () => {
    const base = { ...fullWeek, workouts: fullWeek.workouts.filter((w) => !w.cardio || w.cardio.source !== "Strava") };
    const without = pictures(weeklyRecap({ ...base, who: ADULT, streakDays: 12, plannedDays: 4 }));
    const withStrava = pictures(weeklyRecap({ ...base, workouts: [...base.workouts, ...["2026-12-15", "2026-12-18", "2026-12-20"].map((d) => strava(d)), strava("2026-12-19", 1, "STRAVA")], who: ADULT, streakDays: 12, plannedDays: 4 }));
    expect(withStrava).toEqual(without);
    const teen = (workouts) => pictures(weeklyRecap({ ...base, workouts, who: TEEN, streakDays: 12 }));
    expect(teen([...base.workouts, strava("2026-12-18")])).toEqual(teen(base.workouts));
  });

  it("matches imported_from whatever its case", () => {
    // A workout marked Strava only on the workouts row, its cardio source missing.
    const odd = { ...strava("2026-12-15", 0, " strava "), cardio: undefined };
    const s = periodStats({ ...WEEK, workouts: [odd], earlier: [], xp: [], cores: [] });
    expect(s.sessions).toBe(1);
    expect(s.shared.sessions).toBe(0);
    expect(s.shared.workingSets).toBe(0);
  });

  it("keeps Strava out of every Wrapped picture: muscle, days in a row and habit", () => {
    const only = wrappedStory(wrappedStats({ month: "2026-11", workouts: nov.map((d) => strava(d)), earlier: [], xp: [], cores: [], foods: [] }), ADULT);
    expect(only.cards.map((c) => c.id)).toContain("muscle");
    expect(only.cards.map((c) => c.id)).toContain("streak");
    expect(pictures(only)).toEqual([]);

    const days = Array.from({ length: 20 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
    const month = { month: "2026-11", workouts: days.filter((_, i) => i % 3 === 0).map((d) => lift(d, [set(70, 8)])), earlier: [], xp: days.slice(0, 5).map((d) => xp(d)), cores: [], foods: [] };
    const without = pictures(wrappedStory(wrappedStats(month), ADULT));
    const withStrava = wrappedStory(wrappedStats({ ...month, workouts: [...month.workouts, ...days.map((d) => strava(d))] }), ADULT);
    expect(pictures(withStrava)).toEqual(without);
    // Strava days never make a habit, on screen or on a picture.
    expect(withStrava.cards.find((c) => c.id === "habit")).toBeUndefined();
  });

  it("shares 4 Cores only from XP events, never a Performance ring Strava may have closed", () => {
    const s = periodStats({ ...WEEK, workouts: [strava("2026-12-15")], earlier: [], xp: [], cores: [cores("2026-12-15", 0, 100, 0, 0)] });
    expect(s.coresClosed).toBe(1);
    expect(s.shared.coresClosed).toBe(0);
    const named = periodStats({ ...WEEK, workouts: [], earlier: [], cores: [], xp: [{ event_on: "2026-12-15", xp: 20, type: "core_closed", event_key: "core-hydration-2026-12-15" }] });
    expect(named.shared.closedDays.hydration).toBe(1);
  });
});

describe("Early Riser stays on the phone", () => {
  it("never shares a habit worked out from food log times", () => {
    const days = Array.from({ length: 20 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
    const story = wrappedStory(wrappedStats({ month: "2026-11", workouts: [], earlier: [], xp: days.map((d) => xp(d)), cores: [], foods: days.map((d) => food(d, "06:45", "Porridge oats")) }), ADULT);
    const habit = story.cards.find((c) => c.id === "habit");
    expect(habit.value).toBe("The Early Riser");
    expect(habit.share).toBeNull();
  });
});

describe("no card for a 0", () => {
  it("leaves out the streak and 4 Cores cards when there is nothing to count", () => {
    const story = weeklyRecap({ ...WEEK, workouts: [lift("2026-12-15", [set(60, 8)])], earlier: [], xp: [xp("2026-12-15")], cores: [cores("2026-12-15", 10, 20, 30, 40)], who: ADULT, streakDays: 0 });
    const ids = story.cards.map((c) => c.id);
    expect(ids).not.toContain("streak");
    expect(ids).not.toContain("cores");
    const month = wrappedStory(wrappedStats({ month: "2026-11", workouts: [lift("2026-11-15", [set(60, 8)])], earlier: [], xp: [], cores: [cores("2026-11-15", 0, 0, 0, 0)], foods: [] }), ADULT);
    expect(month.cards.map((c) => c.id)).not.toContain("cores");
  });

  it("tells the streak as today's", () => {
    const streak = weeklyRecap({ ...fullWeek, who: ADULT, streakDays: 12 }).cards.find((c) => c.id === "streak");
    expect(streak.eyebrow).toBe("Current streak");
    expect(streak.detail).toBe("5\u00a0days logged that week.");
  });

  it("counts the days a core closed in its tip", () => {
    const tip = weeklyRecap({ ...fullWeek, who: ADULT, streakDays: 12, plannedDays: 4 }).cards.at(-1);
    expect(tip.title).toBe("Hydration closed on 2\u00a0days");
  });
});

describe("a Strava import never decides whether a picture exists", () => {
  it("gives the same habit pictures with or without 3 Strava runs (review case)", () => {
    // 12 lift days in November, breakfast at 07:00 on 8 of them, nothing else.
    const liftDays = Array.from({ length: 12 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
    const month = { month: "2026-11", workouts: liftDays.map((d) => lift(d, [set(60, 8)])), earlier: [], xp: [], cores: [], foods: liftDays.slice(0, 8).map((d) => food(d, "07:00", "Toast")) };
    const without = wrappedStory(wrappedStats(month), ADULT);
    const withStrava = wrappedStory(wrappedStats({ ...month, workouts: [...month.workouts, strava("2026-11-20"), strava("2026-11-21"), strava("2026-11-22")] }), ADULT);
    expect(without.cards.find((c) => c.id === "habit").value).toBe("The Early Riser");
    expect(pictures(withStrava)).toEqual(pictures(without));
    expect(withStrava.cards.find((c) => c.id === "habit").share).toBeNull();
  });

  it("gives no streak picture for a week with only a Strava import (review case)", () => {
    const story = weeklyRecap({ ...WEEK, workouts: [strava("2026-12-15")], earlier: [], xp: [], cores: [], who: ADULT, streakDays: 3 });
    expect(pictures(story)).toEqual([]);
    // On screen the day counts, so the streak card says 1 day, never 0.
    expect(story.cards.find((c) => c.id === "streak").detail).toBe("1\u00a0day logged that week.");
    const ringOnly = weeklyRecap({ ...WEEK, workouts: [], earlier: [], xp: [], cores: [cores("2026-12-15", 0, 100, 0, 0)], who: ADULT, streakDays: 3 });
    expect(pictures(ringOnly)).toEqual([]);
    expect(ringOnly.cards.some((c) => c.detail.startsWith("0 "))).toBe(false);
  });

  // A seeded mix of rows, with Strava imports in every shape: imported_from in any case, no cardio row, or the cardio
  // source only. Deleting the Strava workouts must leave every picture, and the set of cards that have one, the same.
  it("leaves every picture the same with the Strava workouts deleted", () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const shapes = [
      (d, i) => strava(d, i),
      (d, i) => strava(d, i, " STRAVA "),
      (d, i) => ({ ...strava(d, i), cardio: undefined }),
      (d, i) => ({ ...strava(d, i), importedFrom: null }),
    ];
    const period = (from, length) => Array.from({ length }, (_, i) => addDaysTest(from, i));
    for (let run = 0; run < 300; run++) {
      const month = run % 2 === 0;
      const days = month ? period("2026-11-01", 30) : period(WEEK.from, 7);
      const own = days.flatMap((d, i) => (rand() < 0.3 ? [lift(d, [set(40 + Math.floor(rand() * 80), 1 + Math.floor(rand() * 8))], pick(["bench-press", "back-squat", "deadlift"]))] : rand() < 0.15 ? [cardio(d, Math.round(rand() * 100) / 10, "GPS")] : []).map((w) => ({ ...w, id: `${w.id}-${i}` })));
      const fromStrava = days.flatMap((d, i) => (rand() < 0.4 ? [pick(shapes)(d, i)] : []));
      const xpRows = days.flatMap((d) => (rand() < 0.4 ? [xp(d)] : []));
      const coreRows = days.flatMap((d) => (rand() < 0.5 ? [cores(d, rand() < 0.5 ? 100 : 40, 100, rand() < 0.5 ? 100 : 20, 50)] : []));
      const foods = days.flatMap((d) => (rand() < 0.6 ? [food(d, rand() < 0.7 ? "07:00" : "09:30", "Toast")] : []));
      const earlier = [lift("2026-10-01", [set(70, 5)])];
      const who = pick([ADULT, TEEN, KID, { firstName: "Max", age: 17 }]);
      const stripped = (story) => story.cards.map((c) => [c.id, c.share]).filter(([, s]) => s);
      if (month) {
        const base = { month: "2026-11", earlier, xp: xpRows, cores: coreRows, foods };
        expect(stripped(wrappedStory(wrappedStats({ ...base, workouts: [...own, ...fromStrava] }), who))).toEqual(stripped(wrappedStory(wrappedStats({ ...base, workouts: own }), who)));
      } else {
        const base = { ...WEEK, earlier, xp: xpRows, cores: coreRows, who, streakDays: Math.floor(rand() * 5), plannedDays: 3 };
        expect(stripped(weeklyRecap({ ...base, workouts: [...own, ...fromStrava] }))).toEqual(stripped(weeklyRecap({ ...base, workouts: own })));
      }
    }
  });
});

describe("Strava in the workouts before the period (recap.ts, the `earlier` filter)", () => {
  // A Strava import as the stress case: a loaded lift heavier than anything the member logged, so a best before the
  // period would exist only because of Strava. Real imports carry a 0 kg set, but the picture must not depend on that.
  const heavyStrava = (date, importedFrom = "Strava") => ({ ...strava(date, 0, importedFrom), exercises: [{ exerciseId: "back-squat", name: "Back squat", isLower: true, sets: [set(300, 5)] }] });
  const shapes = [
    (d) => heavyStrava(d),
    (d) => heavyStrava(d, " STRAVA "),
    (d) => ({ ...heavyStrava(d), cardio: undefined }),
    (d) => ({ ...heavyStrava(d), importedFrom: null }),
  ];
  const week = { ...WEEK, workouts: [lift("2026-12-15", [set(120, 5)], "back-squat", "Back squat")], earlier: [lift("2026-12-01", [set(100, 5)], "back-squat", "Back squat")], xp: [xp("2026-12-15")], cores: [] };

  it("leaves every picture as if the Strava workout were not there", () => {
    for (const shape of shapes)
      for (const who of [ADULT, TEEN]) {
        const without = weeklyRecap({ ...week, who, streakDays: 2 });
        const withStrava = weeklyRecap({ ...week, earlier: [...week.earlier, shape("2026-12-08")], who, streakDays: 2 });
        expect(pictures(withStrava)).toEqual(pictures(without));
      }
  });

  it("still calls the week's lift a new personal best on the picture", () => {
    const story = weeklyRecap({ ...week, earlier: [...week.earlier, heavyStrava("2026-12-08")], who: ADULT, streakDays: 2 });
    const card = story.cards.find((c) => c.id === "lift");
    // On the member's own screen the Strava lift counts, so 120 × 5 is not a best there.
    expect(card.detail).toBe("Your strongest set of the week.");
    expect(card.share.detail).toBe("A new personal best.");
  });

  it("never makes a recap, or a picture, from Strava before the period alone", () => {
    const quiet = { ...WEEK, workouts: [], xp: [], cores: [], who: ADULT, streakDays: 0 };
    const story = weeklyRecap({ ...quiet, earlier: shapes.map((shape, i) => shape(addDaysTest("2026-12-01", i))) });
    expect(story.level).toBe("empty");
    expect(story).toEqual(weeklyRecap({ ...quiet, earlier: [] }));
    expect(pictures(story)).toEqual([]);
  });
});

describe("best lift ties", () => {
  // est1RM rounds, so different lifts can tie: the lower exercise id wins whatever the row order.
  it("picks the same best lift in any order", () => {
    const bench = lift("2026-12-15", [set(100, 1)]);
    const squat = lift("2026-12-16", [set(100, 1)], "back-squat", "Back squat");
    for (const workouts of [[bench, squat], [squat, bench]]) {
      expect(periodStats({ ...WEEK, workouts, earlier: [], xp: [], cores: [] }).bestLift).toMatchObject({ exerciseId: "back-squat", weightKg: 100, reps: 1 });
    }
  });

  it("picks the same most improved lift in any order", () => {
    const earlier = [lift("2026-12-01", [set(80, 5)]), lift("2026-12-02", [set(90, 5)], "back-squat", "Back squat")];
    const bench = lift("2026-12-15", [set(85, 5)]);
    const squat = lift("2026-12-16", [set(95, 5)], "back-squat", "Back squat");
    for (const workouts of [[bench, squat], [squat, bench]]) {
      expect(periodStats({ ...WEEK, workouts, earlier, xp: [], cores: [] }).mostImproved).toMatchObject({ exerciseId: "back-squat", gainKg: 5 });
    }
  });
});
