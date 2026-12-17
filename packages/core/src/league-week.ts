// The weekly league: who is in which, who moves up or down, and how ties go. Pure.
// The Monday job runs in the database (private.close_league and private.start_league_week, supabase/migrations), to
// these same rules. packages/api/tests/leagues.ts checks the two agree.
import { t } from "./i18n.ts";
import { isoWeekKey, LEAGUE_PROMOTED, LEAGUE_RELEGATED, LEAGUE_TIERS, type LeagueTier, leagueTierName } from "./game.ts";
import { ukDate } from "./time-zones.ts";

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

export type Place = { rank: number; /** Someone else has the same XP. */ tied: boolean };

/** The place each of these totals shows, best first: equal XP, equal place. Who moves up is still decided by rankLeague. */
export function sharedPlaces(xp: readonly number[]): Place[] {
  return xp.map((x) => ({ rank: xp.filter((y) => y > x).length + 1, tied: xp.filter((y) => y === x).length > 1 }));
}

/** "3", or "=3" when the place is shared. */
export const placeText = (p: Place) => `${p.tied ? "=" : ""}${p.rank}`;
/** The same, to be read out: "3rd", "Joint 3rd". */
export const spokenPlace = (p: Place) => `${p.tied ? "Joint " : ""}${ordinal(p.rank)}`;

/** Who moves, in a league of this size: "Top 7 go up", "Bottom 5 go down". Null where nobody does. */
export function cutLines(size: number, tier: LeagueTier): { up: string | null; down: string | null } {
  const cuts = leagueCuts(size);
  return {
    up: cuts.up === 0 || tier === LEAGUE_TIERS.at(-1) ? null : t("game:leagueWeek.n1stGoesUp", { count: cuts.up }),
    down: cuts.down === 0 || tier === LEAGUE_TIERS[0] ? null : t("game:leagueWeek.lastPlaceGoesDown", { count: cuts.down }),
  };
}

/** How a finished week went. `tier` is the league it was in, and `size` how many were in it. */
export type LeagueResult = { weekKey: string; rank: number; size: number | null; tier: LeagueTier; outcome: "promoted" | "stayed" | "demoted" };

const MOVED: Record<LeagueResult["outcome"], LeagueZone> = { promoted: "up", stayed: "stay", demoted: "down" };
/** The league a result leaves the member in. */
export const resultTier = (r: Pick<LeagueResult, "tier" | "outcome">): LeagueTier => tierAfter(r.tier, MOVED[r.outcome]);

/** The ISO week before this one, in the UK. */
export const lastWeekKey = (nowMs: number): string => isoWeekKey(ukDate(nowMs - 7 * 86_400_000));

/** Last week's result, until this week ends. An older one is null. */
export const freshResult = <T extends Pick<LeagueResult, "weekKey">>(last: T | null | undefined, nowMs: number): T | null => (last && last.weekKey === lastWeekKey(nowMs) ? last : null);

/**
 * The league a member is in now, from the reset to the screen. Last week's result decides: what is saved on the phone
 * can be from before the reset, so a league that has ended, or is not the one they moved to, is never shown.
 */
export function leagueNow<T extends { tier: LeagueTier; endsAt: number }>(x: { gameTier: LeagueTier; league: T | null | undefined; last: Pick<LeagueResult, "weekKey" | "tier" | "outcome"> | null | undefined; nowMs: number }): { tier: LeagueTier; league: T | null } {
  const running = x.league && x.league.endsAt > x.nowMs ? x.league : null;
  const last = freshResult(x.last, x.nowMs);
  const tier = last ? resultTier(last) : (running?.tier ?? x.gameTier);
  return { tier, league: running?.tier === tier ? running : null };
}

/** "3rd of 28", or "3rd" when the size is not known. */
export const finishedText = (r: Pick<LeagueResult, "rank" | "size">) => (r.size ? t("game:leagueWeek.of", { ordinal: ordinal(r.rank), r: r.size }) : ordinal(r.rank));

/** Last week in a line or two. Kind, whichever way it went. */
export function leagueResultText(r: Omit<LeagueResult, "weekKey">): { title: string; body: string } {
  const to = resultTier(r);
  if (r.outcome === "promoted") return { title: t("game:leagueWeek.youReUpTo", { to }), body: t("game:leagueWeek.in", { finishedText: finishedText(r), tier: leagueTierName(r.tier) }) };
  if (r.outcome === "stayed") return { title: t("game:leagueWeek.youHeld", { to, finishedText: finishedText(r) }), body: t("game:leagueWeek.aNewWeekHasStarted") };
  const up = leagueCuts(r.size ?? LEAGUE_SIZE).up;
  return { title: t("game:leagueWeek.backTo", { to }), body: (up > 1 ? t("game:leagueWeek.nextWeekMovesYouUpTop", { up }) : t("game:leagueWeek.nextWeekMovesYouUpFirstPlace")) };
}

/** "Ends in 3 days", "Ends in 5 hours". */
export function leagueEndsText(endsAt: number, nowMs: number): string {
  const hours = Math.max(0, Math.ceil((endsAt - nowMs) / 3_600_000));
  if (hours >= 48) return t("game:leagueWeek.endsInDays", { value: Math.floor(hours / 24) });
  if (hours > 24) return t("game:leagueWeek.endsIn1Day");
  return hours <= 1 ? t("game:leagueWeek.endsWithinTheHour") : t("game:leagueWeek.endsInHours", { hours });
}
