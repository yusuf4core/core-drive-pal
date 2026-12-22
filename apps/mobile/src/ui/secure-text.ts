// Keeping a password the member cannot see. Pure, tested in tests/secure-text.test.ts.
//
// iOS empties a secure field on the first keystroke after it becomes secure while focused (show, then hide, then
// type) and after the member comes back to it (leave, tap it again, type). The field then holds only the new letter,
// behind one dot, and the member could save a password they do not know. Seen on the simulator: 10 letters, show,
// hide, “q”, and the field held “q”. One keystroke sends two changes: “” (emptied), then “q”.
//
// So when a field turns secure with something in it, or gains focus while secure, what it holds is kept, and the next
// changes are checked:
// - it still starts with what was kept: an ordinary keystroke, taken as it is;
// - it is empty: taken as it is (a real backspace on iOS empties a secure field too), and the next change is watched;
// - one character right after that empty change (within WIPE_GAP_MS, the same keystroke): iOS emptied the field, so
//   the kept text gets that character added;
// - one character on its own that does not start with it: the same wipe sent as one change, added the same way;
// - anything longer: a paste, password autofill or a suggested strong password, which replace the field on purpose,
//   taken as it is.
// After that nothing is kept until the field turns secure or gains focus again.

/** The emptied change and the typed letter come from one keystroke: far closer together than this. */
export const WIPE_GAP_MS = 100;

export type Kept = { text: string; emptiedAt: number | null } | null;

/** What to keep when a field becomes secure or gains focus while secure: its text, if it has any. */
export function keepOnSecure(value: string | undefined): Kept {
  return value ? { text: value, emptiedAt: null } : null;
}

/** The text to hand the caller for a change, and what is still kept after it. `now` is in milliseconds. */
export function restoreSecureText(kept: Kept, next: string, now: number): { text: string; kept: Kept } {
  if (!kept) return { text: next, kept: null };
  if (next === "") return { text: "", kept: kept.emptiedAt === null ? { text: kept.text, emptiedAt: now } : null };
  if (next.startsWith(kept.text)) return { text: next, kept: null };
  const wiped = [...next].length === 1 && (kept.emptiedAt === null || now - kept.emptiedAt <= WIPE_GAP_MS);
  return { text: wiped ? kept.text + next : next, kept: null };
}
