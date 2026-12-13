// Advanced mode: RIR, RPE, %1RM, e1RM trends, weekly sets per muscle, deloads and failure guidance, each with an (i).
// Off until the member turns it on in Settings > Training. Kept on the account (settings.advanced_mode) so it follows
// them to a new phone, with a copy on the phone so it applies at once, before sign-in and offline. After sign-in the
// account's value wins, unless a change made here has not reached the server yet: then it is sent again.
import { getSettings, updateSettings } from "@4core/api";
import type { TrainingView } from "@4core/core/workout-session";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "./auth";
import { db } from "./supabase";

const KEY = "fourcore-advanced-mode";
type Saved = { on: boolean; pending: boolean };
let saved: Saved = { on: false, pending: false };
const listeners = new Set<() => void>();
const keep = (next: Saved) => {
  saved = next;
  for (const l of listeners) l();
  void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
};
const loaded = AsyncStorage.getItem(KEY)
  .then((raw) => {
    // Older builds kept "on" or "off".
    const v = raw === "on" ? { on: true, pending: true } : raw === "off" || !raw ? null : (JSON.parse(raw) as Partial<Saved>);
    if (v) {
      saved = { on: v.on === true, pending: v.pending === true };
      for (const l of listeners) l();
    }
  })
  .catch(() => undefined);

/** Applies at once on the phone; AdvancedModeSync sends it to the account. */
export function setAdvancedMode(next: boolean): void {
  keep({ on: next, pending: true });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useAdvancedMode = (): boolean => useSyncExternalStore(subscribe, () => saved.on);
const usePending = (): boolean => useSyncExternalStore(subscribe, () => saved.pending);
/** How targets are worded right now. */
export const useTrainingView = (): TrainingView => (useAdvancedMode() ? "advanced" : "plain");

/** Keeps the phone and the account in step. Mounted once, in the root layout. */
export function AdvancedModeSync(): null {
  const uid = useAuth().session?.user.id ?? null;
  const on = useAdvancedMode();
  const pending = usePending();

  // A change made here: send it, and keep it pending until the account has it (offline, or before the column exists).
  useEffect(() => {
    if (!uid || !pending) return;
    let live = true;
    void (async () => {
      await loaded;
      try {
        await updateSettings(db, { advanced_mode: on });
        if (live && saved.on === on) keep({ on, pending: false });
      } catch {
        // Sent again on the next launch or change.
      }
    })();
    return () => {
      live = false;
    };
  }, [uid, on, pending]);

  // On sign-in with nothing waiting: take the account's value.
  useEffect(() => {
    if (!uid) return;
    let live = true;
    void (async () => {
      await loaded;
      if (saved.pending) return;
      try {
        const settings = await getSettings(db);
        if (live && !saved.pending && typeof settings.advanced_mode === "boolean") keep({ on: settings.advanced_mode, pending: false });
      } catch {
        // Offline: keep what the phone has.
      }
    })();
    return () => {
      live = false;
    };
  }, [uid]);

  return null;
}
