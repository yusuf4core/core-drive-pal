// The weekly recap: last week told in a few story cards (4 Cores closed, sessions, best lift, streak and XP), then one
// tip picked by fixed rules over the week's numbers. The tip is never an AI coach use. Wrapped (wrapped.ts) uses the
// same pieces for a month. Pure.
//
// The numbers come from rows the member already has, as packages/api returns them: finished workouts, XP events and
// the daily 4 Cores. Nothing is made up: a card with nothing behind it is left out, and a week with nothing logged is
// one honest card.
//
// Sharing: each card carries the words for its picture, or null when it never leaves the phone. A shared picture has
// a first name only (none under 16), and never weight, body measurements, calories, macros or anything from Strava.
// Strava sessions are counted on the member's own screen, and left out of every total on a picture.
import { formatDate, formatNumber, t } from "./i18n.ts";
import { addDays } from "./goal-phases.ts";
import { ukDate } from "./time-zones.ts";
import { weekWindow, type WeekSetting } from "./week-start.ts";
import type { WorkoutEntry, LoggedExercise } from "./programmes.ts";
import { est1RM } from "./programmes.ts";
import { exerciseById, canonicalExerciseId } from "./exercises.ts";
import { isAssistedExercise } from "./tracking.ts";
import { sharedWithOthers } from "./activity-sources.ts";
import { setsVolume } from "./workout-session.ts";
import { weightsForExercise } from "./muscle-map.ts";
import { REGION_LABELS, type MuscleRegion } from "./muscle-regions.ts";
import { countNoun, LIFT_LADDER, type ComparisonObject } from "./share.ts";
import { shareName } from "./share-cards.ts";
import { formatDistance, formatTonnage, weightValue, METRIC, type Units } from "./units.ts";
import type { CoreId } from "./cores.ts";

// ---------------------------------------------------------------- Inputs

/** An XP event as packages/api lists it (listXpEvents). */
export type RecapXpRow = { event_on: string; xp: number; type: string };
/** A day of the 4 Cores as packages/api lists it (listDailyProgress). */
export type RecapCoresRow = { day: string; energy_pct: number; performance_pct: number; hydration_pct: number; recovery_pct: number };

export type PeriodInput = {
  /** First and last day, YYYY-MM-DD, both counted. */
  from: string;
  to: string;
  /** Finished workouts in the period (listWorkouts). Anything outside it is ignored. */
  workouts: readonly WorkoutEntry[];
  /** Finished workouts before the period (listWorkoutHistory), to tell a new best from an old one. */
  earlier: readonly WorkoutEntry[];
  xp: readonly RecapXpRow[];
  cores: readonly RecapCoresRow[];
};

export type Who = { firstName: string | null | undefined; age: number; units?: Units | undefined };

// ---------------------------------------------------------------- Numbers

export type BestLift = {
  exerciseId: string;
  name: string;
  weightKg: number;
  reps: number;
  /** Beats every set of this exercise logged before the period. */
  isBest: boolean;
  /** Kilos more than the heaviest set before the period, or null when there was none. */
  gainKg: number | null;
};

export type PeriodStats = {
  from: string;
  to: string;
  /** Days with anything logged: an XP event or a finished workout. */
  activeDays: number;
  sessions: number;
  /** Sessions that may go on a picture: everything but Strava. */
  sharedSessions: number;
  /** Working sets of strength exercises. */
  workingSets: number;
  coresClosed: number;
  perfectDays: number;
  /** Days each core closed. */
  closedDays: Record<CoreId, number>;
  /** Whether any 4 Cores were recorded at all, closed or not. */
  hasCores: boolean;
  xp: number;
  /** The most days in a row with something logged. */
  longestRun: number;
  volumeKg: number;
  distanceKm: number;
  /** The same two, without Strava, for pictures. */
  sharedVolumeKg: number;
  sharedDistanceKm: number;
  bestLift: BestLift | null;
  /** The lift that went up the most on its best before the period, for under 18s. */
  mostImproved: BestLift | null;
  topMuscle: MuscleRegion | null;
};

