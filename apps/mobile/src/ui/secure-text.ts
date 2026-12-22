// Keeping a hidden password on iOS. Pure, tested in tests/secure-text.test.ts; TextField calls it only for a password
// field on iOS while the password is hidden.
//
// iOS empties a secure field on the first keystroke after it becomes secure while focused (show, then hide, then type).
// The field then holds only the new letter behind one dot. Seen on the simulator: 10 letters, show, hide, “q”, and the field held “q”.
//
// How to tell that from what the member meant, without timing (the change event carries no native time, and a busy
// JavaScript thread can hand two changes over together however far apart they were typed): React Native sends a key
// press before every change except a paste (RCTTextInputComponentView textInputShouldChangeText), in order. The wipe is
// always the same three events, and nothing else looks like it:
//   key “q” (one character, with the caret at the end, nothing selected) → change “” → change “q”.
// A backspace sends key “Backspace”; the clear button, a paste, autofill and a password manager send no single-character
// key first; selecting text and typing over it has a selection. Any of those, or any other event first, disarms the
// guard and passes through exactly what iOS sent: the old behaviour, never text the member did not type.
//
// A selection that is not a caret at the end (Select All, a drag) disarms it at once, and again at the key press.
// Armed only when the field turns secure while it has focus (our own eye button), with two or more characters in it.
// Never on focus: iOS also empties a secure field on the first key after the member comes back to it, and that is what
// members know from every iPhone password field (sign-in after a wrong password: tap back in and retype). Leaving the
// field disarms it until the next hide while focused.
// It fires at most once, then disarms. A second empty change, or anything else out of order, disarms it.

export type Guard =
  | { kept: string; key: null }
  | { kept: string; key: string; emptied: boolean }
  | null;

/** Arms the guard with the field's text when it turns secure while focused (the eye button hides it). */
export function armSecure(value: string | undefined): Guard {
  return value && [...value].length >= 2 ? { kept: value, key: null } : null;
}

/**
 * A key press, before its change. `caretAtEnd`: nothing is selected and the caret is after the last character.
 * Only one character typed at the end keeps the guard; anything else (Backspace, Enter, a selection) disarms it.
 */
export function secureKey(guard: Guard, key: string, caretAtEnd: boolean): Guard {
  if (!guard || guard.key !== null) return null;
  if (!caretAtEnd || [...key].length !== 1) return null;
  return { kept: guard.kept, key, emptied: false };
}

/** A selection change: anything but a caret at the end of the text means the member is editing on purpose. */
export function secureSelection(guard: Guard, selection: { start: number; end: number }, length: number): Guard {
  return selection.start === selection.end && selection.end === length ? guard : null;
}

/** A change: the text to hand the caller, and the guard after it. */
export function secureChange(guard: Guard, text: string): { text: string; guard: Guard } {
  if (!guard || guard.key === null) return { text, guard: null };
  // Step 2: iOS emptied the field. Passed on as it is; the next change says whether it was the wipe.
  if (!guard.emptied) return text === "" ? { text, guard: { ...guard, emptied: true } } : { text, guard: null };
  // Step 3: exactly the key that was pressed. Anything else (a second empty change included) passes through.
  return { text: text === guard.key ? guard.kept + guard.key : text, guard: null };
}
