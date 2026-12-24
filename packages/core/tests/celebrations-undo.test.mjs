// Celebrations and Undo: nothing a log earned is celebrated while its Undo is on offer, nothing an undone log earned
// is celebrated at all, and a waiting celebration that is no longer true never shows. The phone is played here as
// lib/celebrations.ts and components/celebrate/Celebrations.tsx run it.
import { describe, expect, test } from "bun:test";
import {
  holdsBack,
  liveHolds,
  nextLapse,
  noticeBadges,
  noticeCores,
  noticeGame,
  offerUndo,
  queueUp,
  quietly,
  stillHeld,
  stillTrue,
  UNDO_OFFER_HOLD_MS,
  UNDONE_HOLD_MS,
  undoLanded,
  undoOfferEnded,
  undoSettled,
  undoSynced,
  undoUsed,
} from "../src/celebrations.ts";
import { levelTitle } from "../src/game.ts";

const T = Date.parse("2026-12-24T12:00:00Z");
const DAY = "2026-12-24";

/** A phone that has seen Level 1, a 6-day streak and one badge. `server` is what the game says now. */
function phone() {
  const p = {
    mark: { level: 1, streak: 6, badges: ["strength-first"], pops: { date: DAY, keys: [] }, leagueWeek: null },
    queue: [],
    pops: [],
    holds: [],
    quiet: false,
    server: { level: 1, streak: 6, badges: ["strength-first"], xp: [] },
  };
  const take = (found) => {
    p.mark = found.mark;
    p.queue = queueUp(p.queue, found.celebrations ?? []);
    p.pops = [...p.pops, ...(found.pops ?? [])];
  };
  return Object.assign(p, {
    /** What Watch does on every change: look, unless a hold is in force; then take out what is no longer true. */
    look(now = T) {
      if (!holdsBack(p.holds, now)) {
        take(noticeGame(p.mark, p.server, levelTitle));
        const badges = noticeBadges(p.mark, p.server.badges);
        take(p.quiet ? quietly(badges) : badges);
        const cores = noticeCores(p.mark, DAY, p.server.xp);
        take(p.quiet ? quietly(cores) : cores);
        p.quiet = false;
      }
      const kept = stillTrue(p, { level: p.server.level, streak: p.server.streak, badges: p.server.badges, xpKeys: p.server.xp.map((e) => e.key) });
      Object.assign(p, kept);
      return p;
    },
    shown: () => [...p.pops.map((x) => x.id), ...p.queue.map((x) => x.id)],
    /** The log's game-sync lands: Level 2, a 7-day streak, a new badge and Performance closed. */
    earn() {
      p.server = {
        level: 2,
        streak: 7,
        badges: ["strength-first", "cardio-first"],
        xp: [{ key: `core-performance-${DAY}`, type: "core_closed", xp: 10 }],
      };
    },
    /** The delete lands and game-sync runs: level and streak go back, the badge stays (game-sync never takes one back). */
    removed() {
      p.server = { ...p.server, level: 1, streak: 6, xp: [] };
    },
    end({ holds, quiet }) {
      p.holds = holds;
      p.quiet = quiet;
    },
  });
}

describe("a log with Undo on offer", () => {
  test("what it earned waits until the toast has gone, then shows", () => {
    const p = phone();
    p.holds = offerUndo(p.holds, ["w1"], T);
    p.earn();
    expect(p.look().shown()).toEqual([]);
    // The mark has not moved: nothing is lost while held.
    expect(p.mark.level).toBe(1);
    p.holds = undoOfferEnded(p.holds, ["w1"]);
    expect(p.look().shown()).toEqual([`core-performance-${DAY}`, "level-2", "streak-7", "badges-cardio-first"]);
  });

  test("a celebration already waiting from before the log is not held back or dropped", () => {
    const p = phone();
    p.queue = queueUp([], [{ id: "league-2026-W51", kind: "league", result: {} }]);
    p.holds = undoUsed(offerUndo(p.holds, ["w1"], T), ["w1"], T + 2000);
    expect(p.look().shown()).toEqual(["league-2026-W51"]);
  });
});

