import { describe, expect, it, test } from "bun:test";
import { oneOnOneShare, togetherShare } from "../src/share-cards.ts";
import { summaryLines } from "../src/together.ts";
import {
  bestSetText, cardioLabel, defaultPickedStats, instagramStoriesUrl, leagueShare, muscleLine, musclesTrained, shareCards, shareFileName, shareName, toggleStat,
} from "../src/share-cards.ts";
import { DEMO_CARDIO_WORKOUT, DEMO_STRENGTH_WORKOUT } from "../src/share.ts";
import { METRIC } from "../src/units.ts";

const cores = { energy: 100, performance: 100, hydration: 60, recovery: 40 };
const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 8, done: true, ...extra });
const ex = (exerciseId, name, sets) => ({ exerciseId, name, isLower: false, sets });
const make = (over = {}, input = {}) => shareCards({ workout: { ...DEMO_STRENGTH_WORKOUT, ...over }, firstName: "Jake Smith", age: 30, cores, streakDays: 12, today: DEMO_STRENGTH_WORKOUT.date, ...input });

describe("share cards", () => {
  it("has every card for a lifting workout, in order", () => {
    expect(make().ids).toEqual(["summary", "exercises", "muscles", "perspective", "cores", "photo", "sticker"]);
  });

  it("leaves out cards with nothing to show", () => {
    expect(make({ volumeKg: 0, exercises: [] }).ids).not.toContain("perspective");
    const run = shareCards({ workout: DEMO_CARDIO_WORKOUT, firstName: "Jake", age: 30, cores, today: DEMO_CARDIO_WORKOUT.date, streakDays: 0 });
    expect(run.ids).toEqual(["route", "summary", "perspective", "cores", "photo", "sticker"]);
    expect(run.stats.map((s) => s.id)).toEqual(["duration", "distance", "pace", "prs"]);
  });

  it("shows the 4 Cores for the workout's day, and leaves the card out when none closed", () => {
    expect(make().cores).toMatchObject({ heading: "4 Cores today", line: "2 of 4 closed", values: cores });
    const past = make({ date: "2026-12-07" }, { today: "2026-12-09" });
    expect(past.cores.heading).toBe("4 Cores, 7 December");
    expect(past.coresStreakDays).toBe(0);
    for (const none of [null, { energy: 99, performance: 0, hydration: 50, recovery: 20 }]) {
      const cards = make({}, { cores: none });
      expect(cards.ids).not.toContain("cores");
      expect(cards.cores).toBeNull();
    }
  });

  it("shows the first name only, and none under 16", () => {
    expect(make().firstName).toBe("Jake");
    expect(shareName("Jake", 15)).toBeNull();
    expect(shareName("Jake", 16)).toBe("Jake");
    expect(shareName("  ", 30)).toBeNull();
    expect(JSON.stringify(make())).not.toContain("Smith");
  });

  it("never mentions bodyweight", () => {
    const cards = make({ exercises: [ex("chin-up", "Chin-up", [set(10, 8)]), ex("push-up", "Push-up", [set(0, 20)]), ex("pull-up", "Pull-up", [set(0, 9)])], prs: ["Push-up 20 reps"] });
    expect(JSON.stringify(cards).toLowerCase()).not.toContain("bodyweight");
  });

  it("counts done working sets only, and the same exercise once", () => {
    const cards = make({ exercises: [ex("bench-press", "Barbell bench press", [set(40, 8, { setType: "warmup" }), set(80, 8), set(80, 6, { done: false })]), ex("bench-press", "Barbell bench press", [set(82.5, 5)])] });
    expect(cards.exercises).toEqual([{ name: "Barbell bench press", sets: "2 sets", best: "80 kg × 8" }]);
    expect(cards.stats.find((s) => s.id === "sets").value).toBe("2");
  });

  it("writes each kind of best set plainly", () => {
    expect(bestSetText(ex("bench-press", "Barbell bench press", [set(80, 8), set(85, 3)]))).toBe("80 kg × 8");
    expect(bestSetText(ex("weighted-pull-up", "Weighted pull-up", [set(10, 6)]))).toBe("+10 kg × 6");
    expect(bestSetText(ex("push-up", "Push-up", [set(0, 12), set(0, 15)]))).toBe("15 reps");
    expect(bestSetText(ex("front-plank", "Plank", [set(0, 45), set(0, 60)]))).toBe("60 sec");
    expect(bestSetText(ex("assisted-pullup", "Assisted Pull-up", [set(30, 8), set(20, 6)]))).toBe("20 kg assist × 6");
  });

  it("maps main and helping muscles", () => {
    const m = musclesTrained(DEMO_STRENGTH_WORKOUT);
    expect(m.primary).toContain("chest");
    expect(m.secondary).not.toContain("chest");
    expect(muscleLine(["chest", "triceps"])).toBe("Chest and triceps");
    expect(muscleLine(["chest", "triceps", "biceps", "abs", "calves"])).toBe("Chest, triceps, biceps and 2 more");
  });

  it("tidies old personal bests", () => {
    expect(make({ prs: ["Back squat 112.5kg x 8"] }).prs).toEqual(["Back squat 112.5 kg × 8"]);
  });

  it("lets the member pick one to four stats", () => {
    const picked = defaultPickedStats(make());
    expect(picked).toEqual(["duration", "volume", "sets"]);
    const four = toggleStat(picked, "streak");
    expect(four).toHaveLength(4);
    expect(toggleStat(four, "prs")).toEqual(four);
    expect(toggleStat(["sets"], "sets")).toEqual(["sets"]);
  });

  it("offers Instagram only with a Meta App ID", () => {
    expect(instagramStoriesUrl("")).toBeNull();
    expect(instagramStoriesUrl("PLACEHOLDER")).toBeNull();
    expect(instagramStoriesUrl("1234567890")).toBe("instagram-stories://share?source_application=1234567890");
  });

  it("names files plainly", () => {
    expect(shareFileName("Upper A · Push Focus", "summary")).toBe("4core-upper-a-push-focus-summary.png");
    expect(shareFileName("", "photo")).toBe("4core-workout-photo.png");
  });
});

