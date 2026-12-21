// 4Core Wrapped: last month in story cards. Sessions, what was moved with a comparison, the most trained muscle, the
// best lift, the longest run of days, 4 Cores closed, the food logged most and a habit label. Built from the member's
// own rows as packages/api returns them (recap.ts has the shared pieces and the privacy rules). Pure.
//
// The top food and the Early Riser habit (worked out from food log times) show on the member’s own screen only: food
// data never leaves the member, so they have no picture. Every number on a picture is worked out without Strava.
// A month with too little logged gets a short set, and a month with nothing gets one honest card.
import { formatDate, formatNumber, t } from "./i18n.ts";
import { addDays } from "./goal-phases.ts";
import type { LogEntry } from "./log.ts";
import { coresWords, liftCard, movedWords, muscleName, pairedCard, periodStats, sessionsWords, storyCard, type CardWords, type PeriodInput, type PeriodStats, type Story, type StoryCard, type Tally, type Who } from "./recap.ts";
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

export type WrappedStats = PeriodStats & {
  month: string;
  topFood: string | null;
  earlyDays: number;
  /** The habit on the member's own screen. */
  habit: HabitId | null;
  /**
   * The habit a picture may name: worked out from the shared numbers, and never the Early Riser, which comes from the
   * times on food logs (food data never leaves the member).
   */
  sharedHabit: HabitId | null;
};

/** A habit label from the month's numbers, or null for a month with too few days to say. */
export function habitOf(x: Pick<Tally, "activeDays" | "closedDays">, earlyDays: number | null): HabitId | null {
  if (x.activeDays < HABIT_MIN_DAYS) return null;
  if (earlyDays !== null && earlyDays >= x.activeDays * 0.6) return "earlyRiser";
  if (x.closedDays.hydration >= x.activeDays * 0.7) return "hydrationHero";
  return "consistent";
}

export function wrappedStats(input: Omit<PeriodInput, "from" | "to"> & { month: string; foods: readonly LogEntry[] }): WrappedStats {
  const { from, to } = monthRange(input.month);
  const s = periodStats({ ...input, from, to });
  const inMonth = input.foods.filter((f) => f.date >= from && f.date <= to);
  const counts = new Map<string, number>();
  const firstTime = new Map<string, string>();
  for (const f of inMonth) {
    const at = firstTime.get(f.date);
    if (!at || f.time < at) firstTime.set(f.date, f.time);
    if (f.kind === "food") counts.set(f.name, (counts.get(f.name) ?? 0) + 1);
  }
  const topFood = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  const earlyDays = [...firstTime.values()].filter((time) => time < "08:00").length;
  return { ...s, month: input.month, topFood, earlyDays, habit: habitOf(s, earlyDays), sharedHabit: habitOf(s.shared, null) };
}

const habitWords = (h: HabitId): CardWords => ({ eyebrow: t("recap:habit.eyebrow"), value: t(`recap:habit.${h}.value`), title: t(`recap:habit.${h}.title`), detail: t(`recap:habit.${h}.detail`) });

export function wrappedStory(s: WrappedStats, who: Who): Story {
  const date = monthLabel(s.month);
  const units = who.units ?? METRIC;
  const n = (x: number) => formatNumber(x);
  if (s.activeDays === 0 && !s.coresClosed) {
    return { level: "empty", label: date, cards: [storyCard("empty", { eyebrow: t("recap:month.eyebrow"), value: t("recap:empty.month.value"), title: t("recap:empty.month.title"), detail: t("recap:empty.month.detail") }, { who, date, shareable: false })] };
  }
  // The habit is shared only when the picture would name the same one the screen does, worked out without Strava.
  const habitShared = s.habit !== null && s.habit !== "earlyRiser" && s.sharedHabit === s.habit;
  const cards = [
    pairedCard("sessions", sessionsWords(t("recap:wrapped.sessionsEyebrow")), s, who, date),
    pairedCard("moved", (x) => {
      const m = movedWords(x.volumeKg, x.distanceKm, units);
      return m ? { eyebrow: t("recap:moved.eyebrow"), ...m } : null;
    }, s, who, date),
    pairedCard("muscle", (x) => (x.topMuscle ? { eyebrow: t("recap:muscle.eyebrow"), value: muscleName(x.topMuscle), title: t("recap:muscle.title"), detail: t("recap:muscle.detail") } : null), s, who, date),
    liftCard(s, who, date, "month"),
    pairedCard("streak", (x) => (x.longestRun > 1 ? { eyebrow: t("recap:wrapped.runEyebrow"), value: n(x.longestRun), title: t("recap:wrapped.runTitle", { count: x.longestRun }), detail: t("recap:wrapped.runDetail") } : null), s, who, date),
    pairedCard("cores", coresWords((count) => t("recap:wrapped.coresTitle", { count })), s, who, date),
    s.topFood ? storyCard("food", { eyebrow: t("recap:food.eyebrow"), value: s.topFood, title: t("recap:food.title"), detail: t("recap:food.detail") }, { who, date, shareable: false }) : null,
    s.habit ? storyCard("habit", habitWords(s.habit), { who, date, shareable: habitShared, stravaLeftOut: s.hasPrivate && s.habit !== "earlyRiser" && !habitShared }) : null,
  ].filter((c): c is StoryCard => c !== null);
  return { level: s.activeDays < WRAPPED_FULL_DAYS ? "sparse" : "full", label: date, cards };
}
