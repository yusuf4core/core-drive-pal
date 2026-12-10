// Network rules for the apps' queued writes. A request that hangs (the phone locked mid-save, a dead connection that
// still looks connected) must fail quickly, so the ordered write queue behind it moves on: a finished workout and its
// XP wait behind every earlier save of that workout.

/** How long a request may take before it is given up and retried. Uploads get longer. */
export const REQUEST_TIMEOUT_MS = 15_000;
export const UPLOAD_TIMEOUT_MS = 60_000;

/** The time limit for one request: uploads to storage get longer than reads and writes. */
export function requestTimeoutMs(url: string, method = "GET"): number {
  const upload = url.includes("/storage/v1/object") && (method === "POST" || method === "PUT");
  return upload ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
}

/**
 * A fetch that gives up after the time limit. A signal the caller passes still works too. A timed-out request
 * rejects with an AbortError, which the write queue retries.
 */
export function timedFetch(base: typeof fetch, timeoutFor: (url: string, method: string) => number = requestTimeoutMs): typeof fetch {
  return ((input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new Error(`Request timed out after ${timeoutFor(url, method)} ms.`)), timeoutFor(url, method));
    const outer = init?.signal;
    if (outer) {
      if (outer.aborted) ctrl.abort(outer.reason);
      else outer.addEventListener("abort", () => ctrl.abort(outer.reason), { once: true });
    }
    return base(input, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer));
  }) as typeof fetch;
}

/** Wait before retry n (0-based) of a queued write: 1 s, 2 s, then 4 s at most, so a finish never waits long. */
export function writeRetryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** Math.max(0, attempt), 4000);
}
