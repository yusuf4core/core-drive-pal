// Training together: up to 8 friends train at the same time, each on their own phone. One starts a session and shows
// a QR code and a 6-character code; the others join by scanning or typing it. Joining that way is the only proof of
// being together: no location is used or stored. Each member logs their own workout or cardio as normal, and a live
// strip shows everyone's progress. Finishing 20 minutes or more earns the training-together bonus, once a day.
//
// The back end (supabase/migrations/20261231120000_together.sql) applies the same limits and rules; game-sync pays
// the bonus through game-replay.ts. Imports use explicit .ts paths so the Deno edge runtime can bundle this file.
import { t, locale } from "./i18n.ts";
import { ACTIVITIES, activityEntry } from "./activities.ts";
import { isStrava } from "./activity-sources.ts";
import type { WorkoutEntry } from "./programmes.ts";
import { XP_RULES } from "./game.ts";
import type { DistanceUnit, GpsKind } from "./gps-run.ts";

// ---------------------------------------------------------------- Limits

export const TOGETHER_MAX = 8;
/** Minutes of one workout or cardio session in a session that earn the bonus. */
export const TOGETHER_MIN_MINUTES = 20;
/** A session closes this long after it starts, if the host has not ended it. */
export const TOGETHER_OPEN_HOURS = 4;
export const TOGETHER_XP = XP_RULES.train_together.xp;

// ---------------------------------------------------------------- Codes

/** No 0, O, 1 or I: nothing that reads as something else when typed from a friend's screen. */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;
/** What the QR code holds. Only the 4Core scanner reads it, so it needs no web link. */
export const QR_PREFIX = "4CORE-TOGETHER:";

/** A new code. `random` returns 0 to 1, like Math.random; the app passes a secure source. */
export function makeCode(random: () => number): string {
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length) % CODE_ALPHABET.length];
  return out;
}

/** A typed code as stored: capitals, spaces and dashes dropped. Null when it cannot be a code. */
export function normaliseCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[\s-]/g, "");
  return s.length === CODE_LENGTH && [...s].every((ch) => CODE_ALPHABET.includes(ch)) ? s : null;
}

export const qrText = (code: string) => `${QR_PREFIX}${code}`;

/** The code in a scanned QR code, or null for anything else (a food barcode, someone else's QR code). */
export function codeFromScan(data: string): string | null {
  const s = data.trim();
  return s.toUpperCase().startsWith(QR_PREFIX) ? normaliseCode(s.slice(QR_PREFIX.length)) : null;
}

/** "ABC 234", easier to read out. */
export const spacedCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

/** The "Train together?" quick action, when the sender has a session open: the code goes with it. */
export const trainMessage = (code: string) => t("squad:together.trainTogetherJoinWithCode", { code });

/** The code in a "Train together?" message, so the chat can show Join. */
export function codeFromMessage(body: string): string | null {
  const m = /join with code ([A-Z0-9]{6})/i.exec(body);
  return m ? normaliseCode(m[1]!) : null;
}

// ---------------------------------------------------------------- Activities

/** How a member tracks it: sets in the logger, GPS, time with distance or lengths typed in, or time alone. */
export type TogetherTrack = "sets" | "gps" | "indoor" | "time";
/** The activity's own measure on the summary. */
export type TogetherMeasure = "pace" | "speed" | "per100" | "per500" | "none";

export type TogetherActivity = {
  id: string;
  label: string;
  track: TogetherTrack;
  measure: TogetherMeasure;
  /** GPS kind, for outdoor activities. */
  gps?: GpsKind;
  /** Indoor: what the member enters. */
  input?: "lengths" | "distance";
  /** The Log activity id it is saved as (activities.ts), for indoor and timed activities. */
  activityId?: string;
  /** Strength and cardio decide whether a session is mixed. */
  family: "strength" | "cardio";
};

