// Development only: Metrics with sample figures, to check light, dark and large text before a device is connected.
// Open fourcore://dev/metrics?view=all (or one, empty, waiting, youth, lost), with &area=sleep (recovery, activity, heart) to
// open one area’s detail. all: Google Health and Health Connect both report, with sleep logged by you and a low
// Recovery today. one: sleep logged by you only. youth: all, as a 16 year old (no calorie burn), passed to the screen as
// a development-only age, so the real profile cannot load over it. lost: all, with Google Health needing to be connected
// again. It fills the cache on this phone for a minute and saves nothing.
import type { ConnectedApp } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import type { HealthDay, SleepNight } from "@4core/core/metrics";
import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import { connectionKeys } from "@/data/connections";
import { metricsKeys, type MetricDays } from "@/data/metrics";
import { useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { Screen } from "@/ui";

type View = "all" | "one" | "empty" | "waiting" | "youth" | "lost";

/** A month of nights, with a few nights not logged: they show as gaps. */
function nights(today: string, source: string): SleepNight[] {
  return Array.from({ length: 30 }, (_, back) => back).flatMap((back) => (back % 9 === 4 ? [] : [{ date: previousDay(today, back), minutes: Math.round(420 + Math.sin(back / 2.5) * 30 + (back < 7 ? 25 : 0)), source }]));
}

/** A month of watch days from Google Health, with Health Connect on some days too (Google Health wins those). */
function watchDays(today: string): HealthDay[] {
  const out: HealthDay[] = [];
  for (let back = 0; back < 31; back++) {
    const date = previousDay(today, back);
    // Health Connect on some days: where Google Health has the day too, Google Health wins it.
    if (back % 3 === 0) out.push({ date, source: "health_connect", steps: 7000 + back * 10, restingHr: null, hrvMs: null, activeKcal: null });
    if (back % 11 === 6) continue;
    const low = back === 0;
    // Today is part of a day: a morning’s steps and energy so far.
    out.push({ date, source: "google_health", steps: low ? 3240 : Math.round(8000 + Math.sin(back / 1.7) * 2200), restingHr: low ? 63 : 55 + (back % 4), hrvMs: low ? 38 : Math.round(60 + Math.sin(back / 3) * 6), activeKcal: low ? 140 : Math.round(420 + Math.sin(back / 1.7) * 120) });
  }
  return out;
}

const app = (provider: ConnectedApp["provider"], status: ConnectedApp["status"]): ConnectedApp => ({ provider, name: provider, what: "", platform: "all", available: true, status, lastSyncedAt: status === null ? null : new Date(Date.now() - (status === "connected" ? 2 : 96) * 3_600_000).toISOString() });

export default function MetricsPreview() {
  const uid = useAuth().session?.user.id ?? null;
  const client = useQueryClient();
  const profile = useProfile();
  const params = useLocalSearchParams<{ view?: View; area?: string }>();
  const view: View = params.view ?? "all";
  const done = useRef(false);

  useEffect(() => {
    if (!__DEV__ || !uid || !profile.data || done.current) return;
    done.current = true;
    const today = localDateKey();
    const data: MetricDays =
      view === "empty" || view === "waiting" ? { sleep: [], days: [] }
      : view === "one" ? { sleep: nights(today, "manual"), days: [] }
      : { sleep: nights(today, "manual"), days: watchDays(today) };
    // Today may still be reading the real figures: stop that first, so it cannot write over the sample.
    const connected = view === "all" || view === "youth" || view === "waiting" || view === "lost";
    const apps = [app("google_health", view === "lost" ? "needs_reconnect" : connected ? "connected" : null), app("strava", null), app("health_connect", connected && view !== "waiting" ? "connected" : null)];
    const fill = () => {
      client.setQueryData(metricsKeys.days(uid, today), data);
      client.setQueryData(connectionKeys.list(uid), apps);
      // The age goes to the screen as a development-only param: a cached profile would be reloaded over it.
      const previewAge = view === "youth" ? "16" : "30";
      router.replace({ pathname: "/metrics", params: { previewAge } });
      if (params.area) router.push({ pathname: "/metrics/[area]", params: { area: params.area, previewAge } });
    };
    void Promise.all([client.cancelQueries({ queryKey: metricsKeys.days(uid, today) }), client.cancelQueries({ queryKey: connectionKeys.list(uid) })]).then(fill);
  }, [uid, profile.data, client, view, params.area]);

  if (!__DEV__) return <Redirect href="/" />;
  return <Screen>{null}</Screen>;
}
