import { describe, expect, test } from "vitest";
import { replayGame, socialAwardsFromRows } from "../src/game-replay.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { GPS_KINDS, MAX_SPEED_MS, STILL_SPEED_MS } from "../src/gps-run.ts";
import { scoringRulesAt } from "../src/scoring.ts";
import {
  CODE_ALPHABET, CODE_LENGTH, codeFromMessage, codeFromScan, earnsTogether, JOIN_REFUSAL_TEXT, joinRefusal, joinRefusalFrom, makeCode, normaliseCode,
  poolDistanceM, qrText, sessionKind, sessionTitle, sharedRestLeft, spacedCode, stripLine, summaryLines, TOGETHER_ACTIVITIES, TOGETHER_MAX,
  TOGETHER_MIN_MINUTES, TOGETHER_XP, togetherActivity, togetherAwards, togetherDistance, togetherMeasure, togetherMinutes, togetherPushText,
  importChoices, indoorEntry, trainedWithLabel, trainMessage, workoutInSession,
} from "../src/together.ts";

const at = (iso) => Date.parse(iso);

describe("codes", () => {
  test("6 characters from an alphabet with nothing that reads as something else", () => {
    let n = 0;
    const code = makeCode(() => ((n += 0.37) % 1));
    expect(code).toHaveLength(CODE_LENGTH);
    expect([...code].every((ch) => CODE_ALPHABET.includes(ch))).toBe(true);
    for (const ch of "0O1I") expect(CODE_ALPHABET).not.toContain(ch);
    expect(makeCode(() => 0.999999)).toBe("999999");
  });

  test("typed codes are forgiving, wrong ones are refused", () => {
    expect(normaliseCode(" abc-234 ")).toBe("ABC234");
    expect(normaliseCode("abc 234")).toBe("ABC234");
    expect(normaliseCode("ABC23")).toBeNull();
    expect(normaliseCode("ABC230")).toBeNull();
    expect(spacedCode("ABC234")).toBe("ABC 234");
  });

  test("the QR code holds the code, and food barcodes are ignored", () => {
    expect(codeFromScan(qrText("ABC234"))).toBe("ABC234");
    expect(codeFromScan("4core-together:abc234")).toBe("ABC234");
    expect(codeFromScan("5000112637922")).toBeNull();
    expect(codeFromScan("https://example.com/ABC234")).toBeNull();
  });

  test("the Train together? quick action carries the code, and the chat finds it", () => {
    const body = trainMessage("XYZ789");
    expect(body).toBe("Train together? Join with code XYZ789.");
    expect(codeFromMessage(body)).toBe("XYZ789");
    expect(codeFromMessage("Train together?")).toBeNull();
  });
});

describe("activities", () => {
  test("strength, GPS for outdoor, time and distance or lengths indoors, and the rest of Log activity timed", () => {
    const gps = TOGETHER_ACTIVITIES.filter((a) => a.track === "gps").map((a) => a.id);
    expect(gps).toEqual(["run", "walk", "hike", "ride", "swim-open"]);
    const indoor = TOGETHER_ACTIVITIES.filter((a) => a.track === "indoor").map((a) => [a.id, a.input]);
    expect(indoor).toEqual([["swim-pool", "lengths"], ["row", "distance"], ["spin", "distance"], ["treadmill", "distance"]]);
    expect(togetherActivity("strength")?.track).toBe("sets");
    expect(togetherActivity("yoga")?.track).toBe("time");
    expect(togetherActivity("football")?.track).toBe("time");
    // No Log activity is offered twice.
    const ids = TOGETHER_ACTIVITIES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("swim");
    expect(ids).not.toContain("cycle");
  });

  test("every GPS activity has a GPS kind with speed limits", () => {
    for (const a of TOGETHER_ACTIVITIES.filter((x) => x.track === "gps")) {
      expect(GPS_KINDS.some((k) => k.id === a.gps)).toBe(true);
      expect(MAX_SPEED_MS[a.gps]).toBeGreaterThan(STILL_SPEED_MS[a.gps]);
    }
  });

  test("pool lengths make a distance", () => {
    expect(poolDistanceM(40, 25)).toBe(1000);
    expect(poolDistanceM(-2, 25)).toBe(0);
  });

  test("a session is strength, cardio or mixed", () => {
    expect(sessionKind(["strength", "strength"])).toBe("strength");
    expect(sessionKind(["run", "swim-pool"])).toBe("cardio");
    expect(sessionKind(["strength", "row"])).toBe("mixed");
    expect(sessionTitle(["ride", "ride"])).toBe("Ride together");
    expect(sessionTitle(["strength"])).toBe("Strength together");
    expect(sessionTitle(["strength", "row"])).toBe("Mixed session");
    expect(sessionTitle(["run", "ride"])).toBe("Cardio together");
  });
});

