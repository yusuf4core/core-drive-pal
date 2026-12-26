// A press that may act only once in a screen's life: Swap in the swap sheet and in the exercise sheet. Two taps in the
// same frame both run their handlers one after the other, so a flag set before the first acts is seen by the second;
// a value read when the screen draws (state, or the live workout) is not, as the screen has not drawn again between them.
import { useState } from "react";

/** A gate: the first call runs, every later one does nothing. */
export function createOnce(): (run: () => void) => void {
  let done = false;
  return (run) => {
    if (done) return;
    done = true;
    run();
  };
}

/** One gate for this screen, kept for its whole life (never read or written while it draws). */
export function useOnce(): (run: () => void) => void {
  const [once] = useState(createOnce);
  return once;
}