const inRange = (date: string, from: string, to: string) => date >= from && date <= to;
const CORE_IDS: readonly CoreId[] = ["energy", "performance", "hydration", "recovery"];
const PCT: Record<CoreId, keyof RecapCoresRow> = { energy: "energy_pct", performance: "performance_pct", hydration: "hydration_pct", recovery: "recovery_pct" };

const working = (e: LoggedExercise) => e.sets.filter((s) => s.done && s.setType !== "warmup");

/** A lift that can be a best: a loaded strength exercise, never assisted or timed. */
function liftable(e: LoggedExercise): boolean {
  const meta = exerciseById(canonicalExerciseId(e.exerciseId, e.name));
  if (isAssistedExercise(meta) || meta?.unit) return false;
  return (meta?.trackingType ?? "strength") === "strength";
}

/** The heaviest loaded working set of each exercise, by estimated one-rep max. */
function bestSets(workouts: readonly WorkoutEntry[]): Map<string, { name: string; weightKg: number; reps: number; e1rm: number; heaviest: number }> {
  const out = new Map<string, { name: string; weightKg: number; reps: number; e1rm: number; heaviest: number }>();
  for (const w of workouts)
    for (const e of w.exercises) {
      if (!liftable(e)) continue;
      const id = canonicalExerciseId(e.exerciseId, e.name);
      for (const s of working(e)) {
        if (s.weightKg <= 0 || s.reps <= 0) continue;
        const prev = out.get(id);
        const e1rm = est1RM(s.weightKg, s.reps);
        const heaviest = Math.max(prev?.heaviest ?? 0, s.weightKg);
        if (!prev || e1rm > prev.e1rm) out.set(id, { name: e.name, weightKg: s.weightKg, reps: s.reps, e1rm, heaviest });
        else out.set(id, { ...prev, heaviest });
      }
    }
  return out;
}