describe("the league card", () => {
  const r = { rank: 3, size: 28, tier: "Gold" };
  const jake = { firstName: "Jake Smith", age: 30 };
  it("says where the week left the member, in their words", () => {
    expect(leagueShare({ ...r, outcome: "promoted" }, jake)).toEqual({ firstName: "Jake", date: null, eyebrow: "My league", title: "Up to Platinum", body: "3rd of 28 in Gold.", tier: "Platinum" });
    expect(leagueShare({ ...r, outcome: "stayed" }, jake)).toMatchObject({ title: "Held Gold", body: "3rd of 28.", tier: "Gold" });
    expect(leagueShare({ ...r, rank: 26, outcome: "demoted" }, jake)).toMatchObject({ title: "Back to Silver", body: "Top 7 next week moves me up.", tier: "Silver" });
  });
  it("no name under 16", () => expect(leagueShare({ ...r, outcome: "stayed" }, { firstName: "Jake", age: 15 }).firstName).toBeNull());
});

describe("route card", async () => {
  const { shareCards: cards } = await import("../src/share-cards.ts");
  const { haversineM } = await import("../src/gps-run.ts");
  const { DEMO_CARDIO_WORKOUT } = await import("../src/share.ts");
  const line = (metres) => Array.from({ length: metres / 10 + 1 }, (_, i) => [51.5 + (i * 10) / 111_195.08, -0.12]);
  const run = (route) => ({ ...DEMO_CARDIO_WORKOUT, cardio: { ...DEMO_CARDIO_WORKOUT.cardio, route, source: "GPS", activity: "ride" } });
  const make = (w) => cards({ workout: w, firstName: "Sam", age: 30, cores: null, today: w.date, streakDays: 0 });
  it("shares the route without its first and last 200 m", () => {
    const route = line(2000);
    const c = make(run(route));
    expect(c.ids[0]).toBe("route");
    expect(c.activity).toBe("Ride");
    const at = (p) => ({ lat: p[0], lng: p[1] });
    expect(haversineM(at(route[0]), at(c.route[0]))).toBeGreaterThanOrEqual(199);
    expect(haversineM(at(route.at(-1)), at(c.route.at(-1)))).toBeGreaterThanOrEqual(199);
  });
  it("has no route card when the route is too short to hide its ends", () => {
    const c = make(run(line(300)));
    expect(c.ids).not.toContain("route");
    expect(c.route).toBeNull();
  });
});

