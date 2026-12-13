// The timer for a planned cardio session that has no GPS: a row, a swim, a mobility flow. Pure.
// It counts from the start, less any pauses, so it keeps time while the phone is locked.

export type SessionTimer = { startedAt: number; pausedMs: number; pausedAt: number | null };

export function startTimer(now: number): SessionTimer {
  return { startedAt: now, pausedMs: 0, pausedAt: null };
}

export function pauseTimer(t: SessionTimer, now: number): SessionTimer {
  return t.pausedAt === null ? { ...t, pausedAt: now } : t;
}

export function resumeTimer(t: SessionTimer, now: number): SessionTimer {
  return t.pausedAt === null ? t : { ...t, pausedMs: t.pausedMs + (now - t.pausedAt), pausedAt: null };
}

/** Seconds of work so far. */
export function timerSeconds(t: SessionTimer, now: number): number {
  const end = t.pausedAt ?? now;
  return Math.max(0, Math.floor((end - t.startedAt - t.pausedMs) / 1000));
}

/** Minutes to log: whole minutes, at least 1. */
export function timerMinutes(seconds: number): number {
  return Math.max(1, Math.round(seconds / 60));
}

/** How far through the planned minutes, 0 to 1. */
export function timerShare(seconds: number, plannedMinutes: number): number {
  return plannedMinutes > 0 ? Math.min(1, seconds / (plannedMinutes * 60)) : 0;
}
