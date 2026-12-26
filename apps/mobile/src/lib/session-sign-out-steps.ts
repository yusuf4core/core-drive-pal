// The order of what a sign-out does to sessions (lib/session-sign-out.ts wires in the real recorder, outside-app
// surfaces and rest alert). Kept apart so tests can pass recorders in, with no module stand-ins.
export type SessionSurfaces = {
  hideOutside: () => void;
  showOutside: () => void;
  clearRestAlerts: () => Promise<void>;
  parkGpsSession: () => Promise<void>;
  endGpsSession: (finished: null) => Promise<unknown>;
};

/** Nothing on the lock screen or in the shade (a Rest over included), the rest alert cancelled, and a run kept, paused. */
export async function leaveSessions(s: SessionSurfaces): Promise<void> {
  s.hideOutside();
  await s.clearRestAlerts().catch(() => undefined);
  await s.parkGpsSession();
}

/** The account is gone: a run in progress goes with it, then the same as leaveSessions. */
export async function discardSessions(s: SessionSurfaces): Promise<void> {
  await s.endGpsSession(null).catch(() => undefined);
  await leaveSessions(s);
}

export const showSessions = (s: SessionSurfaces): void => s.showOutside();