describe("each activity’s own measure", () => {
  test("pace for runs, walks and hikes", () => {
    expect(togetherMeasure("run", 5000, 1500, "km")).toEqual({ label: "Pace", value: "5:00 /km" });
    expect(togetherMeasure("walk", 1609.344, 900, "mi")).toEqual({ label: "Pace", value: "15:00 /mi" });
    expect(togetherMeasure("hike", 6000, 5400, "km")?.value).toBe("15:00 /km");
    expect(togetherMeasure("treadmill", 4000, 1440, "km")?.value).toBe("6:00 /km");
  });

  test("speed for rides and spin", () => {
    expect(togetherMeasure("ride", 30000, 3600, "km")).toEqual({ label: "Speed", value: "30.0 km/h" });
    expect(togetherMeasure("ride", 32186.88, 3600, "mi")?.value).toBe("20.0 mph");
    expect(togetherMeasure("spin", 20000, 2400, "km")?.value).toBe("30.0 km/h");
  });

  test("time per 100 m for swims, pool or open water", () => {
    expect(togetherMeasure("swim-pool", 1000, 1200, "km")).toEqual({ label: "Per 100 m", value: "2:00 /100 m" });
    expect(togetherMeasure("swim-open", 1500, 1650, "mi")?.value).toBe("1:50 /100 m");
  });

  test("split per 500 m for rowing", () => {
    expect(togetherMeasure("row", 5000, 1200, "km")).toEqual({ label: "Split", value: "2:00 /500 m" });
  });

  test("nothing without a distance, or for strength and timed activities", () => {
    expect(togetherMeasure("run", 0, 600, "km")).toBeNull();
    expect(togetherMeasure("strength", 1000, 600, "km")).toBeNull();
    expect(togetherMeasure("yoga", 1000, 600, "km")).toBeNull();
  });

  test("swims and rows stay in metres under 1 km", () => {
    expect(togetherDistance(850, "swim-pool", "km")).toBe("850 m");
    expect(togetherDistance(850, "row", "mi")).toBe("850 m");
    expect(togetherDistance(4200, "run", "km")).toBe("4.20 km");
    expect(togetherDistance(1500, "swim-open", "km")).toBe("1,500 m");
    expect(togetherDistance(5000, "row", "mi")).toBe("5,000 m");
    expect(togetherDistance(1600, "swim-pool", "mi")).toBe("1,600 m");
  });
});

