// Connected apps: Strava, Google Health and Health Connect. Sign-in pages open in the system browser; tokens stay on
// the server. After anything comes in, the Cores, workouts and XP are read again.
import { connectHealthConnect, disconnectApp, importHealthConnect, listConnections, startConnection, syncConnections, type ConnectedApp } from "@4core/api";
import type { Provider } from "@4core/core/activity-sources";
import { syncWindow } from "@4core/core/activity-sources";
import { safeDecode } from "@4core/core/deep-links";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/lib/auth";
import { healthConnectReady, readHealthConnect, requestHealthConnect } from "@/lib/health-connect";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
export const connectionKeys = { list: (uid: string) => [uid, "connections"] as const };

export function useConnectedApps() {
  const uid = useUid();
  return useQuery({ queryKey: connectionKeys.list(uid ?? "-"), queryFn: () => listConnections(db), enabled: uid !== null });
}

/** The sync now running from Sync now or pull to refresh, shared by every screen. */
let syncing: Promise<void> | null = null;

/** Everything an import can change: workouts, sleep, the Cores, XP. */
function refreshAfterImport(client: QueryClient, uid: string) {
  return Promise.allSettled([client.invalidateQueries({ queryKey: [uid] })]);
}

/** The query of the link the sign-in page sends back to (fourcore://connected?provider=...&result=...). */
function queryOf(url: string): Record<string, string> {
  const q = url.split("?")[1]?.split("#")[0] ?? "";
  return Object.fromEntries(q.split("&").filter(Boolean).map((p) => p.split("=").map((x) => safeDecode(x.replace(/\+/g, " ")) ?? "") as [string, string]));
}

export type ConnectResult = "ok" | "not_linked" | "denied" | "error" | "full" | "cancelled";

async function importFromHealthConnect(lastSyncedAt: string | null) {
  const now = Date.now();
  const window = syncWindow(lastSyncedAt ? Date.parse(lastSyncedAt) : null, now);
  const batch = await readHealthConnect(window.from, window.to);
  if (batch) await importHealthConnect(db, batch);
}

export function useConnectionActions() {
  const uid = useUid();
  const client = useQueryClient();

  const connect = useCallback(
    async (provider: Provider): Promise<{ result: ConnectResult; setupUrl?: string }> => {
      if (!uid) return { result: "error" };
      if (provider === "health_connect") {
        if (!(await requestHealthConnect())) return { result: "denied" };
        await connectHealthConnect(db);
        await importFromHealthConnect(null);
        await refreshAfterImport(client, uid);
        return { result: "ok" };
      }
      const { url, returnUrl } = await startConnection(db, provider);
      const answer = await WebBrowser.openAuthSessionAsync(url, returnUrl);
      await refreshAfterImport(client, uid);
      if (answer.type !== "success") return { result: "cancelled" };
      const back = queryOf(answer.url);
      return { result: (back["result"] as ConnectResult | undefined) || "error", setupUrl: back["setup"] };
    },
    [uid, client],
  );

  const disconnect = useCallback(
    async (provider: Provider) => {
      if (!uid) return;
      await disconnectApp(db, provider);
      await refreshAfterImport(client, uid);
    },
    [uid, client],
  );

  // One sync at a time: a second pull while one runs waits for the same sync rather than starting another.
  const syncNow = useCallback(async () => {
    if (!uid) return;
    syncing ??= (async () => {
      const apps = await syncConnections(db, { force: true });
      const hc = apps.find((a) => a.provider === "health_connect");
      if (hc?.status === "connected" && healthConnectReady()) await importFromHealthConnect(hc.lastSyncedAt);
      await refreshAfterImport(client, uid);
    })().finally(() => {
      syncing = null;
    });
    return syncing;
  }, [uid, client]);

  return { connect, disconnect, syncNow };
}

/**
 * Brings in anything new when the app opens or comes back to the front. The server skips an app synced in the last
 * ten minutes, so this is cheap. Failures are quiet: the next open tries again.
 */
export function useSyncConnectedAppsOnOpen() {
  const uid = useUid();
  const client = useQueryClient();
  const running = useRef(false);
  useEffect(() => {
    if (!uid) return;
    const run = async () => {
      if (running.current) return;
      running.current = true;
      try {
        const before = client.getQueryData<ConnectedApp[]>(connectionKeys.list(uid));
        const apps = await syncConnections(db);
        client.setQueryData(connectionKeys.list(uid), apps);
        const hc = apps.find((a) => a.provider === "health_connect");
        if (hc?.status === "connected" && healthConnectReady()) await importFromHealthConnect(hc.lastSyncedAt);
        const changed = apps.some((a) => a.lastSyncedAt !== before?.find((b) => b.provider === a.provider)?.lastSyncedAt);
        if (changed) await refreshAfterImport(client, uid);
      } catch {
        // Quiet: Connected apps shows the state, and the next open tries again.
      } finally {
        running.current = false;
      }
    };
    void run();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void run());
    return () => sub.remove();
  }, [uid, client]);
}
