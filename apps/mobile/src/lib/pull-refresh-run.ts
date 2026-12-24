// One pull to refresh, apart from React and the phone so the tests run it. The hook is pull-refresh.ts; every decision
// (when the spinner stops, when the one message shows) is refreshStep in packages/core/src/pull-refresh.ts. This file
// only gathers the facts, runs the timer and acts on what the rule says.
import { REFRESH_WAIT_MS, refreshFailed, refreshStep, type RefreshFacts } from "@4core/core/pull-refresh";
import { onlineManager, type QueryClient } from "@tanstack/react-query";

/** Whether a read is fetching now after failing at least once: it is trying again. A first try in flight is not. */
export function readsRetrying(client: QueryClient): boolean {
  return client.getQueryCache().findAll({ fetchStatus: "fetching" }).some((q) => q.state.fetchFailureCount > 0);
}

/**
 * Whether reads are waiting for a connection: the phone has told the query client it is offline (NetInfo, in
 * query.tsx), so a read asked for pauses instead of trying, and one is paused now.
 */
export function readsPaused(client: QueryClient): boolean {
  return !onlineManager.isOnline() && client.getQueryCache().findAll({ fetchStatus: "paused" }).length > 0;
}

/** Starts a timer and returns how to clear it. */
export type Schedule = (run: () => void, ms: number) => () => void;
const schedule: Schedule = (run, ms) => {
  const t = setTimeout(run, ms);
  return () => clearTimeout(t);
};

/**
 * One pull to refresh. The facts are read as it starts (just after the reads are asked for), at `limitMs`, and when
 * the reads end; refreshStep says what to do each time. Once the reads end the timer is cleared, so nothing more
 * happens for this pull.
 */
export async function runPullRefresh(opts: {
  reads: () => ReadonlyArray<Promise<unknown>>;
  retrying: () => boolean;
  paused: () => boolean;
  spinner: (on: boolean) => void;
  tell: () => void;
  limitMs?: number;
  schedule?: Schedule;
}): Promise<void> {
  let spinning = true;
  let said = false;
  let limitPassed = false;
  const act = (facts: Omit<RefreshFacts, "said" | "limitPassed">) => {
    const step = refreshStep({ ...facts, said, limitPassed });
    // Only this pull's own spinner change: once it has stopped it is never set again, so a later pull's stays.
    if (spinning && !step.spinner) {
      spinning = false;
      opts.spinner(false);
    }
    if (step.say) {
      said = true;
      opts.tell();
    }
  };
  opts.spinner(true);
  const pending = Promise.allSettled(opts.reads());
  const waiting = { settled: false, failed: false };
  act({ ...waiting, retrying: opts.retrying(), paused: opts.paused() });
  const clear = (opts.schedule ?? schedule)(() => {
    limitPassed = true;
    act({ ...waiting, retrying: opts.retrying(), paused: opts.paused() });
  }, opts.limitMs ?? REFRESH_WAIT_MS);
  const failed = refreshFailed(await pending);
  clear();
  act({ settled: true, failed, retrying: false, paused: false });
}
