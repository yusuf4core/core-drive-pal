// Pull to refresh on Today, Fuel, Train, Squad and Profile: whether it failed, and how long the spinner waits. The
// hook that runs it is apps/mobile/src/lib/pull-refresh.ts.

/** The longest the spinner turns. The reads carry on after it; what they bring still shows when it comes. */
export const REFRESH_WAIT_MS = 10_000;

const isSettled = (x: unknown): x is PromiseSettledResult<unknown> =>
  typeof x === "object" && x !== null && "status" in x && ((x as { status: unknown }).status === "fulfilled" || (x as { status: unknown }).status === "rejected");

/**
 * Whether a refresh failed: any read that threw, or that came back with `isError` (a query's refetch resolves, with
 * the error on the result, rather than throwing). A read that is itself a list of settled reads is looked into.
 */
export function refreshFailed(results: ReadonlyArray<PromiseSettledResult<unknown>>): boolean {
  return results.some((r) => {
    if (r.status === "rejected") return true;
    const v = r.value as unknown;
    if (Array.isArray(v) && v.every(isSettled)) return refreshFailed(v);
    return typeof v === "object" && v !== null && "isError" in v && (v as { isError: unknown }).isError === true;
  });
}

/**
 * At the time limit the spinner ends. The message shows then only if a read has already failed and is trying again:
 * a read that is only slow may still come back, and the message would be wrong.
 */
export function refreshSaysAtLimit(retrying: boolean): boolean {
  return retrying;
}

/** When the reads end after the limit: the message shows if they failed and it was not said at the limit. Once only. */
export function refreshSaysLate(saidAtLimit: boolean, failed: boolean): boolean {
  return failed && !saidAtLimit;
}
