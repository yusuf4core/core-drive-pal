// What goes on each share card: the words and numbers, worked out from a workout. How a card is drawn lives in the app
// (apps/mobile/src/components/share). Two privacy rules hold everywhere: a first name only (none under 16), and
// never the member's bodyweight. Progress photos are never offered as a default. Pure.
import { t, locale, formatNumber } from "./i18n.ts";
import { oneOnOneMetric, scoreText, type OneOnOneMetric, type OneOnOneOutcome } from "./one-on-one.ts";
import { exerciseById, canonicalExerciseId } from "./exercises.ts";
import { weightsForExercise } from "./muscle-map.ts";
import { MUSCLE_REGIONS, REGION_LABELS, type MuscleRegion, type MuscleWeight } from "./muscle-regions.ts";
import { est1RM, type LoggedExercise, type LoggedSet, type WorkoutEntry } from "./programmes.ts";
import { describeComparison, formatDistance, type WorkoutComparison } from "./share.ts";
import { setsVolume } from "./workout-session.ts";
import { sharedWithOthers } from "./activity-sources.ts";
import { activityById } from "./activities.ts";
import { formatDuration, formatPace, formatTrackedWeight, isAssistedExercise, unitAmount } from "./tracking.ts";
import { formatDistance as formatDistanceIn, formatTonnage, liftDecimals, liftWeightValue, METRIC, type Units, type WeightUnit } from "./units.ts";
import type { CoreId } from "./cores.ts";
import { leagueTierName, type LeagueTier } from "./game.ts";
import { gpsKind, trimRouteEnds, type GpsKind } from "./gps-run.ts";
import { sessionTitle, summaryLines, type SummaryRow } from "./together.ts";
import { finishedText, LEAGUE_SIZE, leagueCuts, resultTier, type LeagueResult } from "./league-week.ts";

export const SHARE_CARD_IDS = ["summary", "route", "exercises", "muscles", "perspective", "cores", "photo", "sticker"] as const;
export type ShareCardId = (typeof SHARE_CARD_IDS)[number];
export const SHARE_CARD_LABELS: Record<ShareCardId, string> = {
  get summary() { return t("share:shareCards.summary"); },
  get route() { return t("share:shareCards.route"); },
  get exercises() { return t("share:shareCards.exercises"); },
  get muscles() { return t("share:shareCards.muscleMap"); },
  get perspective() { return t("share:shareCards.perspective"); },
  get cores() { return t("share:shareCards.n4Cores"); },
  get photo() { return t("share:shareCards.photo"); },
  get sticker() { return t("share:shareCards.sticker"); },
};

/** The sign-off at the foot of every card: these words, then the 4Core logo, with the tagline under them. */
export const SHARE_SIGN_OFF = { get lead() { return t("share:shareCards.trainWith"); }, get tagline() { return t("share:shareCards.fuelTrainAndRecover"); } } as const;

/** A card's date, short enough for the top row: "1 Dec 2026". */
export const shareDate = (date: string): string =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The Sunday an ISO week ("2026-W49") ends on, as YYYY-MM-DD. */
export function weekEndDate(weekKey: string): string {
  const [y = 2026, w = 1] = weekKey.split("-W").map(Number);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const monday = Date.UTC(y, 0, 4 - ((jan4.getUTCDay() || 7) - 1)) + (w - 1) * 7 * 86_400_000;
  return new Date(monday + 6 * 86_400_000).toISOString().slice(0, 10);
}

/** Brand is dark. A sticker uses it for white ink, light for black ink. */
export type ShareStyle = "dark" | "light";
export type ShareSize = "story" | "post";
export const SHARE_SIZES: Record<ShareSize, { width: number; height: number; label: string }> = {
  story: { width: 1080, height: 1920, get label() { return t("share:shareCards.story"); } },
  post: { width: 1080, height: 1350, get label() { return t("share:shareCards.post"); } },
};
export const STICKER_SIZE = { width: 1080, height: 720 };

export type ShareStatId = "duration" | "volume" | "distance" | "pace" | "sets" | "exercises" | "prs" | "streak";
export type ShareStat = { id: ShareStatId; label: string; value: string };
/** How many stats fit over a photo or on a sticker. */
export const MAX_PICKED_STATS = 4;

/**
 * The stats the Summary card draws: the first four, leaving out personal bests (their own box) and the streak (its own
 * card). The card and a public link's page both use this, so the page shows only what the card shows.
 */
