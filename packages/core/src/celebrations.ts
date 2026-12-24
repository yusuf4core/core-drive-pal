// What is worth celebrating, and when it may be shown. Pure: the app remembers a mark of what the member has already
// seen, and these rules compare it with what is true now. The server's numbers decide, so nothing is celebrated that
// was not earned. Full-screen moments are for real milestones: a weekly league result, a level, a streak, a badge.
import { t as tx } from "./i18n.ts";
import { STREAK_MILESTONES, type LeagueTier } from "./game.ts";
import { freshResult, leagueResultText, resultTier, type LeagueResult } from "./league-week.ts";
import type { CoreId } from "./cores.ts";

/** Streaks that get a full screen. The others have rewards of their own. */
export const CELEBRATED_STREAKS = [7, 30, 100, 365] as const;
export type CelebratedStreak = (typeof CELEBRATED_STREAKS)[number];

export type Celebration =
  | { id: string; kind: "league"; result: LeagueResult }
  | { id: string; kind: "level"; level: number; title: string; newTitle: boolean }
  | { id: string; kind: "streak"; days: CelebratedStreak }
  | { id: string; kind: "badges"; codes: string[] };

/** A core closing: a small pop, never a full screen. `all` is the bonus for closing all four. */
export type CorePop = { id: string; core: CoreId | "all"; xp: number };

/** What the member has already seen. Null until it is first known, which sets it without celebrating. */
export type CelebrationMark = {
  level: number | null;
  streak: number | null;
  badges: string[] | null;
  pops: { date: string; keys: string[] } | null;
  leagueWeek: string | null;
};
export const NEW_MARK: CelebrationMark = { level: null, streak: null, badges: null, pops: null, leagueWeek: null };

type Noticed = { mark: CelebrationMark; celebrations: Celebration[] };

/** A new level or streak. A total that is worked out again and drops never makes the same level new twice. */
export function noticeGame(mark: CelebrationMark, now: { level: number; streak: number }, titleOf: (level: number) => string): Noticed {
  const celebrations: Celebration[] = [];
  if (mark.level !== null && now.level > mark.level) {
    celebrations.push({ id: `level-${now.level}`, kind: "level", level: now.level, title: titleOf(now.level), newTitle: titleOf(now.level) !== titleOf(mark.level) });
  }
  const before = mark.streak;
  if (before !== null) {
    const days = CELEBRATED_STREAKS.findLast((d) => before < d && now.streak >= d);
    if (days) celebrations.push({ id: `streak-${days}`, kind: "streak", days });
  }
  return { mark: { ...mark, level: Math.max(mark.level ?? 0, now.level), streak: now.streak }, celebrations };
}

/** Badges that another celebration already covers: a streak's own badge, and the ones for moving up a league. */
const COVERED = new Set<string>([
  ...STREAK_MILESTONES.filter((m) => (CELEBRATED_STREAKS as readonly number[]).includes(m.days)).flatMap((m) => m.badgeId ?? []),
  "league-promoted", "league-gold", "league-diamond",
]);

/** New badges, together in one moment. */
export function noticeBadges(mark: CelebrationMark, codes: readonly string[]): Noticed {
  const had = new Set(mark.badges ?? codes);
  const fresh = codes.filter((x) => !had.has(x));
  const shown = fresh.filter((x) => !COVERED.has(x));
  return { mark: { ...mark, badges: [...new Set([...(mark.badges ?? []), ...codes])] }, celebrations: shown.length ? [{ id: `badges-${shown.join("-")}`, kind: "badges", codes: shown }] : [] };
}

/** Last week's league, the first time the app opens after the Monday reset. Only until the next one. */
export function noticeLeague(mark: CelebrationMark, last: LeagueResult | null, nowMs: number): Noticed {
  const result = freshResult(last, nowMs);
  if (!result || mark.leagueWeek === result.weekKey) return { mark, celebrations: [] };
  return { mark: { ...mark, leagueWeek: result.weekKey }, celebrations: [{ id: `league-${result.weekKey}`, kind: "league", result }] };
}