describe("an undone workout", () => {
  test("nothing it earned is ever celebrated: level, streak, badge and core pop", () => {
    const p = phone();
    p.holds = offerUndo(p.holds, ["w1"], T);
    p.earn();
    p.look();
    p.holds = undoUsed(p.holds, ["w1"], T + 3000);
    // The toast goes as Undo is used: still held.
    p.holds = undoOfferEnded(p.holds, ["w1"]);
    expect(holdsBack(p.holds, T + 3000)).toBe(true);
    expect(p.look().shown()).toEqual([]);
    // The delete lands, a game-sync started after it succeeds, and the game is read back.
    p.holds = undoLanded(p.holds, "w1", T + 4000);
    p.removed();
    p.end(undoSynced(p.holds, T + 4100));
    expect(p.quiet).toBe(true);
    expect(p.look().shown()).toEqual([]);
    // The badge game-sync kept is seen, not shown; the level was never seen, so reaching it for real is celebrated.
    expect(p.mark).toMatchObject({ level: 1, streak: 6, badges: ["strength-first", "cardio-first"] });
    p.server = { ...p.server, level: 2 };
    expect(p.look().shown()).toEqual(["level-2"]);
  });

  test("the game read before the delete landed is not trusted: held until a game-sync that started after it", () => {
    const p = phone();
    p.holds = undoUsed(offerUndo(p.holds, ["w1"], T), ["w1"], T + 1000);
    p.earn();
    // A game-sync that started before the delete landed (the finish's own) covers nothing.
    const early = undoSynced(p.holds, T + 1500);
    expect(early.quiet).toBe(false);
    p.end(early);
    expect(p.look().shown()).toEqual([]);
    p.holds = undoLanded(p.holds, "w1", T + 2000);
    p.end(undoSynced(p.holds, T + 1999));
    expect(holdsBack(p.holds, T + 2000)).toBe(true);
    expect(p.look().shown()).toEqual([]);
    p.removed();
    p.end(undoSynced(p.holds, T + 2000));
    expect(holdsBack(p.holds, T + 2000)).toBe(false);
    expect(p.look().shown()).toEqual([]);
  });

  test("a second workout's delete landing during that sync keeps holding", () => {
    let holds = undoUsed(undoUsed([], ["w1"], T), ["w2"], T);
    holds = undoLanded(holds, "w1", T + 100);
    holds = undoLanded(holds, "w2", T + 300);
    const ended = undoSynced(holds, T + 200);
    expect(ended.holds.map((h) => h.id)).toEqual(["w2"]);
    expect(ended.quiet).toBe(true);
  });

  test("a delete refused for good: the workout stays, so what it earned is the member's and is celebrated", () => {
    const p = phone();
    p.holds = undoUsed(offerUndo(p.holds, ["w1"], T), ["w1"], T + 1000);
    p.earn();
    const ended = undoSettled(p.holds, ["w1"], true);
    expect(ended.quiet).toBe(false);
    p.end(ended);
    expect(p.look().shown()).toEqual([`core-performance-${DAY}`, "level-2", "streak-7", "badges-cardio-first"]);
  });

  test("Describe saved two workouts: held until both are read back", () => {
    let holds = undoUsed(offerUndo([], ["w1", "w2"], T), ["w1", "w2"], T + 1000);
    holds = undoLanded(holds, "w1", T + 2000);
    expect(holdsBack(undoSynced(holds, T + 2500).holds, T + 2500)).toBe(true);
    holds = undoLanded(holds, "w2", T + 2100);
    expect(holdsBack(undoSynced(holds, T + 2500).holds, T + 2500)).toBe(false);
  });
});

describe("undone food and water", () => {
  test("a glass that closed Hydration and kept the streak, undone: no pop and no streak once read back", () => {
    const p = phone();
    p.holds = offerUndo(p.holds, ["glass"], T);
    p.server = { ...p.server, streak: 7, xp: [{ key: `core-hydration-${DAY}`, type: "core_closed", xp: 10 }] };
    p.look();
    p.holds = undoUsed(p.holds, ["glass"], T + 2000);
    p.server = { ...p.server, streak: 6, xp: [] };
    p.end(undoSettled(p.holds, ["glass"], false));
    expect(p.look().shown()).toEqual([]);
    expect(p.mark.streak).toBe(6);
  });

  test("a core award game-sync kept after the undo is marked seen, not popped", () => {
    const p = phone();
    p.holds = undoUsed(offerUndo(p.holds, ["food"], T), ["food"], T + 1000);
    p.server = { ...p.server, xp: [{ key: `core-energy-${DAY}`, type: "core_closed", xp: 10 }] };
    p.end(undoSettled(p.holds, ["food"], false));
    expect(p.look().shown()).toEqual([]);
    expect(p.mark.pops.keys).toEqual([`core-energy-${DAY}`]);
  });

  test("another log's hold still in force keeps everything waiting", () => {
    let holds = undoUsed(offerUndo([], ["food"], T), ["food"], T + 1000);
    holds = offerUndo(holds, ["glass"], T + 1500);
    holds = undoSettled(holds, ["food"], false).holds;
    expect(holdsBack(holds, T + 2000)).toBe(true);
    // Settling a log that was never undone changes nothing (a plain delete from Fuel).
    expect(undoSettled(holds, ["glass"], false)).toEqual({ holds, quiet: false });
  });
});

