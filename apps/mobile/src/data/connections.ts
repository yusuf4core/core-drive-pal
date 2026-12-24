// Connected apps: Strava, Google Health and Health Connect. Sign-in pages open in the system browser; tokens stay on
// the server. After anything comes in, the Cores, workouts and XP are read again.
import { connectHealthConnect, disconnectApp, importHealthConnect, listConnections, startConnection, syncConnections, type ConnectedApp } from "@4core/api";
import type { Provider } from "@4core/core/activity-sources";
import { healthConnectReadResult, syncWindow } from "@4core/core/activity-sources";
import { readConnectReturn } from "@4core/core/connect-return";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/lib/auth";
import { healthConnectReady, readHealthConnect, requestHealthConnect } from "@/lib/health-connect";
import { ageOn } from "@4core/core/game-replay";
import { useProfile } from "./queries";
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

/** `empty`: Health Connect connected with nothing in it yet. */
export type ConnectResult = "ok" | "empty" | "unread" | "not_linked" | "denied" | "error" | "full" | "cancelled";

/** The member's age, for what Health Connect may read: an age not known yet counts as under 18 (no body fat). */
function useAge() {
  const dob = useProfile().data?.date_of_birth ?? null;
  const ref = useRef(0);
  ref.current = ageOn(dob, Date.now());
  return ref;
}

/** Reads and saves what is new: ok, empty (read, nothing new) or unread (could not read at all). healthConnectReadResult in core. */
async function importFromHealthConnect(lastSyncedAt: string | null, age: number): Promise<"ok" | "empty" | "unread"> {
  const now = Date.now();
  const window = syncWindow(lastSyncedAt ? Date.parse(lastSyncedAt) : null, now);
  const batch = await readHealthConnect(age, window.from, window.to);
  // The server side works the age out again from the profile, and never saves body fat under 18.
  if (batch) await importHealthConnect(db, batch);
  return healthConnectReadResult(batch);
}

export function useConnectionActions() {
  const uid = useUid();
  const client = useQueryClient();
  const age = useAge();

  const connect = useCallback(
    async (provider: Provider): Promise<{ result: ConnectResult; setupUrl?: string }> => {
      if (!uid) return { result: "error" };
      if (provider === "health_connect") {
        if (!(await requestHealthConnect(age.current))) return { result: "denied" };
        await connectHealthConnect(db);
        const read = await importFromHealthConnect(null, age.current);
        await refreshAfterImport(client, uid);
        // Connected, but nothing to bring in: the screen says so rather than leave “Synced just now” over nothing. A read
        // that failed says that instead, never “nothing to bring in”.
        return { result: read };
      }
      const { url, returnUrl } = await startConnection(db, provider);
      const answer = await WebBrowser.openAuthSessionAsync(url, returnUrl);
      await refreshAfterImport(client, uid);
      if (answer.type !== "success") return { result: "cancelled" };
      // The connect page's answer (not sign-in). A bad or empty setup link is undefined, so the screen's fallback applies.
      const back = readConnectReturn(answer.url);
      return { result: back.result as ConnectResult, setupUrl: back.setupUrl };
    },
    [uid, client, age],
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
      if (hc?.status === "connected" && healthConnectReady()) await importFromHealthConnect(hc.lastSyncedAt, age.current);
      await refreshAfterImport(client, uid);
    })().finally(() => {
      syncing = null;
    });
    return syncing;
  }, [uid, client, age]);

  return { connect, disconnect, syncNow };
}

/**
 * Brings in anything new when the app opens or comes back to the front. The server skips an app synced in the last
 * ten minutes, so this is cheap. Failures are quiet: the next open tries again.
 */
export function useSyncConnectedAppsOnOpen() {
  const uid = useUid();
  const client = useQueryClient();
  const age = useAge();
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
        if (hc?.status === "connected" && healthConnectReady()) await importFromHealthConnect(hc.lastSyncedAt, age.current);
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
  }, [uid, client, age]);
}
