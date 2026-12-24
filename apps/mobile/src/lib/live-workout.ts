// The workout in progress, kept on the phone. Every change is written to AsyncStorage at once, so if the app is
// closed or crashes the workout reopens with every set. The rules for each change live in
// packages/core/src/workout-session.ts; this file only holds the state, saves it and lets screens subscribe.
import type { FinishSummary, LiveWorkout } from "@4core/core/workout-session";
import type { SessionFeeling } from "@4core/core/session-feedback";
import type { ExerciseTemplate, WorkoutEntry } from "@4core/core/programmes";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

/** A finished workout waiting on its summary screen. */
export type Finished = {
  entry: WorkoutEntry;
  summary: FinishSummary;
  feeling: SessionFeeling | null;
  /** XP from game-sync, once it answers. Null while it is on its way or offline. */
  xpEarned: number | null;
  /** The server has confirmed the workout (finishSaveState in core). */
  saved?: boolean;
  /** The database refused the workout for good, so it was not saved (lib/workout-outbox.ts). */
  notSaved?: boolean;
  /** The workout as it was planned, every working set done or not, for Save as template. */
  template?: ExerciseTemplate[];
};

type State = { uid: string | null; ready: boolean; live: LiveWorkout | null; finished: Finished | null };

const KEY = (uid: string) => `fourcore-live-workout:${uid}`;
let state: State = { uid: null, ready: false, live: null, finished: null };
const listeners = new Set<() => void>();

function emit(next: State) {
  state = next;
  for (const l of listeners) l();
}

function persist() {
  if (!state.uid) return;
  const saved = { live: state.live, finished: state.finished };
  void AsyncStorage.setItem(KEY(state.uid), JSON.stringify(saved)).catch(() => undefined);
}

/** Loads the member's live workout from the phone. Called when the signed-in member changes. */
export async function loadLiveWorkout(uid: string | null): Promise<void> {
  if (uid === state.uid && state.ready) return;
  if (!uid) return emit({ uid: null, ready: true, live: null, finished: null });
  emit({ uid, ready: false, live: null, finished: null });
  try {
    const raw = await AsyncStorage.getItem(KEY(uid));
    const saved = raw ? (JSON.parse(raw) as Partial<State>) : {};
    if (state.uid === uid) emit({ uid, ready: true, live: saved.live ?? null, finished: saved.finished ?? null });
  } catch {
    if (state.uid === uid) emit({ uid, ready: true, live: null, finished: null });
  }
}

export function getLive(): LiveWorkout | null {
  return state.live;
}

export function getFinished(): Finished | null {
  return state.finished;
}

/** Applies a change to the live workout and saves it on the phone straight away. */
export function updateLive(change: (w: LiveWorkout) => LiveWorkout): LiveWorkout | null {
  if (!state.live) return null;
  const next = change(state.live);
  if (next === state.live) return next;
  emit({ ...state, live: next });
  persist();
  return next;
}

export function beginLive(w: LiveWorkout): void {
  emit({ ...state, live: w, finished: null });
  persist();
}

/** Ends the live workout. With a finished workout, keeps it for the summary screen. */
export function endLive(finished: Finished | null): void {
  emit({ ...state, live: null, finished });
  persist();
}

export function updateFinished(change: (f: Finished) => Finished): void {
  if (!state.finished) return;
  emit({ ...state, finished: change(state.finished) });
  persist();
}

export function clearFinished(): void {
  if (!state.finished) return;
  emit({ ...state, finished: null });
  persist();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useLiveState(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export function useLive(): LiveWorkout | null {
  return useSyncExternalStore(subscribe, () => state.live);
}