/** Days in a row, counted over a list of distinct sorted dates. */
function longestRunOf(days: readonly string[]): number {
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function periodStats(input: PeriodInput): PeriodStats {
  const { from, to } = input;
  const workouts = input.workouts.filter((w) => inRange(w.date, from, to));
  const shared = workouts.filter((w) => !w.cardio || sharedWithOthers(w.cardio.source));
  const xp = input.xp.filter((x) => inRange(x.event_on, from, to));
  const days = [...new Set([...xp.map((x) => x.event_on), ...workouts.map((w) => w.date)])].sort();

  // The 4 Cores of each day: the day's saved rings, or its core_closed XP events, whichever shows more.
  const closedDays: Record<CoreId, number> = { energy: 0, performance: 0, hydration: 0, recovery: 0 };
  let coresClosed = 0;
  let perfectDays = 0;
  const rows = new Map(input.cores.filter((r) => inRange(r.day, from, to)).map((r) => [r.day, r]));
  const fromXp = new Map<string, number>();
  for (const x of xp) if (x.type === "core_closed") fromXp.set(x.event_on, Math.min(4, (fromXp.get(x.event_on) ?? 0) + 1));
  for (const day of new Set([...rows.keys(), ...fromXp.keys()])) {
    const row = rows.get(day);
    const closed = row ? CORE_IDS.filter((id) => Number(row[PCT[id]]) >= 100) : [];
    const n = Math.max(closed.length, fromXp.get(day) ?? 0);
    coresClosed += n;
    if (n === 4) perfectDays++;
    for (const id of closed) closedDays[id]++;
  }

  const volume = (list: readonly WorkoutEntry[]) => Math.round(list.reduce((n, w) => n + (w.exercises.length ? setsVolume(w.exercises) : 0), 0));
  const distance = (list: readonly WorkoutEntry[]) => Math.round(list.reduce((n, w) => n + (w.cardio?.distanceKm ?? 0), 0) * 100) / 100;

  const before = bestSets(input.earlier.filter((w) => w.date < from));
  const now = bestSets(workouts);
  let bestLift: BestLift | null = null;
  let mostImproved: BestLift | null = null;
  for (const [id, s] of now) {
    const old = before.get(id);
    const lift: BestLift = { exerciseId: id, name: s.name, weightKg: s.weightKg, reps: s.reps, isBest: !!old && s.e1rm > old.e1rm, gainKg: old ? Math.round((s.heaviest - old.heaviest) * 10) / 10 : null };
    if (!bestLift || s.e1rm > (now.get(bestLift.exerciseId)?.e1rm ?? 0)) bestLift = lift;
    if (lift.gainKg !== null && lift.gainKg > 0 && (!mostImproved || lift.gainKg > (mostImproved.gainKg ?? 0))) mostImproved = lift;
  }

  const muscles = new Map<MuscleRegion, number>();
  let workingSets = 0;
  for (const w of workouts)
    for (const e of w.exercises) {
      const n = working(e).length;
      workingSets += n;
      for (const m of weightsForExercise(e.exerciseId, e.name)) if (m.weight >= 1) muscles.set(m.region, (muscles.get(m.region) ?? 0) + n);
    }
  const topMuscle = [...muscles.entries()].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;

  return {
    from,
    to,
    activeDays: days.length,
    sessions: workouts.length,
    sharedSessions: shared.length,
    workingSets,
    coresClosed,
    perfectDays,
    closedDays,
    hasCores: rows.size > 0 || fromXp.size > 0,
    xp: xp.reduce((n, x) => n + Math.max(0, x.xp), 0),
    longestRun: longestRunOf(days),
    volumeKg: volume(workouts),
    distanceKm: distance(workouts),
    sharedVolumeKg: volume(shared),
    sharedDistanceKm: distance(shared),
    bestLift,
    mostImproved,
    topMuscle,
  };
}

// ---------------------------------------------------------------- Cards

export type StoryCardId = "cores" | "sessions" | "lift" | "streak" | "xp" | "tip" | "moved" | "muscle" | "food" | "habit" | "empty";

/** The words on a card's picture. Never food, weight, body, calories or anything from Strava. */
export type StoryShare = { firstName: string | null; date: string; eyebrow: string; value: string; title: string; detail: string; art: ComparisonObject | null };

export type StoryCard = {
  id: StoryCardId;
  eyebrow: string;
  /** The big figure or word. */
  value: string;
  title: string;
  detail: string;
  /** Artwork for a comparison, drawn by the share scene. */
  art: ComparisonObject | null;
  /** The whole card as one sentence, for a screen reader. */
  sentence: string;
  /** The picture's words, or null when this card stays on the phone. */
  share: StoryShare | null;
};

/** How much there was to tell: a full set, a short one, or nothing. */
export type StoryLevel = "full" | "sparse" | "empty";

export type Story = { level: StoryLevel; label: string; cards: StoryCard[] };

const sentenceOf = (c: Pick<StoryCard, "eyebrow" | "value" | "title" | "detail">) => `${c.eyebrow}: ${c.value}, ${c.title}. ${c.detail}`;

/** Builds a card, with the picture's words when it may be shared. `shareAs` changes what the picture says. */
export function storyCard(
  id: StoryCardId,
  words: { eyebrow: string; value: string; title: string; detail: string; art?: ComparisonObject | null },
  share: { who: Who; date: string; shareable: boolean; shareAs?: Partial<Pick<StoryShare, "value" | "title" | "detail" | "art">> },
): StoryCard {
  const art = words.art ?? null;
  const card = { id, eyebrow: words.eyebrow, value: words.value, title: words.title, detail: words.detail, art };
  return {
    ...card,
    sentence: sentenceOf(card),
    share: share.shareable ? { firstName: shareName(share.who.firstName, share.who.age), date: share.date, eyebrow: words.eyebrow, value: words.value, title: words.title, detail: words.detail, art, ...share.shareAs } : null,
  };
}

const n = (x: number) => formatNumber(x);
const day = (date: string, o: Intl.DateTimeFormatOptions) => formatDate(Date.parse(`${date}T12:00:00Z`), { ...o, timeZone: "UTC" });

/** "15 to 21 Dec 2026", or "28 Dec 2026 to 3 Jan 2027" across a year. */
export function weekLabel(from: string, to: string): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return t("recap:week.label", { from: day(from, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }), to: day(to, { day: "numeric", month: "short", year: "numeric" }) });
}