describe("the live strip", () => {
  const m = (over) => ({ userId: "u", firstName: "Sam", activity: "strength", exercise: null, sets: 0, weight: null, elapsedSec: 0, distanceM: 0, left: false, finished: false, ...over });

  test("strength shows the exercise and sets, and weight only when it was shared", () => {
    expect(stripLine(m({ exercise: "Bench press", sets: 3 }), "km")).toBe("Bench press · 3 sets");
    expect(stripLine(m({ exercise: "Bench press", sets: 1, weight: "60 kg" }), "km")).toBe("Bench press · 1 set · 60 kg");
    expect(stripLine(m({}), "km")).toBe("Getting ready");
  });

  test("cardio shows time and distance", () => {
    expect(stripLine(m({ activity: "ride", elapsedSec: 1450, distanceM: 9100 }), "km")).toBe("24:10 · 9.10 km");
    expect(stripLine(m({ activity: "swim-pool", elapsedSec: 600, distanceM: 500 }), "km")).toBe("10:00 · 500 m");
    expect(stripLine(m({ activity: "yoga", elapsedSec: 1920 }), "km")).toBe("Yoga · 32:00");
    expect(stripLine(m({ activity: "run", elapsedSec: 3725, distanceM: 10000, finished: true }), "km")).toBe("Done · 1:02:05 · 10.00 km");
  });

  test("leaving early shows Left", () => {
    expect(stripLine(m({ left: true, exercise: "Squat", sets: 2 }), "km")).toBe("Left");
  });

  test("the shared rest timer counts down, then is gone", () => {
    expect(sharedRestLeft(at("2026-12-20T10:01:30Z"), at("2026-12-20T10:00:00Z"))).toBe(90);
    expect(sharedRestLeft(at("2026-12-20T10:00:00Z"), at("2026-12-20T10:00:05Z"))).toBeNull();
    expect(sharedRestLeft(null, 0)).toBeNull();
  });
});

