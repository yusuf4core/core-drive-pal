// Metrics on the phone: reads and caches the member’s own daily figures. The rules are packages/core/src/metrics.ts.
import { listMetricDays } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { connectPrompt, lostRowDetail, metricsAppNames, metricsStatus, metricsView, READ_DAYS, sourceLine, summariesFrom, syncFailedStill, syncFailureFrom, type SyncFailure, type HealthDay, type SleepNight } from "@4core/core/metrics";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Platform } from "react-native";
import { useAuth } from "@/lib/auth";
import { healthConnectReady } from "@/lib/health-connect";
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
  const realAge = useAge();
  // Development only: the preview (dev/metrics) passes an age, so the under-18 view can be seen whatever the account.
  const { previewAge } = useLocalSearchParams<{ previewAge?: string }>();
  const age = __DEV__ && previewAge ? Number(previewAge) : realAge;
  const energy = useUnits().energy;
  // A failed pull, kept until any app syncs again: a later pull or the sync on open clears it (syncFailedStill).
  const [syncFailure, setSyncFailure] = useState<SyncFailure | null>(null);
  const view = useMemo(() => {
    const connected = (apps.data ?? []).filter((a) => a.status === "connected").map((a) => a.provider);
    return metricsView({ summaries: summariesFrom(days.data ?? { sleep: [], days: [] }), today: localDateKey(), age, connected });
  }, [days.data, apps.data, age]);
  /** Where a card’s figures came from, with when its apps last synced or that a connection was lost. */
  const sources = useCallback((list: ReadonlyArray<string>) => sourceLine(list, apps.data ?? []), [apps.data]);
  /** When an app behind a card needs connecting again: the Connected apps row’s detail (“Connect Google Health again”), else null. */
  const lost = useCallback((list: ReadonlyArray<string>) => lostRowDetail(list, apps.data ?? []), [apps.data]);
  /** The words that ask the member to connect, naming only the apps this phone can connect. */
  const connectText = useCallback((key: "row.none" | "empty.body") => connectPrompt(key, metricsAppNames({ android: Platform.OS === "android", healthConnect: healthConnectReady() })), []);
  /**
   * Pull to refresh: asks the connected apps for anything new. A finished sync already reads everything again; a failed
   * one reads Metrics once and says the figures are from the last sync.
   */
  const refresh = useCallback(async () => {
    try {
      await syncNow();
      setSyncFailure(null);
    } catch {
      // The failed pull may already have moved one app's time on (the server sync ran, the phone's import did not), so
      // the failure is kept against the connections as they are now, not as they were before it.
      const fresh = await apps.refetch().catch(() => null);
      setSyncFailure(syncFailureFrom(fresh?.data ?? apps.data ?? []));
      await days.refetch();
    }
  }, [syncNow, days, apps]);
  const syncFailed = syncFailedStill(syncFailure, apps.data ?? []);
  // A failed refresh keeps the figures already on screen: the load error shows only when there are none.
  const status = metricsStatus({ pending: days.isPending, failed: days.isError, hasData: days.data !== undefined, syncFailed });
  return { view, energy, sources, lost, connectText, status, refresh };
}
