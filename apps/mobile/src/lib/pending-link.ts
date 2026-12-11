// A link that opened the app from closed: kept here while the app works out where the member belongs, then opened
// by the root layout once they reach the tabs. In memory only, for this launch.
import type { DeepLink } from "@4core/core/deep-links";
import { useSyncExternalStore } from "react";

let pending: DeepLink | null = null;
const listeners = new Set<() => void>();

export function setPendingLink(link: DeepLink | null) {
  pending = link;
  for (const l of listeners) l();
}

/** Hands the link over once, so it opens once. */
export function takePendingLink(): DeepLink | null {
  const link = pending;
  setPendingLink(null);
  return link;
}

export function usePendingLink(): DeepLink | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pending,
  );
}
