// Only our own words reach a member when something fails: never a raw network, storage or database message, which
// can be in English, technical, or name internals (audit finding A-010). Pure.
//
// The general rule is memberMessage (member-error.ts): a MemberError's words, else ours. This is the same rule for a
// caller whose api function still throws plain Errors with some of our words (`ours`), until it throws MemberErrors.
import { MemberError } from "./member-error.ts";

/**
 * The error’s message when it is a MemberError, or one of ours (`ours`, already in the member’s language), otherwise
 * `fallback`. Anything that is not an Error, or has no message, gets the fallback.
 */
export function ownErrorWords(e: unknown, ours: readonly string[], fallback: string): string {
  if (e instanceof MemberError && e.message.trim()) return e.message;
  return e instanceof Error && e.message !== "" && ours.includes(e.message) ? e.message : fallback;
}
