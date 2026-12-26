// Removing several water entries while one Removed message is still showing. Each removal used to show its own
// message, which replaced the one before, so Undo brought back only the last. Now the removals made while a Removed
// message is showing are one run: one message says how many went, and its Undo puts every one of them back, each at
// the time it was first logged. Each removal and each restore is still its own write, exactly as if they had been
// removed and restored one by one, so nothing stored, scored or replayed differs.

import { daysBefore, dayDate } from "./fuel-past-day.ts";
import { t } from "./i18n.ts";

/** The water entries removed while one Removed message showed, all from one day, in the order they went. */
export type RemovalRun<T> = { day: string; rows: readonly T[] };

/**
 * The run after removing `row` from `day`. It joins the run so far only while that run's Removed message is still on
 * screen (`showing`) and the entry is from the same day; otherwise it starts a new run of its own.
 */
export function joinRemovalRun<T>(run: RemovalRun<T> | null | undefined, showing: boolean, day: string, row: T): RemovalRun<T> {
  if (run && showing && run.day === day && run.rows.length > 0) return { day, rows: [...run.rows, row] };
  return { day, rows: [row] };
}

/**
 * The Removed message for a run of `count` entries from `day`. One entry keeps the message it always had (`single`,
 * such as “Removed 8 fl oz water”). More say how many: “Removed 2 water entries”, and with Fuel past day on
 * (`pastDay`) the earlier day they came from, as the single message does.
 */
export function removedRunMessage(count: number, single: string, day: string, today: string, pastDay: boolean): string {
  if (!Number.isFinite(count) || count <= 1) return single;
  const back = pastDay ? daysBefore(day, today) : 0;
  if (back === 1) return t("fuelPastDay:removed.entriesYesterday", { count });
  if (back > 1) return t("fuelPastDay:removed.entriesOther", { count, day: dayDate(day) });
  return t("fuel:waterRemoved.entries", { count });
}