export const summaryStats = <S extends { id: ShareStatId }>(stats: readonly S[]): S[] => stats.filter((s) => s.id !== "prs" && s.id !== "streak").slice(0, 4);

export type ShareExercise = { name: string; sets: string; best: string };

export type ShareCards = {
  /** The cards this workout has, in order. */
  ids: ShareCardId[];
  firstName: string | null;
  title: string;
  /** Short, for the top row: "1 Dec 2026". */
  date: string;
  /** The line over the title: "Workout complete", "Run complete". */
  done: string;
  /** Every stat the workout has, best first. Summary shows them; the photo and sticker let the member pick. */
  stats: ShareStat[];
  prs: string[];
  exercises: ShareExercise[];
  muscles: { primary: MuscleRegion[]; secondary: MuscleRegion[]; line: string };
  comparison: WorkoutComparison;
  /** The 4 Cores on the workout's day. Null when there is nothing to show, and the card is left out. */
  cores: { values: Record<CoreId, number>; closed: number; heading: string; line: string } | null;
  streakDays: number;
  coresStreakDays: number;
  /** A GPS session's route with its first and last 200 m hidden, so no start or finish point is shared. Null when none. */
  route: Array<[number, number]> | null;
  /** "Run", "Walk" or "Ride" for a GPS session. */
  activity: string | null;
};

/** The name on a card: the first word of the first name, and nothing under 16. */
export function shareName(firstName: string | null | undefined, age: number): string | null {
  if (age > 0 && age < 16) return null;
  const first = (firstName ?? "").trim().split(/\s+/)[0] ?? "";
  return first ? first.slice(0, 20) : null;
}

const working = (e: LoggedExercise) => e.sets.filter((s) => s.done && s.setType !== "warmup");

/** An exercise's best working set: the strongest, or the longest or most reps where there is no load. */
export function bestSet(e: LoggedExercise): LoggedSet | null {
  const meta = exerciseById(canonicalExerciseId(e.exerciseId, e.name));
  const assisted = isAssistedExercise(meta);
  const score = (s: LoggedSet) => (assisted ? -s.weightKg * 1000 + s.reps : s.weightKg > 0 ? 1000 + est1RM(s.weightKg, s.reps) : s.reps / 1000);
  return working(e).reduce<LoggedSet | null>((best, s) => (!best || score(s) > score(best) ? s : best), null);
}

/** A set on a card: "80 kg × 8", "+10 kg × 6", "12 reps", "45 sec". */
export function bestSetText(e: LoggedExercise, unit: WeightUnit = "kg"): string {
  const s = bestSet(e);
  if (!s) return "";
  const meta = exerciseById(canonicalExerciseId(e.exerciseId, e.name));
  const type = meta?.trackingType ?? "strength";
  if (meta?.unit) return unitAmount(s.reps, meta.unit);
  if (type === "time" || type === "cardio" || type === "intervals") return t("share:shareCards.sec", { reps: s.reps });
  if (type === "bodyweight" || type === "band" || s.weightKg <= 0) return t("share:shareCards.rep", { count: s.reps });
  const load = isAssistedExercise(meta) ? t("share:shareCards.assist", { weightValue: liftWeightValue(s.weightKg, unit), unit }) : formatTrackedWeight(s.weightKg, type, false, unit);
  return t(type === "loaded-time" ? "share:shareCards.loadTimesSeconds" : "share:shareCards.loadTimesReps", { load, reps: s.reps });
}

/** The same exercise logged twice counts once. */
function merged(list: readonly LoggedExercise[]): LoggedExercise[] {
  const out = new Map<string, LoggedExercise>();
  for (const e of list) {
    const id = canonicalExerciseId(e.exerciseId, e.name);
    const prev = out.get(id);
    out.set(id, prev ? { ...prev, sets: [...prev.sets, ...e.sets] } : e);
  }
  return [...out.values()].filter((e) => working(e).length > 0);
}

/** The muscles a workout trained: worked as a main muscle, or only helping. */
export function musclesTrained(w: Pick<WorkoutEntry, "exercises">, extra?: Record<string, MuscleWeight[]>): { primary: MuscleRegion[]; secondary: MuscleRegion[] } {
  const top = new Map<MuscleRegion, number>();
  for (const e of merged(w.exercises)) for (const m of weightsForExercise(e.exerciseId, e.name, extra)) top.set(m.region, Math.max(top.get(m.region) ?? 0, m.weight));
  return { primary: MUSCLE_REGIONS.filter((r) => (top.get(r) ?? 0) >= 1), secondary: MUSCLE_REGIONS.filter((r) => (top.get(r) ?? 0) > 0 && (top.get(r) ?? 0) < 1) };
}

