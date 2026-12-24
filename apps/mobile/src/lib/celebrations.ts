// What is waiting to be celebrated. The rules are packages/core/src/celebrations.ts: this file only keeps the queue on
// the phone, so a moment missed because a workout was live, or the app was closed, still comes up. It also keeps the
// holds for logs that offer Undo (food, water, a workout from + Log): while one holds, nothing new is looked for, so
// nothing a log earned is celebrated before its Undo has gone, and nothing an undone log earned is celebrated at all.
import {
  holdsBack,
  liveHolds,
  NEW_MARK,
  nextLapse,
  offerUndo,
  queueUp,
  stillTrue,
  undoLanded,
  undoOfferEnded,
  undoSettled,
  undoSynced,
  undoUsed,
  type Celebration,
  type CelebrationMark,
  type CorePop,
  type UndoHold,
} from "@4core/core/celebrations";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { track } from "./analytics";

type Summary = "none" | "playing" | "done";
/** What an undone log earned that game-sync keeps (badges, a core it closed): marked seen at the next look, not shown. */
type Quiet = { badges: boolean; pops: boolean };
type State = {
  uid: string | null;
  ready: boolean;
  mark: CelebrationMark;
  queue: Celebration[];
  pops: CorePop[];
  summary: Summary;
  /** A full screen is up. */
  up: boolean;
  holds: UndoHold[];
  quiet: Quiet;
};

const KEY = (uid: string) => `fourcore-celebrations:${uid}`;
const NOT_QUIET: Quiet = { badges: false, pops: false };
const EMPTY = { mark: NEW_MARK, queue: [], pops: [], summary: "none" as Summary, up: false, holds: [] as UndoHold[], quiet: NOT_QUIET };
let state: State = { uid: null, ready: false, ...EMPTY };
const listeners = new Set<() => void>();
let lapse: ReturnType<typeof setTimeout> | null = null;

function emit(next: State, save = false) {
  state = next;
  for (const l of listeners) l();
  // A hold on offer ends with its toast, which a restart takes away; an Undo used is kept until its delete is read back.
  if (save && next.uid) {
    const saved = { mark: next.mark, queue: next.queue, holds: next.holds.filter((h) => h.undone) };
    void AsyncStorage.setItem(KEY(next.uid), JSON.stringify(saved)).catch(() => undefined);
  }
}

/** The holds changed: looked at again when the next one lapses. */
function withHolds(holds: readonly UndoHold[], quiet = false) {
  const now = Date.now();
  const live = liveHolds(holds, now);
  emit({ ...state, holds: live, quiet: quiet ? { badges: true, pops: true } : state.quiet }, true);
  if (lapse) clearTimeout(lapse);
  const next = nextLapse(live, now);
  lapse = next === null ? null : setTimeout(() => withHolds(state.holds), Math.max(0, next - now) + 50);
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
  if (state.uid !== uid) return;
  emit({ ...state, ready: true, mark: { ...NEW_MARK, ...saved.mark }, queue: saved.queue ?? [] });
  withHolds(Array.isArray(saved.holds) ? saved.holds : []);
}

/** Whether new moments wait for a log's Undo. */
export const holding = (s: Pick<State, "holds">): boolean => holdsBack(s.holds, Date.now());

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

/** The quiet look for badges or core pops has been taken. */
export function heardQuietly(kind: keyof Quiet): void {
  if (state.quiet[kind]) emit({ ...state, quiet: { ...state.quiet, [kind]: false } });
}

/** Takes out what waits but is no longer true (stillTrue in core). */
export function keepWhatIsTrue(now: Parameters<typeof stillTrue>[1]): void {
  if (!state.ready) return;
  const next = stillTrue(state, now);
  const same = next.mark.level === state.mark.level && next.pops.length === state.pops.length && next.queue.length === state.queue.length && next.queue.every((x, i) => x === state.queue[i]);
  if (!same) emit({ ...state, ...next }, true);
}

/** This one has been seen. */
export function celebrated(id: string): void {
  emit({ ...state, queue: state.queue.filter((x) => x.id !== id), pops: state.pops.filter((x) => x.id !== id) }, true);
}

/** A log was saved with Undo on offer: `ids` are what its Undo would remove. */
export function holdForUndo(uid: string, ids: readonly string[]): void {
  if (state.uid === uid && ids.length) withHolds(offerUndo(state.holds, ids, Date.now()));
}

/** The toast went. If Undo was not used, what the log earned may be celebrated now. */
export function undoOfferGone(ids: readonly string[]): void {
  if (state.holds.some((h) => ids.includes(h.id))) withHolds(undoOfferEnded(state.holds, ids));
}

/** Undo was used: held until the delete has been read back. */
export function undoTapped(uid: string, ids: readonly string[]): void {
  if (state.uid === uid && ids.length) withHolds(undoUsed(state.holds, ids, Date.now()));
}

/** An undone workout's delete landed. */
export function undoneWorkoutLanded(uid: string, id: string): void {
  if (state.uid === uid && state.holds.some((h) => h.id === id)) withHolds(undoLanded(state.holds, id, Date.now()));
}

/** A game-sync that started at `startedAt` succeeded and the game has been read again (undone workouts). */
export function undoneWorkoutsSynced(uid: string, startedAt: number): void {
  if (state.uid !== uid) return;
  const ended = undoSynced(state.holds, startedAt);
  if (ended.holds.length !== state.holds.length) withHolds(ended.holds, ended.quiet);
}

/** A delete behind Undo finished and the game has been read again, or it was refused for good (`kept`). */
export function undoneSettled(uid: string, ids: readonly string[], kept: boolean): void {
  if (state.uid !== uid) return;
  const ended = undoSettled(state.holds, ids, kept);
  if (ended.holds.length !== state.holds.length) withHolds(ended.holds, ended.quiet);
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
