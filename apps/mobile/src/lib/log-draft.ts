import type { FoodDraft } from "@4core/core/fuel";
import type { LogEntry, MealType } from "@4core/core/log";
import { router } from "expo-router";
import { useSyncExternalStore } from "react";

/**
 * What the confirm sheet edits. Each way of adding food fills this, then opens /log/confirm, so search, barcode,
 * saved meals, recents and copies all pass through the same edit-before-saving step.
 */
export type PendingLog = {
  drafts: FoodDraft[];
  meal: MealType;
  date: string;
  /** A short note per draft (by key), such as how sure a Describe a meal match is. */
  labels?: Record<string, string>;
  /** Set when editing a saved entry, which is updated in place. */
  editing?: LogEntry;
};

let pending: PendingLog | null = null;
const listeners = new Set<() => void>();

export function setPendingLog(next: PendingLog | null) {
  pending = next;
  for (const l of listeners) l();
}

export function usePendingLog(): PendingLog | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pending,
  );
}

/** Opens the confirm sheet with these drafts. Every food passes through it before it is logged. */
export function openConfirm(next: PendingLog) {
  setPendingLog(next);
  router.push("/log/confirm");
}
