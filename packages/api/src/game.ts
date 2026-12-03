import type { XpLedgerEntry } from "@4core/core/game";
import { currentUserId, unwrap, unwrapMaybe, type Db, type Tables, type TablesUpdate } from "./client";
import { xpEntryToRow } from "./mappers";

export type GameStateRow = Tables<"game_state">;

export async function getGameState(db: Db): Promise<GameStateRow> {
  const userId = await currentUserId(db);
  return unwrap(await db.from("game_state").select("*").eq("user_id", userId).single());
}

/** Writes the results of the pure game rules (packages/core/src/game.ts). The rules stay in core. */
export async function updateGameState(db: Db, changes: Omit<TablesUpdate<"game_state">, "id" | "user_id" | "created_at" | "updated_at">): Promise<GameStateRow> {
  const userId = await currentUserId(db);
  return unwrap(await db.from("game_state").update(changes).eq("user_id", userId).select("*").single());
}

export async function addXpEvents(db: Db, entries: XpLedgerEntry[], workoutIds: Record<string, string> = {}) {
  if (entries.length === 0) return [];
  const userId = await currentUserId(db);
  return unwrap(await db.from("xp_events").insert(entries.map((e) => xpEntryToRow(e, userId, e.workoutId ? (workoutIds[e.workoutId] ?? null) : null))).select("*"));
}

export async function listXpEvents(db: Db, from: string, to: string) {
  return unwrap(await db.from("xp_events").select("*").gte("event_on", from).lte("event_on", to).order("occurred_at"));
}

export async function listBadges(db: Db) {
  return unwrap(await db.from("badges").select("*").order("family"));
}

export async function listUserBadges(db: Db) {
  return unwrap(await db.from("user_badges").select("*, badges(*)"));
}

/** Records a badge earn, counting repeats. */
export async function earnBadge(db: Db, badgeId: string) {
  const userId = await currentUserId(db);
  const existing = unwrapMaybe(await db.from("user_badges").select("*").eq("badge_id", badgeId).maybeSingle());
  if (existing) return unwrap(await db.from("user_badges").update({ count: existing.count + 1, last_earned_at: new Date().toISOString() }).eq("id", existing.id).select("*").single());
  return unwrap(await db.from("user_badges").insert({ user_id: userId, badge_id: badgeId }).select("*").single());
}
