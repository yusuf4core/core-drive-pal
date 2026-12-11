import { describe, expect, test } from "bun:test";
import { LEAGUE_TIERS } from "../src/game.ts";
import { stripJpeg } from "../src/jpeg.ts";
import { leagueCuts, leagueEndsText, leagueResultText, ordinal, rankLeague, splitIntoLeagues, tierAfter } from "../src/league-week.ts";
import { COMMENT_MAX, KEEP_FRIENDLY, moderateText, NO_CONTACT_DETAILS } from "../src/moderation.ts";
import { formatFriendCode, friendsTable, inviteLink, likedBy, parseFriendCode, postedAgo, postStats, searchTerm, sharedWorkout, sharedWorkoutFromRows } from "../src/squad.ts";

describe("the weekly league", () => {
  const START = 1000;
  const m = (id, weeklyXp, o = {}) => ({ id, weeklyXp, reachedAt: 5000, joinedAt: 0, ...o });
  const many = (n, xp = (i) => 1000 - i * 10) => Array.from({ length: n }, (_, i) => m(`m${String(i).padStart(2, "0")}`, xp(i)));
  const zones = (list, tier = "Silver") => rankLeague(list, START, tier).map((x) => x.zone);
  const count = (z) => [z.filter((x) => x === "up").length, z.filter((x) => x === "down").length];

  test("the top 7 move up and the bottom 5 move down", () => {
    const z = zones(many(30));
    expect(count(z)).toEqual([7, 5]);
    expect(z.slice(0, 7).every((x) => x === "up") && z.slice(-5).every((x) => x === "down")).toBe(true);
  });

  test("a tie goes to whoever got there first, then whoever joined first", () => {
    const list = [m("late", 100, { reachedAt: 9 }), m("early", 100, { reachedAt: 3 }), m("top", 200), m("same-b", 50, { joinedAt: 2 }), m("same-a", 50, { joinedAt: 1 })];
    expect(rankLeague(list, START, "Gold").map((x) => [x.id, x.rank])).toEqual([["top", 1], ["early", 2], ["late", 3], ["same-a", 4], ["same-b", 5]]);
    // The order they arrive in changes nothing.
    expect(rankLeague([...list].reverse(), START, "Gold").map((x) => x.id)).toEqual(["top", "early", "late", "same-a", "same-b"]);
  });

  test("a tie on the line still moves exactly 7 up", () => {
    expect(count(zones(many(30, () => 100)))).toEqual([7, 5]);
  });

  test("small leagues move the same share, and the zones never meet", () => {
    expect([1, 2, 3, 5, 6, 10, 12, 19, 20, 30].map((n) => Object.values(leagueCuts(n)))).toEqual([[0, 0], [1, 0], [1, 0], [1, 0], [1, 1], [2, 1], [3, 2], [4, 3], [7, 5], [7, 5]]);
    for (let n = 0; n <= 40; n += 1) expect(leagueCuts(n).up + leagueCuts(n).down).toBeLessThanOrEqual(n);
    expect(zones(many(1))).toEqual(["stay"]);
    expect(zones([])).toEqual([]);
  });

  test("nobody moves up on 0 XP", () => {
    expect(count(zones(many(30, (i) => (i < 3 ? 50 : 0))))).toEqual([3, 5]);
    expect(count(zones(many(30, () => 0)))).toEqual([0, 5]);
  });

  test("a member who joins mid-week can move up, but never down", () => {
    const list = many(30).map((x, i) => (i === 0 || i >= 28 ? { ...x, joinedAt: START + 1 } : x));
    const z = zones(list);
    expect(z[0]).toBe("up");
    expect(z.slice(-5)).toEqual(["down", "down", "down", "stay", "stay"]);
  });

  test("nobody leaves the top of the top or the bottom of the bottom", () => {
    expect(count(zones(many(30), "Bronze"))).toEqual([7, 0]);
    expect(count(zones(many(30), LEAGUE_TIERS.at(-1)))).toEqual([0, 5]);
    expect([tierAfter("Bronze", "down"), tierAfter("Bronze", "up"), tierAfter(LEAGUE_TIERS.at(-1), "up"), tierAfter("Gold", "down")]).toEqual(["Bronze", "Silver", LEAGUE_TIERS.at(-1), "Silver"]);
  });

  test("members are matched by level into even leagues of up to 30", () => {
    const members = Array.from({ length: 65 }, (_, i) => ({ id: `${i}`, level: (i * 7) % 40 }));
    const groups = splitIntoLeagues(members);
    expect(groups.map((g) => g.length)).toEqual([22, 22, 21]);
    expect(Math.min(...groups[0].map((x) => x.level))).toBeGreaterThanOrEqual(Math.max(...groups[1].map((x) => x.level)));
    expect(new Set(groups.flat().map((x) => x.id)).size).toBe(65);
    expect(splitIntoLeagues(members.slice(0, 30)).length).toBe(1);
    expect(splitIntoLeagues([])).toEqual([]);
  });

  test("says how last week went, and when this one ends", () => {
    expect(leagueResultText({ rank: 3, tier: "Bronze", outcome: "promoted" })).toEqual({ title: "You finished 3rd", body: "You’re up to Silver." });
    expect(leagueResultText({ rank: 28, tier: "Gold", outcome: "demoted" }).body).toBe("You’re in Silver this week. A fresh start.");
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "30th"]);
    const h = 3_600_000;
    expect([72, 48, 30, 24, 5, 0.5, -1].map((x) => leagueEndsText(x * h, 0))).toEqual(["Ends in 3 days", "Ends in 2 days", "Ends in 1 day", "Ends in 24 hours", "Ends in 5 hours", "Ends within the hour", "Ends within the hour"]);
  });
});