describe("who may join", () => {
  const ok = { open: true, members: 2, alreadyIn: false, relation: "friend", blocked: false, minor: false, squadOn: true, friendsWithAll: false, minorInside: false };

  test("friends, or people in a group with the host", () => {
    expect(joinRefusal(ok)).toBeNull();
    expect(joinRefusal({ ...ok, relation: "group" })).toBeNull();
    expect(joinRefusal({ ...ok, relation: "none" })).toBe("not-friends");
  });

  test("up to 8, and not once it has ended", () => {
    expect(joinRefusal({ ...ok, members: TOGETHER_MAX - 1 })).toBeNull();
    expect(joinRefusal({ ...ok, members: TOGETHER_MAX })).toBe("full");
    expect(joinRefusal({ ...ok, open: false })).toBe("closed");
    expect(joinRefusal({ ...ok, open: false, alreadyIn: true })).toBeNull();
  });

  test("a block with anyone in it keeps them out", () => {
    expect(joinRefusal({ ...ok, blocked: true })).toBe("blocked");
  });

  test("under 18s: Squad on, and only accepted friends of everyone in it", () => {
    expect(joinRefusal({ ...ok, minor: true, squadOn: false })).toBe("squad-off");
    expect(joinRefusal({ ...ok, squadOn: false })).toBe("squad-off");
    expect(joinRefusal({ ...ok, minor: true, relation: "group" })).toBe("minor-friends");
    expect(joinRefusal({ ...ok, minor: true, friendsWithAll: false })).toBe("minor-friends");
    expect(joinRefusal({ ...ok, minor: true, friendsWithAll: true })).toBeNull();
    // An adult joining a session with an under 18 in it must be their accepted friend too.
    expect(joinRefusal({ ...ok, minorInside: true, relation: "group" })).toBe("minor-friends");
    expect(joinRefusal({ ...ok, minorInside: true, friendsWithAll: true })).toBeNull();
  });

  test("the database’s refusals have words", () => {
    expect(joinRefusalFrom("together:full")).toBe("full");
    expect(joinRefusalFrom("ERROR: together:minor-friends")).toBe("minor-friends");
    expect(joinRefusalFrom("together:no-code")).toBe("closed");
    expect(joinRefusalFrom("together:in-session")).toBe("in-session");
    for (const text of Object.values(JOIN_REFUSAL_TEXT)) expect(text).not.toMatch(/[—']/);
  });
});

describe("the bonus: 20 minutes, once a day", () => {
  const w = (over) => ({ sessionId: "s1", workoutId: "w1", date: "2026-12-20", minutes: 30, finished: true, ...over });

  test("finished and 20 minutes or more, for strength and every kind of cardio", () => {
    expect(TOGETHER_MIN_MINUTES).toBe(20);
    expect(earnsTogether(w({ minutes: 20 }))).toBe(true);
    expect(earnsTogether(w({ minutes: 19.9 }))).toBe(false);
    expect(earnsTogether(w({ finished: false }))).toBe(false);
    expect(earnsTogether(w({ strava: true }))).toBe(false);
    // Strength counts the workout's minutes; cardio counts its moving time.
    expect(togetherMinutes(45, null)).toBe(45);
    for (const [activity, sec] of [["run", 1200], ["walk", 1260], ["hike", 3600], ["ride", 1500], ["swim-open", 1230], ["swim-pool", 1200], ["row", 1320], ["spin", 2700], ["treadmill", 1800], ["yoga", 1500]]) {
      expect(togetherActivity(activity)).not.toBeNull();
      expect(earnsTogether(w({ minutes: togetherMinutes(60, sec) }))).toBe(true);
      expect(earnsTogether(w({ minutes: togetherMinutes(60, 1199) }))).toBe(false);
    }
  });

  test("a linked workout counts only if it started in the session", () => {
    const start = at("2026-12-20T10:00:00Z");
    const closes = at("2026-12-20T14:00:00Z");
    expect(workoutInSession(at("2026-12-20T10:05:00Z"), start, closes)).toBe(true);
    expect(workoutInSession(at("2026-12-20T09:40:00Z"), start, closes)).toBe(true);
    expect(workoutInSession(at("2026-12-20T09:00:00Z"), start, closes)).toBe(false);
    expect(workoutInSession(at("2026-12-20T15:00:00Z"), start, closes)).toBe(false);
  });

  test("leaving early is fine when the 20 minutes were done", () => {
    expect(earnsTogether(w({ minutes: 22 }))).toBe(true);
  });

  test("once a day per member, however many sessions", () => {
    const awards = togetherAwards([
      w({ sessionId: "s2", workoutId: "w2", minutes: 40 }),
      w({ sessionId: "s1", workoutId: "w1", minutes: 25 }),
      w({ sessionId: "s3", workoutId: "w3", minutes: 10, date: "2026-12-21" }),
      w({ sessionId: "s4", workoutId: "w4", minutes: 35, date: "2026-12-22" }),
    ]);
    expect(awards).toEqual([
      { key: "together-2026-12-20", date: "2026-12-20", sessionId: "s1", at: null },
      { key: "together-2026-12-22", date: "2026-12-22", sessionId: "s4", at: null },
    ]);
  });

  test("earned when the first qualifying workout of the day finished, so a morning session pays out straight away", () => {
    const morning = at("2026-12-20T08:15:00Z");
    const awards = togetherAwards([
      w({ sessionId: "late", workoutId: "a", minutes: 40, finishedAt: at("2026-12-20T18:00:00Z") }),
      w({ sessionId: "early", workoutId: "b", minutes: 25, finishedAt: morning }),
    ]);
    expect(awards).toEqual([{ key: "together-2026-12-20", date: "2026-12-20", sessionId: "early", at: morning }]);
  });

  test("a mixed session pays each member on their own workout", () => {
    const lifter = togetherAwards([w({ workoutId: "lift", minutes: 50 })]);
    const rower = togetherAwards([w({ workoutId: "row", minutes: togetherMinutes(5, 1500) })]);
    const short = togetherAwards([w({ workoutId: "row2", minutes: togetherMinutes(30, 900) })]);
    expect(lifter).toHaveLength(1);
    expect(rower).toHaveLength(1);
    expect(short).toHaveLength(0);
  });

  test("in the replay: 20 XP, never in the league, kept once earned", () => {
    expect(TOGETHER_XP).toBe(20);
    const base = { profile: JAKE_PROFILE, age: 32, foods: [], water: [], workouts: [], nowMs: at("2026-12-28T12:00:00Z") };
    const awards = socialAwardsFromRows({ togetherWorkouts: [w({ date: "2026-12-20" }), w({ workoutId: "w9", date: "2026-12-20", sessionId: "s9" })] });
    expect(awards.map((a) => [a.id, a.type, a.date])).toEqual([["together-2026-12-20", "train_together", "2026-12-20"]]);
    const snap = replayGame({ ...base, awards });
    expect(snap.xp).toBe(20);
    expect(snap.weeklyXp).toBe(0);
    expect(replayGame({ ...base, settled: snap.ledger, heldBadges: snap.badges }).xp).toBe(20);
  });

  test("version 6 pays it once a day, the versions before list 2 a day", () => {
    expect(scoringRulesAt(at("2026-12-18T00:00:00Z")).version).toBe(6);
    expect(scoringRulesAt(at("2026-12-18T00:00:00Z")).xp.train_together).toMatchObject({ xp: 20, limit: 1, scope: "day" });
    expect(scoringRulesAt(at("2026-12-17T12:00:00Z")).xp.train_together.limit).toBe(2);
  });
});

describe("after the session", () => {
  test("Trained with Sam and 2 others", () => {
    expect(trainedWithLabel(["Sam"], 3)).toBe("Trained with Sam and 2 others");
    expect(trainedWithLabel(["Sam"], 2)).toBe("Trained with Sam and 1 other");
    expect(trainedWithLabel(["Sam", "Alex"], 2)).toBe("Trained with Sam and Alex");
    expect(trainedWithLabel(["Sam"], 1)).toBe("Trained with Sam");
    // People the reader does not know are counted, never named.
    expect(trainedWithLabel([], 3)).toBe("Trained with 3 others");
    expect(trainedWithLabel([], 1)).toBe("Trained with 1 other");
    expect(trainedWithLabel([], 0)).toBeNull();
  });

  test("the combined card: time, distance and each activity’s measure, me first", () => {
    const lines = summaryLines([
      { firstName: "Sam", me: false, activity: "ride", sec: 3600, distanceM: 30000, source: "GPS", finished: true },
      { firstName: "Jake", me: true, activity: "swim-pool", sec: 1200, distanceM: 1000, source: "Manual", finished: true },
      { firstName: "Alex", me: false, activity: "row", sec: 1200, distanceM: 5000, source: "Manual", finished: true },
    ], "km");
    expect(lines.map((l) => [l.name, l.activity, l.time, l.distance, l.measure?.value ?? null])).toEqual([
      ["You", "Pool swim", "20:00", "1,000 m", "2:00 /100 m"],
      ["Sam", "Ride", "1:00:00", "30.00 km", "30.0 km/h"],
      ["Alex", "Indoor row", "20:00", "5,000 m", "2:00 /500 m"],
    ]);
  });

  test("Strava data is never shown, friends aren't told someone used Strava, and someone who logged nothing says so", () => {
    const [mine, strava, none] = summaryLines([
      { firstName: "Jake", me: true, activity: "ride", sec: 3600, distanceM: 30000, source: "Strava", finished: true },
      { firstName: "Sam", me: false, activity: "run", sec: 1800, distanceM: 6000, source: "Strava", finished: true },
      { firstName: "Alex", me: false, activity: "run", sec: 0, distanceM: 0, source: null, finished: false },
    ], "km");
    expect(mine).toEqual({ name: "You", activity: "Ride", time: null, distance: null, measure: null, note: "Tracked on Strava" });
    expect(strava).toEqual({ name: "Sam", activity: "Run", time: null, distance: null, measure: null, note: "Logged" });
    // As the server sends it to others: source "Logged", and the live strip's last numbers are not shown either.
    const [fromServer] = summaryLines([{ firstName: "Sam", me: false, activity: "run", sec: 1750, distanceM: 5900, source: "Logged", finished: true }], "km");
    expect(fromServer).toEqual({ name: "Sam", activity: "Run", time: null, distance: null, measure: null, note: "Logged" });
    expect(none.note).toBe("Didn’t log");
  });

  test("pushes: invite and joined", () => {
    expect(togetherPushText("together_invite", "Sam", "ABC234")).toEqual({ title: "Train together?", body: "Sam started a session. Code ABC234. Tap to join." });
    expect(togetherPushText("together_joined", "Alex")).toEqual({ title: "Training together", body: "Alex joined your session." });
  });
});

describe("indoor and timed activities", () => {
  const now = at("2026-12-20T11:00:00Z");
  test("a pool swim keeps its exact time and the distance from lengths", () => {
    const e = indoorEntry({ id: "w1", activity: "swim-pool", sec: 1234, distanceM: poolDistanceM(40, 25), kcal: 300, date: "2026-12-20", week: 1, now });
    expect(e.title).toBe("Pool swim");
    expect(e.cardio).toMatchObject({ durationSec: 1234, distanceKm: 1, trackingType: "cardio", activity: "swim", source: "Manual" });
    expect(e.startedAt).toBe(now - 1234_000);
    expect(togetherMinutes(e.durationMin, e.cardio.durationSec)).toBeCloseTo(20.57, 1);
  });
  test("a treadmill run keeps its distance, a timed activity has none", () => {
    expect(indoorEntry({ id: "w2", activity: "treadmill", sec: 1800, distanceM: 5000, kcal: 0, date: "2026-12-20", week: 1, now }).cardio.distanceKm).toBe(5);
    const yoga = indoorEntry({ id: "w3", activity: "yoga", sec: 1500, distanceM: 999, kcal: 0, date: "2026-12-20", week: 1, now });
    expect(yoga.cardio).toMatchObject({ distanceKm: 0, trackingType: "time", activity: "yoga" });
    expect(yoga.title).toBe("Yoga");
  });
});

describe("add from watch or app", () => {
  const start = at("2026-12-20T10:00:00Z");
  const w = (id, source, minutesAfter, linked = false) => ({ id, title: "Run", source, startedAt: start + minutesAfter * 60_000, durationMin: 30, cardioSec: 1800, distanceM: 5000, linked });
  test("connected apps only, never Strava, inside the session's time, not already added, newest first", () => {
    const rows = [w("watch", "Health Connect", 5), w("strava", "Strava", 10), w("early", "Google Health", -45), w("ok-early", "Google Health", -20), w("done", "Health Connect", 15, true), w("late", "Health Connect", 300)];
    expect(importChoices(rows, start, start + 4 * 3_600_000).map((r) => r.id)).toEqual(["watch", "ok-early"]);
  });
});

describe("the bonus in the replay", () => {
  test("a morning session's bonus is earned at its finish, not at noon, so a sync at 9 counts it", () => {
    const finishedAt = Date.parse("2026-12-20T08:15:00Z");
    const [award] = socialAwardsFromRows({ togetherWorkouts: [{ sessionId: "s", workoutId: "w", date: "2026-12-20", minutes: 30, finished: true, finishedAt }] });
    expect(award).toMatchObject({ id: "together-2026-12-20", type: "train_together", at: finishedAt });
    expect(award.at).toBeLessThan(Date.parse("2026-12-20T09:00:00Z"));
  });
  test("a row with no finish time counts from the start of the member's UK day, never noon UTC", () => {
    const [winter] = socialAwardsFromRows({ togetherWorkouts: [{ sessionId: "s", workoutId: "w", date: "2026-12-20", minutes: 30, finished: true }] });
    expect(winter).toMatchObject({ date: "2026-12-20", at: Date.parse("2026-12-20T00:00:00Z") });
    const [summer] = socialAwardsFromRows({ togetherWorkouts: [{ sessionId: "s", workoutId: "w", date: "2026-07-01", minutes: 30, finished: true }] });
    expect(summer.at).toBe(Date.parse("2026-06-30T23:00:00Z"));
  });
  test("a session just after UK midnight in summer pays out on that UK day", () => {
    const finishedAt = Date.parse("2026-07-01T23:40:00Z"); // 00:40 on 2 July in the UK
    const [award] = socialAwardsFromRows({ togetherWorkouts: [{ sessionId: "s", workoutId: "w", date: "2026-07-02", minutes: 30, finished: true, finishedAt }] });
    expect(award).toMatchObject({ id: "together-2026-07-02", date: "2026-07-02", at: finishedAt });
  });
});