describe("share card sign-off and dates", async () => {
  const { SHARE_SIGN_OFF, shareDate, weekEndDate } = await import("../src/share-cards.ts");
  it("signs off with Train with, the logo, and the tagline", () => {
    expect(SHARE_SIGN_OFF).toEqual({ lead: "Train with", tagline: "Fuel, train and recover." });
  });
  it("dates a card short, and a league card by the Sunday its week ended", () => {
    expect(shareDate("2026-12-01")).toBe("1 Dec 2026");
    expect(weekEndDate("2026-W49")).toBe("2026-12-06");
    expect(weekEndDate("2026-W01")).toBe("2026-01-04");
    expect(weekEndDate("2027-W01")).toBe("2027-01-10");
  });
  it("says what was done over the title", () => {
    const strength = shareCards({ workout: DEMO_STRENGTH_WORKOUT, firstName: "Jake", age: 30, cores: null, today: "2026-12-01", streakDays: 0 });
    const run = shareCards({ workout: DEMO_CARDIO_WORKOUT, firstName: "Jake", age: 30, cores: null, today: "2026-12-01", streakDays: 0 });
    expect([strength.done, strength.date, run.done]).toEqual(["Workout complete", "1 Dec 2026", "Run complete"]);
    expect(leagueShare({ weekKey: "2026-W49", rank: 3, size: 28, tier: "Gold", outcome: "stayed" }, { firstName: "Jake", age: 30 }).date).toBe("6 Dec 2026");
  });
});

describe("volume on a share card", () => {
  const sum = (w) => w.exercises.reduce((t, e) => t + e.sets.filter((s) => s.done && s.setType !== "warmup").reduce((n, s) => n + s.weightKg * s.reps, 0), 0);
  it("is the sum of weight × reps over logged working sets", () => {
    const w = {
      ...DEMO_STRENGTH_WORKOUT,
      // A stored total that disagrees with the sets must not reach the card.
      volumeKg: 99999,
      exercises: [
        { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [
          { weightKg: 40, reps: 10, rpe: 4, done: true, setType: "warmup" },
          { weightKg: 80, reps: 8, rpe: 8, done: true },
          { weightKg: 80, reps: 6, rpe: 9, done: true },
          { weightKg: 80, reps: 8, rpe: 8, done: false },
        ] },
        { exerciseId: "ohp", name: "Overhead press", isLower: false, sets: [{ weightKg: 50, reps: 8, rpe: 8, done: true }] },
      ],
    };
    const c = shareCards({ workout: w, firstName: "Jake", age: 30, cores: null, today: w.date, streakDays: 0 });
    expect(sum(w)).toBe(80 * 8 + 80 * 6 + 50 * 8);
    expect(c.stats.find((s) => s.id === "volume").value).toBe("1,520 kg");
  });
  it("matches the sets in the demo workout", () => {
    expect(DEMO_STRENGTH_WORKOUT.volumeKg).toBe(sum(DEMO_STRENGTH_WORKOUT));
  });
  const cardsOf = (exercises, units) => shareCards({ workout: { ...DEMO_STRENGTH_WORKOUT, volumeKg: 99999, exercises }, firstName: "Jake", age: 30, cores: null, today: DEMO_STRENGTH_WORKOUT.date, streakDays: 0, units });
  const volume = (c) => c.stats.find((s) => s.id === "volume")?.value ?? null;
  it("counts only the added load on a weighted bodyweight exercise", () => {
    expect(volume(cardsOf([ex("weighted-pull-up", "Weighted pull-up", [set(10, 6), set(10, 5)])]))).toBe("110 kg");
  });
  it("leaves out bodyweight and assisted exercises", () => {
    const c = cardsOf([
      ex("bench-press", "Barbell bench press", [set(80, 8)]),
      ex("push-up", "Push-up", [set(0, 20), set(0, 18)]),
      ex("chest-dip", "Chest dip", [set(0, 12)]),
      ex("assisted-pullup", "Machine assisted pull-up", [set(30, 8)]),
    ]);
    expect(volume(c)).toBe("640 kg");
  });
  it("shows the same volume in pounds", () => {
    const lb = { ...METRIC, weight: "lb" };
    const c = cardsOf([ex("bench-press", "Barbell bench press", [set(100, 10)])], lb);
    expect(volume(c)).toBe("2,205 lb");
    expect(volume(cardsOf([ex("bench-press", "Barbell bench press", [set(100, 10)])]))).toBe("1,000 kg");
  });
  it("hides volume, never 0 kg, when no set carried a weight", () => {
    for (const exercises of [
      [ex("push-up", "Push-up", [set(0, 20)]), ex("front-plank", "Front plank", [set(0, 60)])],
      [ex("assisted-pullup", "Machine assisted pull-up", [set(30, 8)])],
      [ex("bench-press", "Barbell bench press", [set(80, 8, { done: false }), set(40, 10, { setType: "warmup" })])],
    ]) {
      const c = cardsOf(exercises);
      expect(volume(c)).toBeNull();
      expect(c.stats.some((s) => /^0 (kg|lb)$/.test(s.value))).toBe(false);
      expect(c.ids).not.toContain("perspective");
    }
  });
});