const OWN: readonly TogetherActivity[] = [
  { id: "strength", get label() { return t("squad:together.strength"); }, track: "sets", measure: "none", family: "strength" },
  { id: "run", get label() { return t("squad:together.run"); }, track: "gps", gps: "run", measure: "pace", family: "cardio" },
  { id: "walk", get label() { return t("squad:together.walk"); }, track: "gps", gps: "walk", measure: "pace", family: "cardio" },
  { id: "hike", get label() { return t("squad:together.hike"); }, track: "gps", gps: "hike", measure: "pace", family: "cardio" },
  { id: "ride", get label() { return t("squad:together.ride"); }, track: "gps", gps: "ride", measure: "speed", family: "cardio" },
  { id: "swim-open", get label() { return t("squad:together.openWaterSwim"); }, track: "gps", gps: "swim-open", measure: "per100", family: "cardio" },
  { id: "swim-pool", get label() { return t("squad:together.poolSwim"); }, track: "indoor", input: "lengths", activityId: "swim", measure: "per100", family: "cardio" },
  { id: "row", get label() { return t("squad:together.indoorRow"); }, track: "indoor", input: "distance", activityId: "row", measure: "per500", family: "cardio" },
  { id: "spin", get label() { return t("squad:together.spin"); }, track: "indoor", input: "distance", activityId: "spin", measure: "speed", family: "cardio" },
  { id: "treadmill", get label() { return t("squad:together.treadmill"); }, track: "indoor", input: "distance", activityId: "other", measure: "pace", family: "cardio" },
];
/** Log activity entries already covered above, by a GPS or indoor version. */
const COVERED = new Set(["swim", "cycle", "row", "walk", "hike", "spin"]);

/** Everything a member can pick when starting or joining: strength, the GPS and indoor cardio, then the rest of Log
 * activity, timed. */
export const TOGETHER_ACTIVITIES: readonly TogetherActivity[] = [
  ...OWN,
  ...ACTIVITIES.filter((a) => !COVERED.has(a.id)).map((a): TogetherActivity => ({ id: a.id, label: a.label, track: "time", activityId: a.id, measure: "none", family: "cardio" })),
];

export const togetherActivity = (id: string): TogetherActivity | null => TOGETHER_ACTIVITIES.find((a) => a.id === id) ?? null;
export const isTogetherActivity = (id: string) => togetherActivity(id) !== null;

/** Pool lengths to pick from, in metres. 25 m is most UK pools. */
export const POOL_LENGTHS = [25, 33.3, 50, 20] as const;
export const poolDistanceM = (lengths: number, poolM: number) => Math.max(0, Math.round(lengths)) * poolM;

export type TogetherKind = "strength" | "cardio" | "mixed";

/** Strength, cardio, or mixed when both are in it. */
export function sessionKind(activities: readonly string[]): TogetherKind {
  const fams = new Set(activities.map((a) => togetherActivity(a)?.family ?? "cardio"));
  return fams.size > 1 ? "mixed" : fams.has("strength") ? "strength" : "cardio";
}

export const KIND_LABEL: Record<TogetherKind, string> = { get strength() { return t("squad:together.strengthTogether"); }, get cardio() { return t("squad:together.cardioTogether"); }, get mixed() { return t("squad:together.mixedSession"); } };

// ---------------------------------------------------------------- Measures

const clock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
};
export const togetherClock = clock;

const MILE = 1609.344;

/** "4.20 km", "2.61 mi", "850 m" (swims and rows stay in metres under 1 km). */
export function togetherDistance(distanceM: number, activityId: string, unit: DistanceUnit): string {
  const m = Math.max(0, distanceM);
  const measure = togetherActivity(activityId)?.measure;
  // Swims and rows are counted in metres, whatever the member's distance unit.
  if (measure === "per100" || measure === "per500") return `${Math.round(m).toLocaleString(locale())} m`;
  return unit === "mi" ? t("squad:together.mi", { value: (m / MILE).toFixed(2) }) : t("squad:together.km", { value: (m / 1000).toFixed(2) });
}

/**
 * The activity's own measure: pace for runs, walks and hikes, speed for rides and spin, time per 100 m for swims,
 * split per 500 m for rowing. Null when there is no distance or the activity has none.
 */
