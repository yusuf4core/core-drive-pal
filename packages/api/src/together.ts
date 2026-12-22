// Training together: start a session, join it with its code, invite a friend, the live strip, the workout each member
// logs for it, and "Trained with" labels. The rules are packages/core/src/together.ts; the database keeps the same
// limits (supabase/migrations/20261231120000_together.sql).
import { type ImportedWorkout, JOIN_REFUSAL_TEXT, joinRefusalFrom, type LiveMember } from "@4core/core/together";
import type { ProgrammeDay } from "@4core/core/programmes";
import { unwrap, unwrapRpc, type Db } from "./client";
import { TRY_AGAIN } from "./squad-call";
import type { Json } from "./database.types";
import { t } from "@4core/core/i18n";

export type TogetherMember = LiveMember & {
  avatarPath: string | null;
  me: boolean;
  host: boolean;
  workoutId: string | null;
  /** From the linked workout once it is finished: its moving time and distance. */
  workoutSec: number | null;
  workoutM: number | null;
  /** Where the linked cardio came from ("GPS", "Manual", "Strava"...). */
  source: string | null;
};

export type TogetherOpen = {
  id: string;
  code: string;
  hostName: string;
  /** An invite from a friend, not a session the member is in. */
  invited: boolean;
  follow: ProgrammeDay | null;
  sharedRest: boolean;
  restUntil: number | null;
  createdAt: number;
};

export type TogetherResult = { ok: true; id: string } | { ok: false; reason: string };

/** The database's refusal ("together:full") in the app's words. */
function refused(error: { message: string; code?: string } | null): string | null {
  if (!error) return null;
  const why = joinRefusalFrom(error.message);
  return why ? JOIN_REFUSAL_TEXT[why] : TRY_AGAIN();
}

/** Starts a session. The code comes back for the QR code and to read out. */
export async function startTogether(
  db: Db,
  input: { activity: string; sharedRest: boolean; follow: ProgrammeDay | null },
): Promise<{ ok: true; id: string; code: string } | { ok: false; reason: string }> {
  const { data, error } = await db.rpc("start_together", { what: input.activity, rest: input.sharedRest, follow_day: (input.follow ?? null) as unknown as Json });
  const reason = refused(error);
  const row = data?.[0];
  return reason || !row ? { ok: false, reason: reason ?? TRY_AGAIN() } : { ok: true, id: row.id, code: row.code };
}

/** Joins with a code, scanned or typed, as the activity the member picked. */
export async function joinTogether(db: Db, code: string, activity: string): Promise<TogetherResult> {
  const { data, error } = await db.rpc("join_together", { join_code: code, what: activity });
  const reason = refused(error);
  return reason ? { ok: false, reason } : { ok: true, id: data as string };
}

/** Invites a friend from a chat or their card. Queued as a push, and shown on their Train tab. */
export async function inviteTogether(db: Db, sessionId: string, friendId: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const { error } = await db.rpc("invite_together", { s: sessionId, friend: friendId });
  const reason = refused(error);
  return reason ? { ok: false, reason } : { ok: true };
}

/** Leaves early (the workout still counts), or as host ends it for everyone. */
export async function leaveTogether(db: Db, sessionId: string, endForAll = false): Promise<void> {
  const { error } = await db.rpc("leave_together", { s: sessionId, end_for_all: endForAll });
  if (error) throw new Error(error.message);
}

/** The member's own line on the live strip. A weight is stored only with Show my weights on. */
export async function sendTogetherLive(
  db: Db,
  sessionId: string,
  live: { exercise?: string | null; sets?: number; weight?: string | null; elapsedSec?: number; distanceM?: number; finished?: boolean; showWeights?: boolean | null },
): Promise<void> {
  const { error } = await db.rpc("together_live", {
    s: sessionId,
    ...(live.exercise ? { exercise_now: live.exercise } : {}),
    sets_done: live.sets ?? 0,
    ...(live.weight ? { weight_now: live.weight } : {}),
    elapsed: Math.round(live.elapsedSec ?? 0),
    distance: Math.round(live.distanceM ?? 0),
    done: live.finished ?? false,
    ...(live.showWeights != null ? { show_weight: live.showWeights } : {}),
  });
  if (error) throw new Error(error.message);
}

/** The workout the member logs for the session: the bonus is paid from it. */
export async function linkTogetherWorkout(db: Db, sessionId: string, workoutId: string): Promise<void> {
  const { error } = await db.rpc("link_together_workout", { s: sessionId, w: workoutId });
  if (error) throw new Error(error.message);
}

