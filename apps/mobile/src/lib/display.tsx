import { getSettings, updateSettings } from "@4core/api";
import { DEFAULT_LOG_BUTTON_SIDE, logButtonSide, type LogButtonSide } from "@4core/core/display";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./auth";
import { db } from "./supabase";

// The + Log button's side lives on the device, so it applies on the first frame (before sign-in too), and in
// the member's settings, so it follows them to a new phone. After sign-in the account's value wins, unless a
// change made here has not reached the server yet: then it is sent again.
const KEY = "fourcore-display";

type Saved = { logButtonSide: LogButtonSide; pending: boolean };
type Display = { logButtonSide: LogButtonSide; setLogButtonSide: (side: LogButtonSide) => Promise<boolean> };

const DisplayContext = createContext<Display>({ logButtonSide: DEFAULT_LOG_BUTTON_SIDE, setLogButtonSide: async () => true });

const read = async (): Promise<Saved> => {
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "{}") as Partial<Saved>;
    return { logButtonSide: logButtonSide(raw.logButtonSide), pending: raw.pending === true };
  } catch {
    return { logButtonSide: DEFAULT_LOG_BUTTON_SIDE, pending: false };
  }
};
const write = (saved: Saved) => AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => undefined);

export function DisplayProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().session?.user.id ?? null;
  const [saved, setSaved] = useState<Saved>({ logButtonSide: DEFAULT_LOG_BUTTON_SIDE, pending: false });
  const latest = useRef(saved);
  const loaded = useRef<Promise<Saved> | null>(null);

  const keep = useCallback((next: Saved) => {
    latest.current = next;
    setSaved(next);
    void write(next);
  }, []);

  useEffect(() => {
    loaded.current = read().then((s) => {
      latest.current = s;
      setSaved(s);
      return s;
    });
  }, []);

  // On sign-in (and each launch signed in): send a change still waiting, or take the account's value.
  useEffect(() => {
    if (!uid) return;
    let live = true;
    void (async () => {
      const local = (await loaded.current) ?? latest.current;
      try {
        if (local.pending) {
          await updateSettings(db, { log_button_side: local.logButtonSide });
          if (live) keep({ logButtonSide: latest.current.logButtonSide, pending: false });
        } else {
          const settings = await getSettings(db);
          if (live && !latest.current.pending) keep({ logButtonSide: logButtonSide(settings.log_button_side), pending: false });
        }
      } catch {
        // Offline: keep what the device has and try again next time.
      }
    })();
    return () => {
      live = false;
    };
  }, [uid, keep]);

  /** Applies at once. Resolves false if the account could not be updated; the change is sent again later. */
  const setLogButtonSide = useCallback(async (side: LogButtonSide) => {
    keep({ logButtonSide: side, pending: uid !== null });
    if (!uid) return true;
    try {
      await updateSettings(db, { log_button_side: side });
      if (latest.current.logButtonSide === side) keep({ logButtonSide: side, pending: false });
      return true;
    } catch {
      return false;
    }
  }, [uid, keep]);

  const value = useMemo(() => ({ logButtonSide: saved.logButtonSide, setLogButtonSide }), [saved.logButtonSide, setLogButtonSide]);
  return <DisplayContext.Provider value={value}>{children}</DisplayContext.Provider>;
}

export const useDisplay = () => useContext(DisplayContext);