describe("runs on a share card", () => {
  const run = (cardio) => shareCards({ workout: { ...DEMO_CARDIO_WORKOUT, cardio: { ...DEMO_CARDIO_WORKOUT.cardio, ...cardio } }, firstName: "Jake", age: 30, cores, today: DEMO_CARDIO_WORKOUT.date, streakDays: 0 });
  it("with no route (indoors, or GPS off) still shows its stats, and has no route card", () => {
    for (const route of [[], [[51.5, -0.16]]]) {
      const c = run({ route });
      expect(c.route).toBeNull();
      expect(c.ids).not.toContain("route");
      expect(c.ids[0]).toBe("summary");
      expect(c.stats.map((s) => s.id)).toEqual(["duration", "distance", "pace", "prs"]);
    }
  });
  it("never draws or shares a Strava route", () => {
    const c = run({ source: "Strava" });
    expect(c.route).toBeNull();
    expect(c.ids).not.toContain("route");
  });
  it("draws a route from 4Core’s own GPS and other sources, ends hidden", () => {
    for (const source of ["GPS", "Apple Health", "Health Connect"]) {
      const c = run({ source });
      expect(c.route?.length).toBeGreaterThan(1);
      expect(c.route).not.toContainEqual(DEMO_CARDIO_WORKOUT.cardio.route[0]);
    }
  });
});

describe("a session logged by time alone", () => {
  const swim = { ...DEMO_CARDIO_WORKOUT, title: "Swim", prs: [], cardio: { ...DEMO_CARDIO_WORKOUT.cardio, activity: "swim", source: "Manual", distanceKm: 0, avgPaceSecKm: 0, route: [], splits: [] } };
  const c = shareCards({ workout: swim, firstName: "Jake", age: 30, cores: null, today: swim.date, streakDays: 0 });
  it("says what it was, not a run", () => {
    expect(c.done).toBe("Swim complete");
    expect(cardioLabel("padel", true)).toBe("Padel");
    expect(cardioLabel("something-new", true)).toBe("Session");
    expect(cardioLabel(undefined, true)).toBe("Run");
    expect(cardioLabel("ride", true)).toBe("Ride");
    expect(cardioLabel(undefined, false)).toBeNull();
  });
  it("hides a distance of 0, and the pace", () => {
    expect(c.stats.map((s) => s.id)).toEqual(["duration"]);
    expect(c.ids).not.toContain("perspective");
    expect(c.ids).not.toContain("route");
  });
});

