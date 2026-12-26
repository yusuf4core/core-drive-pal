// Finishing a GPS session: it becomes a workout (packages/core/src/gps-run.ts) and goes through the same finish as
// the logger, which writes through packages/api and runs game-sync for its XP.
import { localDateKey } from "@4core/core/data";
import { canSaveRun, matchRunToPlan, runDone, runEntry, type GpsRun } from "@4core/core/gps-run";
import { matchOwnSession } from "@4core/core/own-sessions";
import { planWeek } from "@4core/core/train";
import { useCallback } from "react";
import { endGpsSession } from "@/lib/gps-recorder";
import { useActivePlan, useWeekWorkouts } from "./queries";
import { useTrainActions } from "./train";
import { currentWeekSetting } from "@/lib/prefs";
import { track } from "@/lib/analytics";

export function useFinishRun() {
  const save = useSaveRun();
  return useCallback(
    (run: GpsRun): Promise<"finished" | "discarded"> => {
      // Safe to repeat: a second Finish for the same session (from the notification and the screen) gets the first's
      // result and saves nothing more.
      const running = finishing.get(run.id);
      if (running) return running;
      const done = save(run).finally(() => finishing.delete(run.id));
      finishing.set(run.id, done);
      return done;
    },
    [save],
  );
}

/** Saves in progress, by session id. */
const finishing = new Map<string, Promise<"finished" | "discarded">>();

function useSaveRun() {
  const plan = useActivePlan();
  const week = useWeekWorkouts();
  const { finish } = useTrainActions();
  return useCallback(
    async (run: GpsRun): Promise<"finished" | "discarded"> => {
      const now = Date.now();
      if (!canSaveRun(run, now)) {
        await endGpsSession(null);
        return "discarded";
      }
      const programme = plan.data?.programme ?? null;
      const date = new Date(run.startedAt);
      // Started from a plan day: that day. Otherwise a run or ride may stand in for a matching session. Either way it
      // counts as the plan session only at 80% of its distance or time; short of that it is an extra session, in part.
      const planned = programme?.days.find((d) => d.id === run.dayId) ?? null;
      const candidate = planned ?? (programme && run.kind !== "walk" ? matchOwnSession(programme, week.data ?? [], run.kind === "ride" ? "ride" : "run", date, plan.data?.plan.created_at, currentWeekSetting()) : null);
      const { day, targetShare } = matchRunToPlan(candidate, runDone(run, now));
      const entry = runEntry(run, { now, date: localDateKey(date), programme, day, week: plan.data ? planWeek(plan.data.plan.created_at) : 1, targetShare });
      await endGpsSession({ entry, elevation: run.elevation ? { gainM: Math.round(run.elevation.gainM) } : null });
      finish(entry, { planId: programme ? (plan.data?.plan.id ?? null) : null, planSessionId: null });
      void track("cardio_finished");
      return "finished";
    },
    [plan.data, week.data, finish],
  );
}
