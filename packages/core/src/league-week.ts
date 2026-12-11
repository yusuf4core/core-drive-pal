// The weekly league: who is in which, who moves up or down, and how ties go. Pure.
// The Monday job runs in the database (private.close_league and private.start_league_week, supabase/migrations), to
// these same rules. packages/api/tests/leagues.ts checks the two agree.
import { LEAGUE_PROMOTED, LEAGUE_RELEGATED, LEAGUE_TIERS, type LeagueTier } from "./game.ts";

export const LEAGUE_SIZE = 30;
/** From this many members, the full 7 up and 5 down. */
export const FULL_ZONES_FROM = 20;

export type LeagueEntry = {
  id: string;
  weeklyXp: number;
  /** When they reached that XP, in ms. Earlier wins a tie. */
  reachedAt: number;
  /** When they joined this league, in ms. */
  joinedAt: number;
};

export type LeagueZone = "up" | "stay" | "down";
export type RankedEntry<T> = T & { rank: number; zone: LeagueZone };

/** How many move up and down in a league of this size: a smaller league moves the same share, so the zones never meet. */
export function leagueCuts(size: number): { up: number; down: number } {
  if (size >= FULL_ZONES_FROM) return { up: LEAGUE_PROMOTED, down: LEAGUE_RELEGATED };
  if (size < 2) return { up: 0, down: 0 };
  return { up: Math.max(1, Math.round((size * LEAGUE_PROMOTED) / LEAGUE_SIZE)), down: Math.floor((size * LEAGUE_RELEGATED) / LEAGUE_SIZE) };
}

/**
 * The table, best first. A tie goes to whoever reached the total first, then whoever joined first.
 * Nobody moves up on 0 XP. A member who joined after the week began can move up, but never down.
 */
export function rankLeague<T extends LeagueEntry>(members: readonly T[], startsAt: number, tier: LeagueTier): Array<RankedEntry<T>> {
  return [...members]
    .sort((a, b) => b.weeklyXp - a.weeklyXp || a.reachedAt - b.reachedAt || a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1))
    .map((m, i) => ({ ...m, rank: i + 1, zone: zoneAt({ ...m, rank: i + 1 }, members.length, startsAt, tier) }));
}

/** Where a place in the table leads, in a league of this size. */
export function zoneAt(m: { rank: number; weeklyXp: number; joinedAt: number }, size: number, startsAt: number, tier: LeagueTier): LeagueZone {
  const cuts = leagueCuts(size);
  if (m.rank <= cuts.up && m.weeklyXp > 0 && tier !== LEAGUE_TIERS.at(-1)) return "up";
  if (m.rank > size - cuts.down && m.joinedAt <= startsAt && tier !== LEAGUE_TIERS[0]) return "down";
  return "stay";
}

export const tierAfter = (tier: LeagueTier, zone: LeagueZone): LeagueTier => LEAGUE_TIERS[LEAGUE_TIERS.indexOf(tier) + (zone === "up" ? 1 : zone === "down" ? -1 : 0)] ?? tier;

/** One tier's members into leagues of up to 30, closest in level together, as even in size as they can be. */
export function splitIntoLeagues<T extends { id: string; level: number }>(members: readonly T[], size = LEAGUE_SIZE): T[][] {
  const sorted = [...members].sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1));
  const groups = Math.ceil(sorted.length / size);
  const out: T[][] = [];
  let from = 0;
  for (let g = 0; g < groups; g += 1) {
    const n = Math.floor(sorted.length / groups) + (g < sorted.length % groups ? 1 : 0);
    out.push(sorted.slice(from, from + n));
    from += n;
  }
  return out;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  const end = tens >= 11 && tens <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${end}`;
}

/** Last week in a line or two. */
export function leagueResultText(r: { rank: number; tier: LeagueTier; outcome: "promoted" | "stayed" | "demoted" }): { title: string; body: string } {
  const title = `You finished ${ordinal(r.rank)}`;
  if (r.outcome === "promoted") return { title, body: `You’re up to ${tierAfter(r.tier, "up")}.` };
  if (r.outcome === "demoted") return { title, body: `You’re in ${tierAfter(r.tier, "down")} this week. A fresh start.` };
  return { title, body: `You stay in ${r.tier}.` };
}

/** "Ends in 3 days", "Ends in 5 hours". */
export function leagueEndsText(endsAt: number, nowMs: number): string {
  const hours = Math.max(0, Math.ceil((endsAt - nowMs) / 3_600_000));
  if (hours >= 48) return `Ends in ${Math.floor(hours / 24)} days`;
  if (hours > 24) return "Ends in 1 day";
  return hours <= 1 ? "Ends within the hour" : `Ends in ${hours} hours`;
}