/** "Chest, triceps and 2 more". */
export function muscleLine(regions: readonly MuscleRegion[], n = 3): string {
  const names = regions.map((r, i) => (i ? REGION_LABELS[r].toLowerCase() : REGION_LABELS[r]));
  if (names.length > n) return t("share:shareCards.andMore", { names: names.slice(0, n).join(", "), value: names.length - n });
  return names.length > 1 ? t("share:shareCards.and", { names: names.slice(0, -1).join(", "), value: names[names.length - 1] }) : (names[0] ?? "");
}

/** Older records were saved as "80kg x 8". */
const tidyPr = (p: string) => p.replace(/(\d)\s*kg\s*[x×]\s*(\d)/g, "$1 kg × $2");
/** A saved personal best ("80 kg × 8") in the member's weight unit. */
export const prInUnit = (p: string, unit: WeightUnit) =>
  unit === "kg" ? tidyPr(p) : tidyPr(p).replace(/(\d+(?:\.\d+)?) kg/g, (_m, kg: string) => t("share:shareCards.lb", { weightValue: liftWeightValue(Number(kg), "lb") }));
/**
 * A saved personal best as a screen shows it (the summary, History, a Squad post): prInUnit, with its figures through the
 * app's number formatting, as the set rows above it write them (setText): “Machine hack squat 105 kg × 8,000”. On screen
 * only: what is saved and what share cards draw (prInUnit) never change.
 */
export const prOnScreen = (p: string, unit: WeightUnit) =>
  prInUnit(p, unit).replace(/(\d+(?:\.\d+)?) (kg|lb) × (\d+)\b/g, (_m, weight: string, u: WeightUnit, reps: string) =>
    `${formatNumber(Number(weight), { maximumFractionDigits: liftDecimals(u) })} ${u} × ${formatNumber(Number(reps))}`);

export const streakText = (days: number) => t("share:shareCards.dayStreak", { days });

/** What a cardio session was, for "Swim complete". Older rows have no activity and were runs. */
export function cardioLabel(activity: string | null | undefined, isCardio: boolean): string | null {
  if (!isCardio) return null;
  if (!activity) return "Run";
  if (activity === "run" || activity === "walk" || activity === "ride" || activity === "hike" || activity === "swim-open") return gpsKind(activity as GpsKind).label;
  return activityById(activity)?.label ?? t("share:shareCards.session");
}

export type ShareInput = {
  workout: WorkoutEntry;
  firstName: string | null | undefined;
  age: number;
  /** The 4 Cores on the workout's day, never today's. Null while loading, or when that day has none. */
  cores: Record<CoreId, number> | null;
  /** YYYY-MM-DD, the member's today, to say "today" or the date. */
  today: string;
  streakDays: number;
  weights?: Record<string, MuscleWeight[]> | undefined;
  /** The member's units. Metric when left out. */
  units?: Units | undefined;
};

