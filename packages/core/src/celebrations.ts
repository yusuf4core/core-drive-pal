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

/**
 * Screens where a celebration may come up: the four tabs, nowhere that the member is in the middle of something.
 * Not Profile: it is also the settings screen, and a full screen there took the tap meant for a settings row.
 */
const CALM = new Set(["(tabs)"]);

/**
 * Whether to ask the server again for new badges, from the route's segments. Most badges come with a log, which
 * changes the game state and asks by itself. A friend badge is given by the database when a request is accepted,
 * perhaps on the friend's phone, so nothing here would know until the next log. Landing on Today or Squad asks, so a
 * badge earned meanwhile shows there, at the next calm moment, not minutes later on another screen.
 */
export function recheckBadgesAt(segments: readonly string[]): boolean {
  return segments[0] === "(tabs)" && (segments[1] === "(today)" || segments[1] === "squad");
}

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

/** An earned badge says what the member did where it can (“You added your first friend.”), else how it is earned. */
const doneBody = (b: { how: string; done?: string }): string => {
  const line = b.done ?? b.how;
  return line ? `${line}.` : "";
};

export type CelebrationLook = { eyebrow: string; title: string; body: string; confetti: boolean; tier: LeagueTier | null };

/** The words for one, and whether it gets confetti. */
export function celebrationText(x: Celebration, badge: (code: string) => { name: string; how: string; done?: string } | undefined): CelebrationLook {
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
        ? { eyebrow: tx("game:celebrations.newBadge"), title: found[0]!.name, body: doneBody(found[0]!), confetti: true, tier: null }
        : { eyebrow: tx("game:celebrations.newBadges"), title: tx("game:celebrations.newBadges2", { found: found.length }), body: found.map((b) => b.name).join("\n"), confetti: true, tier: null };
    }
  }
}

/** "Hydration closed", "All 4 Cores closed". */
export const corePopText = (p: Pick<CorePop, "core">): string => (p.core === "all" ? tx("game:celebrations.all4CoresClosed") : tx("game:celebrations.closed", { core: p.core[0]!.toUpperCase(), core2: p.core.slice(1) }));

/** A number counting up to `to`: where it is, `t` from 0 to 1 of the way through. Quick at first, then settling. */
export const countUp = (to: number, t: number): number => Math.round(to * (1 - (1 - Math.min(1, Math.max(0, t))) ** 3));