describe("a waiting celebration that is no longer true", () => {
  const level = (n) => ({ id: `level-${n}`, kind: "level", level: n, title: levelTitle(n), newTitle: false });
  const streak = (d) => ({ id: `streak-${d}`, kind: "streak", days: d });
  const badges = (...codes) => ({ id: `badges-${codes.join("-")}`, kind: "badges", codes });

  test("levels, streaks and badges the game no longer shows are not shown; those it does are", () => {
    const now = { level: 3, streak: 6, badges: ["a", "b"] };
    expect(stillHeld(level(3), now)).toEqual(level(3));
    expect(stillHeld(level(4), now)).toBeNull();
    expect(stillHeld(streak(7), now)).toBeNull();
    expect(stillHeld(streak(7), { ...now, streak: 9 })).toEqual(streak(7));
    expect(stillHeld(badges("a", "c"), now)).toEqual(badges("a"));
    expect(stillHeld(badges("c"), now)).toBeNull();
    expect(stillHeld(badges("c"), { level: 3, streak: 6 })).toEqual(badges("c"));
    const league = { id: "league-2026-W51", kind: "league", result: {} };
    expect(stillHeld(league, { level: 1, streak: 0, badges: [] })).toEqual(league);
  });

  test("a level taken out goes back to unseen, so reaching it for real is celebrated", () => {
    const state = { mark: { level: 5, streak: 6, badges: [], pops: null, leagueWeek: null }, queue: [level(5)], pops: [] };
    const kept = stillTrue(state, { level: 4, streak: 6 });
    expect(kept.queue).toEqual([]);
    expect(kept.mark.level).toBe(4);
    expect(noticeGame(kept.mark, { level: 5, streak: 6 }, levelTitle).celebrations.map((x) => x.id)).toEqual(["level-5"]);
    // A level that is still true leaves the mark alone.
    expect(stillTrue(state, { level: 5, streak: 6 })).toEqual(state);
  });

  test("a core pop goes when today's XP no longer has its award, and stays when it does", () => {
    const pop = { id: `core-hydration-${DAY}`, core: "hydration", xp: 10 };
    const state = { mark: { level: 1, streak: 0, badges: [], pops: null, leagueWeek: null }, queue: [], pops: [pop] };
    expect(stillTrue(state, { level: 1, streak: 0, xpKeys: [] }).pops).toEqual([]);
    expect(stillTrue(state, { level: 1, streak: 0, xpKeys: [pop.id] }).pops).toEqual([pop]);
    expect(stillTrue(state, { level: 1, streak: 0 }).pops).toEqual([pop]);
  });
});

describe("holds that never end", () => {
  test("one on offer lapses after its window, one used after a day; other moments wait, never lost", () => {
    const offered = offerUndo([], ["a"], T);
    expect(holdsBack(offered, T + UNDO_OFFER_HOLD_MS - 1)).toBe(true);
    expect(holdsBack(offered, T + UNDO_OFFER_HOLD_MS)).toBe(false);
    const used = undoUsed(offered, ["a"], T);
    expect(holdsBack(used, T + UNDO_OFFER_HOLD_MS)).toBe(true);
    expect(liveHolds(used, T + UNDONE_HOLD_MS)).toEqual([]);
    expect(nextLapse([...used, ...offerUndo([], ["b"], T + 5)], T)).toBe(T + 5 + UNDO_OFFER_HOLD_MS);
    expect(nextLapse([], T)).toBeNull();
  });

  test("Undo offered again for the same log restarts its hold; ending one log's offer leaves the others", () => {
    const holds = offerUndo(offerUndo([], ["a", "b"], T), ["a"], T + 10);
    expect(holds).toEqual([{ id: "b", at: T, undone: false }, { id: "a", at: T + 10, undone: false }]);
    expect(undoOfferEnded(holds, ["a"])).toEqual([{ id: "b", at: T, undone: false }]);
  });
});
