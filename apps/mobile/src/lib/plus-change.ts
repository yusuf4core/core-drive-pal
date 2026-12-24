// When 4Core Plus starts or ends on this phone (bought, restored, expired), things that depend on it are asked again.
// The coach's daily limit is one: the server gives 40 a day with Plus and 10 without, and the phone keeps the coach
// status for 30 seconds, so without this the coach could still say “today’s 10 coach messages” just after the paywall said 40.
import { useEffect, useRef } from "react";

/** The coach status query key (data/coach.ts reads it from here, so Plus can refresh it without importing the coach). */
export const coachStatusKey = (uid: string) => ["coach-status", uid] as const;

/**
 * Calls `changed` when whether the member has Plus changes from one known answer to the other. `hasPlus` is null until
 * both the server row and the store have answered (plusKnown in core); a null never counts as a change, and the first
 * known answer only sets the starting point.
 */
export function usePlusChange(hasPlus: boolean | null, changed: () => void): void {
  const last = useRef<boolean | null>(null);
  const call = useRef(changed);
  call.current = changed;
  useEffect(() => {
    if (hasPlus === null) return;
    const before = last.current;
    last.current = hasPlus;
    if (before !== null && before !== hasPlus) call.current();
  }, [hasPlus]);
}