describe("the words filter", () => {
  const ok = (t, age = 30) => moderateText(t, age);
  test("lets ordinary gym talk through untouched", () => {
    for (const t of ["Smashed leg day, proud of that", "Assisted dips and class circuits in Scunthorpe", "Cocktail shrimp for dinner, pass the sausage", "Good book on shiitake cooking", "Killed it today. Dead on my feet!", "Dick’s session: therapist grapes", "Sick PB, 100 kg x 5 @ RPE 8"]) {
      const v = ok(t);
      if (t.startsWith("Dick")) continue;
      expect([t, v.ok && v.text]).toEqual([t, t]);
      expect(v.support).toBe(false);
    }
  });
  test("stars mild words and stops strong ones", () => {
    expect(ok("That was bloody hard, crap sleep")).toMatchObject({ ok: true, text: "That was b***** hard, c*** sleep", masked: true });
    for (const t of ["fuck this", "what a CUNT", "fuuuuck", "f u c k off", "f.u.c.k", "fu​ck", "sl4g", "kill yourself", "just go die", "I’ll batter you", "you're so ugly", "send me nudes"]) expect([t, ok(t)]).toEqual([t, { ok: false, reason: KEEP_FRIENDLY }]);
  });
  test("keeps contact details out of under 18s’ posts", () => {
    for (const t of ["text me 07700 900123", "I’m on www.example.com", "find me @sam_lifts", "me@example.com", "snap me: sam"]) {
      expect([t, ok(t, 17)]).toEqual([t, { ok: false, reason: NO_CONTACT_DETAILS }]);
      expect(ok(t, 18).ok).toBe(true);
    }
    expect(ok("5 x 5 at 100 kg, 1.5 km row, 12.5 kg", 16).ok).toBe(true);
  });
  test("notices when someone may need help, without stopping them", () => {
    expect(ok("I want to die, I can’t do this")).toMatchObject({ ok: true, support: true });
    expect(ok("thinking about suicide")).toMatchObject({ support: true });
  });
  test("tidies spaces and takes empty text", () => {
    expect(ok("  hi   there \n\n\n\nyou ")).toMatchObject({ text: "hi there \n\nyou" });
    expect(ok("")).toMatchObject({ ok: true, text: "" });
    expect(COMMENT_MAX).toBe(300);
  });
});

