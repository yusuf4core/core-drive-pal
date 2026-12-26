// The 4Core Fuel waitlist: one row per member, no email kept (the team reads the account email when writing to the
// list). Join and leave only. Who may join is the database's rule (row level security on fuel_waitlist, by date of
// birth); the app shows the card only to members it allows (fuelCardShown in core). Nothing here touches the game, so
// game-sync is not called. The card's rule and words are packages/core/src/fuel-waitlist.ts.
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
  if (error) throw withCode(error);
  return (await getFuelWaitlist(db)) ?? new Date().toISOString();
}

/** Leaves: deletes the row, the only record. */
export async function leaveFuelWaitlist(db: Db): Promise<void> {
  const id = await currentUserId(db);
  const { error } = await db.from("fuel_waitlist").delete().eq("user_id", id);
  if (error) throw withCode(error);
}

/** The error with Postgres's code kept, so the card can tell the database's rule from a connection fault. */
function withCode(error: { message: string; code?: string }): Error & { code: string | undefined } {
  return Object.assign(new Error(error.message), { code: error.code });
}
