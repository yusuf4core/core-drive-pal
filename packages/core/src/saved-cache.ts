// What the copy of the app's reads saved on the phone keeps, so a member with no connection still has their app. Pure.

type ReadState = { status: string; data?: unknown; error?: unknown; fetchFailureCount?: number; fetchFailureReason?: unknown };

/**
 * Whether a read is offered to the saved copy: any read with an answer, even when its latest refresh failed. Without
 * this, one failed refresh (no signal, the server out of reach) drops the profile, plan and today's numbers from
 * the copy, and the app opened offline has nothing to show.
 */
export function keepsLastAnswer(state: ReadState): boolean {
  return state.status !== "pending" && state.data !== undefined;
}

/**
 * Reads as saved: a read whose latest refresh failed is saved as its last answer, with the failure left out, so the
 * app opened later shows that answer and reads it again rather than starting from an error.
 *
 * `isServerAnswer` picks failures that are the server's own answer rather than a lost connection (an account with
 * no profile). Such a read is left out of the saved copy, so the next launch waits for the server instead of
 * opening on data the server has already said is gone.
 */
export function savedAsLastAnswer<Q extends { state: ReadState }>(queries: Q[], isServerAnswer: (error: unknown) => boolean = () => false): Q[] {
  return queries
    .filter((q) => !(q.state.status === "error" && isServerAnswer(q.state.error)))
    .map((q) =>
      q.state.status === "error" && q.state.data !== undefined ? { ...q, state: { ...q.state, status: "success", error: null, fetchFailureCount: 0, fetchFailureReason: null } } : q,
    );
}
