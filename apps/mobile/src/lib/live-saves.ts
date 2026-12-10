// Live saves write the whole workout as it stands, so only the newest one for a workout needs to reach the server.
// Each save is stamped when it is queued. When its turn comes, a save that a newer save (or the finish) has
// replaced resolves at once without a request. Then a finish never waits behind a backlog of old saves, and XP
// shows within seconds.

type Stamped = { entry: { id: string }; seq?: number };

export function liveSaveQueue() {
  const latest = new Map<string, number>();
  let last = 0;
  /** Marks a new full write of this workout. Stamps rise across restarts, so saves queued before one still order. */
  const stamp = (id: string): number => {
    last = Math.max(Date.now(), last + 1);
    latest.set(id, last);
    return last;
  };
  /** True when a newer write of the same workout was queued after this one. */
  const isStale = (id: string, seq: number | undefined): boolean => {
    if (seq === undefined) return false;
    const newest = latest.get(id);
    return newest !== undefined && newest > seq;
  };
  /** Wraps a save so a replaced one is skipped. */
  const coalesce =
    <V extends Stamped, R>(save: (vars: V) => Promise<R>, skipped: (vars: V) => R) =>
    (vars: V): Promise<R> =>
      isStale(vars.entry.id, vars.seq) ? Promise.resolve(skipped(vars)) : save(vars);
  return { stamp, isStale, coalesce };
}

/** The one queue the app uses. */
export const liveSaves = liveSaveQueue();
