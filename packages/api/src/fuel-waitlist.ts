// The 4Core Fuel waitlist: one row per member, no email kept (the team reads the account email when writing to the
// list). Join and leave only. Adults only: the database refuses an under 18. Nothing here touches the game, so game-sync
// is not called. The card's rule and words are packages/core/src/fuel-waitlist.ts.
import { currentUserId, unwrapMaybe, type Db } from "./client";

/** When the member joined, or null if they are not on it. */
export async function getFuelWaitlist(db: Db): Promise<string | null> {
  const id = await currentUserId(db);
  const row = unwrapMaybe(await db.from("fuel_waitlist").select("created_at").eq("user_id", id).maybeSingle());
  return row?.created_at ?? null;
}

/** One tap: joins with the account. Joining twice keeps the first place. Returns when they joined. */
export async function joinFuelWaitlist(db: Db): Promise<string> {
  const id = await currentUserId(db);
  const { error } = await db.from("fuel_waitlist").upsert({ user_id: id }, { onConflict: "user_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  return (await getFuelWaitlist(db)) ?? new Date().toISOString();
}

/** Leaves: deletes the row, the only record. */
export async function leaveFuelWaitlist(db: Db): Promise<void> {
  const id = await currentUserId(db);
  const { error } = await db.from("fuel_waitlist").delete().eq("user_id", id);
  if (error) throw new Error(error.message);
}
