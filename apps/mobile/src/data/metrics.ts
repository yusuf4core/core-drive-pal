// Metrics on the phone: reads and caches the member’s own daily figures. The rules are packages/core/src/metrics.ts.
import { listMetricDays } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { metricsView, summariesFrom, WINDOW_DAYS, type HealthDay, type SleepNight } from "@4core/core/metrics";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { useUnits } from "@/lib/prefs";
import { db } from "@/lib/supabase";
import { useAge } from "./body";
import { useConnectedApps } from "./connections";

const useUid = () => useAuth().session?.user.id ?? null;
export const metricsKeys = { days: (uid: string, today: string) => [uid, "metrics", "days", today] as const };
export type MetricDays = { sleep: SleepNight[]; days: HealthDay[] };

export function useMetricDays() {
  const uid = useUid();
  const today = localDateKey();
  return useQuery({ queryKey: metricsKeys.days(uid ?? "-", today), queryFn: () => listMetricDays(db, previousDay(today, WINDOW_DAYS - 1), today), enabled: uid !== null, staleTime: 5 * 60_000 });
}

/** The cards for the Metrics screen, the Today row and Profile. */
export function useMetrics() {
  const days = useMetricDays();
  const apps = useConnectedApps();
  const age = useAge();
  const energy = useUnits().energy;
  const view = useMemo(() => {
    const connected = (apps.data ?? []).filter((a) => a.status === "connected").map((a) => a.provider);
    return metricsView({ summaries: summariesFrom(days.data ?? { sleep: [], days: [] }), today: localDateKey(), age, connected });
  }, [days.data, apps.data, age]);
  return { view, energy, loading: days.isPending, error: days.isError, refetch: () => Promise.all([days.refetch(), apps.refetch()]) };
}
