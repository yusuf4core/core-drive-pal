// Squad: friends, posts and what each may show. Pure.
// Friends only ever see a first name, username, photo, streak, level, league and weekly XP, and the workouts a member
// posts. Members in the same league see a username and weekly XP.
// Food, body and health data never appear: sharedWorkout copies only what is listed, so nothing new can slip through.
import { t, locale } from "./i18n.ts";
import { isYouth } from "./body-metrics.ts";
import { canonicalExerciseId, currentExerciseName } from "./exercises.ts";
import { sentenceCase } from "./exercise-names.ts";
import { sharedPlaces, type Place } from "./league-week.ts";
import { weightsForExercise } from "./muscle-map.ts";
import { MUSCLE_REGIONS, type MuscleRegion, type MuscleWeight } from "./muscle-regions.ts";
import type { WorkoutEntry } from "./programmes.ts";
import { formatDistance, formatTonnage, METRIC, type Units } from "./units.ts";

export type PostVisibility = "friends" | "groups" | "private";
export const POST_VISIBILITIES: ReadonlyArray<{ id: PostVisibility; label: string; done: string }> = [
  { id: "friends", get label() { return t("squad:squad.friends"); }, get done() { return t("squad:squad.postedToYourFriends"); } },
  { id: "groups", get label() { return t("squad:squad.groups"); }, get done() { return t("squad:squad.postedToYourGroups"); } },
  { id: "private", get label() { return t("squad:squad.onlyMe"); }, get done() { return t("squad:squad.postedOnlyYouCanSee"); } },
];
/** A new post starts here, and the database's default is the same. */
export const DEFAULT_POST_VISIBILITY: PostVisibility = "friends";
export const MAX_POST_PHOTOS = 4;

/**
 * Social settings a new member starts with, by age. Mirrors private.settings_by_age in the database (test:rls
 * checks they agree). The Online Safety Act risk assessment: under 18s start with every social feature and messaging
 * off, cannot be found by username, and are hidden in leagues. With no date of birth, the same as under 18.
 */
export type SocialDefaults = { squad_on: boolean; posts_on: boolean; messages_on: boolean; findable: boolean; hide_in_leagues: boolean };
export const SOCIAL_DEFAULTS_ADULT: SocialDefaults = { squad_on: true, posts_on: true, messages_on: true, findable: true, hide_in_leagues: false };
export const SOCIAL_DEFAULTS_UNDER_18: SocialDefaults = { squad_on: false, posts_on: false, messages_on: false, findable: false, hide_in_leagues: true };
export const socialDefaults = (age: number | null | undefined): SocialDefaults => (typeof age === "number" && age >= 18 ? SOCIAL_DEFAULTS_ADULT : SOCIAL_DEFAULTS_UNDER_18);

/**
 * Whether a finish screen (a workout, a run, a past workout) offers Post to Squad. Adults always: one with Squad off
 * still gets the button and the Turn on Squad screen. Under 18s, and anyone whose age is not known, only once they
 * have turned Squad and posting on themselves: until then the app does not nudge them towards social. Settings that
 * have not loaded count as off.
 */
export type PostToSquadInput = { age: number | null | undefined; squadOn: boolean | null | undefined; postsOn: boolean | null | undefined };
export const offersPostToSquad = ({ age, squadOn, postsOn }: PostToSquadInput): boolean =>
  !isYouth(age ?? 0) || (squadOn === true && postsOn === true);

/** Who can find me: by username search, or nobody. Friends and an invite link the member shares still work. */
export const FIND_ME_OPTIONS: ReadonlyArray<{ findable: boolean; label: string; detail: string }> = [
  { findable: true, get label() { return t("squad:squad.anyoneWithMyUsername"); }, get detail() { return t("squad:squad.theyCanFindYouAnd"); } },
  { findable: false, get label() { return t("squad:squad.nobody"); }, get detail() { return t("squad:squad.nobodyFindsYouBySearch"); } },
];

export type SharedSet = { weightKg: number; reps: number };
export type SharedExercise = { exerciseId: string; name: string; sets: SharedSet[] };
/** The part of a workout that a post shows. */
export type SharedWorkout = {
  durationMin: number;
  sets: number;
  volumeKg: number;
  distanceKm: number | null;
  prs: string[];
  exercises: SharedExercise[];
  muscles: { primary: MuscleRegion[]; secondary: MuscleRegion[] };
};

