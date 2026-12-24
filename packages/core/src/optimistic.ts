// Taking back a write the screen showed before the server answered. A log write moves the cached list first (rows
// added, removed or replaced), so the sheet, Today and Fuel change at once. When the save fails, the refetch that
// follows can fail too (no connection), and the shown change would stay until the app restarts. So a failed write
// undoes exactly its own change, by id, leaving anything else that happened since in place.
// Pure: apps/mobile/src/data/fuel.ts calls it from each write's onError.

export type OptimisticChange<T extends { id: string }> = {
  /** Rows the write put in the list. */
  added?: ReadonlyArray<T>;
  /** Rows the write took out of the list. */
  removed?: ReadonlyArray<T>;
  /** Rows as they were before the write changed them in place. */
  replaced?: ReadonlyArray<T>;
};

/**
 * The list with one failed write taken back: its added rows out, its removed rows back, its replaced rows restored.
 * Rows in `leave` are left as they are (see `alreadyTakenBack`).
 */
export function takeBack<T extends { id: string }>(
  list: ReadonlyArray<T> | undefined,
  change: OptimisticChange<T>,
  leave: ReadonlySet<string> = new Set(),
): T[] {
  const keep = (r: T) => !leave.has(r.id);
  const addedIds = new Set((change.added ?? []).filter(keep).map((r) => r.id));
  const before = new Map((change.replaced ?? []).filter(keep).map((r) => [r.id, r] as const));
  const out = (list ?? []).filter((r) => !addedIds.has(r.id)).map((r) => before.get(r.id) ?? r);
  const present = new Set(out.map((r) => r.id));
  for (const r of (change.removed ?? []).filter(keep)) if (!present.has(r.id)) { out.push(r); present.add(r.id); }
  return out;
}

// Two writes on one row, both failing. A write is made on top of what the screen shows, so when it starts while an
// earlier write on the same row is still saving (an Undo tapped straight after a log), it changes that write's
// change. If the earlier one then fails, its take-back already shows the row as the server has it, and the later one
// failing must leave that row alone: taking it back too would undo the first take-back (a glass the server never
// saved comes back, or a row the server still has goes). In the other order (the later write fails first) its
// take-back returns the row to the earlier write's change, and the earlier one's own take-back then finishes it.
// A write that had settled before this one started is not counted: this one was made on the server's answer.

/** A write as the app holds it: when it started, the rows it touches and where it is. */
export type RowWrite = {
  /** When the write started (ms). With the rows, it names the write, also after a restart. */
  at: number;
  rowIds: ReadonlyArray<string>;
  status: "idle" | "pending" | "success" | "error";
};

/**
 * When a write starts: the start times of the earlier writes on any of its rows that are still saving. `earlier` is
 * every write that started before this one. The write keeps the answer until it settles.
 */
export function savingBefore(earlier: ReadonlyArray<RowWrite>, rowIds: ReadonlyArray<string>): number[] {
  const mine = new Set(rowIds);
  return earlier.filter((w) => w.status === "pending" && w.rowIds.some((id) => mine.has(id))).map((w) => w.at);
}

/**
 * When a write fails: its rows that an earlier write, still saving when this one started (`overlap`, from
 * `savingBefore`), has since failed on. That write's take-back already shows them as the server has them.
 */
export function alreadyTakenBack(
  writes: ReadonlyArray<RowWrite>,
  overlap: ReadonlyArray<number>,
  rowIds: ReadonlyArray<string>,
): Set<string> {
  const mine = new Set(rowIds);
  const when = new Set(overlap);
  const out = new Set<string>();
  for (const w of writes) {
    if (w.status !== "error" || !when.has(w.at)) continue;
    for (const id of w.rowIds) if (mine.has(id)) out.add(id);
  }
  return out;
}
