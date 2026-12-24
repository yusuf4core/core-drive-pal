// Pull to refresh, the same on Today, Fuel, Train, Squad and Profile. One refresh is runPullRefresh
// (pull-refresh-run.ts); the rules are packages/core/src/pull-refresh.ts.
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { useToastAfterWait } from "@/ui";
import { readsPaused, readsRetrying, runPullRefresh } from "./pull-refresh-run";

/**
 * The spinner and the handler for a screen's pull to refresh. `reads` starts the screen's reads again; `message` is
 * said once, on this screen only, if the refresh fails or the phone is offline.
 */
export function usePullRefresh(reads: () => ReadonlyArray<Promise<unknown>>, message: () => string): { refreshing: boolean; refresh: () => Promise<void> } {
  const client = useQueryClient();
  const toastAfterWait = useToastAfterWait();
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef({ reads, message });
  latest.current = { reads, message };

  const refresh = useCallback(async () => {
    const say = toastAfterWait();
    await runPullRefresh({
      reads: () => latest.current.reads(),
      retrying: () => readsRetrying(client),
      paused: () => readsPaused(client),
      spinner: setRefreshing,
      tell: () => say(latest.current.message(), "error"),
    });
  }, [client, toastAfterWait]);

  return { refreshing, refresh };
}
