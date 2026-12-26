// The badges list in Profile: every badge, earned ones with how many times (“× 5”) and locked ones greyed with how to
// earn them. Grouped by family in the catalogue’s order. Pure: the counts come from user_badges (written by game-sync
// and the league reset), the catalogue from BADGES.
import { formatNumber, t } from "./i18n.ts";
import { BADGES, type BadgeDef, type BadgeFamily } from "./game.ts";
import { inWeightUnit, weightWithUnit, type WeightUnit } from "./units.ts";

export type EarnedBadge = { code: string; count: number; firstEarnedAt: string | null };

export type BadgeRow = {
  id: string;
  name: string;
  family: BadgeFamily;
  /** The line on every row: the goal for a locked one; once earned, what the member did (badgeDoneLine). */
  how: string;
  earned: boolean;
  count: number;
  /** “× 5” from two times up; null for a locked badge or one earned once. */
  countLabel: string | null;
  /** The whole row for a screen reader. */
  accessibilityLabel: string;
};

export type BadgeSection = { family: BadgeFamily; title: string; rows: BadgeRow[] };

/** The order the families show in. */
const FAMILY_ORDER: Record<BadgeFamily, number> = { Consistency: 0, Strength: 1, Fuel: 2, Explorer: 3, Social: 4 };
const FAMILIES = (Object.keys(FAMILY_ORDER) as BadgeFamily[]).sort((a, b) => FAMILY_ORDER[a] - FAMILY_ORDER[b]);

export function familyTitle(family: BadgeFamily): string {
  return t(`game:badgeList.family.${family}`);
}

/** The volume badge's goal, as activityBadges in game-replay.ts awards it. The rule stays in kg; only the words convert. */
export const VOLUME_BADGE = { id: "strength-volume", kg: 25_000 } as const;

/**
 * How to earn a badge, in the member's weight unit. Only the volume badge names a weight. In pounds its goal is rounded
 * up to a whole pound, so lifting the figure shown always earns it. Kilos read the catalogue's words as before.
 */
export function badgeHow(def: Pick<BadgeDef, "id" | "how">, unit: WeightUnit = "kg"): string {
  if (def.id !== VOLUME_BADGE.id || unit === "kg") return def.how;
  return t("game:badgeList.liftTotalVolume", { weight: weightWithUnit(formatNumber(Math.ceil(inWeightUnit(VOLUME_BADGE.kg, unit) - 1e-9)), unit) });
}

/**
 * The line for an earned badge: what the member did (“You added your first friend”). Every badge in the catalogue has
 * one; how it is earned stands in only for a badge without. The volume badge says its weight in the member's unit.
 * The celebration and the earned row both use it; a locked row keeps the instruction.
 */
export function badgeDoneLine(def: Pick<BadgeDef, "id" | "how" | "done">, unit: WeightUnit = "kg"): string {
  if (def.id === VOLUME_BADGE.id && unit !== "kg") return t("game:badgeList.liftedTotalVolume", { weight: weightWithUnit(formatNumber(Math.ceil(inWeightUnit(VOLUME_BADGE.kg, unit) - 1e-9)), unit) });
  return def.done ?? badgeHow(def, unit);
}

/**
 * A badge as its celebration shows it (celebrationText): its name, and the done line in the member's weight unit, the
 * same line as its earned row on the Badges list. Undefined for a code not in the catalogue.
 */
export function celebratedBadge(code: string, unit: WeightUnit = "kg"): { name: string; how: string; done: string } | undefined {
  const def = BADGES.find((b) => b.id === code);
  return def ? { name: def.name, how: badgeHow(def, unit), done: badgeDoneLine(def, unit) } : undefined;
}

/** The streak each streak badge asks for, in days, as its “Reach a 14-day streak” line says. */
export const STREAK_BADGE_DAYS: Readonly<Record<string, number>> = { "consistency-7": 7, "consistency-14": 14, "consistency-30": 30, "consistency-100": 100, "consistency-365": 365 };

/**
 * Whether a streak badge that is not in the member's badges asks for a streak they have already reached (`streakDays`,
 * the longest they have had). Its row then never tells them to “Reach a 14-day streak” beside a longer streak: it says
 * what they did, and stays locked, because only the game gives badges (some streak badges are not given by anything
 * yet). Words only: no badge, XP or count changes.
 */
export function streakBadgeReached(id: string, streakDays: number): boolean {
  const days = STREAK_BADGE_DAYS[id];
  return days !== undefined && Number.isFinite(streakDays) && streakDays >= days;
}

function row(def: BadgeDef, earned: EarnedBadge | undefined, unit: WeightUnit, streakDays: number): BadgeRow {
  const count = earned ? Math.max(1, Math.floor(earned.count)) : 0;
  const countLabel = count >= 2 ? t("game:badgeList.count", { count }) : null;
  const reached = count === 0 && streakBadgeReached(def.id, streakDays);
  const how = count > 0 || reached ? badgeDoneLine(def, unit) : badgeHow(def, unit);
  return {
    id: def.id,
    name: def.name,
    family: def.family,
    how,
    earned: count > 0,
    count,
    countLabel,
    accessibilityLabel: count > 0
      ? t("game:badgeList.earnedA11y", { name: def.name, how, count })
      : reached
        ? t("game:badgeList.reachedA11y", { name: def.name, how })
        : t("game:badgeList.lockedA11y", { name: def.name, how }),
  };
}

/**
 * Every badge in the catalogue, earned first within each family, then locked, each in catalogue order. `streakDays`:
 * the member's longest streak (the higher of their best and current), so a streak badge they have passed never asks
 * them to reach it (streakBadgeReached).
 */
export function badgeSections(earned: EarnedBadge[], catalogue: BadgeDef[] = BADGES, unit: WeightUnit = "kg", streakDays = 0): BadgeSection[] {
  const byCode = new Map(earned.map((e) => [e.code, e]));
  return FAMILIES.map((family) => {
    const rows = catalogue.filter((b) => b.family === family).map((b) => row(b, byCode.get(b.id), unit, streakDays));
    return { family, title: familyTitle(family), rows: [...rows.filter((r) => r.earned), ...rows.filter((r) => !r.earned)] };
  }).filter((s) => s.rows.length > 0);
}

/** “6 of 27 earned”. Counts badges, not times. */
export function badgeProgress(sections: BadgeSection[]): { earned: number; total: number; line: string } {
  const rows = sections.flatMap((s) => s.rows);
  const n = rows.filter((r) => r.earned).length;
  return { earned: n, total: rows.length, line: t("game:badgeList.progress", { earned: n, total: rows.length }) };
}
