// Push notifications from the app's side: this phone's Expo push token on the account, the development test push,
// and whether a train together session a push points at is still on. Sending is the push-send edge function.
import type { Db } from "./client";

export type DevicePlatform = "ios" | "android";

/** Saves this phone's push token for the signed-in member. A token the phone had before is replaced. */
export async function registerDevice(db: Db, token: string, platform: DevicePlatform, version: string | null, replaces: string | null = null): Promise<void> {
  const { error } = await db.rpc("register_device", { token, device_platform: platform, ...(version ? { version } : {}), ...(replaces ? { replaces } : {}) });
  if (error) throw error;
}

/** This phone stops getting the member's pushes: on sign-out, before the session goes. */
export async function unregisterDevice(db: Db, token: string): Promise<void> {
  const { error } = await db.rpc("unregister_device", { token });
  if (error) throw error;
}

/** Development builds: a test push to yourself, sent within a minute. */
export async function sendTestPush(db: Db): Promise<void> {
  const { error } = await db.rpc("send_test_push");
  if (error) throw error;
}

/** Whether a train together session is still open. */
export async function togetherSessionOpen(db: Db, sessionId: string): Promise<boolean> {
  const { data, error } = await db.rpc("together_session_open", { s: sessionId });
  if (error) throw error;
  return data === true;
}