/** The heaviest set as the member reads it: "100 kg × 5". */
export function liftText(l: Pick<BestLift, "weightKg" | "reps">, units: Units = METRIC): string {
  return t("recap:lift.set", { weight: `${formatNumber(weightValue(l.weightKg, units.weight, units.weight === "lb" ? 1 : 2))} ${units.weight}`, reps: l.reps });
}

/**
 * The best lift card. Adults see their strongest set. Under 18s see a lift only as their own progress, the kilos added
 * on their best before, and otherwise the working sets they did. Null when there was nothing to show.
 */
export function liftCard(s: PeriodStats, who: Who, date: string, period: "week" | "month"): StoryCard | null {
  const units = who.units ?? METRIC;
  const eyebrow = t("recap:lift.eyebrow");
  if (who.age > 0 && who.age < 18) {
    const up = s.mostImproved;
    if (up && up.gainKg) return storyCard("lift", { eyebrow: t("recap:lift.progressEyebrow"), value: t("recap:lift.gain", { weight: `${formatNumber(weightValue(up.gainKg, units.weight, 1))} ${units.weight}` }), title: up.name, detail: t(`recap:lift.progressDetail.${period}`) }, { who, date, shareable: true });
    if (!s.workingSets) return null;
    return storyCard("lift", { eyebrow: t("recap:lift.setsEyebrow"), value: n(s.workingSets), title: t("recap:lift.workingSets", { count: s.workingSets }), detail: t("recap:lift.setsDetail") }, { who, date, shareable: true });
  }
  const b = s.bestLift;
  if (!b) return null;
  return storyCard("lift", { eyebrow, value: liftText(b, units), title: b.name, detail: b.isBest ? t("recap:lift.newBest") : t(`recap:lift.strongest.${period}`) }, { who, date, shareable: true });
}

// ---------------------------------------------------------------- Weekly recap

/** Today for the recap and Wrapped: the UK date, as the rest of the game, so Monday and the 1st start at UK midnight. */
export const recapToday = (nowMs: number): string => ukDate(nowMs);

/** Last week, the one the recap tells: the member's week before the one `today` is in. */
export function recapWeek(today: string, setting: WeekSetting): { from: string; to: string } {
  const now = weekWindow(today, setting);
  const last = weekWindow(addDays(now.first, -1), setting);
  return { from: last.countFrom, to: addDays(now.countFrom, -1) };
}

/** Whether to offer the recap on its own: on the first day of the member's week. */
export const isRecapDay = (today: string, setting: WeekSetting) => weekWindow(today, setting).first === today;

export type TipId = "start" | "logMore" | "rest" | "hydration" | "recovery" | "energy" | "plan" | "steady";

/**
 * One tip for next week, from fixed rules over the week's numbers. The first rule that holds wins. Plain lines only:
 * nothing about eating less, weight or bodies, and never an AI use.
 */
export function weeklyTip(s: PeriodStats, plannedDays: number | null): TipId {
  if (s.activeDays === 0) return "start";
  if (s.activeDays <= 1) return "logMore";
  if (s.activeDays >= 7 && s.sessions >= 6) return "rest";
  if (s.hasCores && s.closedDays.hydration < 3) return "hydration";
  if (s.hasCores && s.closedDays.recovery < 3) return "recovery";
  if (plannedDays && s.sessions < plannedDays) return "plan";
  if (s.hasCores && s.closedDays.energy < 3) return "energy";
  return "steady";
}

export type RecapInput = PeriodInput & { who: Who; streakDays: number; plannedDays?: number | null };