/** What a post shows of a workout. No heart rate, calories, effort, notes or times of day. */
export function sharedWorkout(w: WorkoutEntry, weights?: Record<string, MuscleWeight[]>): SharedWorkout {
  const exercises = w.exercises.flatMap((e): SharedExercise[] => {
    const sets = e.sets.filter((s) => s.done && s.setType !== "warmup").map((s) => ({ weightKg: s.weightKg, reps: s.reps }));
    return sets.length ? [{ exerciseId: canonicalExerciseId(e.exerciseId, e.name), name: e.name, sets }] : [];
  });
  const top = new Map<MuscleRegion, number>();
  for (const e of exercises) for (const m of weightsForExercise(e.exerciseId, e.name, weights)) top.set(m.region, Math.max(top.get(m.region) ?? 0, m.weight));
  return {
    durationMin: w.durationMin,
    sets: exercises.reduce((n, e) => n + e.sets.length, 0),
    volumeKg: Math.round(w.volumeKg),
    distanceKm: w.cardio && w.cardio.distanceKm > 0 ? w.cardio.distanceKm : null,
    prs: [...w.prs],
    exercises,
    muscles: { primary: MUSCLE_REGIONS.filter((r) => (top.get(r) ?? 0) >= 1), secondary: MUSCLE_REGIONS.filter((r) => (top.get(r) ?? 0) > 0 && (top.get(r) ?? 0) < 1) },
  };
}

/** A workout as the database keeps it, for the squad edge function. */
export type SharedWorkoutRows = {
  title: string;
  duration_min: number;
  volume_kg: number | string;
  prs: string[];
  workout_sets: Array<{ exercise_position: number; set_position: number; exercise_id: string; exercise_name: string; weight_kg: number | string; reps: number; done: boolean; set_type: "working" | "warmup" }>;
  cardio_sessions: Array<{ distance_km: number | string }>;
};

/** The same, from the database's rows. The server builds it, so a post cannot claim a workout that was not logged. */
export function sharedWorkoutFromRows(row: SharedWorkoutRows, muscles: ReadonlyArray<{ exercise_id: string | null; region: MuscleRegion; weight: number | string }> = []): SharedWorkout {
  const exercises = new Map<number, WorkoutEntry["exercises"][number]>();
  for (const s of [...row.workout_sets].sort((a, b) => a.exercise_position - b.exercise_position || a.set_position - b.set_position)) {
    const e = exercises.get(s.exercise_position) ?? { exerciseId: s.exercise_id, name: currentExerciseName(s.exercise_id, s.exercise_name), isLower: false, sets: [] };
    e.sets.push({ weightKg: Number(s.weight_kg), reps: s.reps, rpe: 0, done: s.done, setType: s.set_type });
    exercises.set(s.exercise_position, e);
  }
  const weights: Record<string, MuscleWeight[]> = {};
  for (const m of muscles) if (m.exercise_id) (weights[m.exercise_id] ??= []).push({ region: m.region, weight: Number(m.weight) });
  const distanceKm = Number(row.cardio_sessions[0]?.distance_km ?? 0);
  const shared = sharedWorkout({ durationMin: row.duration_min, volumeKg: Number(row.volume_kg), prs: row.prs.map(sentenceCase), exercises: [...exercises.values()] } as unknown as WorkoutEntry, weights);
  return { ...shared, distanceKm: distanceKm > 0 ? distanceKm : null };
}

/** The numbers on a post: time, then distance or volume, then personal bests. In the viewer's units, as its sets are. */
export function postStats(w: Pick<SharedWorkout, "durationMin" | "volumeKg" | "distanceKm" | "prs">, units: Pick<Units, "weight" | "distance"> = METRIC): Array<{ label: string; value: string }> {
  const out = [{ label: t("squad:squad.time"), value: w.durationMin >= 60 ? t("squad:squad.hMin", { value: Math.floor(w.durationMin / 60), value2: w.durationMin % 60 }) : t("squad:squad.min", { durationMin: w.durationMin }) }];
  if (w.distanceKm) out.push({ label: t("squad:squad.distance"), value: units.distance === "mi" ? formatDistance(w.distanceKm, "mi") : t("squad:squad.km", { value: Math.round(w.distanceKm * 100) / 100 }) });
  else if (w.volumeKg > 0) out.push({ label: t("squad:squad.volume"), value: units.weight === "lb" ? formatTonnage(w.volumeKg, "lb") : t("squad:squad.kg", { volumeKg: w.volumeKg.toLocaleString(locale()) }) });
  if (w.prs.length) out.push({ label: t("squad:squad.personalBest", { count: w.prs.length }), value: String(w.prs.length) });
  return out;
}

