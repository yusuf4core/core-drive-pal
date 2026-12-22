// Only our own words reach a member when something fails: never a raw network, storage or database message, which
// can be in English, technical, or name internals (audit finding A-010). Pure.

/**
 * The error’s message when it is one of ours (`ours`, already in the member’s language), otherwise `fallback`.
 * Anything that is not an Error, or has no message, gets the fallback.
 */
export function ownErrorWords(e: unknown, ours: readonly string[], fallback: string): string {
  return e instanceof Error && e.message !== "" && ours.includes(e.message) ? e.message : fallback;
}