export function weeklyRecap(input: RecapInput): Story {
  const s = periodStats(input);
  const { who } = input;
  const date = weekLabel(s.from, s.to);
  const tipCard = (tip: TipId): StoryCard => storyCard("tip", { eyebrow: t("recap:tip.eyebrow"), value: t(`recap:tip.${tip}.value`), title: t(`recap:tip.${tip}.title`), detail: t(`recap:tip.${tip}.detail`, { planned: input.plannedDays ?? 0 }) }, { who, date, shareable: false });
  if (s.activeDays === 0 && !s.coresClosed) {
    return { level: "empty", label: date, cards: [storyCard("empty", { eyebrow: t("recap:week.eyebrow"), value: t("recap:empty.week.value"), title: t("recap:empty.week.title"), detail: t("recap:empty.week.detail") }, { who, date, shareable: false }), tipCard("start")] };
  }
  const cards: StoryCard[] = [];
  if (s.hasCores)
    cards.push(storyCard("cores", { eyebrow: t("recap:cores.eyebrow"), value: n(s.coresClosed), title: t("recap:cores.ofWeek", { count: s.coresClosed, total: n(28) }), detail: s.perfectDays ? t("recap:cores.perfect", { count: s.perfectDays }) : t("recap:cores.noPerfect") }, { who, date, shareable: s.coresClosed > 0 }));
  if (s.sessions)
    cards.push(
      storyCard(
        "sessions",
        { eyebrow: t("recap:sessions.eyebrow"), value: n(s.sessions), title: t("recap:sessions.title", { count: s.sessions }), detail: t("recap:sessions.activeDays", { count: s.activeDays }) },
        { who, date, shareable: s.sharedSessions > 0, shareAs: { value: n(s.sharedSessions), title: t("recap:sessions.title", { count: s.sharedSessions }) } },
      ),
    );
  const lift = liftCard(s, who, date, "week");
  if (lift) cards.push(lift);
  cards.push(
    storyCard(
      "streak",
      { eyebrow: t("recap:streak.eyebrow"), value: n(input.streakDays), title: t("recap:streak.title", { count: input.streakDays }), detail: t("recap:streak.activeDays", { count: s.activeDays }) },
      { who, date, shareable: input.streakDays > 0 },
    ),
  );
  if (s.xp) cards.push(storyCard("xp", { eyebrow: t("recap:xp.eyebrow"), value: n(s.xp), title: t("recap:xp.title"), detail: t("recap:xp.detail") }, { who, date, shareable: true }));
  cards.push(tipCard(weeklyTip(s, input.plannedDays ?? null)));
  return { level: s.activeDays <= 1 ? "sparse" : "full", label: date, cards };
}

// ---------------------------------------------------------------- Comparisons

/** "2 small cars", "a grand piano": the heaviest object the total covers at least once. */
export function liftComparison(kg: number): { art: ComparisonObject; what: string } {
  const pick = [...LIFT_LADDER].reverse().find((o) => Math.floor(kg / o.kg) >= 1) ?? LIFT_LADDER[0]!;
  const count = Math.floor(kg / pick.kg);
  return { art: pick.object, what: count < 1 ? t("share:share.partOf", { article: pick.article, singular: pick.singular }) : countNoun(count, pick.singular, pick.plural, pick.article) };
}

/** "34 football pitches" laid end to end. */
export function distanceComparison(km: number): { art: ComparisonObject; what: string } {
  const pitches = Math.round(km * 10);
  return { art: "football-pitch", what: pitches < 1 ? t("share:share.underAFootballPitch") : countNoun(pitches, t("share:share.footballPitch"), t("share:share.footballPitches")) };
}

/** The total moved, in the member's units, with what it compares to. Null when there was nothing. */
export function movedWords(volumeKg: number, distanceKm: number, units: Units = METRIC): { value: string; title: string; detail: string; art: ComparisonObject } | null {
  if (volumeKg > 0) {
    const c = liftComparison(volumeKg);
    return { value: formatTonnage(volumeKg, units.weight), title: t("recap:moved.lifted"), detail: t("recap:moved.liftedLike", { what: c.what }), art: c.art };
  }
  if (distanceKm > 0) {
    const c = distanceComparison(distanceKm);
    return { value: formatDistance(distanceKm, units.distance, 1), title: t("recap:moved.covered"), detail: t("recap:moved.coveredLike", { what: c.what }), art: c.art };
  }
  return null;
}

export const muscleName = (r: MuscleRegion) => REGION_LABELS[r];
