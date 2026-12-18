// What is waiting to be celebrated. The rules are packages/core/src/celebrations.ts: this file only keeps the queue on
// the phone, so a moment missed because a workout was live, or the app was closed, still comes up.
import { NEW_MARK, queueUp, type Celebration, type CelebrationMark, type CorePop } from "@4core/core/celebrations";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { track } from "./analytics";

type Summary = "none" | "playing" | "done";
type State = { uid: string | null; ready: boolean; mark: CelebrationMark; queue: Celebration[]; pops: CorePop[]; summary: Summary; /** A full screen is up. */ up: boolean };

const KEY = (uid: string) => `fourcore-celebrations:${uid}`;
const EMPTY = { mark: NEW_MARK, queue: [], pops: [], summary: "none" as Summary, up: false };
let state: State = { uid: null, ready: false, ...EMPTY };
const listeners = new Set<() => void>();

function emit(next: State, save = false) {
  state = next;
  for (const l of listeners) l();
  if (save && next.uid) void AsyncStorage.setItem(KEY(next.uid), JSON.stringify({ mark: next.mark, queue: next.queue })).catch(() => undefined);
}

/** Loads what this member has already seen. */
export async function loadCelebrations(uid: string): Promise<void> {
  if (state.uid === uid) return;
  emit({ ...EMPTY, uid, ready: false, summary: state.summary });
  let saved: Partial<State> = {};
  try {
    saved = JSON.parse((await AsyncStorage.getItem(KEY(uid))) ?? "{}") as Partial<State>;
  } catch {
    // Unreadable: start again, which celebrates nothing until something new happens.
  }
  if (state.uid === uid) emit({ ...state, ready: true, mark: { ...NEW_MARK, ...saved.mark }, queue: saved.queue ?? [] });
}

/** Compares what is true now with what has been seen, and queues anything new. */
export function notice(look: (mark: CelebrationMark) => { mark: CelebrationMark; celebrations?: Celebration[]; pops?: CorePop[] }): void {
  if (!state.ready) return;
  const found = look(state.mark);
  for (const p of found.pops ?? []) void track(p.core === "all" ? "all_cores_closed" : "core_closed");
  if (found.celebrations?.some((x) => x.kind === "streak")) void track("streak_milestone");
  const queue = found.celebrations?.length ? queueUp(state.queue, found.celebrations) : state.queue;
  const pops = found.pops?.length ? [...state.pops, ...found.pops] : state.pops;
  if (queue === state.queue && pops === state.pops && JSON.stringify(found.mark) === JSON.stringify(state.mark)) return;
  emit({ ...state, mark: found.mark, queue, pops }, true);
}

/** This one has been seen. */
export function celebrated(id: string): void {
  emit({ ...state, queue: state.queue.filter((x) => x.id !== id), pops: state.pops.filter((x) => x.id !== id) }, true);
}

/** The finish summary is on screen: anything waiting holds until it has played. */
export function setSummary(summary: Summary): void {
  if (summary !== state.summary) emit({ ...state, summary });
}

export function setUp(up: boolean): void {
  if (up !== state.up) emit({ ...state, up });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useCelebrations = (): State => useSyncExternalStore(subscribe, () => state);