export function togetherMeasure(activityId: string, distanceM: number, sec: number, unit: DistanceUnit): { label: string; value: string } | null {
  const a = togetherActivity(activityId);
  if (!a || a.measure === "none" || distanceM <= 0 || sec <= 0) return null;
  if (a.measure === "pace") {
    const per = unit === "mi" ? MILE : 1000;
    return { label: t("squad:together.pace"), value: `${clock((sec / distanceM) * per)} /${unit}` };
  }
  if (a.measure === "speed") {
    const kmh = (distanceM / 1000) / (sec / 3600);
    return { label: t("squad:together.speed"), value: unit === "mi" ? t("squad:together.mph", { value: (kmh / 1.609344).toFixed(1) }) : t("squad:together.kmH", { kmh: kmh.toFixed(1) }) };
  }
  if (a.measure === "per100") return { label: t("squad:together.per100M"), value: `${clock((sec / distanceM) * 100)} /100 m` };
  return { label: t("squad:together.split"), value: `${clock((sec / distanceM) * 500)} /500 m` };
}

// ---------------------------------------------------------------- The live strip

export type LiveMember = {
  userId: string;
  firstName: string;
  activity: string;
  /** Strength: the exercise they are on and working sets done. */
  exercise: string | null;
  sets: number;
  /** Only when the member turned Show my weights on: the server never stores it otherwise. */
  weight: string | null;
  /** Cardio: moving time and distance so far. */
  elapsedSec: number;
  distanceM: number;
  /** Left the session (the strip shows them faded until it ends). */
  left: boolean;
  /** Finished their workout. */
  finished: boolean;
};

/** The second line under a member on the strip: "Bench press · 3 sets", "24:10 · 4.20 km", "Yoga · 32:00". */
export function stripLine(m: LiveMember, unit: DistanceUnit): string {
  if (m.left && !m.finished) return "Left";
  const a = togetherActivity(m.activity);
  if (a?.track === "sets") {
    if (!m.exercise) return m.finished ? t("squad:together.done", { setsText: setsText(m.sets) }) : t("squad:together.gettingReady");
    return [m.exercise, setsText(m.sets), m.weight].filter(Boolean).join(" · ");
  }
  const parts = [clock(m.elapsedSec)];
  if (m.distanceM > 0) parts.push(togetherDistance(m.distanceM, m.activity, unit));
  else if (a?.track === "time") parts.unshift(a.label);
  return (m.finished ? ["Done", ...parts] : parts).join(" · ");
}
const setsText = (n: number) => t("squad:together.set", { count: n });

/** Seconds left on the shared rest timer, or null when no one is resting. */
export function sharedRestLeft(restUntil: number | null, now: number): number | null {
  if (restUntil == null) return null;
  const left = Math.ceil((restUntil - now) / 1000);
  return left > 0 ? left : null;
}

// ---------------------------------------------------------------- Who may join

export type JoinCheck = {
  open: boolean;
  members: number;
  alreadyIn: boolean;
  /** Friends with the host, or in a group with them. */
  relation: "friend" | "group" | "none";
  /** A block either way with anyone in the session. */
  blocked: boolean;
  /** The member joining is under 18. */
  minor: boolean;
  squadOn: boolean;
  /** Every member is an accepted friend of the joiner: needed when the joiner, or anyone in it, is under 18. */
  friendsWithAll: boolean;
  /** Anyone in the session is under 18. */
  minorInside: boolean;
};

export type JoinRefusal = "closed" | "full" | "not-friends" | "blocked" | "squad-off" | "minor-friends" | "in-session";

/** Why a member cannot join, or null when they can. The database function checks the same, in this order. */
export function joinRefusal(c: JoinCheck): JoinRefusal | null {
  if (c.alreadyIn) return null;
  if (!c.open) return "closed";
  if (c.members >= TOGETHER_MAX) return "full";
  if (c.blocked) return "blocked";
  if (!c.squadOn) return "squad-off";
  if (c.relation === "none") return "not-friends";
  if ((c.minor || c.minorInside) && !c.friendsWithAll) return "minor-friends";
  return null;
}

export const JOIN_REFUSAL_TEXT: Record<JoinRefusal, string> = {
  get closed() { return t("squad:together.thatSessionHasEnded"); },
  get full() { return t("squad:together.thatSessionIsFullUp", { TOGETHER_MAX }); },
  get "not-friends"() { return t("squad:together.youCanJoinFriendsOr"); },
  get blocked() { return t("squad:together.youCanTJoinThat"); },
  get "squad-off"() { return t("squad:together.turnOnSquadInPrivacy"); },
  get "in-session"() { return t("squad:together.youReInASession"); },
  get "minor-friends"() { return t("squad:together.under18YouCanTrain"); },
};