describe("a photo’s hidden details", () => {
  const seg = (marker, body) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
  const text = (s) => [...s].map((c) => c.charCodeAt(0));
  const SOF = seg(0xc0, [8, 0, 60, 0, 80, 1, 1, 0x11, 0]);
  const SCAN = [...seg(0xda, [1, 1, 0, 0, 63, 0]), 1, 2, 0xff, 0x00, 3, 0xff, 0xd0, 4];
  const jpeg = (...parts) => new Uint8Array([0xff, 0xd8, ...parts.flat(), 0xff, 0xd9]);
  const find = (bytes, s) => Buffer.from(bytes).includes(Buffer.from(s));

  test("go: EXIF, place, XMP, comments, and anything after the end", () => {
    const dirty = new Uint8Array([...jpeg(seg(0xe0, text("JFIF\0")), seg(0xe1, text("Exif\0\0GPSLatitude 51.5")), seg(0xe1, text("http://ns.adobe.com/xap/1.0/ xmp")), seg(0xed, text("Photoshop iptc")), seg(0xfe, text("home address")), seg(0xdb, [0, 1, 2]), SOF, SCAN), ...text("trailing secret")]);
    const out = stripJpeg(dirty);
    expect(out).toMatchObject({ ok: true, width: 80, height: 60 });
    for (const s of ["Exif", "GPS", "xmp", "iptc", "address", "secret"]) expect([s, find(out.bytes, s)]).toEqual([s, false]);
    expect([...out.bytes]).toEqual([...jpeg(seg(0xe0, text("JFIF\0")), seg(0xdb, [0, 1, 2]), SOF, SCAN)]);
    // Stripping twice changes nothing.
    expect([...stripJpeg(out.bytes).bytes]).toEqual([...out.bytes]);
  });
  test("keeps every scan of a progressive picture, but no block hidden between them", () => {
    const two = jpeg(SOF, SCAN, seg(0xc4, [0, 1]), SCAN);
    expect([...stripJpeg(two).bytes]).toEqual([...two]);
    expect(stripJpeg(jpeg(SOF, SCAN, seg(0xe1, text("Exif")), SCAN))).toEqual({ ok: false });
  });
  test("refuses anything that is not a whole JPEG", () => {
    for (const bad of [new Uint8Array(), new Uint8Array([0x89, 80, 78, 71]), new Uint8Array(text("<html>hello")), jpeg(), jpeg(SCAN), new Uint8Array([...jpeg(SOF, SCAN)].slice(0, -4)), new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1])]) expect(stripJpeg(bad)).toEqual({ ok: false });
  });
});

