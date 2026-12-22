// The suggested route the member chose to follow: kept in memory only, for this session, and never saved to the phone
// or the account. It is drawn on the run screens as a guide and goes when the session ends or the member clears it.
import type { RoutePoint } from "@4core/core/route-suggest";
import { useSyncExternalStore } from "react";

export type RouteGuide = { points: RoutePoint[]; distanceM: number; toStartM: number };

let guide: RouteGuide | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setRouteGuide(next: RouteGuide | null): void {
  guide = next;
  emit();
}

export const clearRouteGuide = () => setRouteGuide(null);

export function useRouteGuide(): RouteGuide | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => guide,
  );
}
