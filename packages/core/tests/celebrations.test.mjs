import { describe, expect, test } from "bun:test";
import { celebrationText, corePopText, countUp, mayCelebrate, recheckBadgesAt, NEW_MARK, noticeBadges, noticeCores, noticeGame, noticeLeague, queueUp } from "../src/celebrations.ts";
import { BADGES, levelTitle } from "../src/game.ts";

const MARK = { level: 4, streak: 6, badges: ["strength-first"], pops: { date: "2026-12-11", keys: [] }, leagueWeek: "2026-W49" };
const game = (mark, level, streak) => noticeGame(mark, { level, streak }, levelTitle);
const kinds = (r) => r.celebrations.map((x) => x.id);
const badge = (code) => BADGES.find((b) => b.id === code);

describe("what is celebrated", () => {
  test("a phone that has never looked celebrates nothing it finds", () => {
    const a = game(NEW_MARK, 9, 40);
    expect(a.celebrations).toEqual([]);
    const b = noticeBadges(a.mark, ["strength-first", "fuel-perfect"]);
    expect(b.celebrations).toEqual([]);
    const c = noticeCores(b.mark, "2026-12-11", [{ key: "core-energy-2026-12-11", type: "core_closed", xp: 10 }]);
    expect(c.pops).toEqual([]);
    expect(c.mark).toMatchObject({ level: 9, streak: 40 });
  });
  test("a level, once, and the highest when it jumps", () => {
    const r = game(MARK, 6, 6);
    expect(kinds(r)).toEqual(["level-6"]);
    expect(kinds(game(r.mark, 6, 6))).toEqual([]);
    // XP worked out again lower, then back where it was.
    expect(kinds(game(game(r.mark, 5, 6).mark, 6, 6))).toEqual([]);
  });
  test("a level says when it brings a new title", () => {
    expect(game({ ...MARK, level: 9 }, 10, 6).celebrations[0]).toMatchObject({ newTitle: true, title: "Contender" });
    expect(game({ ...MARK, level: 10 }, 11, 6).celebrations[0]).toMatchObject({ newTitle: false });
  });
  test("streaks of 7, 30, 100 and 365, and no others", () => {
    const at = (streak) => kinds(game({ ...MARK, streak: streak - 1 }, 4, streak));
    expect([2, 7, 14, 30, 50, 100, 365, 366].map((d) => at(d).join())).toEqual(["", "streak-7", "", "streak-30", "", "streak-100", "streak-365", ""]);
  });
  test("a streak that starts again can reach 7 again", () => {
    const lost = game({ ...MARK, streak: 9 }, 4, 0);
    expect(kinds(game({ ...lost.mark, streak: 6 }, 4, 7))).toEqual(["streak-7"]);
  });
  test("new badges come together, without ones another moment covers", () => {
    const r = noticeBadges(MARK, ["strength-first", "fuel-perfect", "consistency-7", "league-promoted", "league-gold", "strength-10"]);
    expect(r.celebrations).toEqual([{ id: "badges-fuel-perfect-strength-10", kind: "badges", codes: ["fuel-perfect", "strength-10"] }]);
    expect(noticeBadges(r.mark, r.mark.badges).celebrations).toEqual([]);
    expect(noticeBadges(MARK, ["consistency-14"]).celebrations.length).toBe(1);
  });
  test("last week's league, the first time the app opens after the reset", () => {
    const monday = Date.parse("2026-12-14T07:00:00Z");
    const last = { weekKey: "2026-W50", tier: "Gold", rank: 2, size: 28, outcome: "promoted" };
    const r = noticeLeague(MARK, last, monday);
    expect(kinds(r)).toEqual(["league-2026-W50"]);
    expect(kinds(noticeLeague(r.mark, last, monday + 3 * 864e5))).toEqual([]);
    expect(kinds(noticeLeague(MARK, last, monday + 7 * 864e5))).toEqual([]);
    expect(kinds(noticeLeague(MARK, null, monday))).toEqual([]);
  });
  test("a core closing pops once, with the XP it gave", () => {
    const day = "2026-12-11";
    const ev = (core, xp = 10) => ({ key: `core-${core}-${day}`, type: "core_closed", xp });
    const all = { key: `cores-all-${day}`, type: "perfect_day", xp: 50 };
    const r = noticeCores(MARK, day, [all, ev("hydration"), ev("recovery"), { key: "meal-1", type: "meal_logged", xp: 10 }]);
    expect(r.pops).toEqual([{ id: "core-hydration-2026-12-11", core: "hydration", xp: 10 }, { id: "core-recovery-2026-12-11", core: "recovery", xp: 10 }, { id: "cores-all-2026-12-11", core: "all", xp: 50 }]);
    // Undone, then closed again.
    const undone = noticeCores(r.mark, day, [ev("recovery")]);
    expect(noticeCores(undone.mark, day, [ev("hydration"), ev("recovery")]).pops).toEqual([]);
    expect(noticeCores(MARK, day, [ev("energy", 0)]).pops).toEqual([]);
    // A new day starts clean.
    expect(noticeCores(r.mark, "2026-12-12", [{ key: "core-energy-2026-12-12", type: "core_closed", xp: 10 }]).pops.length).toBe(1);
  });
});

