// No coach pushes during a GPS session. The session is recorded on the phone, so the server cannot see it: while one
// runs, the account says so (notification_settings.coach_paused_until), and the coach push job skips the member
// (packages/core/src/coach-push.ts, `live`). The pause ends with the session, or on its own after 6 hours.
import { pauseCoachPushes } from "@4core/api";
import { useEffect, useRef } from "react";
import { db } from "./supabase";

const PAUSE_HOURS = 6;

/** Keeps the pause in step with the GPS session on this phone: on when one starts, off when it ends. */
export function useCoachPauseWhileRunning(ready: boolean, runId: string | null): void {
  const paused = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (runId && paused.current !== runId) {
      paused.current = runId;
      void pauseCoachPushes(db, new Date(Date.now() + PAUSE_HOURS * 3_600_000)).catch(() => undefined);
    } else if (!runId && paused.current) {
      paused.current = null;
      void pauseCoachPushes(db, null).catch(() => undefined);
    }
  }, [ready, runId]);
}
