// The one sheet the option host shows on Android, and how each request in it is settled. Pure (no React, no timers of
// its own), so tests/option-requests.test.ts drives it directly. ui/OptionSheet.tsx draws what it holds.

export type Numbered<R> = R & { id: number };
type Defer = (run: () => void) => void;

export type OptionRequests<R extends object> = {
  /** Shows `request`. One already showing is replaced and settled as a cancel: its onCancel runs. */
  present: (request: R) => Numbered<R>;
  /**
   * Settles request `id` once: it closes, then `then` runs (deferred, so the sheet has gone first). A second settle of
   * the same request, such as a fast double tap, or of one already replaced, does nothing and returns false.
   */
  settle: (id: number, then?: () => void) => boolean;
  shown: () => Numbered<R> | null;
};

/** `onChange` hears every change to what is showing; `defer` runs a settled request's follow-up later. */
export function optionRequests<R extends object>(onChange: (shown: Numbered<R> | null) => void, defer: Defer): OptionRequests<R> {
  let next = 1;
  let current: Numbered<R> | null = null;
  return {
    present(request) {
      const replaced = current;
      current = { ...request, id: next++ };
      onChange(current);
      (replaced as { onCancel?: () => void } | null)?.onCancel?.();
      return current;
    },
    settle(id, then) {
      if (!current || current.id !== id) return false;
      current = null;
      onChange(null);
      if (then) defer(then);
      return true;
    },
    shown: () => current,
  };
}
