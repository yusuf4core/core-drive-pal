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

/** An XP event as packages/api lists it. `event_key` names the core for a core_closed event ("core-energy-<date>"). */
export type RecapXpRow = { event_on: string; xp: number; type: string; event_key?: string | null };
/** A day of the 4 Cores as packages/api lists it (listDailyProgress). */
export type RecapCoresRow = { day: string; energy_pct: number; performance_pct: number; hydration_pct: number; recovery_pct: number };

export type PeriodInput = {
  /** First and last day, YYYY-MM-DD, both counted. */
  from: string;
  to: string;
  /** Finished workouts in the period (listWorkouts). Anything outside it is ignored. */
  workouts: readonly RecapWorkout[];
  /** Finished workouts before the period, to tell a new best from an old one. */
  earlier: readonly RecapWorkout[];
  xp: readonly RecapXpRow[];
  cores: readonly RecapCoresRow[];
};

/** A finished workout, with the app it was imported from when it was (the workouts row's imported_from). */
export type RecapWorkout = WorkoutEntry & { importedFrom?: string | null };

export type Who = { firstName: string | null | undefined; age: number; units?: Units | undefined };

/**
 * Whether a workout may be counted on a picture others see: never a Strava one, whether the import is marked on the
 * workout (imported_from) or on its cardio session (source). Both go through the one Strava check.
 */
export const mayShareWorkout = (w: RecapWorkout): boolean => sharedWithOthers(w.importedFrom) && sharedWithOthers(w.cardio?.source);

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

/** The numbers worked out from one list of workouts and the period's XP and 4 Cores. */
export type Tally = {
  /** Days with anything logged: an XP event or a finished workout. */
  activeDays: number;
  sessions: number;
  /** Working sets of every exercise. */
  workingSets: number;
  coresClosed: number;
  perfectDays: number;
  /** Days each core closed. */
  closedDays: Record<CoreId, number>;
  /** The most days in a row with something logged. */
  longestRun: number;
  volumeKg: number;
  distanceKm: number;
  bestLift: BestLift | null;
  /** The lift that went up the most on its best before the period, for under 18s. */
  mostImproved: BestLift | null;
  topMuscle: MuscleRegion | null;
};

/**
 * A period's numbers. The top level is the member's own screen: every workout, Strava included, and the day's saved
 * rings. `shared` is what a picture may carry: worked out again from workouts that are not Strava, and 4 Cores from
 * the core_closed XP events only (XP never counts Strava, and the saved Performance ring may).
 */
export type PeriodStats = Tally & {
  from: string;
  to: string;
  /** Whether any 4 Cores were recorded at all, closed or not. */
  hasCores: boolean;
  xp: number;
  /** Whether any Strava workout was left out of `shared`. */
  hasPrivate: boolean;
  shared: Tally;
};

const inRange = (date: string, from: string, to: string) => date >= from && date <= to;
const CORE_IDS: readonly CoreId[] = ["energy", "performance", "hydration", "recovery"];
const PCT: Record<CoreId, keyof RecapCoresRow> = { energy: "energy_pct", performance: "performance_pct", hydration: "hydration_pct", recovery: "recovery_pct" };
const XP_CORE: Record<string, CoreId> = { energy: "energy", performance: "performance", hydration: "hydration", recovery: "recovery" };

const working = (e: LoggedExercise) => e.sets.filter((s) => s.done && s.setType !== "warmup");

/** A lift that can be a best: a loaded strength exercise, never assisted or timed. */
function liftable(e: LoggedExercise): boolean {
  const meta = exerciseById(canonicalExerciseId(e.exerciseId, e.name));
  if (isAssistedExercise(meta) || meta?.unit) return false;
  return (meta?.trackingType ?? "strength") === "strength";
}

type SetBest = { name: string; weightKg: number; reps: number; e1rm: number; heaviest: number };

