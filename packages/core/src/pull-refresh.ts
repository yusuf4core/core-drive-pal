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

/** What is known about one pull to refresh at a moment: as it starts, at the time limit, or when its reads end. */
export type RefreshFacts = {
  /** Every read the screen started has ended. */
  settled: boolean;
  /** They have ended and one failed (refreshFailed). */
  failed: boolean;
  /** A read has failed and is trying again. */
  retrying: boolean;
  /** The phone knows it is offline and the reads wait for a connection: nothing is being tried. */
  paused: boolean;
  /** REFRESH_WAIT_MS has passed since the pull. */
  limitPassed: boolean;
  /** The message has been said for this pull. */
  said: boolean;
};

/** What to do: whether the spinner turns, and whether to say “Could not refresh. Check your connection.” now. */
export type RefreshStep = { spinner: boolean; say: boolean };

/**
 * The one rule for a pull to refresh. The spinner turns until the reads end, the limit passes, or the reads are
 * waiting for a connection the phone knows it does not have. The message is said once at most:
 * - when the reads end, if one failed;
 * - at once, if the reads are waiting for a connection (nothing is being tried, so waiting would only delay it);
 * - at the limit, if a read has already failed and is trying again. A read that is only slow may still come back, so
 *   then the spinner ends with no message, and a failure after the limit is said when the reads end.
 */
export function refreshStep(f: RefreshFacts): RefreshStep {
  if (f.settled) return { spinner: false, say: f.failed && !f.said };
  if (f.paused) return { spinner: false, say: !f.said };
  if (f.limitPassed) return { spinner: false, say: f.retrying && !f.said };
  return { spinner: true, say: false };
}
