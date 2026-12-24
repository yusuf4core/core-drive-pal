// Taking back a write the screen showed before the server answered. A log write moves the cached list first (rows
// added, removed or replaced), so the sheet, Today and Fuel change at once. When the save fails, the refetch that
// follows can fail too (no connection), and the shown change would stay until the app restarts. So a failed write
// undoes exactly its own change, by id, leaving anything else that happened since in place.
// Pure: apps/mobile/src/data/fuel-optimistic.ts calls it from each write’s onMutate and onError.

export type OptimisticChange<T extends { id: string }> = {
  /** Rows the write put in the list. */
  added?: ReadonlyArray<T>;
  /** Rows the write took out of the list. */
  removed?: ReadonlyArray<T>;
  /** Rows as they were before the write changed them in place. */
  replaced?: ReadonlyArray<T>;
};

/**
 * The list with one failed write taken back on its own: its added rows out, its removed rows back, its replaced rows
 * restored. Rows in `leave` are left as they are (`alreadyTakenBack`). Used only for a write queued by an older build,
 * which kept no rows; the others go through `rowAfterFailure`.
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

// Two or more writes on one row, failing. A write is made on top of what the screen shows, so when it starts while an
// earlier write on the same row is still saving (an Undo tapped straight after a log), it is made on that write's
// change. Taking each back on its own goes wrong: the second take-back can undo the first (a glass the server never
// saved comes back, or a row the server still has goes). So the writes on a row are taken as one run (rowAfterFailure).
// A write that had settled before this one started is not in its run: this one was made on the server's answer.

/**
 * A write's stamp: when it started (ms), but always later than the stamp before it, so two writes in the same
 * millisecond still have an order and are told apart. Writes queued by older builds were stamped with their start time
 * alone; the next stamp is still later than theirs, as it is at least the clock. `seen` is every write still held
 * (restored after a restart, say): the next stamp is later than all of them too, even if the clock went back between.
 */
export function nextStamp(last: number, now: number, seen: ReadonlyArray<number> = []): number {
  return Math.max(Math.floor(now), Math.floor(Math.max(last, ...seen)) + 1);
}

/** A write as the app holds it: when it started, the rows it touches and where it is. */
export type RowWrite = {
  /** The write's stamp (nextStamp), or its start time if an older build queued it. It names the write, also after a restart. */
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
 * The previous build's rule (PR 168), kept for the writes it queued, which carry `overlap` but no rows and may replay on
 * this build: when a write fails, its rows that an earlier write, still saving when this one started, has since failed
 * on. That write's take-back already showed them as the server has them, so they are left alone.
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

// Leaving a row alone was not enough once an edit was in the run (Follow-ups 14): an edit's take-back puts back the
// old value only if the row is on show, so edit then remove, both failing, hid an entry the server still has; and
// remove, Undo, edit, all failing, left the unsaved edit up. So each write keeps the row as it was before it and as it
// left it, and a failure works out the row from the whole run of writes on it.

/** One write on one row: when it started, where it is, the row before it and after it (null: not on show), and the
 * start times of the earlier writes on the row still saving when it started (`savingBefore`). */
export type RowStep<T> = {
  at: number;
  status: RowWrite["status"];
  before: T | null;
  after: T | null;
  overlap: ReadonlyArray<number>;
};

/**
 * What a row shows once the write that started at `failed` fails. The writes on the row are a run when each started
 * while another in it was still saving. The row shows the latest write in the run that has not failed, as it left the
 * row; with every one failed, the row as it was before the first, which is what the server has. Each write sets the
 * whole row (added, removed or edited), so the latest one standing decides it.
 */
export function rowAfterFailure<T>(steps: ReadonlyArray<RowStep<T>>, failed: number): T | null {
  const run = new Set([failed]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const s of steps) {
      if (run.has(s.at)) {
        for (const at of s.overlap) if (!run.has(at) && steps.some((o) => o.at === at)) { run.add(at); grew = true; }
      } else if (s.overlap.some((at) => run.has(at))) { run.add(s.at); grew = true; }
    }
  }
  const ordered = steps.filter((s) => run.has(s.at)).sort((a, b) => a.at - b.at);
  const standing = ordered.filter((s) => s.at !== failed && s.status !== "error").at(-1);
  if (standing) return standing.after;
  return ordered[0]?.before ?? null;
}

/** The list with one row set: out when null, replaced where it is, or added at the end. */
export function putRow<T extends { id: string }>(list: ReadonlyArray<T> | undefined, id: string, row: T | null): T[] {
  const rest = list ?? [];
  if (!row) return rest.filter((r) => r.id !== id);
  return rest.some((r) => r.id === id) ? rest.map((r) => (r.id === id ? row : r)) : [...rest, row];
}
