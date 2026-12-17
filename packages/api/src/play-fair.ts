// The Play fair pledge: when the member promised, and what Today needs to decide whether to ask.
// The rule is packages/core/src/play-fair.ts. Promising changes no XP, levels or badges, so game-sync is not called.
import { currentUserId, unwrap, type Db } from "./client";

export type PlayFairState = {
  /** When they promised, or null. */
  promisedAt: string | null;
  /** When the account was made: the first day of use. */
  createdAt: string;
  /** Finished workouts and cardio logged on its own. */
  sessions: number;
};

export async function getPlayFair(db: Db): Promise<PlayFairState> {
  const id = await currentUserId(db);
  const [profile, workouts, cardio] = await Promise.all([
    db.from("profiles").select("play_fair_at, created_at").eq("id", id).single(),
    db.from("workouts").select("id", { count: "exact", head: true }).eq("user_id", id).not("finished_at", "is", null),
    db.from("cardio_sessions").select("id", { count: "exact", head: true }).eq("user_id", id).is("workout_id", null),
  ]);
  const p = unwrap(profile);
  if (workouts.error) throw workouts.error;
  if (cardio.error) throw cardio.error;
  return { promisedAt: p.play_fair_at, createdAt: p.created_at, sessions: (workouts.count ?? 0) + (cardio.count ?? 0) };
}

/** “I promise”. The database dates it and keeps the first date; returns it. */
export async function promisePlayFair(db: Db): Promise<string | null> {
  const id = await currentUserId(db);
  const row = unwrap(await db.from("profiles").update({ play_fair_at: new Date().toISOString() }).eq("id", id).select("play_fair_at").single());
  return row.play_fair_at;
}