/** Every card for a workout. Cards with nothing to show are left out. */
export function shareCards({ workout: w, firstName, age, cores, today, streakDays, weights, units = METRIC }: ShareInput): ShareCards {
  const list = merged(w.exercises);
  const activity = cardioLabel(w.cardio?.activity, !!w.cardio);
  const sets = list.reduce((n, e) => n + working(e).length, 0);
  // From the logged working sets, never a stored total, so the card cannot disagree with its own sets.
  // A stored total is used only when no exercises were saved at all (an imported session).
  const volumeKg = w.exercises.length ? setsVolume(w.exercises) : w.volumeKg;
  const muscles = musclesTrained(w, weights);
  const stats: ShareStat[] = [];
  const add = (id: ShareStatId, label: string, value: string | null) => {
    if (value) stats.push({ id, label, value });
  };
  add("duration", "Duration", w.cardio ? formatDuration(w.cardio.durationSec) : w.durationMin > 0 ? t("share:shareCards.min", { durationMin: w.durationMin }) : null);
  if (w.cardio) {
    // A swim or class logged by time alone has no distance: left out, never "0 km".
    add("distance", "Distance", w.cardio.distanceKm <= 0 ? null : units.distance === "mi" ? formatDistanceIn(w.cardio.distanceKm, "mi") : t("share:shareCards.km", { distance: formatDistance(w.cardio.distanceKm) }));
    add("pace", "Pace", w.cardio.avgPaceSecKm > 0 ? formatPace(w.cardio.avgPaceSecKm, units.distance) : null);
  } else {
    add("volume", "Volume", volumeKg > 0 ? formatTonnage(volumeKg, units.weight) : null);
    add("sets", "Sets", sets ? String(sets) : null);
    add("exercises", "Exercises", list.length ? String(list.length) : null);
  }
  add("prs", t("share:shareCards.personalBest", { count: w.prs.length }), w.prs.length ? String(w.prs.length) : null);
  add("streak", "Streak", streakDays > 0 ? t("share:shareCards.day", { count: streakDays }) : null);
  const closed = Object.values(cores ?? {}).filter((v) => v >= 100).length;
  // Strava's terms: its routes are shown only to the member, so never drawn on a card.
  const shared = w.cardio?.route.length && sharedWithOthers(w.cardio.source) ? trimRouteEnds(w.cardio.route) : [];
  const route = shared.length >= 2 ? shared : null;
  const ids = SHARE_CARD_IDS.filter((id) => {
    if (id === "route") return route !== null;
    if (id === "exercises") return list.length > 0;
    if (id === "muscles") return muscles.primary.length + muscles.secondary.length > 0;
    if (id === "cores") return closed > 0;
    if (id === "perspective") return w.cardio ? w.cardio.distanceKm > 0 : volumeKg > 0;
    return true;
  });
  // A GPS session leads with its route.
  if (route) ids.sort((a, b) => Number(b === "route") - Number(a === "route"));
  return {
    ids,
    firstName: shareName(firstName, age),
    title: w.title,
    date: shareDate(w.date),
    done: t("share:shareCards.complete", { value: activity ?? t("share:shareCards.completeFallback") }),
    stats,
    prs: w.prs.map((p) => prInUnit(p, units.weight)),
    exercises: list.map((e) => ({ name: e.name, sets: t("share:shareCards.set", { count: working(e).length }), best: bestSetText(e, units.weight) })),
    muscles: { ...muscles, line: muscleLine(muscles.primary.length ? muscles.primary : muscles.secondary) },
    comparison: describeComparison({ ...w, volumeKg }, units),
    cores: cores && closed > 0 ? { values: cores, closed, heading: w.date === today ? t("share:shareCards.n4CoresToday") : t("share:shareCards.n4Cores2", { localeDateString: new Date(`${w.date}T12:00:00Z`).toLocaleDateString(locale(), { day: "numeric", month: "long", timeZone: "UTC" }) }), line: closed === 4 ? t("share:shareCards.all4Closed") : t("share:shareCards.of4Closed", { closed }) } : null,
    streakDays,
    // The streak is today's, so the 4 Cores card only shows it with today's rings.
    coresStreakDays: w.date === today ? streakDays : 0,
    route,
    activity,
  };
}

/** `date` is the Sunday the week ended, short, or null when the week is not known. */
export type LeagueShare = { firstName: string | null; date: string | null; eyebrow: string; title: string; body: string; tier: LeagueTier };

/** A week in a league, as the member would say it. The same privacy rules: a first name only, and nobody else's. */
export function leagueShare(r: Omit<LeagueResult, "weekKey"> & { weekKey?: string }, who: { firstName: string | null | undefined; age: number }): LeagueShare {
  const tier = resultTier(r);
  const said = { firstName: shareName(who.firstName, who.age), date: r.weekKey ? shareDate(weekEndDate(r.weekKey)) : null, eyebrow: t("share:shareCards.myLeague"), tier };
  if (r.outcome === "promoted") return { ...said, title: t("share:shareCards.upTo", { tier: leagueTierName(tier) }), body: t("share:shareCards.in", { finishedText: finishedText(r), tier: leagueTierName(r.tier) }) };
  if (r.outcome === "stayed") return { ...said, title: t("share:shareCards.held", { tier: leagueTierName(tier) }), body: t("share:shareCards.finishedSentence", { finishedText: finishedText(r) }) };
  const up = leagueCuts(r.size ?? LEAGUE_SIZE).up;
  return { ...said, title: t("share:shareCards.backTo", { tier: leagueTierName(tier) }), body: (up > 1 ? t("share:shareCards.nextWeekMovesMeUpTop", { up }) : t("share:shareCards.nextWeekMovesMeUpFirstPlace")) };
}

