// Settings that apply at once: theme, units, haptics, animations, training defaults, notifications and shake to report.
// The phone keeps a copy so a change applies before sign-in and offline; PrefsSync sends it to the account
// (settings and notification_settings) so it follows the member to a new phone. Until the account has the columns
// (migration 20261227090000) a change stays pending and is sent again later. The rules are packages/core/src/preferences.ts.
import { getNotificationSettings, getSettings, updateNotificationSettings, updateSettings } from "@4core/api";
import { accountColumns, barForUnit, defaultPrefs, notificationSettingsToSave, prefsFromAccount, prefsToSettings, readPrefs, type Prefs } from "@4core/core/preferences";
import type { Units } from "@4core/core/units";
import { localDateKey } from "@4core/core/data";
import { changeWeekStart, type WeekSetting } from "@4core/core/week-start";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Appearance, I18nManager, NativeModules, Platform } from "react-native";
import { useAuth } from "./auth";
import { db } from "./supabase";

const KEY = "fourcore-prefs";

/** The phone's region, such as GB or US, from its locale (en_GB, en-US). */
export function phoneRegion(): string | null {
  const ios = Platform.OS === "ios" ? (NativeModules.SettingsManager?.settings?.AppleLocale ?? NativeModules.SettingsManager?.settings?.AppleLanguages?.[0]) : null;
  const locale: string = ios ?? I18nManager.getConstants?.().localeIdentifier ?? Intl.DateTimeFormat().resolvedOptions().locale ?? "";
  const m = /[-_]([A-Za-z]{2})(?:\b|_|-|@|$)/.exec(locale);
  return m ? m[1]!.toUpperCase() : null;
}

const DEFAULTS = defaultPrefs(phoneRegion());
/**
 * columns: the notification_settings columns the account has shown, or null before it has. A switch whose column came
 * later (NEWER_NOTIFICATION_COLUMNS) is sent and shown only once its column is here (core notificationSettingsToSave).
 */
type Saved = { prefs: Prefs; pending: boolean; ready: boolean; columns: string[] | null };
let saved: Saved = { prefs: DEFAULTS, pending: false, ready: false, columns: null };
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

/** Light, dark or the phone's own mode, for the whole app and the native bars, with no restart. */
function applyTheme(p: Prefs) {
  Appearance.setColorScheme(p.theme === "system" ? "unspecified" : p.theme);
}

const keep = (next: Omit<Saved, "ready" | "columns"> & { columns?: string[] | null }) => {
  const themeChanged = next.prefs.theme !== saved.prefs.theme;
  const columns = next.columns === undefined ? saved.columns : next.columns;
  saved = { ...next, columns, ready: true };
  if (themeChanged) applyTheme(saved.prefs);
  emit();
  void AsyncStorage.setItem(KEY, JSON.stringify({ prefs: next.prefs, pending: next.pending, columns })).catch(() => undefined);
};
/** Learns the account's notification_settings columns from a row read or saved. */
const learnColumns = (row: unknown) => {
  if (!row || typeof row !== "object") return;
  const columns = accountColumns(row as Record<string, unknown>);
  if (saved.columns && saved.columns.join() === columns.join()) return;
  keep({ prefs: saved.prefs, pending: saved.pending, columns });
};

const loaded = AsyncStorage.getItem(KEY)
  .then((raw) => {
    const v = raw ? (JSON.parse(raw) as { prefs?: unknown; pending?: unknown; columns?: unknown }) : null;
    const columns = Array.isArray(v?.columns) && v.columns.every((c) => typeof c === "string") ? (v.columns as string[]) : null;
    saved = { prefs: readPrefs(v?.prefs ?? null, DEFAULTS), pending: v?.pending === true, ready: true, columns };
  })
  .catch(() => {
    saved = { ...saved, ready: true };
  })
  .finally(() => {
    applyTheme(saved.prefs);
    emit();
  });

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const usePrefs = (): Prefs => useSyncExternalStore(subscribe, () => saved.prefs);
export const useUnits = (): Units => usePrefs().units;
/** The member's week start, and the day it last changed, for weekSchedule and friends. */
export const useWeekSetting = (): WeekSetting => {
  const weekStart = useSyncExternalStore(subscribe, () => saved.prefs.units.weekStart);
  const weekStartSince = useSyncExternalStore(subscribe, () => saved.prefs.units.weekStartSince);
  return useMemo(() => ({ weekStart, weekStartSince }), [weekStart, weekStartSince]);
};
/** For code outside React. */
export const currentWeekSetting = (): WeekSetting => ({ weekStart: saved.prefs.units.weekStart, weekStartSince: saved.prefs.units.weekStartSince });
/** True once the saved choices are read, so the splash can wait and the theme never flashes. */
export const usePrefsReady = (): boolean => useSyncExternalStore(subscribe, () => saved.ready);
/** The notification_settings columns the account has shown, or null before it has (the Notifications screen). */
export const useAccountColumns = (): readonly string[] | null => useSyncExternalStore(subscribe, () => saved.columns);
/** For code outside React (haptics). */
export const currentPrefs = (): Prefs => saved.prefs;

/** Changes some preferences: applies at once, PrefsSync sends them to the account. */
export function setPrefs(change: Partial<Omit<Prefs, "units" | "notifications">> & { units?: Partial<Units>; notifications?: Partial<Prefs["notifications"]> }): void {
  const p = saved.prefs;
  const merged = { ...p.units, ...change.units };
  // A new week start is dated, so the Sunday between the two kinds of week counts once (week-start.ts).
  const week = changeWeekStart(p.units, merged.weekStart, localDateKey());
  const units: Units = { ...merged, ...(week.weekStartSince ? { weekStartSince: week.weekStartSince } : {}) };
  const barWeight = change.barWeight ?? (units.weight !== p.units.weight ? barForUnit(p.barWeight, p.units.weight, units.weight) : p.barWeight);
  keep({ prefs: { ...p, ...change, units, barWeight, notifications: { ...p.notifications, ...change.notifications } }, pending: true });
}

/** Keeps the phone and the account in step. Mounted once, in the root layout. */
export function PrefsSync(): null {
  const uid = useAuth().session?.user.id ?? null;
  const prefs = usePrefs();
  const pending = useSyncExternalStore(subscribe, () => saved.pending);

  useEffect(() => {
    if (!uid || !pending) return;
    let live = true;
    const timer = setTimeout(() => {
      void (async () => {
        await loaded;
        try {
          // Never a column the account has not shown: the server refuses the whole update for one it does not have.
          const [, row] = await Promise.all([updateSettings(db, prefsToSettings(prefs) as never), updateNotificationSettings(db, notificationSettingsToSave(prefs.notifications, saved.columns))]);
          learnColumns(row);
          if (live && saved.prefs === prefs) keep({ prefs, pending: false });
        } catch {
          // Offline, or the account doesn't have the columns yet: sent again on the next launch or change.
        }
      })();
    }, 600);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [uid, prefs, pending]);

  useEffect(() => {
    if (!uid) return;
    let live = true;
    void (async () => {
      await loaded;
      try {
        const [settings, notif] = await Promise.all([getSettings(db), getNotificationSettings(db)]);
        // Which switches the account can hold, even while a change of this phone's is still to be sent.
        if (live) learnColumns(notif);
        // Only an account that has the columns can say anything.
        if (!live || saved.pending || !("theme" in settings)) return;
        const fromAccount = prefsFromAccount(settings as Record<string, unknown>, notif as Record<string, unknown>, { ...DEFAULTS, units: settings.units ? DEFAULTS.units : saved.prefs.units });
        keep({ prefs: fromAccount, pending: false });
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
