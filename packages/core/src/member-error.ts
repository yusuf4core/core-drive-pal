// Which error words a member may see. Raw Supabase and network text (“new row violates row-level security policy”,
// “TypeError: Network request failed”) never reaches a member: they get the database’s own words only where the
// database raised them for members, and our general words from the language files otherwise.
import { t } from "./i18n.ts";

/** An error whose message is fit to show a member. `code` is the database’s SQLSTATE, when there was one. */
export class MemberError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = "MemberError";
  }
}

export type DbError = { message: string; code?: string | null };

/**
 * Where the error came from. `table`: a plain read or write (unwrap), where 42501 is row level security itself.
 * `rpc`: a squad database function, which raises 42501 with member words (“Admins only.”, “Sign in first.”).
 */
export type ErrorPath = "table" | "rpc";

const TRUSTED: Record<ErrorPath, readonly string[]> = { table: ["P0001", "P0002"], rpc: ["P0001", "P0002", "42501"] };

/** Words that only ever come from Postgres, PostgREST or the network, never from us. */
const TECHNICAL = [
  /row-level security/i,
  /\bviolates\b/i,
  /\b(relation|column|function|schema|constraint)\b/i,
  /syntax error/i,
  /permission denied/i,
  /\bJWT\b/,
  /TypeError|Network request failed|Failed to fetch|fetch failed/i,
  /\bnull value\b/i,
  // A code for the app to read, such as “together:closed”, not words.
  /^[\w-]+:[\w%-]*$/,
];

/**
 * Database refusals that would say another member is under 18 (start_one_on_one words them by age). A member sees the
 * neutral words instead: an error never says whether another member exists, blocked you or is under 18.
 */
const NEUTRAL: Record<string, () => string> = {
  "They need to turn Squad on first.": () => t("errors:member.noSquadThem"),
  "Under 18s can only challenge friends who have accepted.": () => t("errors:member.friendsOnly"),
};

export const TRY_AGAIN = () => t("errors:api.tryAgain");

/** The database’s own words for a refusal, when a member may see them, or null. */
export function trustedWords(error: DbError | null | undefined, path: ErrorPath): string | null {
  if (!error?.code || !TRUSTED[path].includes(error.code)) return null;
  const words = (error.message ?? "").trim();
  if (!words || TECHNICAL.some((r) => r.test(words))) return null;
  return NEUTRAL[words]?.() ?? words;
}

/** A MemberError for a database or network error: its own words if trusted, our general words otherwise. */
export function memberErrorFrom(error: DbError, path: ErrorPath): MemberError {
  return new MemberError(trustedWords(error, path) ?? TRY_AGAIN(), error.code ?? undefined);
}

/**
 * What to show a member for anything thrown: a MemberError’s words, or else `fallback` (the screen’s own words, from
 * the language files), or our general words.
 */
export function memberMessage(e: unknown, fallback?: string): string {
  return e instanceof MemberError && e.message.trim() ? e.message : fallback || TRY_AGAIN();
}

/** The write failed because the value is already taken (a username, an exercise name): SQLSTATE 23505. */
export function isUniqueViolation(e: unknown): boolean {
  return e instanceof MemberError && e.code === "23505";
}
