// What the copy of the app's reads saved on the phone keeps, so a member with no connection still has their app. Pure.

type ReadState = { status: string; data?: unknown; error?: unknown; fetchFailureCount?: number; fetchFailureReason?: unknown };

/**
 * Whether a read is kept in the saved copy: any read with an answer, even when its latest refresh failed. Without
 * this, one failed refresh (no signal, the server out of reach) drops the profile, plan and today's numbers from
 * the copy, and the app opened offline has nothing to show.
 */
export function keepsLastAnswer(state: ReadState): boolean {
  return state.status !== "pending" && state.data !== undefined;
}

/**
 * Reads as saved: a read whose latest refresh failed is saved as its last answer, with the failure left out, so the
 * app opened later shows that answer and reads it again rather than starting from an error.
 */
export function savedAsLastAnswer<Q extends { state: ReadState }>(queries: Q[]): Q[] {
  return queries.map((q) =>
    q.state.status === "error" && q.state.data !== undefined ? { ...q, state: { ...q.state, status: "success", error: null, fetchFailureCount: 0, fetchFailureReason: null } } : q,
  );
}
