// Runs a write and says so when it fails, even after the screen that started it has gone.
//
// An onError passed to mutate() belongs to the screen's observer: TanStack Query drops it once that screen unmounts.
// Quick add closes its sheet straight after saving, so a failed save showed no error at all, and the "logged" toast
// with Undo stayed up for an entry that was never saved. The promise from mutateAsync settles whatever is mounted, so
// the error is said from there; it replaces any "logged" or "added" toast for the same write, and being an error it
// is not cleared by the next screen (toastEndsOnRouteChange in core).
// No React or React Native here, so tests run it against a real query client.

export function saveOrSay<V>(mutateAsync: (vars: V) => Promise<unknown>, vars: V, onFail: () => void): void {
  mutateAsync(vars).catch(() => onFail());
}
