// What happens to a workout or GPS session when the member is signed out, however it happens: Sign out, a deleted
// account, or a session the server no longer accepts. Nothing of theirs stays on the lock screen or in the shade, the
// end-of-rest alert is cancelled, and location stops. A run in progress is kept on the phone, paused, so “Your data
// stays” holds: the same member can Resume or Save it after signing in again.
import { parkGpsSession } from "./gps-recorder";
import { hideOutside, showOutside } from "./outside-app";
import { cancelRestEnd } from "./rest-timer";

export async function leaveSessionsOnSignOut(): Promise<void> {
  hideOutside();
  await cancelRestEnd().catch(() => undefined);
  await parkGpsSession();
}

export const showSessionsOnSignIn = showOutside;
