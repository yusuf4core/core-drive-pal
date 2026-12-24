// One pull to refresh, apart from React and the phone so the tests run it. The hook is pull-refresh.ts; the rules
// (whether it failed, how long the spinner waits, when the one message shows) are packages/core/src/pull-refresh.ts.
import { REFRESH_WAIT_MS, refreshFailed, refreshSaysAtLimit, refreshSaysLate } from "@4core/core/pull-refresh";
import type { QueryClient } from "@tanstack/react-query";

/** Whether a read is fetching now after failing at least once: it is trying again. */
export function readsRetrying(client: QueryClient): boolean {
  return client.getQueryCache().findAll({ fetchStatus: "fetching" }).some((q) => q.state.fetchFailureCount > 0);
}

/**
 * One pull to refresh. The spinner ends when the reads do, or at `limitMs`; the reads carry on and what they bring
 * still shows. The message is said once at most: at the limit if a read is already trying again, otherwise when the
 * reads end, if they failed.
 */
export async function runPullRefresh(opts: {
  reads: () => ReadonlyArray<Promise<unknown>>;
  retrying: () => boolean;
  spinner: (on: boolean) => void;
  tell: () => void;
  limitMs?: number;
}): Promise<void> {
  opts.spinner(true);
  let ended = false;
  let saidAtLimit = false;
  const limit = setTimeout(() => {
    ended = true;
    opts.spinner(false);
    if (refreshSaysAtLimit(opts.retrying())) {
      saidAtLimit = true;
      opts.tell();
    }
  }, opts.limitMs ?? REFRESH_WAIT_MS);
  const failed = refreshFailed(await Promise.allSettled(opts.reads()));
  clearTimeout(limit);
  if (!ended) {
    opts.spinner(false);
    if (failed) opts.tell();
  } else if (refreshSaysLate(saidAtLimit, failed)) opts.tell();
}