const CORE_KEY = /^core-(energy|performance|hydration|recovery)-/;

/** Cores closed today, from the XP the server gave for them. */
export function noticeCores(mark: CelebrationMark, date: string, events: ReadonlyArray<{ key: string; type: string; xp: number }>): { mark: CelebrationMark; pops: CorePop[] } {
  const keys = events.filter((e) => e.type === "core_closed" || e.type === "perfect_day").map((e) => e.key);
  const seen = mark.pops === null ? new Set(keys) : new Set(mark.pops.date === date ? mark.pops.keys : []);
  const pops = events.flatMap((e): CorePop[] => {
    if (seen.has(e.key) || e.xp <= 0) return [];
    if (e.type === "perfect_day") return [{ id: e.key, core: "all", xp: e.xp }];
    const core = e.type === "core_closed" ? CORE_KEY.exec(e.key)?.[1] : undefined;
    return core ? [{ id: e.key, core: core as CoreId, xp: e.xp }] : [];
  });
  // All four closing is last, whatever order the events came in.
  pops.sort((a, b) => Number(a.core === "all") - Number(b.core === "all"));
  // A key seen once stays seen, so a log that is undone and done again does not pop twice.
  return { mark: { ...mark, pops: { date, keys: [...new Set([...seen, ...keys])] } }, pops };
}

const ORDER: Record<Celebration["kind"], number> = { league: 0, level: 1, streak: 2, badges: 3 };

/** Adds to the queue, biggest first. One that is already waiting is not added again, and a higher level replaces a lower. */
export function queueUp(queue: readonly Celebration[], items: readonly Celebration[]): Celebration[] {
  let out = [...queue];
  for (const item of items) {
    if (out.some((x) => x.id === item.id)) continue;
    if (item.kind === "level") out = out.filter((x) => x.kind !== "level" || x.level > item.level);
    out.push(item);
  }
  return out.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
}

// ---------------------------------------------------------------- Undo
//
// A log that offers Undo (food, water, a workout from + Log) holds back what it may have earned: while its Undo is on
// offer, nothing new is looked for (noticeGame, noticeBadges, noticeCores wait), so no level-up, streak, badge or core
// pop from it can come up over the toast, or be celebrated and then taken away. The mark does not move while held, so
// nothing is lost: once the hold ends, what is true then is compared with the mark as usual.
//
// - Undo not used (the toast went): the hold ends, and anything the log earned is celebrated then.
// - Undo used: the hold stays until the delete has landed and the game has been read again (for a workout, until a
//   game-sync that started after its delete landed has succeeded). A level or streak the log gave is then simply no
//   longer true, so it is never shown. Badges are never taken back by game-sync, so a badge the undone log earned is
//   marked seen without a celebration, and so is a core it closed (`quiet`).
// - The delete refused for good: the log stays, so the hold ends as if Undo had not been used, and the member gets
//   what they still hold.
// A hold that never ends (an app killed at the wrong moment) lapses after UNDO_OFFER_HOLD_MS while on offer, and after
// UNDONE_HOLD_MS once used; until then other moments wait, never lost.

export type UndoHold = {
  /** The log's id (a food entry, a glass of water, a workout). */
  id: string;
  /** When it was logged, or when Undo was used. */
  at: number;
  undone: boolean;
  /** Undone workouts: when the delete landed. Only a game-sync started after this covers it. */
  landedAt?: number;
};

/** An Undo on offer: the toast's own window is 8 seconds, longer with VoiceOver, which keeps it until it is used. */
export const UNDO_OFFER_HOLD_MS = 10 * 60_000;
/** An Undo used, whose delete has not yet been read back (offline, say). */
export const UNDONE_HOLD_MS = 24 * 60 * 60_000;