/** A settled 1v1, as the member would share it. The two counts only: never the friend's name, food, body or health data. */
export type OneOnOneShare = { firstName: string | null; date: string | null; eyebrow: string; title: string; mine: string; theirs: string; body: string; outcome: OneOnOneOutcome };

export function oneOnOneShare(r: { metric: OneOnOneMetric; outcome: OneOnOneOutcome; myScore: number; theirScore: number; endsOn: string | null }, who: { firstName: string | null | undefined; age: number }): OneOnOneShare {
  const info = oneOnOneMetric(r.metric)!;
  const title = r.outcome === "win" ? t("share:shareCards.n1v1Won") : r.outcome === "draw" ? t("share:shareCards.n1v1Drawn") : t("share:shareCards.n1v1Done");
  const n = (x: number) => x.toLocaleString(locale());
  return {
    firstName: shareName(who.firstName, who.age),
    date: r.endsOn ? shareDate(r.endsOn) : null,
    eyebrow: t("share:shareCards.my1v1", { title: info.title }),
    title,
    mine: n(r.myScore),
    theirs: n(r.theirScore),
    body: t("share:shareCards.in7Days", { scoreText: scoreText(r.metric, r.myScore) }),
    outcome: r.outcome,
  };
}

/**
 * A training-together session, as a member would share it: what it was, how many trained, and each person's activity
 * with their time and distance. Only the member is named: everyone else is "Friend". No routes, and nothing from Strava.
 */
export type TogetherShare = { firstName: string | null; date: string | null; eyebrow: string; title: string; rows: Array<{ me: boolean; who: string; activity: string; value: string }>; more: number; body: string };

export const TOGETHER_SHARE_ROWS = 4;

export function togetherShare(r: { rows: readonly SummaryRow[]; date: string | null; unit: "km" | "mi" }, who: { firstName: string | null | undefined; age: number }): TogetherShare {
  const lines = summaryLines(r.rows, r.unit);
  const mine = r.rows.find((x) => x.me);
  // summaryLines puts your own row first.
  const shown = lines.slice(0, TOGETHER_SHARE_ROWS).map((l, i) => ({
    me: i === 0 && !!mine,
    who: i === 0 && mine ? t("share:shareCards.me") : t("share:shareCards.friend"),
    activity: l.activity,
    value: l.note === t("squad:together.trackedOnStrava") ? t("share:shareCards.logged") : (l.note ?? [l.time, l.distance].filter(Boolean).join(" · ")),
  }));
  const n = r.rows.length;
  return {
    firstName: shareName(who.firstName, who.age),
    date: r.date ? shareDate(r.date) : null,
    eyebrow: t("share:shareCards.trainedTogether"),
    title: sessionTitle(r.rows.map((x) => x.activity)),
    rows: shown,
    more: Math.max(0, lines.length - shown.length),
    body: mine && n > 1 ? t("share:shareCards.ofUsEachWithOur", { n }) : t("share:shareCards.trainedTogether2"),
  };
}

/** The stats picked for a photo or sticker: the first three to begin with. */
export function defaultPickedStats(cards: Pick<ShareCards, "stats">): ShareStatId[] {
  return cards.stats.slice(0, 3).map((s) => s.id);
}

/** Turns a stat on or off. At least one stays on, and no more than fit. */
export function toggleStat(picked: readonly ShareStatId[], id: ShareStatId): ShareStatId[] {
  if (picked.includes(id)) return picked.length > 1 ? picked.filter((x) => x !== id) : [...picked];
  return picked.length >= MAX_PICKED_STATS ? [...picked] : [...picked, id];
}

/** "4core-upper-a-summary.png". */
export function shareFileName(title: string, id: ShareCardId): string {
  const slug = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return `4core-${slug || "workout"}-${id}.png`;
}

/** Instagram needs the Meta App ID in the link. Null when there is none, so the app hides the button. */
export function instagramStoriesUrl(metaAppId: string | null | undefined): string | null {
  const id = (metaAppId ?? "").trim();
  return /^\d{5,}$/.test(id) ? `instagram-stories://share?source_application=${id}` : null;
}
