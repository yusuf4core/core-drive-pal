// Coach pushes (packages/core/src/coach-push.ts): the member's three switches and reminder time, and the pause the
// phone sets while a GPS session runs. Saved on their own, never with the other notification switches, so a server
// without these columns yet still saves every other switch.
import { coachSwitchPatch, readCoachSwitches, accountHasCoachPushes, type CoachSwitches } from "@4core/core/coach-push";
import { currentUserId, unwrap, type Db } from "./client";

export type CoachPushSettings = CoachSwitches & {
  /** Whether the account has the coach columns: until the migration is live the switches are not shown. */
  available: boolean;
};

export async function getCoachPushes(db: Db): Promise<CoachPushSettings> {
  const id = await currentUserId(db);
  const row = unwrap(await db.from("notification_settings").select("*").eq("user_id", id).single()) as unknown as Record<string, unknown>;
  return { ...readCoachSwitches(row), available: accountHasCoachPushes(row) };
}

/** The answer to "When do you usually train?" from onboarding, for the reminder's usual time. */
export async function getTrainingTimeSlot(db: Db): Promise<string | null> {
  const id = await currentUserId(db);
  const row = unwrap(await db.from("settings").select("training_time_slot").eq("user_id", id).single());
  return row.training_time_slot ?? null;
}

/** Saves one change to the coach switches or the reminder time, and nothing else. */
export async function saveCoachPushes(db: Db, change: Partial<CoachSwitches>): Promise<CoachPushSettings> {
  const id = await currentUserId(db);
  const row = unwrap(await db.from("notification_settings").update(coachSwitchPatch(change)).eq("user_id", id).select("*").single()) as unknown as Record<string, unknown>;
  return { ...readCoachSwitches(row), available: accountHasCoachPushes(row) };
}

/**
 * No coach pushes until this moment (a GPS session has started, which the server cannot see), or null to end the
 * pause (the session is over). A failure is left to the caller: the pause is a courtesy, never needed to save a run.
 */
export async function pauseCoachPushes(db: Db, until: Date | null): Promise<void> {
  const id = await currentUserId(db);
  const { error } = await db.from("notification_settings").update({ coach_paused_until: until ? until.toISOString() : null }).eq("user_id", id);
  if (error) throw new Error(error.message);
}
