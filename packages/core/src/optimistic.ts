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

/** The list with one failed write taken back: its added rows out, its removed rows back, its replaced rows restored. */
export function takeBack<T extends { id: string }>(list: ReadonlyArray<T> | undefined, change: OptimisticChange<T>): T[] {
  const addedIds = new Set((change.added ?? []).map((r) => r.id));
  const before = new Map((change.replaced ?? []).map((r) => [r.id, r] as const));
  const out = (list ?? []).filter((r) => !addedIds.has(r.id)).map((r) => before.get(r.id) ?? r);
  const present = new Set(out.map((r) => r.id));
  for (const r of change.removed ?? []) if (!present.has(r.id)) { out.push(r); present.add(r.id); }
  return out;
}