/** "Liked by Sam and 12 others". names: people the viewer knows, best first. */
export function likedBy(total: number, names: readonly string[], liked: boolean): string | null {
  if (total <= 0) return null;
  const first = liked ? "you" : names[0];
  if (!first) return t("squad:squad.like", { count: total });
  const others = total - 1;
  if (others <= 0) return t("squad:squad.likedBy", { first });
  const second = liked ? names[0] : names[1];
  if (others === 1 && second) return t("squad:squad.likedByAnd", { first, second });
  return t("squad:squad.likedByAndOther", { count: others, first });
}

/** "Now", "5 min", "3 h", "Yesterday", "12 Dec". */
export function postedAgo(at: number, nowMs: number): string {
  const min = Math.floor((nowMs - at) / 60_000);
  if (min < 1) return "Now";
  if (min < 60) return t("squad:squad.min2", { min });
  if (min < 24 * 60) return `${Math.floor(min / 60)} h`;
  if (min < 48 * 60) return "Yesterday";
  return new Date(at).toLocaleDateString(locale(), { day: "numeric", month: "short" });
}

// ---------------------------------------------------------------- Friends

export const FRIEND_CODE_LENGTH = 8;
const CODE = /^[A-HJ-NP-Z2-9]{8}$/;

/** A friend code as typed or pasted, or the invite link it came in. Null when it is neither. */
export function parseFriendCode(raw: string): string | null {
  const last = /\/invite\/([A-Za-z0-9-]+)/.exec(raw)?.[1] ?? raw;
  const code = last.replace(/[\s-]/g, "").toUpperCase();
  return CODE.test(code) ? code : null;
}

/** "ABCD-2345", easier to read out. */
export const formatFriendCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;
export const inviteLink = (code: string) => `https://app.4corefuel.com/invite/${code}`;
export const inviteMessage = (code: string) => t("squad:squad.trainWithMeOn4core", { inviteLink: inviteLink(code), friendCode: formatFriendCode(code) });

/** Members can search once they have typed this much of a username. */
export const SEARCH_MIN = 3;
export const searchTerm = (raw: string) => raw.trim().replace(/^@/, "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 20);

/** First initial, for a member with no photo. */
export const initialOf = (name: string | null | undefined) => (name?.trim()[0] ?? "4").toUpperCase();

/** Colours for members with no photo. Each is dark enough for white text. */
export const AVATAR_COLOURS = ["#5802ae", "#006699", "#0f766e", "#b84400", "#a3195b", "#3d4fb8", "#3f7a1f", "#8a5a00"] as const;

/** A member's colour: the same wherever their username shows. */
export function avatarColour(username: string): (typeof AVATAR_COLOURS)[number] {
  let n = 0;
  for (const ch of username.toLowerCase()) n = (n * 31 + ch.codePointAt(0)!) >>> 0;
  return AVATAR_COLOURS[n % AVATAR_COLOURS.length]!;
}

/**
 * The Feed with no posts: with no friends yet, the way to add some (the screen's own words); with friends who have not
 * posted, a line that says so and how to post your own. Names no one. Null friends means the friends list has not
 * loaded yet: neither state is chosen until it has, so Add friends never flashes up before the quiet line.
 */
export function feedEmpty(friends: number | null): { kind: "loading" } | { kind: "noFriends" } | { kind: "friendsQuiet"; title: string; body: string } {
  if (friends === null) return { kind: "loading" };
  if (friends <= 0) return { kind: "noFriends" };
  return { kind: "friendsQuiet", title: t("squad:feedEmpty.nothingPostedYet"), body: t("squad:feedEmpty.friendsHaveNotPosted") };
}

/** A league with only the member in it so far: say that others join as they earn XP, not “1 of 1”. Null otherwise. */
export function leagueAloneLine(size: number): string | null {
  return size <= 1 ? t("squad:league.firstIn") : null;
}

/** Everyone's weekly XP, best first. A tie shares the order of their names. */
export function friendsTable<T extends { firstName: string; weeklyXp: number }>(people: readonly T[]): Array<T & Place> {
  const sorted = [...people].sort((a, b) => b.weeklyXp - a.weeklyXp || a.firstName.localeCompare(b.firstName));
  const places = sharedPlaces(sorted.map((p) => p.weeklyXp));
  return sorted.map((p, i) => ({ ...p, ...places[i]! }));
}
