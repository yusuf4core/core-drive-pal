// The suggested route the member chose to follow: kept in memory only, for this session, and never saved to the phone
// or the account. It is drawn on the run screens as a guide, and goes when the session ends, when the start screen
// closes without a session starting, when the activity changes, or when the member clears it.
import type { RouteActivity, RoutePoint } from "@4core/core/route-suggest";
import { useSyncExternalStore } from "react";

export type RouteGuide = { activity: RouteActivity; points: RoutePoint[]; distanceM: number; toStartM: number };

let guide: RouteGuide | null = null;
/** True while a live session shows the guide, so the start screen closing as the session begins does not clear it. */
let held = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setRouteGuide(next: RouteGuide | null): void {
  guide = next;
  emit();
}

export const clearRouteGuide = () => setRouteGuide(null);

export const routeGuideNow = () => guide;

/** For the live session: holds the guide while it shows, and clears it when the session's screen goes. */
export function holdRouteGuide(): () => void {
  held = true;
  return () => {
    held = false;
    clearRouteGuide();
  };
}

/**
 * For the start screen closing: clears the guide unless a live session took it over in the same step. The live
 * screen holds it in a layout effect, which React runs before the start screen's passive clean-up in that commit.
 */
export function releaseRouteGuide(): void {
  if (!held) clearRouteGuide();
}

export function useRouteGuide(): RouteGuide | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => guide,
  );
}