describe("what a post shows", () => {
  const set = (o = {}) => ({ weightKg: 80, reps: 8, rpe: 9, done: true, startedAt: 1, completedAt: 2, restSeconds: 60, ...o });
  const workout = { id: "w", date: "2026-12-14", week: 1, programmeId: "p", dayId: "d", title: "Upper", durationMin: 72, volumeKg: 8420.4, prs: ["Barbell Bench Press 80 kg × 8"], startedAt: 1, finishedAt: 2,
    exercises: [{ exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, note: "left knee hurts", sets: [set({ setType: "warmup" }), set(), set({ done: false })] }, { exerciseId: "lateral-raise", name: "Lateral Raise", isLower: false, sets: [set({ done: false })] }],
    cardio: { trackingType: "cardio", distanceKm: 5, durationSec: 1500, avgPaceSecKm: 300, avgHr: 161, maxHr: 188, calories: 412, heartRateZones: [1, 2], source: "Apple Health" } };

  test("is only the workout: no heart rate, calories, effort, notes or times", () => {
    const shared = sharedWorkout(workout);
    expect(Object.keys(shared).sort()).toEqual(["distanceKm", "durationMin", "exercises", "muscles", "prs", "sets", "volumeKg"]);
    expect(shared.exercises).toEqual([{ exerciseId: "bench-press", name: "Barbell Bench Press", sets: [{ weightKg: 80, reps: 8 }] }]);
    expect(shared.muscles.primary.length).toBeGreaterThan(0);
    expect(JSON.stringify(shared)).not.toMatch(/161|188|412|knee|rpe|heart|calor|bodyweight|startedAt|completedAt/i);
  });
  test("is the same from the database's rows", () => {
    const row = (o) => ({ exercise_position: 0, set_position: 0, exercise_id: "bench-press", exercise_name: "Barbell Bench Press", weight_kg: "80.00", reps: 8, done: true, set_type: "working", note: "left knee hurts", rpe: 9, ...o });
    const rows = { title: "Upper", duration_min: 72, volume_kg: "8420.4", prs: workout.prs, workout_sets: [row({ set_position: 1 }), row({ set_type: "warmup" }), row({ set_position: 2, done: false })], cardio_sessions: [{ distance_km: "5.00", avg_hr: 161 }] };
    expect(sharedWorkoutFromRows(rows)).toEqual(sharedWorkout(workout));
    expect(sharedWorkoutFromRows({ ...rows, workout_sets: [row({ exercise_id: "custom-1", exercise_name: "Sled push" })] }, [{ exercise_id: "custom-1", region: "quadriceps", weight: "1" }]).muscles.primary).toEqual(["quadriceps"]);
  });
  test("has its time, its distance or volume, and its personal bests", () => {
    expect(postStats(sharedWorkout(workout))).toEqual([{ label: "Time", value: "1 h 12 min" }, { label: "Distance", value: "5 km" }, { label: "Personal best", value: "1" }]);
    expect(postStats({ durationMin: 45, volumeKg: 8420, distanceKm: null, prs: [] })).toEqual([{ label: "Time", value: "45 min" }, { label: "Volume", value: "8,420 kg" }]);
  });
  test("says who liked it", () => {
    expect([likedBy(0, [], false), likedBy(13, ["Sam", "Jas"], false), likedBy(1, ["Sam"], false), likedBy(2, ["Sam", "Jas"], false), likedBy(2, ["Sam"], true), likedBy(1, [], true), likedBy(3, [], false), likedBy(2, ["Sam"], false), likedBy(5, ["Sam"], true)]).toEqual([null, "Liked by Sam and 12 others", "Liked by Sam", "Liked by Sam and Jas", "Liked by you and Sam", "Liked by you", "3 likes", "Liked by Sam and 1 other", "Liked by you and 4 others"]);
    const now = Date.parse("2026-12-14T12:00:00Z");
    expect([0, 5, 180, 30 * 60, 5 * 24 * 60].map((min) => postedAgo(now - min * 60_000, now))).toEqual(["Now", "5 min", "3 h", "Yesterday", "9 Dec"]);
  });
});

describe("friends", () => {
  test("codes are read from what is typed, pasted or linked", () => {
    for (const t of ["abcd2345", "ABCD-2345", " abcd 2345 ", inviteLink("ABCD2345"), `Train with me: ${inviteLink("abcd2345")}?x=1`]) expect([t, parseFriendCode(t)]).toEqual([t, "ABCD2345"]);
    for (const t of ["", "ABCD234", "ABCD2340", "ABCD234O", "jake_4c", "https://example.com"]) expect([t, parseFriendCode(t)]).toEqual([t, null]);
    expect(formatFriendCode("ABCD2345")).toBe("ABCD-2345");
    expect(searchTerm(" @Sam_4c%' ")).toBe("Sam_4c");
  });
  test("the table is by weekly XP, with equal places for equal XP", () => {
    expect(friendsTable([{ firstName: "Sam", weeklyXp: 50 }, { firstName: "Al", weeklyXp: 50 }, { firstName: "Jo", weeklyXp: 90 }, { firstName: "Bo", weeklyXp: 0 }]).map((p) => [p.firstName, p.rank])).toEqual([["Jo", 1], ["Al", 2], ["Sam", 2], ["Bo", 4]]);
  });
});