/** The holds still in force. */
export function liveHolds(holds: readonly UndoHold[], nowMs: number): UndoHold[] {
  return holds.filter((h) => nowMs - h.at < (h.undone ? UNDONE_HOLD_MS : UNDO_OFFER_HOLD_MS));
}

/** Whether new moments wait. */
export const holdsBack = (holds: readonly UndoHold[], nowMs: number): boolean => liveHolds(holds, nowMs).length > 0;

/** When the next hold lapses, so the app can look again then. Null when none is held. */
export function nextLapse(holds: readonly UndoHold[], nowMs: number): number | null {
  const ends = liveHolds(holds, nowMs).map((h) => h.at + (h.undone ? UNDONE_HOLD_MS : UNDO_OFFER_HOLD_MS));
  return ends.length ? Math.min(...ends) : null;
}

/** A log was saved with Undo on offer. */
export function offerUndo(holds: readonly UndoHold[], ids: readonly string[], nowMs: number): UndoHold[] {
  return [...holds.filter((h) => !ids.includes(h.id)), ...ids.map((id) => ({ id, at: nowMs, undone: false }))];
}

/** The toast went without Undo: its logs stop holding. An Undo that was used keeps holding. */
export function undoOfferEnded(holds: readonly UndoHold[], ids: readonly string[]): UndoHold[] {
  return holds.filter((h) => h.undone || !ids.includes(h.id));
}

/** Undo was used: held until the delete has been read back. */
export function undoUsed(holds: readonly UndoHold[], ids: readonly string[], nowMs: number): UndoHold[] {
  return [...holds.filter((h) => !ids.includes(h.id)), ...ids.map((id) => ({ id, at: nowMs, undone: true }))];
}

/** An undone workout's delete landed: a game-sync from now on covers it. */
export function undoLanded(holds: readonly UndoHold[], id: string, nowMs: number): UndoHold[] {
  return holds.map((h) => (h.id === id && h.undone ? { ...h, landedAt: nowMs } : h));
}

type Ended = { holds: UndoHold[]; quiet: boolean };

/**
 * A game-sync that started at `startedAt` succeeded, and the game has been read again: undone workouts whose delete
 * had landed by then stop holding, quietly. One that landed later waits for the next.
 */
export function undoSynced(holds: readonly UndoHold[], startedAt: number): Ended {
  const done = (h: UndoHold) => h.undone && h.landedAt !== undefined && h.landedAt <= startedAt;
  return { holds: holds.filter((h) => !done(h)), quiet: holds.some(done) };
}

/**
 * The delete has finished and the game has been read again (food and water, whose delete runs game-sync itself), or
 * was refused for good (`kept`: the log stays, so nothing it earned is quiet).
 */
export function undoSettled(holds: readonly UndoHold[], ids: readonly string[], kept: boolean): Ended {
  const done = (h: UndoHold) => h.undone && ids.includes(h.id);
  return { holds: holds.filter((h) => !done(h)), quiet: !kept && holds.some(done) };
}

/** What was noticed, kept as seen but not shown: for badges and core pops an undone log earned. */
export function quietly<T extends { mark: CelebrationMark }>(found: T): { mark: CelebrationMark } {
  return { mark: found.mark };
}

/**
 * Whether a waiting celebration is still true. A level or streak the game no longer shows (a log behind it was
 * deleted) is not shown, nor a badge the member does not have. A league result stays.
 */
export function stillHeld(x: Celebration, now: { level: number; streak: number; badges?: readonly string[] }): Celebration | null {
  switch (x.kind) {
    case "level":
      return now.level >= x.level ? x : null;
    case "streak":
      return now.streak >= x.days ? x : null;
    case "badges": {
      if (!now.badges) return x;
      const codes = x.codes.filter((c) => now.badges!.includes(c));
      if (!codes.length) return null;
      return codes.length === x.codes.length ? x : { ...x, id: `badges-${codes.join("-")}`, codes };
    }
    case "league":
      return x;
  }
}

