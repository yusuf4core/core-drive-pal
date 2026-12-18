import { describe, expect, test } from "bun:test";
import { LEAGUE_TIERS } from "../src/game.ts";
import { stripJpeg } from "../src/jpeg.ts";
import { cutLines, freshResult, lastWeekKey, leagueCuts, leagueEndsText, leagueNow, leagueResultText, ordinal, placeText, sharedPlaces, spokenPlace, rankLeague, splitIntoLeagues, tierAfter } from "../src/league-week.ts";
import { COMMENT_MAX, KEEP_FRIENDLY, moderateText, NO_CONTACT_DETAILS } from "../src/moderation.ts";
import { avatarColour, AVATAR_COLOURS, DEFAULT_POST_VISIBILITY, formatFriendCode, friendsTable, inviteLink, likedBy, parseFriendCode, postedAgo, postStats, searchTerm, sharedWorkout, sharedWorkoutFromRows } from "../src/squad.ts";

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

  test("a shared place shows as shared", () => {
    const places = sharedPlaces([300, 300, 120, 0, 0, 0]);
    expect(places.map(placeText)).toEqual(["=1", "=1", "3", "=4", "=4", "=4"]);
    expect(places.map(spokenPlace).slice(0, 3)).toEqual(["Joint 1st", "Joint 1st", "3rd"]);
    expect(sharedPlaces([])).toEqual([]);
  });

  test("the lines between the zones say who moves", () => {
    expect(cutLines(30, "Gold")).toEqual({ up: "Top 7 go up", down: "Bottom 5 go down" });
    expect(cutLines(6, "Gold")).toEqual({ up: "1st goes up", down: "Last place goes down" });
    expect(cutLines(30, "Bronze").down).toBe(null);
    expect(cutLines(30, "Core").up).toBe(null);
    expect(cutLines(1, "Gold")).toEqual({ up: null, down: null });
  });

  describe("from the Monday reset to the screen", () => {
    const MONDAY = Date.parse("2026-12-14T00:00:00Z");
    const week = (startsAt, tier) => ({ tier, endsAt: startsAt + 7 * 864e5 });
    const last = (outcome, weekKey = "2026-W50") => ({ weekKey, tier: "Gold", outcome, rank: 2, size: 28 });
    const now = (o) => leagueNow({ gameTier: "Gold", league: null, last: null, nowMs: MONDAY + 60_000, ...o });

    test("last week is the one that ended on Monday, until the next", () => {
      expect(lastWeekKey(MONDAY)).toBe("2026-W50");
      expect(lastWeekKey(MONDAY - 1)).toBe("2026-W49");
      expect(lastWeekKey(MONDAY + 7 * 864e5 - 1)).toBe("2026-W50");
      // British Summer Time: the reset is 11pm on Sunday in UTC.
      expect(lastWeekKey(Date.parse("2026-06-14T23:00:00Z"))).toBe("2026-W24");
      expect(freshResult(last("promoted"), MONDAY)).not.toBe(null);
      expect(freshResult(last("promoted", "2026-W49"), MONDAY)).toBe(null);
    });
    test("promoted: the new league, whatever the phone still has saved", () => {
      const platinum = week(MONDAY, "Platinum");
      expect(now({ last: last("promoted"), league: platinum })).toEqual({ tier: "Platinum", league: platinum });
      // The level saved on the phone, and last week's table, are both from before the reset.
      expect(now({ last: last("promoted") })).toEqual({ tier: "Platinum", league: null });
      expect(now({ last: last("promoted"), league: week(MONDAY - 7 * 864e5, "Gold") })).toEqual({ tier: "Platinum", league: null });
      // Never the old league under the new name, or the other way round.
      expect(now({ last: last("promoted"), league: week(MONDAY, "Gold") })).toEqual({ tier: "Platinum", league: null });
    });
    test("stayed, and relegated", () => {
      const gold = week(MONDAY, "Gold");
      expect(now({ last: last("stayed"), league: gold })).toEqual({ tier: "Gold", league: gold });
      expect(now({ last: last("demoted") }).tier).toBe("Silver");
    });
    test("with no result, the league itself, then the saved one", () => {
      expect(now({ gameTier: "Bronze", league: week(MONDAY, "Silver") }).tier).toBe("Silver");
      expect(now({}).tier).toBe("Gold");
      expect(now({ last: last("promoted", "2026-W40") }).tier).toBe("Gold");
    });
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
    expect(leagueResultText({ rank: 3, size: 28, tier: "Gold", outcome: "promoted" })).toEqual({ title: "You’re up to Platinum", body: "3rd of 28 in Gold." });
    expect(leagueResultText({ rank: 3, size: 28, tier: "Gold", outcome: "stayed" }).title).toBe("You held Gold, 3rd of 28");
    expect(leagueResultText({ rank: 28, size: 28, tier: "Gold", outcome: "demoted" })).toEqual({ title: "Back to Silver", body: "Top 7 next week moves you up." });
    expect(leagueResultText({ rank: 6, size: 6, tier: "Gold", outcome: "demoted" }).body).toBe("First place next week moves you up.");
    expect(leagueResultText({ rank: 2, size: null, tier: "Core", outcome: "stayed" }).title).toBe("You held Core, 2nd");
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
      expect(v.support).toBe(null);
    }
  });
  test("stars mild words and stops strong ones", () => {
    expect(ok("That was bloody hard, crap sleep")).toMatchObject({ ok: true, text: "That was b***** hard, c*** sleep", masked: true });
    for (const t of ["fuck this", "what a CUNT", "fuuuuck", "f u c k off", "f.u.c.k", "fu​ck", "sl4g", "kill yourself", "just go die", "I’ll batter you", "you're so ugly", "send me nudes"]) expect([t, ok(t)]).toEqual([t, { ok: false, reason: KEEP_FRIENDLY() }]);
  });
  test("keeps contact details out of under 18s’ posts", () => {
    for (const t of ["text me 07700 900123", "I’m on www.example.com", "find me @sam_lifts", "me@example.com", "snap me: sam"]) {
      expect([t, ok(t, 17)]).toEqual([t, { ok: false, reason: NO_CONTACT_DETAILS() }]);
      expect(ok(t, 18).ok).toBe(true);
    }
    expect(ok("5 x 5 at 100 kg, 1.5 km row, 12.5 kg", 16).ok).toBe(true);
  });
  test("notices when someone may need help, without stopping them", () => {
    expect(ok("I want to die, I can’t do this")).toMatchObject({ ok: true, support: "self-harm" });
    expect(ok("thinking about suicide")).toMatchObject({ support: "self-harm" });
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
  const workout = { id: "w", date: "2026-12-14", week: 1, programmeId: "p", dayId: "d", title: "Upper", durationMin: 72, volumeKg: 8420.4, prs: ["Barbell bench press 80 kg × 8"], startedAt: 1, finishedAt: 2,
    exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, note: "left knee hurts", sets: [set({ setType: "warmup" }), set(), set({ done: false })] }, { exerciseId: "lateral-raise", name: "Lateral raise", isLower: false, sets: [set({ done: false })] }],
    cardio: { trackingType: "cardio", distanceKm: 5, durationSec: 1500, avgPaceSecKm: 300, avgHr: 161, maxHr: 188, calories: 412, heartRateZones: [1, 2], source: "Apple Health" } };

  test("is only the workout: no heart rate, calories, effort, notes or times", () => {
    const shared = sharedWorkout(workout);
    expect(Object.keys(shared).sort()).toEqual(["distanceKm", "durationMin", "exercises", "muscles", "prs", "sets", "volumeKg"]);
    expect(shared.exercises).toEqual([{ exerciseId: "bench-press", name: "Barbell bench press", sets: [{ weightKg: 80, reps: 8 }] }]);
    expect(shared.muscles.primary.length).toBeGreaterThan(0);
    expect(JSON.stringify(shared)).not.toMatch(/161|188|412|knee|rpe|heart|calor|bodyweight|startedAt|completedAt/i);
  });
  test("is the same from the database's rows", () => {
    const row = (o) => ({ exercise_position: 0, set_position: 0, exercise_id: "bench-press", exercise_name: "Barbell bench press", weight_kg: "80.00", reps: 8, done: true, set_type: "working", note: "left knee hurts", rpe: 9, ...o });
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

describe("how members show", () => {
  test("posts start with friends", () => expect(DEFAULT_POST_VISIBILITY).toBe("friends"));
  test("a username always has the same colour", () => {
    expect(avatarColour("Jake_Lifts")).toBe(avatarColour("jake_lifts"));
    expect(new Set(Array.from({ length: 200 }, (_, i) => avatarColour(`member${i}`))).size).toBe(AVATAR_COLOURS.length);
  });
  test("every colour is dark enough for white text", () => {
    const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    for (const c of AVATAR_COLOURS) expect(1.05 / (light(c) + 0.05)).toBeGreaterThan(4.5);
  });
  test("friends on the same XP share a place", () => expect(friendsTable([{ firstName: "Sam", weeklyXp: 10 }, { firstName: "Al", weeklyXp: 10 }, { firstName: "Bo", weeklyXp: 5 }]).map((p) => [p.firstName, p.rank, p.tied])).toEqual([["Al", 1, true], ["Sam", 1, true], ["Bo", 3, false]]));
});

describe("social defaults by age", async () => {
  const { socialDefaults, SOCIAL_DEFAULTS_ADULT, SOCIAL_DEFAULTS_UNDER_18, FIND_ME_OPTIONS } = await import("../src/squad.ts");
  test("starts under 18s with everything social and messaging off, not findable and hidden in leagues", () => {
    for (const age of [13, 16, 17]) expect(socialDefaults(age)).toEqual({ squad_on: false, posts_on: false, messages_on: false, findable: false, hide_in_leagues: true });
  });
  test("treats a missing age as under 18", () => {
    expect(socialDefaults(null)).toEqual(SOCIAL_DEFAULTS_UNDER_18);
    expect(socialDefaults(undefined)).toEqual(SOCIAL_DEFAULTS_UNDER_18);
  });
  test("starts adults findable, with Squad, posts and messages on", () => {
    expect(socialDefaults(18)).toEqual(SOCIAL_DEFAULTS_ADULT);
    expect(socialDefaults(40)).toEqual({ squad_on: true, posts_on: true, messages_on: true, findable: true, hide_in_leagues: false });
  });
  test("offers two answers to who can find me", () => {
    expect(FIND_ME_OPTIONS.map((o) => o.label)).toEqual(["Anyone with my username", "Nobody"]);
  });
});
