// A number typed into one of the logger's fields (weight, reps, seconds, metres). The rule: the value the member sees
// in the field is the value saved for that set. Each keystroke that makes a number is saved at once, so nothing that
// reads the set (the tick, Start set, + and −, Finish, Back, the app going to the background) can find an older
// value. The text being typed is kept only for the set it was typed into, and only while it says the saved value.

/** What is in the field while typing: the text as typed, and the number it says (null for "" or a lone point). */
export type Typed = { owner: string; text: string; value: number | null };

/**
 * The field after a keystroke, or null to refuse it (the field keeps its text). `decimals` is the most digits allowed
 * after the point: 1 for pounds, 2 for kilos (liftDecimals), 0 for reps. A comma counts as a point.
 */
export function typeInto(owner: string, raw: string, decimals: number): Typed | null {
  const text = raw.replace(/\s/g, "");
  const normal = text.replace(",", ".");
  if (normal === "") return { owner, text, value: null };
  const pattern = decimals > 0 ? new RegExp(`^\\d{0,6}(\\.\\d{0,${decimals}})?$`) : /^\d{0,6}$/;
  if (!pattern.test(normal)) return null;
  if (normal === ".") return { owner, text, value: null };
  const value = Number(normal);
  return Number.isFinite(value) ? { owner, text, value } : null;
}

/** The number to save for a keystroke: none while the field says no number, or already says the saved one. */
export function toCommit(typed: Typed, saved: number): number | null {
  return typed.value === null || typed.value === saved ? null : typed.value;
}

/**
 * What the field shows for `owner` (a set and its field). The typed text, only while it belongs to this field and says
 * the saved value (or no number yet); otherwise the saved value as the set row shows it. So a value the set refused or
 * capped (500 kg), or changed with + and −, shows as saved, and text typed into one set never shows on another.
 */
export function fieldText(typed: Typed | null, owner: string, saved: number, savedText: string): string {
  if (!typed || typed.owner !== owner) return savedText;
  if (typed.value === null || typed.value === saved) return typed.text;
  return savedText;
}
