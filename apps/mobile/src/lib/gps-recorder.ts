// The GPS session in progress, kept on the phone. Location fixes arrive through a background task, so recording carries
// on with the screen locked (iOS background location; an Android foreground service with its notification). Every
// change is saved to AsyncStorage, so a session survives the app being closed and can be resumed or saved after.
// The rules for each fix live in packages/core/src/gps-run.ts; this file only holds the state, saves it and lets
// screens subscribe. Location is collected only between start and finish, as the privacy policy says.
import { runShowsFor } from "@4core/core/outside-app";
import { t } from "@/lib/i18n";
import { cuesToSpeak } from "@4core/core/run-cues";
import { addFix, pauseRun, recoverRun, resumeRun, startRun, tick, type DistanceUnit, type Fix, type GpsKind, type GpsRun } from "@4core/core/gps-run";
import type { WorkoutEntry } from "@4core/core/programmes";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { useSyncExternalStore } from "react";
import { crumb } from "./breadcrumbs";
import { trackPrompt } from "./analytics";
import { refreshRun, syncRun } from "./outside-app";
import { runCuesOn, speakRunCues } from "./run-cues";

export const GPS_TASK = "fourcore-gps-session";
const KEY = "fourcore-gps-session";

/** A finished session waiting on its summary screen. */
export type RunFinished = { entry: WorkoutEntry; xpEarned: number | null; elevation: { gainM: number } | null; saved?: boolean; notSaved?: boolean };

type State = {
  ready: boolean;
  /** Whose session it is. A session belongs to the member who started it. */
  uid: string | null;
  run: GpsRun | null;
  /** Found on the phone after the app was closed, waiting for Resume or Save. */
  recovered: boolean;
  finished: RunFinished | null;
};

let state: State = { ready: false, uid: null, run: null, recovered: false, finished: null };
const listeners = new Set<() => void>();
let savedAt = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** Who is signed in: undefined until loadGpsSession or a sign-out says, null when nobody is. */
let member: string | null | undefined;

function emit(next: State) {
  state = next;
  for (const l of listeners) l();
  // The session on the lock screen and in the notification shade (lib/outside-app.ts), from the background task too.
  // Only its owner's: a session another member left on the phone never shows, not even before it is dropped.
  if (next.ready) syncRun(next.run && runShowsFor(next.uid, member, next.run.status) ? next.run : null);
}

/** Saves now, or within two seconds when fixes are pouring in. */
function persist(now = false) {
  const write = () => {
    saveTimer = null;
    savedAt = Date.now();
    const { uid, run, recovered, finished } = state;
    void AsyncStorage.setItem(KEY, JSON.stringify({ uid, run, recovered, finished })).catch(() => undefined);
  };
  if (now || Date.now() - savedAt > 2000) {
    if (saveTimer) clearTimeout(saveTimer);
    write();
  } else if (!saveTimer) saveTimer = setTimeout(write, 2000);
}

let loading: Promise<void> | null = null;
/** Reads the session saved on the phone, once. The background task may run before any screen does. */
function ensureLoaded(): Promise<void> {
  if (state.ready) return Promise.resolve();
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const saved = raw ? (JSON.parse(raw) as Partial<State>) : {};
      emit({ ready: true, uid: saved.uid ?? null, run: saved.run ?? null, recovered: saved.recovered ?? false, finished: saved.finished ?? null });
    })
    .catch(() => emit({ ...state, ready: true }));
  return loading;
}

// Fixes from the OS. Runs with the app in the background, and on Android with the screen off.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(GPS_TASK, async ({ data, error }) => {
  if (error || !data) return;
  await ensureLoaded();
  if (!state.run || state.recovered) return;
  let run = state.run;
  for (const l of data.locations) run = addFix(run, toFix(l));
  if (run !== state.run) {
    const before = state.run;
    const statusChanged = run.status !== before.status;
    emit({ ...state, run });
    persist(statusChanged);
    // Spoken splits: each whole km (or mile) passed in this batch, with the screen locked too.
    if (run.splits.length > before.splits.length) speakRunCues(cuesToSpeak(before, run, await runCuesOn()));
  }
});

const toFix = (l: Location.LocationObject): Fix => ({ lat: l.coords.latitude, lng: l.coords.longitude, t: l.timestamp, accuracy: l.coords.accuracy, altitude: l.coords.altitude });

/** Good enough to measure a run, and kinder to the battery than the best accuracy: about 10 m, a fix every 5 m. */
const TRACKING: Location.LocationTaskOptions = {
  accuracy: Location.Accuracy.High,
  distanceInterval: 5,
  timeInterval: 2000,
  activityType: Location.ActivityType.Fitness,
  // 4Core decides when a session is still (core auto-pause); iOS pausing updates itself could stop them for good.
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
  foregroundService: { get notificationTitle() { return t("screens:lib.gpsRecorder.n4coreIsRecording"); }, get notificationBody() { return t("screens:lib.gpsRecorder.yourSessionKeepsRecordingWith"); }, killServiceOnDestroy: false },
};