/**
 * The queue and pops with only what is still true. A level taken out was never seen, so the mark goes back to below
 * it: reaching it again for real is celebrated. A core pop goes when today's XP no longer has its award.
 */
export function stillTrue(
  state: { mark: CelebrationMark; queue: readonly Celebration[]; pops: readonly CorePop[] },
  now: { level: number; streak: number; badges?: readonly string[]; xpKeys?: readonly string[] },
): { mark: CelebrationMark; queue: Celebration[]; pops: CorePop[] } {
  let mark = state.mark;
  const queue = state.queue.flatMap((x) => {
    const kept = stillHeld(x, now);
    if (!kept && x.kind === "level" && mark.level !== null) mark = { ...mark, level: Math.min(mark.level, Math.max(now.level, x.level - 1)) };
    return kept ? [kept] : [];
  });
  const pops = now.xpKeys ? state.pops.filter((p) => now.xpKeys!.includes(p.id)) : [...state.pops];
  return { mark, queue, pops };
}

/** Screens where a celebration may come up: nowhere that the member is in the middle of something. */
const CALM = new Set(["(tabs)", "profile"]);

/**
 * Whether one may show now. Never in a live workout, and never over the finish screen: a badge that came in a few
 * seconds after Finish landed under a finger reaching for Share or Back to Today, and took the tap. It waits until
 * the member has left the finish screen for Today or Train. `summary` is kept for callers; it no longer changes this.
 */
export function mayCelebrate(x: { route: string; liveWorkout: boolean; summary: "none" | "playing" | "done" }): boolean {
  if (x.liveWorkout) return false;
  if (x.route === "logger") return false;
  return CALM.has(x.route);
}

const streakBody = (days: CelebratedStreak): string => tx(`game:celebrations.streakBody.d${days}`);

export type CelebrationLook = { eyebrow: string; title: string; body: string; confetti: boolean; tier: LeagueTier | null };

/** The words for one, and whether it gets confetti. */
export function celebrationText(x: Celebration, badge: (code: string) => { name: string; how: string } | undefined): CelebrationLook {
  switch (x.kind) {
    case "league":
      return { eyebrow: tx("game:celebrations.lastWeekSLeague"), ...leagueResultText(x.result), confetti: x.result.outcome === "promoted", tier: resultTier(x.result) };
    case "level":
      return { eyebrow: tx("game:celebrations.levelUp"), title: tx("game:celebrations.level", { level: x.level }), body: x.newTitle ? tx("game:celebrations.newTitle", { title: x.title }) : x.title, confetti: true, tier: null };
    case "streak":
      return { eyebrow: tx("game:celebrations.streak"), title: STREAK_MILESTONES.find((m) => m.days === x.days)?.title ?? tx("game:celebrations.dayStreak", { days: x.days }), body: streakBody(x.days), confetti: true, tier: null };
    case "badges": {
      const found = x.codes.map((code) => badge(code) ?? { name: code, how: "" });
      return found.length === 1
        ? { eyebrow: tx("game:celebrations.newBadge"), title: found[0]!.name, body: found[0]!.how ? `${found[0]!.how}.` : "", confetti: true, tier: null }
        : { eyebrow: tx("game:celebrations.newBadges"), title: tx("game:celebrations.newBadges2", { found: found.length }), body: found.map((b) => b.name).join("\n"), confetti: true, tier: null };
    }
  }
}

/** "Hydration closed", "All 4 Cores closed". */
export const corePopText = (p: Pick<CorePop, "core">): string => (p.core === "all" ? tx("game:celebrations.all4CoresClosed") : tx("game:celebrations.closed", { core: p.core[0]!.toUpperCase(), core2: p.core.slice(1) }));

/** A number counting up to `to`: where it is, `t` from 0 to 1 of the way through. Quick at first, then settling. */
export const countUp = (to: number, t: number): number => Math.round(to * (1 - (1 - Math.min(1, Math.max(0, t))) ** 3));
