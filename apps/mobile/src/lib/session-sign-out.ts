// What happens to a workout or GPS session when the member is signed out, however it happens: Sign out, a deleted
// account, or a session the server no longer accepts. Nothing of theirs stays on the lock screen or in the shade, the
// end-of-rest alert is cancelled, a Rest over already showing goes, and location stops. A run in progress is kept on
// the phone, paused, so “Your data stays” holds: the same member can Resume or Save it after signing in again. The
// order is in session-sign-out-steps.ts.
import { endGpsSession, parkGpsSession } from "./gps-recorder";
import { hideOutside, showOutside } from "./outside-app";
import { clearRestAlerts } from "./rest-timer";
import { discardSessions, leaveSessions, showSessions, type SessionSurfaces } from "./session-sign-out-steps";

const surfaces: SessionSurfaces = { hideOutside, showOutside, clearRestAlerts, parkGpsSession, endGpsSession };

export const leaveSessionsOnSignOut = (): Promise<void> => leaveSessions(surfaces);

/** The account is gone (deleted here or elsewhere): a run in progress goes with it, rather than wait on the phone. */
export const discardSessionsOnSignOut = (): Promise<void> => discardSessions(surfaces);

export const showSessionsOnSignIn = (): void => showSessions(surfaces);
