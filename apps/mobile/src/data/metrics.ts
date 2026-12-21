// Metrics on the phone: reads and caches the member’s own daily figures. The rules are packages/core/src/metrics.ts.
import { listMetricDays } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { metricsView, READ_DAYS, sourceLine, summariesFrom, type HealthDay, type SleepNight } from "@4core/core/metrics";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { useUnits } from "@/lib/prefs";
import { db } from "@/lib/supabase";
import { useAge } from "./body";
import { useConnectedApps, useConnectionActions } from "./connections";

const useUid = () => useAuth().session?.user.id ?? null;
/** Under “fuel”, so saving a night’s sleep by hand (which refreshes Fuel) refreshes Metrics too. */
export const metricsKeys = { days: (uid: string, today: string) => [uid, "fuel", "metric-days", today] as const };
export type MetricDays = { sleep: SleepNight[]; days: HealthDay[] };

export function useMetricDays() {
  const uid = useUid();
  const today = localDateKey();
  return useQuery({ queryKey: metricsKeys.days(uid ?? "-", today), queryFn: () => listMetricDays(db, previousDay(today, READ_DAYS - 1), today), enabled: uid !== null, staleTime: 5 * 60_000 });
}

/** The cards for the Metrics screen, the Today row and Profile. */
export function useMetrics() {
  const days = useMetricDays();
  const apps = useConnectedApps();
  const { syncNow } = useConnectionActions();
  const age = useAge();
  const energy = useUnits().energy;
  const view = useMemo(() => {
    const connected = (apps.data ?? []).filter((a) => a.status === "connected").map((a) => a.provider);
    return metricsView({ summaries: summariesFrom(days.data ?? { sleep: [], days: [] }), today: localDateKey(), age, connected });
  }, [days.data, apps.data, age]);
  /** Where a card’s figures came from, with when its apps last synced. */
  const sources = useCallback((list: ReadonlyArray<string>) => sourceLine(list, apps.data ?? []), [apps.data]);
  /** Pull to refresh: asks the connected apps for anything new, then reads again. A failed sync still reads again. */
  const refresh = useCallback(async () => {
    await syncNow().catch(() => undefined);
    await Promise.all([days.refetch(), apps.refetch()]);
  }, [syncNow, days, apps]);
  return { view, energy, sources, loading: days.isPending, error: days.isError, refresh };
}
