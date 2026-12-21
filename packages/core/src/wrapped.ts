// 4Core Wrapped: last month in story cards. Sessions, what was moved with a comparison, the most trained muscle, the
// best lift, the longest run of days, 4 Cores closed, the food logged most and a habit label. Built from the member's
// own rows as packages/api returns them (recap.ts has the shared pieces and the privacy rules). Pure.
//
// The top food is shown on the member's own screen only. Food data never leaves the member, so it has no picture.
// A month with too little logged gets a short set, and a month with nothing gets one honest card.
import { formatDate, formatNumber, t } from "./i18n.ts";
import { addDays } from "./goal-phases.ts";
import type { LogEntry } from "./log.ts";
import { liftCard, movedWords, muscleName, periodStats, storyCard, type PeriodInput, type PeriodStats, type Story, type StoryCard, type Who } from "./recap.ts";
import { METRIC } from "./units.ts";

/** Last month, "2026-11", from today's date (YYYY-MM-DD). */
export function previousMonth(today: string): string {
  const [y = 2026, m = 1] = today.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/** The first and last day of a month. */
export function monthRange(month: string): { from: string; to: string } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Choose a valid month");
  const [y = 2026, m = 1] = month.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { from: `${month}-01`, to: addDays(next, -1) };
}

/** Whether to offer Wrapped on its own: on the first of the month. */
export const isWrappedDay = (today: string) => today.endsWith("-01");

export const monthLabel = (month: string) => formatDate(Date.parse(`${month}-15T12:00:00Z`), { month: "long", year: "numeric", timeZone: "UTC" });

export type HabitId = "earlyRiser" | "hydrationHero" | "consistent";

/** Fewer days than this and a month gets no habit label: it would not be true yet. */
export const HABIT_MIN_DAYS = 12;
/** Fewer days than this and the month is a short one. */
export const WRAPPED_FULL_DAYS = 4;

export type WrappedStats = PeriodStats & { month: string; topFood: string | null; earlyDays: number; habit: HabitId | null };

export function wrappedStats(input: Omit<PeriodInput, "from" | "to"> & { month: string; foods: readonly LogEntry[] }): WrappedStats {
  const { from, to } = monthRange(input.month);
  const s = periodStats({ ...input, from, to });
  const foods = input.foods.filter((f) => f.date >= from && f.date <= to && f.kind === "food");
  const counts = new Map<string, number>();
  const firstTime = new Map<string, string>();
  for (const f of input.foods.filter((f) => f.date >= from && f.date <= to)) {
    const at = firstTime.get(f.date);
    if (!at || f.time < at) firstTime.set(f.date, f.time);
  }
  for (const f of foods) counts.set(f.name, (counts.get(f.name) ?? 0) + 1);
  const topFood = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  const earlyDays = [...firstTime.values()].filter((time) => time < "08:00").length;
  let habit: HabitId | null = null;
  if (s.activeDays >= HABIT_MIN_DAYS) {
    if (earlyDays >= s.activeDays * 0.6) habit = "earlyRiser";
    else if (s.closedDays.hydration >= s.activeDays * 0.7) habit = "hydrationHero";
    else habit = "consistent";
  }
  return { ...s, month: input.month, topFood, earlyDays, habit };
}

export function wrappedStory(s: WrappedStats, who: Who): Story {
  const date = monthLabel(s.month);
  const units = who.units ?? METRIC;
  const n = (x: number) => formatNumber(x);
  if (s.activeDays === 0 && !s.coresClosed) {
    return { level: "empty", label: date, cards: [storyCard("empty", { eyebrow: date, value: t("recap:empty.month.value"), title: t("recap:empty.month.title"), detail: t("recap:empty.month.detail") }, { who, date, shareable: false })] };
  }
  const cards: StoryCard[] = [];
  if (s.sessions)
    cards.push(
      storyCard(
        "sessions",
        { eyebrow: t("recap:wrapped.sessionsEyebrow"), value: n(s.sessions), title: t("recap:sessions.title", { count: s.sessions }), detail: t("recap:sessions.activeDays", { count: s.activeDays }) },
        { who, date, shareable: s.sharedSessions > 0, shareAs: { value: n(s.sharedSessions), title: t("recap:sessions.title", { count: s.sharedSessions }) } },
      ),
    );
  const moved = movedWords(s.volumeKg, s.distanceKm, units);
  if (moved) {
    // Without Strava, the picture may tell a different total, or none at all.
    const sharedMoved = movedWords(s.sharedVolumeKg, s.sharedDistanceKm, units);
    cards.push(storyCard("moved", { eyebrow: t("recap:moved.eyebrow"), ...moved }, { who, date, shareable: sharedMoved !== null, ...(sharedMoved ? { shareAs: sharedMoved } : {}) }));
  }
  if (s.topMuscle) cards.push(storyCard("muscle", { eyebrow: t("recap:muscle.eyebrow"), value: muscleName(s.topMuscle), title: t("recap:muscle.title"), detail: t("recap:muscle.detail") }, { who, date, shareable: true }));
  const lift = liftCard(s, who, date, "month");
  if (lift) cards.push(lift);
  if (s.longestRun > 1) cards.push(storyCard("streak", { eyebrow: t("recap:wrapped.runEyebrow"), value: n(s.longestRun), title: t("recap:wrapped.runTitle", { count: s.longestRun }), detail: t("recap:wrapped.runDetail") }, { who, date, shareable: true }));
  if (s.hasCores)
    cards.push(storyCard("cores", { eyebrow: t("recap:cores.eyebrow"), value: n(s.coresClosed), title: t("recap:wrapped.coresTitle", { count: s.coresClosed }), detail: s.perfectDays ? t("recap:cores.perfect", { count: s.perfectDays }) : t("recap:cores.noPerfect") }, { who, date, shareable: s.coresClosed > 0 }));
  if (s.topFood) cards.push(storyCard("food", { eyebrow: t("recap:food.eyebrow"), value: s.topFood, title: t("recap:food.title"), detail: t("recap:food.detail") }, { who, date, shareable: false }));
  if (s.habit) cards.push(storyCard("habit", { eyebrow: t("recap:habit.eyebrow"), value: t(`recap:habit.${s.habit}.value`), title: t(`recap:habit.${s.habit}.title`), detail: t(`recap:habit.${s.habit}.detail`) }, { who, date, shareable: true }));
  return { level: s.activeDays < WRAPPED_FULL_DAYS ? "sparse" : "full", label: date, cards };
}
