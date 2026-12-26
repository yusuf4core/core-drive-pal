// The plan save after sign-in (useSaveOnboarding in the app): where it stands, and what the root layout shows for it.
import { quietSignOut } from "./member-error.ts";

/**
 * `idle`: nothing running (or due to start). `saving`: running. `failed`: it failed; the layout shows “Couldn’t save
 * your plan” with Retry. `signingOut`: it met a session already off the phone, so the app is signing out; nothing is
 * shown for the save itself, and after SIGNING_OUT_GRACE_MS with the same account still there it counts as failed.
 */
export type PlanSaveState = "idle" | "saving" | "failed" | "signingOut";

/**
 * How long a save that met a session already off the phone waits for the sign-out to reach the app before it shows
 * the failure with Retry. The sign-out is told to the app as the session is removed, well within this; the wait is
 * only there so the member is never left on a spinner with no way on.
 */
export const SIGNING_OUT_GRACE_MS = 3000;

/** Where a save stands after it failed with `error`: quietly signing out, or failed (logged, and shown with Retry). */
export function planSaveAfterError(error: unknown): Extract<PlanSaveState, "failed" | "signingOut"> {
  return quietSignOut(error) ? "signingOut" : "failed";
}

/**
 * What the root layout is told: `saving` shows “Saving your plan”, `failed` shows the error with Retry. Neither while
 * signing out: the layout then shows what it shows for the step it is on (a spinner on the plan step) until the
 * sign-out takes the member to the welcome screen, or the wait runs out and the failure shows.
 */
export function planSaveView(due: boolean, state: PlanSaveState): { saving: boolean; failed: boolean } {
  return { saving: due && (state === "idle" || state === "saving"), failed: due && state === "failed" };
}
