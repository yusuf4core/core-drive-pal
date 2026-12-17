// The Play fair pledge waiting to show, and what to carry on with after “I promise”. Kept outside React so a squad
// sheet can ask and the sheet itself is drawn once, above everything, by components/PlayFair.
import type { PlayFairMoment } from "@4core/core/play-fair";
import { useSyncExternalStore } from "react";

export type PlayFairAsk = { moment: PlayFairMoment; then: (() => void) | null };

let ask: PlayFairAsk | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Shows the pledge. One already up keeps its own action; Today never replaces a 1v1 or group waiting on it. */
export function askPlayFair(next: PlayFairAsk): void {
  if (ask && (next.moment === "today" || ask.moment !== "today")) return;
  ask = next;
  emit();
}

/** After “I promise”: closes the sheet and hands back what to carry on with. */
export function closePlayFair(): (() => void) | null {
  const then = ask?.then ?? null;
  ask = null;
  emit();
  return then;
}

export function usePlayFairAsk(): PlayFairAsk | null {
  return useSyncExternalStore(subscribe, () => ask);
}