async function startUpdates() {
  if (await Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false)) return;
  await Location.startLocationUpdatesAsync(GPS_TASK, TRACKING);
}
async function stopUpdates() {
  if (await Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(GPS_TASK).catch(() => undefined);
}

// ---------------------------------------------------------------- Permission

export type LocationAccess = "granted" | "ask" | "denied" | "off";

/** Whether 4Core can record, may ask, or must send the member to Settings. Asks nothing. */
export async function locationAccess(): Promise<LocationAccess> {
  if (!(await Location.hasServicesEnabledAsync().catch(() => true))) return "off";
  const p = await Location.getForegroundPermissionsAsync();
  if (p.granted) return "granted";
  return p.canAskAgain ? "ask" : "denied";
}

/** Asks for "while using the app". Only called when the first session starts, after the app's own reason. */
export async function askLocation(): Promise<boolean> {
  const p = await Location.requestForegroundPermissionsAsync();
  trackPrompt("location", p.granted);
  return p.granted;
}

// ---------------------------------------------------------------- Actions

/** Loads the session for the signed-in member. One left by someone else on this phone is dropped. */
export async function loadGpsSession(uid: string | null): Promise<void> {
  member = uid;
  await ensureLoaded();
  if (!uid) return;
  if (state.uid && state.uid !== uid) {
    await stopUpdates();
    emit({ ...state, uid, run: null, recovered: false, finished: null });
    persist(true);
    return;
  }
  // A summary left from before the app closed is not shown again: the session is already saved.
  if (state.finished) {
    emit({ ...state, finished: null });
    persist(true);
  }
  // Recording but no task running: the app was closed. Pause it where it stopped and offer Resume or Save.
  if (state.run && state.run.status !== "paused" && !state.recovered && !(await Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false))) {
    crumb("gps:recovered", { distance: Math.round(state.run.distanceM) });
    emit({ ...state, uid, run: recoverRun(state.run), recovered: true });
    persist(true);
  } else if (!state.uid) emit({ ...state, uid });
}

export async function beginGpsSession(input: { uid: string; id: string; kind: GpsKind; unit: DistanceUnit; dayId: string | null; title: string | null }): Promise<void> {
  const run = startRun({ id: input.id, kind: input.kind, unit: input.unit, now: Date.now(), dayId: input.dayId, title: input.title });
  emit({ ...state, uid: input.uid, run, recovered: false, finished: null });
  persist(true);
  try {
    await startUpdates();
  } catch (e) {
    emit({ ...state, run: null });
    persist(true);
    throw e;
  }
  refreshRun(() => state.run);
  // The first fix straight away, so the clock and the map have somewhere to start.
  void Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
    .then((l) => updateRun((r) => addFix(r, toFix(l))))
    .catch(() => undefined);
}

/** Applies a change to the session and saves it. */
export function updateRun(change: (r: GpsRun) => GpsRun, now = false): void {
  if (!state.run) return;
  const run = change(state.run);
  if (run === state.run) return;
  emit({ ...state, run });
  persist(now || run.status !== state.run.status);
}

export const tickRun = () => updateRun((r) => tick(r, Date.now()));

/** Posts the session outside the app again: notifications were just allowed, mid-session. */
export const repostRun = (): void => refreshRun(() => state.run);

export async function pauseGpsSession(): Promise<void> {
  updateRun((r) => pauseRun(r, Date.now()), true);
  // Paused means no location at all, not just none counted.
  await stopUpdates();
  refreshRun(() => state.run);
}

/**
 * Signed out mid-session: location stops, and the session stays on the phone, paused, for the same member to Resume or
 * Save when they sign in again (another member's is dropped on load). Nothing shows outside the app meanwhile.
 */
export async function parkGpsSession(): Promise<void> {
  member = null;
  if (state.run && state.run.status !== "paused") updateRun((r) => pauseRun(r, Date.now()), true);
  await stopUpdates().catch(() => undefined);
}

export async function resumeGpsSession(): Promise<void> {
  updateRun((r) => resumeRun(r, Date.now()), true);
  emit({ ...state, recovered: false });
  persist(true);
  await startUpdates();
  refreshRun(() => state.run);
}

/** Stops recording. With an entry, keeps it for the summary screen; without, the session is thrown away. */
export async function endGpsSession(finished: Omit<RunFinished, "xpEarned"> | null): Promise<void> {
  await stopUpdates();
  emit({ ...state, run: null, recovered: false, finished: finished ? { ...finished, xpEarned: null } : null });
  persist(true);
}

export function updateRunFinished(change: (f: RunFinished) => RunFinished): void {
  if (!state.finished) return;
  emit({ ...state, finished: change(state.finished) });
  persist(true);
}

export function clearRunFinished(): void {
  if (!state.finished) return;
  emit({ ...state, finished: null });
  persist(true);
}

export const getRunFinished = () => state.finished;
/** The session in progress, or null. */
export const getGpsRun = () => state.run;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useGpsSession(): State {
  return useSyncExternalStore(subscribe, () => state);
}