describe("the 1v1 card", () => {
  const r = { metric: "cores", outcome: "win", myScore: 18, theirScore: 14, endsOn: "2026-12-23" };
  test("the two counts, the member's first name, and nobody else's", () => {
    expect(oneOnOneShare(r, { firstName: "Jake Smith", age: 30 })).toEqual({
      firstName: "Jake", date: "23 Dec 2026", eyebrow: "My 1v1 · Cores closed", title: "1v1 won", mine: "18", theirs: "14", body: "18 cores in 7 days.", outcome: "win",
    });
  });
  test("a draw and a loss say so plainly", () => {
    expect(oneOnOneShare({ ...r, outcome: "draw", theirScore: 18 }, { firstName: "Jake", age: 30 }).title).toBe("1v1 drawn");
    expect(oneOnOneShare({ ...r, outcome: "loss", myScore: 9 }, { firstName: "Jake", age: 30 }).title).toBe("1v1 done");
  });
  test("no name under 16, and steps read as a count", () => {
    const s = oneOnOneShare({ ...r, metric: "steps", myScore: 61234, theirScore: 58010 }, { firstName: "Jake", age: 15 });
    expect([s.firstName, s.mine, s.body]).toEqual([null, "61,234", "61,234 steps in 7 days."]);
  });
});

describe("training together share card", () => {
  const row = (firstName, me, activity, sec, distanceM, source = "GPS") => ({ firstName, me, activity, sec, distanceM, source, finished: true });
  test("names only the member, with each activity, time and distance", () => {
    const s = togetherShare({ rows: [row("Sam", false, "ride", 3600, 30000), row("Jake", true, "swim-pool", 1500, 1000, "Manual")], date: "2026-12-20", unit: "km" }, { firstName: "Jake Smith", age: 30 });
    expect(s.title).toBe("Cardio together");
    expect(s.eyebrow).toBe("Trained together");
    expect(s.rows.map((r) => r.who)).toEqual(["Me", "Friend"]);
    expect(s.rows[0]).toEqual({ me: true, who: "Me", activity: "Pool swim", value: "25:00 · 1,000 m" });
    expect(JSON.stringify(s)).not.toContain("Sam");
    expect(s.body).toBe("2 of us, each with our own workout.");
  });
  test("Strava rows show nothing of the activity", () => {
    const s = togetherShare({ rows: [row("Jake", true, "run", 1800, 5000), row("Sam", false, "run", 1700, 5000, "Strava")], date: null, unit: "km" }, { firstName: "Jake", age: 30 });
    expect(s.title).toBe("Run together");
    expect(s.rows[1]).toEqual({ me: false, who: "Friend", activity: "Run", value: "Logged" });
  });
  test("up to 4 rows, then how many more", () => {
    const rows = Array.from({ length: 7 }, (_, i) => row(`P${i}`, i === 0, "strength", 1800, 0));
    const s = togetherShare({ rows, date: null, unit: "km" }, { firstName: "Jake", age: 30 });
    expect(s.rows).toHaveLength(4);
    expect(s.more).toBe(3);
    expect(s.title).toBe("Strength together");
  });
});

describe("training together share card units", () => {
  const row = (firstName, me, activity, sec, distanceM, source = "GPS") => ({ firstName, me, activity, sec, distanceM, source, finished: true });
  test("a miles user shares in miles, as the summary shows; swims and rows stay in metres", () => {
    const rows = [row("Jake", true, "run", 1910, 5200), row("Sam", false, "ride", 3000, 20000), row("Alex", false, "swim-pool", 1500, 1000, "Manual"), row("Kit", false, "row", 1260, 5000, "Manual")];
    const s = togetherShare({ rows, date: null, unit: "mi" }, { firstName: "Jake", age: 30 });
    const lines = summaryLines(rows, "mi");
    expect(s.rows.map((r) => r.value)).toEqual(["31:50 · 3.23 mi", "50:00 · 12.43 mi", "25:00 · 1,000 m", "21:00 · 5,000 m"]);
    for (const [i, r] of s.rows.entries()) expect(r.value).toContain(lines[i].distance);
    expect(togetherShare({ rows, date: null, unit: "km" }, { firstName: "Jake", age: 30 }).rows[0].value).toBe("31:50 · 5.20 km");
  });
});