/** The heaviest loaded working set of each exercise, by estimated one-rep max. */
function bestSets(workouts: readonly WorkoutEntry[]): Map<string, SetBest> {
  const out = new Map<string, SetBest>();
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

/** Each day's closed cores, as a list of core ids per day. */
type ClosedByDay = Map<string, readonly CoreId[] | number>;

function tally(workouts: readonly WorkoutEntry[], xpDays: readonly string[], closed: ClosedByDay, before: Map<string, SetBest>): Tally {
  const days = [...new Set([...xpDays, ...workouts.map((w) => w.date)])].sort();

  const closedDays: Record<CoreId, number> = { energy: 0, performance: 0, hydration: 0, recovery: 0 };
  let coresClosed = 0;
  let perfectDays = 0;
  for (const v of closed.values()) {
    const count = typeof v === "number" ? v : v.length;
    coresClosed += count;
    if (count === 4) perfectDays++;
    if (typeof v !== "number") for (const id of v) closedDays[id]++;
  }

  const now = bestSets(workouts);
  let bestLift: BestLift | null = null;
  let mostImproved: BestLift | null = null;
  for (const [id, s] of now) {
    const old = before.get(id);
    const lift: BestLift = { exerciseId: id, name: s.name, weightKg: s.weightKg, reps: s.reps, isBest: !!old && s.e1rm > old.e1rm, gainKg: old ? Math.round((s.heaviest - old.heaviest) * 10) / 10 : null };
    // est1RM rounds, so two lifts can tie: the lower exercise id wins, so the best never depends on row order.
    const top = bestLift ? (now.get(bestLift.exerciseId)?.e1rm ?? 0) : 0;
    if (!bestLift || s.e1rm > top || (s.e1rm === top && id < bestLift.exerciseId)) bestLift = lift;
    if (lift.gainKg !== null && lift.gainKg > 0 && (!mostImproved || lift.gainKg > (mostImproved.gainKg ?? 0) || (lift.gainKg === mostImproved.gainKg && id < mostImproved.exerciseId))) mostImproved = lift;
  }

  const muscles = new Map<MuscleRegion, number>();
  let workingSets = 0;
  for (const w of workouts)
    for (const e of w.exercises) {
      const count = working(e).length;
      workingSets += count;
      for (const m of weightsForExercise(e.exerciseId, e.name)) if (m.weight >= 1) muscles.set(m.region, (muscles.get(m.region) ?? 0) + count);
    }
  const topMuscle = [...muscles.entries()].filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;

  return {
    activeDays: days.length,
    sessions: workouts.length,
    workingSets,
    coresClosed,
    perfectDays,
    closedDays,
    longestRun: longestRunOf(days),
    volumeKg: Math.round(workouts.reduce((t, w) => t + (w.exercises.length ? setsVolume(w.exercises) : 0), 0)),
    distanceKm: Math.round(workouts.reduce((t, w) => t + (w.cardio?.distanceKm ?? 0), 0) * 100) / 100,
    bestLift,
    mostImproved,
    topMuscle,
  };
}

export function periodStats(input: PeriodInput): PeriodStats {
  const { from, to } = input;
  const workouts = input.workouts.filter((w) => inRange(w.date, from, to));
  const shared = workouts.filter(mayShareWorkout);
  const xp = input.xp.filter((x) => inRange(x.event_on, from, to));
  const xpDays = xp.map((x) => x.event_on);

  // 4 Cores. From the core_closed XP events (never Strava): which cores, when the label names them, or how many.
  const fromXp = new Map<string, Set<CoreId> | number>();
  for (const x of xp) {
    if (x.type !== "core_closed") continue;
    const id = XP_CORE[/^core-([a-z]+)-/.exec(x.event_key ?? "")?.[1] ?? ""];
    const prev = fromXp.get(x.event_on);
    if (id) fromXp.set(x.event_on, new Set([...(prev instanceof Set ? prev : []), id]));
    else fromXp.set(x.event_on, Math.min(4, (typeof prev === "number" ? prev : prev?.size ?? 0) + 1));
  }
  const xpClosed: ClosedByDay = new Map([...fromXp].map(([d, v]) => [d, v instanceof Set ? [...v] : v]));
  // On the member's own screen: the day's saved rings, or the XP events, whichever shows more.
  const rows = new Map(input.cores.filter((r) => inRange(r.day, from, to)).map((r) => [r.day, r]));
  const ownClosed: ClosedByDay = new Map();
  for (const d of new Set([...rows.keys(), ...xpClosed.keys()])) {
    const row = rows.get(d);
    const ring = row ? CORE_IDS.filter((id) => Number(row[PCT[id]]) >= 100) : [];
    const ev = xpClosed.get(d);
    const evCount = ev === undefined ? 0 : typeof ev === "number" ? ev : ev.length;
    ownClosed.set(d, ring.length >= evCount ? ring : (ev ?? ring));
  }

  const before = bestSets(input.earlier.filter((w) => w.date < from));
  return {
    from,
    to,
    ...tally(workouts, xpDays, ownClosed, before),
    hasCores: rows.size > 0 || fromXp.size > 0,
    xp: xp.reduce((t, x) => t + Math.max(0, x.xp), 0),
    hasPrivate: shared.length < workouts.length,
    // The best before the period is the member's own record, Strava included only where it can be: a Strava import
    // has no loaded sets, so it is never a lift best either way.
    shared: tally(shared, xpDays, xpClosed, bestSets(input.earlier.filter((w) => w.date < from && mayShareWorkout(w)))),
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
  /** Strava workouts are in this card's numbers and were left out of its picture, so the screen says so. */
  stravaLeftOut: boolean;
};

/** How much there was to tell: a full set, a short one, or nothing. */
export type StoryLevel = "full" | "sparse" | "empty";

export type Story = { level: StoryLevel; label: string; cards: StoryCard[] };

export type CardWords = { eyebrow: string; value: string; title: string; detail: string; art?: ComparisonObject | null };

const sentenceOf = (c: Pick<StoryCard, "eyebrow" | "value" | "title" | "detail">) => `${c.eyebrow}: ${c.value}, ${c.title}. ${c.detail}`;

/** Builds a card, with the picture's words when it may be shared. `shareAs` changes what the picture says. */
export function storyCard(
  id: StoryCardId,
  words: CardWords,
  share: { who: Who; date: string; shareable: boolean; shareAs?: Partial<Pick<StoryShare, "eyebrow" | "value" | "title" | "detail" | "art">>; stravaLeftOut?: boolean },
): StoryCard {
  const art = words.art ?? null;
  const card = { id, eyebrow: words.eyebrow, value: words.value, title: words.title, detail: words.detail, art };
  return {
    ...card,
    sentence: sentenceOf(card),
    share: share.shareable ? { firstName: shareName(share.who.firstName, share.who.age), date: share.date, eyebrow: words.eyebrow, value: words.value, title: words.title, detail: words.detail, art, ...share.shareAs } : null,
    stravaLeftOut: share.stravaLeftOut ?? false,
  };
}

const sameWords = (a: CardWords, b: CardWords) => a.eyebrow === b.eyebrow && a.value === b.value && a.title === b.title && a.detail === b.detail && (a.art ?? null) === (b.art ?? null);

/**
 * A card built twice by the same words: once from the member's own numbers for the screen, and once from the shared
 * numbers (no Strava) for the picture. Null for the screen leaves the card out; null for the picture keeps it on the
 * phone. Nothing on a picture can come from a Strava workout, because the picture never sees one.
 */
export function pairedCard(id: StoryCardId, build: (x: Tally) => CardWords | null, s: PeriodStats, who: Who, date: string, shareable = true): StoryCard | null {
  const mine = build(s);
  if (!mine) return null;
  const pub = shareable ? build(s.shared) : null;
  return storyCard(id, mine, { who, date, shareable: pub !== null, ...(pub ? { shareAs: { ...pub, art: pub.art ?? null } } : {}), stravaLeftOut: s.hasPrivate && shareable && (pub === null || !sameWords(mine, pub)) });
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
 * The best lift's words. Adults see their strongest set. Under 18s see a lift only as their own progress, the kilos
 * added on their best before, and otherwise the working sets they did. Null when there was nothing to show.
 */
export function liftWords(x: Tally, who: Who, period: "week" | "month"): CardWords | null {
  const units = who.units ?? METRIC;
  if (who.age > 0 && who.age < 18) {
    const up = x.mostImproved;
    if (up && up.gainKg) return { eyebrow: t("recap:lift.progressEyebrow"), value: t("recap:lift.gain", { weight: `${formatNumber(weightValue(up.gainKg, units.weight, 1))} ${units.weight}` }), title: up.name, detail: t("recap:lift.progressDetail") };
    if (!x.workingSets) return null;
    return { eyebrow: t("recap:lift.setsEyebrow"), value: n(x.workingSets), title: t("recap:lift.workingSets", { count: x.workingSets }), detail: t("recap:lift.setsDetail") };
  }
  const b = x.bestLift;
  if (!b) return null;
  return { eyebrow: t("recap:lift.eyebrow"), value: liftText(b, units), title: b.name, detail: b.isBest ? t("recap:lift.newBest") : t(`recap:lift.strongest.${period}`) };
}

export const liftCard = (s: PeriodStats, who: Who, date: string, period: "week" | "month"): StoryCard | null => pairedCard("lift", (x) => liftWords(x, who, period), s, who, date);

/** The sessions card's words: how many were finished and on how many days something was logged. */
export const sessionsWords = (eyebrow: string) => (x: Tally): CardWords | null =>
  x.sessions ? { eyebrow, value: n(x.sessions), title: t("recap:sessions.title", { count: x.sessions }), detail: t("recap:sessions.activeDays", { count: x.activeDays }) } : null;

/** The 4 Cores card's words, only when at least one closed: a 0 says nothing kind about a quiet week. */
export const coresWords = (title: (count: number) => string) => (x: Tally): CardWords | null =>
  x.coresClosed > 0 ? { eyebrow: t("recap:cores.eyebrow"), value: n(x.coresClosed), title: title(x.coresClosed), detail: x.perfectDays ? t("recap:cores.perfect", { count: x.perfectDays }) : t("recap:cores.noPerfect") } : null;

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
 * One tip for the week ahead, from fixed rules over last week's numbers. The first rule that holds wins. Plain lines
 * only: nothing about eating less, weight or bodies, and never an AI use.
 */
export function weeklyTip(s: Tally & { hasCores: boolean }, plannedDays: number | null): TipId {
  if (s.activeDays === 0) return "start";
  if (s.activeDays <= 1) return "logMore";
  if (s.activeDays >= 7 && s.sessions >= 6) return "rest";
  if (s.hasCores && s.closedDays.hydration < 3) return "hydration";
  if (s.hasCores && s.closedDays.recovery < 3) return "recovery";
  if (plannedDays && s.sessions < plannedDays) return "plan";
  if (s.hasCores && s.closedDays.energy < 3) return "energy";
  return "steady";
}

const TIP_CORE: Partial<Record<TipId, CoreId>> = { hydration: "hydration", recovery: "recovery", energy: "energy" };

export type RecapInput = PeriodInput & {
  who: Who;
  /** The member's streak today (game_state). It is told as today's, since the streak at the end of last week is not kept. */
  streakDays: number;
  plannedDays?: number | null;
};

export function weeklyRecap(input: RecapInput): Story {
  const s = periodStats(input);
  const { who } = input;
  const date = weekLabel(s.from, s.to);
  const tipCard = (tip: TipId): StoryCard => {
    const core = TIP_CORE[tip];
    const count = core ? s.closedDays[core] : 0;
    return storyCard("tip", { eyebrow: t("recap:tip.eyebrow"), value: t(`recap:tip.${tip}.value`), title: t(`recap:tip.${tip}.title`, { count }), detail: t(`recap:tip.${tip}.detail`, { planned: input.plannedDays ?? 0 }) }, { who, date, shareable: false });
  };
  if (s.activeDays === 0 && !s.coresClosed) {
    return { level: "empty", label: date, cards: [storyCard("empty", { eyebrow: t("recap:week.eyebrow"), value: t("recap:empty.week.value"), title: t("recap:empty.week.title"), detail: t("recap:empty.week.detail") }, { who, date, shareable: false }), tipCard("start")] };
  }
  const streak = Math.max(0, Math.floor(input.streakDays));
  const cards = [
    pairedCard("cores", coresWords((count) => t("recap:cores.week", { count })), s, who, date),
    pairedCard("sessions", sessionsWords(t("recap:sessions.eyebrow")), s, who, date),
    liftCard(s, who, date, "week"),
    // The streak itself never counts Strava (XP does not); its line counts the days the picture may tell.
    // With no day logged (on screen, or without Strava for the picture) there is no card, so never "0 days logged".
    streak > 0 ? pairedCard("streak", (x) => (x.activeDays > 0 ? { eyebrow: t("recap:streak.eyebrow"), value: n(streak), title: t("recap:streak.title", { count: streak }), detail: t("recap:streak.activeDays", { count: x.activeDays }) } : null), s, who, date) : null,
    s.xp > 0 ? storyCard("xp", { eyebrow: t("recap:xp.eyebrow"), value: n(s.xp), title: t("recap:xp.title"), detail: t("recap:xp.detail") }, { who, date, shareable: true }) : null,
    tipCard(weeklyTip(s, input.plannedDays ?? null)),
  ].filter((c): c is StoryCard => c !== null);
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