/** The database's refusal words, as the app shows them. */
export function joinRefusalFrom(message: string): JoinRefusal | null {
  const known: JoinRefusal[] = ["closed", "full", "not-friends", "blocked", "squad-off", "minor-friends", "in-session"];
  return known.find((k) => message.includes(`together:${k}`)) ?? (message.includes("together:no-code") ? "closed" : null);
}

// ---------------------------------------------------------------- The bonus

export type TogetherWorkout = {
  sessionId: string;
  workoutId: string;
  /** The UK day it counts on: the workout's date. */
  date: string;
  /** Minutes of the workout, or of the cardio for cardio. */
  minutes: number;
  finished: boolean;
  /** Imported from Strava: like any Strava workout, it earns no XP. */
  strava?: boolean;
  /** When it finished: the bonus is earned then, so a morning session pays out straight away. */
  finishedAt?: number | null;
};

/** Whether this workout earns the bonus: finished, and 20 minutes or more. Leaving the session early is fine. */
export const earnsTogether = (w: Pick<TogetherWorkout, "minutes" | "finished" | "strava">) => w.finished && !w.strava && w.minutes >= TOGETHER_MIN_MINUTES;

/** A linked workout counts only if it started while the session was open (or up to 30 minutes before, for a warm-up
 * logged first). */
export function workoutInSession(startedAt: number, sessionStart: number, closesAt: number): boolean {
  return startedAt >= sessionStart - 30 * 60_000 && startedAt <= closesAt;
}

/** A workout imported from a connected app (watch or phone health app), as "Add from watch or app" lists it. */
export type ImportedWorkout = { id: string; title: string; source: string; startedAt: number; durationMin: number; cardioSec: number | null; distanceM: number | null; linked: boolean };

/**
 * The imported workouts a member may add to a session: from a connected app, never Strava (whose data earns no XP and
 * is never shown to the group), started in the session's time and not already linked. Newest first.
 */
export function importChoices(rows: readonly ImportedWorkout[], sessionStart: number, closesAt: number): ImportedWorkout[] {
  return rows
    .filter((r) => !isStrava(r.source) && !r.linked && workoutInSession(r.startedAt, sessionStart, closesAt))
    .sort((a, b) => b.startedAt - a.startedAt);
}

/** The minutes a workout counts for: the cardio's time when it has one, otherwise the workout's own. */
export const togetherMinutes = (durationMin: number, cardioSec: number | null | undefined) =>
  cardioSec != null && cardioSec > 0 ? cardioSec / 60 : durationMin;

/** One bonus a day, from the first workout that earns it. Keyed by day, so it is paid once however many sessions. */
export function togetherAwards(rows: readonly TogetherWorkout[]): Array<{ key: string; date: string; sessionId: string; at: number | null }> {
  const days = new Map<string, { key: string; date: string; sessionId: string; at: number | null }>();
  // Each day's first workout to finish earns it: by finish time, then id, so a replay always picks the same one.
  const order = (w: TogetherWorkout) => w.finishedAt ?? Number.MAX_SAFE_INTEGER;
  for (const w of [...rows].sort((a, b) => a.date.localeCompare(b.date) || order(a) - order(b) || a.workoutId.localeCompare(b.workoutId))) {
    if (!earnsTogether(w) || days.has(w.date)) continue;
    days.set(w.date, { key: `together-${w.date}`, date: w.date, sessionId: w.sessionId, at: w.finishedAt ?? null });
  }
  return [...days.values()];
}

// ---------------------------------------------------------------- After

/**
 * "Trained with Sam", "Trained with Sam and Alex", "Trained with Sam and 2 others", "Trained with 3 others".
 * `names` are only the people the reader may see by name (themselves and friends); `others` is how many trained with
 * them in all, named or not.
 */
export function trainedWithLabel(names: readonly string[], others: number): string | null {
  const n = Math.max(others, names.length);
  if (n <= 0) return null;
  const shown = names.slice(0, n === 2 && names.length >= 2 ? 2 : 1);
  if (!shown.length) return t("squad:together.trainedWithOther", { count: n });
  if (n === 1) return t("squad:together.trainedWith", { value: shown[0] });
  if (shown.length === 2) return t("squad:together.trainedWithAnd", { value: shown[0], value2: shown[1] });
  const rest = n - 1;
  return t("squad:together.trainedWithAndOther", { count: rest, value: shown[0] });
}