describe("when it shows", () => {
  const item = (kind, id) => ({ kind, id });
  test("one queue, biggest first, nothing twice", () => {
    const q = queueUp([item("badges", "b")], [item("streak", "s"), item("league", "l"), { kind: "level", id: "level-5", level: 5 }, item("badges", "b")]);
    expect(q.map((x) => x.id)).toEqual(["l", "level-5", "s", "b"]);
    expect(queueUp(q, [{ kind: "level", id: "level-6", level: 6 }]).map((x) => x.id)).toEqual(["l", "level-6", "s", "b"]);
  });
  test("never in a live workout, and never over the finish screen: it waits until the member has left it", () => {
    const at = (o) => mayCelebrate({ route: "(tabs)", liveWorkout: false, summary: "none", ...o });
    expect(at({})).toBe(true);
    for (const route of ["(tabs)", "logger", "profile"]) expect(at({ route, liveWorkout: true })).toBe(false);
    // The finish screen has buttons under the member’s finger: a badge there would take the tap.
    for (const summary of ["none", "playing", "done"]) expect(at({ route: "logger", summary })).toBe(false);
    // Back to Today or View Training: it shows there.
    expect(at({ route: "(tabs)", summary: "done" })).toBe(true);
    for (const route of ["log", "share", "(auth)", "(onboarding)", "progress", ""]) expect(at({ route })).toBe(false);
  });
  test("never on Profile or a settings screen: it waits for a tab", () => {
    const at = (route) => mayCelebrate({ route, liveWorkout: false, summary: "none" });
    for (const route of ["profile", "settings", "badges", "together", "run", "squad"]) expect(at(route)).toBe(false);
    expect(at("(tabs)")).toBe(true);
  });
  test("landing on Today or Squad asks again for badges, so a friend badge is not held until the next log", () => {
    expect(recheckBadgesAt(["(tabs)", "(today)"])).toBe(true);
    expect(recheckBadgesAt(["(tabs)", "squad"])).toBe(true);
    for (const segments of [["(tabs)", "train"], ["(tabs)", "fuel"], ["profile"], ["settings", "appearance"], ["squad", "add"], []]) expect(recheckBadgesAt(segments)).toBe(false);
  });
});

describe("the words", () => {
  const league = (outcome) => celebrationText({ id: "x", kind: "league", result: { weekKey: "2026-W50", tier: "Gold", rank: 3, size: 28, outcome } }, badge);
  test("leagues: confetti only for going up", () => {
    expect(league("promoted")).toMatchObject({ title: "You’re up to Platinum", confetti: true, tier: "Platinum" });
    expect(league("stayed")).toMatchObject({ title: "You held Gold, 3rd of 28", confetti: false, tier: "Gold" });
    expect(league("demoted")).toMatchObject({ title: "Back to Silver", body: "Top 7 next week moves you up.", confetti: false, tier: "Silver" });
  });
  test("levels, streaks and badges", () => {
    expect(celebrationText({ id: "x", kind: "level", level: 10, title: "Contender", newTitle: true }, badge)).toMatchObject({ title: "Level 10", body: "New title: Contender." });
    expect(celebrationText({ id: "x", kind: "streak", days: 7 }, badge)).toMatchObject({ title: "7-day streak", body: "A full week of showing up." });
    expect(celebrationText({ id: "x", kind: "badges", codes: ["fuel-perfect"] }, badge)).toMatchObject({ title: "All 4 closed", body: "You closed all 4 Cores in one day." });
    expect(celebrationText({ id: "x", kind: "badges", codes: ["fuel-perfect", "strength-10"] }, badge)).toMatchObject({ title: "2 new badges", body: "All 4 closed\nTen in the bank" });
    expect([corePopText({ core: "hydration" }), corePopText({ core: "all" })]).toEqual(["Hydration closed", "All 4 Cores closed"]);
  });
  test("counting up starts at 0 and ends on the number", () => {
    expect([countUp(85, 0), countUp(85, 1), countUp(85, 2), countUp(85, -1)]).toEqual([0, 85, 85, 0]);
    const steps = Array.from({ length: 21 }, (_, i) => countUp(85, i / 20));
    expect(steps.every((n, i) => i === 0 || n >= steps[i - 1])).toBe(true);
  });
});