/** Starts (or with 0 stops) the shared rest timer. */
export async function shareRest(db: Db, sessionId: string, seconds: number): Promise<void> {
  const { error } = await db.rpc("together_rest", { s: sessionId, seconds: Math.round(seconds) });
  if (error) throw new Error(error.message);
}

const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);

/** Everyone in a session, for the start screen, the live strip and the summary. */
export async function togetherMembers(db: Db, sessionId: string): Promise<TogetherMember[]> {
  return unwrapRpc(await db.rpc("together_session", { s: sessionId })).map((r) => ({
    userId: r.user_id,
    firstName: r.first_name ?? t("common:people.member"),
    avatarPath: r.avatar,
    activity: r.activity,
    me: r.me,
    host: r.host,
    left: r.left_at != null,
    exercise: r.exercise,
    sets: r.sets,
    weight: r.weight,
    elapsedSec: r.elapsed_sec,
    distanceM: r.distance_m,
    finished: r.finished,
    workoutId: r.workout_id,
    workoutSec: r.workout_sec,
    workoutM: r.workout_m,
    source: r.source,
  }));
}

/** The member's open session and the invites waiting for them. */
export async function myTogether(db: Db): Promise<TogetherOpen[]> {
  return unwrapRpc(await db.rpc("my_together")).map((r) => ({
    id: r.session_id,
    code: r.code,
    hostName: r.host_name ?? t("common:people.aFriend"),
    invited: r.invited,
    follow: (r.follow as unknown as ProgrammeDay | null) ?? null,
    sharedRest: r.shared_rest,
    restUntil: ms(r.rest_until),
    createdAt: Date.parse(r.created_at),
  }));
}

/** "Trained with" labels for workouts the member can see, by workout id: names they may see, and how many in all. */
export async function togetherLabels(db: Db, workoutIds: string[]): Promise<Map<string, { names: string[]; others: number }>> {
  if (!workoutIds.length) return new Map();
  const rows = unwrapRpc(await db.rpc("together_labels", { workout_ids: workoutIds }));
  return new Map(rows.map((r) => [r.workout_id, { names: r.names ?? [], others: r.others }]));
}

/** The member's own workouts imported from connected apps since a time, for "Add from watch or app". Strava's are left
 * out here too. */
export async function importedWorkoutsSince(db: Db, since: number): Promise<ImportedWorkout[]> {
  const rows = unwrap(await db.from("workouts").select("id, title, imported_from, started_at, duration_min, cardio_sessions(duration_sec, distance_km)")
    .not("imported_from", "is", null).neq("imported_from", "Strava").gte("started_at", new Date(since).toISOString()).order("started_at", { ascending: false }).limit(20));
  return rows.map((r) => {
    const c = (r.cardio_sessions as Array<{ duration_sec: number | null; distance_km: number | null }> | null)?.[0];
    return {
      id: r.id, title: r.title, source: r.imported_from ?? "", startedAt: Date.parse(r.started_at ?? ""), durationMin: r.duration_min,
      cardioSec: c?.duration_sec ?? null, distanceM: c?.distance_km != null ? Math.round(c.distance_km * 1000) : null, linked: false,
    };
  });
}

/** "Trained with" labels for feed posts, by post id, from each post's workout. */
export async function postTogetherLabels(db: Db, postIds: string[]): Promise<Map<string, { names: string[]; others: number }>> {
  if (!postIds.length) return new Map();
  const posts = unwrap(await db.from("posts").select("id, workout_id").in("id", postIds)).filter((p): p is { id: string; workout_id: string } => p.workout_id !== null);
  const labels = await togetherLabels(db, posts.map((p) => p.workout_id));
  return new Map(posts.flatMap((p) => (labels.has(p.workout_id) ? [[p.id, labels.get(p.workout_id)!] as const] : [])));
}

/** Live changes to a session: members joining, leaving and moving on, and the shared rest timer. */
export function watchTogether(db: Db, sessionId: string, onChange: () => void): () => void {
  const channel = db
    .channel(`together:${sessionId}:${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "together_members", filter: `session_id=eq.${sessionId}` }, onChange)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "together_sessions", filter: `id=eq.${sessionId}` }, onChange)
    .subscribe();
  return () => void db.removeChannel(channel);
}