/** One row of the combined summary card. Strava data is never shown, and only the member is told theirs came from Strava. */
export type SummaryRow = {
  firstName: string;
  me: boolean;
  activity: string;
  sec: number;
  distanceM: number;
  /** Where the cardio came from: "Strava" hides everything but the name. */
  source: string | null;
  finished: boolean;
};

export type SummaryLine = { name: string; activity: string; time: string | null; distance: string | null; measure: { label: string; value: string } | null; note: string | null };

export function summaryLines(rows: readonly SummaryRow[], unit: DistanceUnit): SummaryLine[] {
  return [...rows]
    .sort((a, b) => Number(b.me) - Number(a.me) || b.sec - a.sec)
    .map((r) => {
      const label = togetherActivity(r.activity)?.label ?? t("squad:together.workout");
      const name = r.me ? t("common:people.you") : r.firstName;
      // Strava's API Agreement: a member's Strava data is shown only to them. So friends see "Logged", with no
      // mention of Strava; the member sees a plain, factual "Tracked on Strava" and no numbers.
      // "Logged" is how the server sends another member's Strava workout: no numbers at all.
      if (isStrava(r.source) || r.source === "Logged") return { name, activity: label, time: null, distance: null, measure: null, note: r.me && isStrava(r.source) ? t("squad:together.trackedOnStrava") : t("squad:together.logged") };
      if (!r.finished && r.sec <= 0) return { name, activity: label, time: null, distance: null, measure: null, note: t("squad:together.didnTLog") };
      return {
        name,
        activity: label,
        time: clock(r.sec),
        distance: r.distanceM > 0 ? togetherDistance(r.distanceM, r.activity, unit) : null,
        measure: togetherMeasure(r.activity, r.distanceM, r.sec, unit),
        note: null,
      };
    });
}

/** The session's title on the summary and share card: "Strength together", "Ride together", "Mixed session". */
export function sessionTitle(activities: readonly string[]): string {
  const kinds = [...new Set(activities)];
  if (kinds.length === 1 && kinds[0] !== "strength") return t("squad:together.together", { value: togetherActivity(kinds[0]!)?.label ?? t("squad:together.togetherFallback") });
  return KIND_LABEL[sessionKind(kinds)];
}

// ---------------------------------------------------------------- Pushes (queued until push is live)

export type TogetherPush = "together_invite" | "together_joined";

export function togetherPushText(type: TogetherPush, name: string, code: string | null = null): { title: string; body: string } {
  if (type === "together_invite") return { title: t("squad:together.trainTogether"), body: (code ? t("squad:together.startedASessionTapToCode", { name, code }) : t("squad:together.startedASessionTapToNone", { name })) };
  return { title: t("squad:together.trainingTogether"), body: t("squad:together.joinedYourSession", { name }) };
}

// ---------------------------------------------------------------- Indoor and timed activities

/**
 * A pool swim, indoor row, spin, treadmill or timed activity from the session's timer, saved like Log activity (so XP,
 * streaks and the plan count it), with the exact time and the distance or lengths given.
 */
export function indoorEntry(input: { id: string; activity: string; sec: number; distanceM: number; kcal: number; date: string; week: number; now: number }): WorkoutEntry {
  const a = togetherActivity(input.activity);
  const base = activityEntry({ id: input.id, activityId: a?.activityId ?? "other", minutes: input.sec / 60, effort: "moderate", kcal: input.kcal, date: input.date, week: input.week, now: input.now, distanceKm: null, notes: null, programme: null, day: null, targetShare: null });
  const sec = Math.max(0, Math.round(input.sec));
  const km = a?.track === "indoor" ? Math.max(0, Math.round(input.distanceM)) / 1000 : 0;
  return {
    ...base,
    title: a?.label ?? base.title,
    durationMin: Math.max(1, Math.round(sec / 60)),
    startedAt: input.now - sec * 1000,
    cardio: { ...base.cardio!, trackingType: km > 0 ? "cardio" : "time", durationSec: sec, distanceKm: km, avgPaceSecKm: km > 0 ? Math.round(sec / km) : 0 },
  };
}
