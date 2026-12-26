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

/**
 * The database refused a date of birth under 16 (the profile trigger, check_violation). Sign-up checks for this type,
 * never for the words: a new Google or Apple account that gets it is removed.
 */
export class UnderAgeError extends MemberError {
  constructor() {
    super(t("errors:socialSignIn.youMustBe16Or"), "23514");
    this.name = "UnderAgeError";
  }
}

/** A request that never reached us, or never came back. Its words are our offline line. */
export class OfflineError extends MemberError {
  constructor() {
    super(t("errors:member.offline"));
    this.name = "OfflineError";
  }
}

/** How the auth server answered a check of the session: its HTTP status and words, when it answered. */
export type AuthCheckError = { status?: number | null | undefined; message?: string | null | undefined };

/**
 * The session on the phone belongs to an account the server no longer has (deleted, or a reset database): the server
 * refused it (401 or 403) or said the user does not exist. Also a session already taken off the phone (“Auth session
 * missing!”): the app signs a gone account out by itself, and a save that started a moment earlier meets that. Being
 * offline is neither. A save that met either is no one's failure.
 */
export function accountGone(error: AuthCheckError | null | undefined): boolean {
  if (!error) return false;
  return error.status === 401 || error.status === 403 || /does not exist|not found|session missing/i.test(error.message ?? "");
}

/** No one is signed in, as far as the server knows. `gone`: the session's account is no longer there (accountGone). */
export class SignedOutError extends MemberError {
  constructor(readonly gone: boolean) {
    super(t("errors:member.signedOut"));
    this.name = "SignedOutError";
  }
}

/**
 * A save that failed only because the session's account is gone. Nothing failed for a member: the app is signing that
 * session out, so the save is neither logged as an error nor shown as one, and the answers on the phone are kept.
 * Offline, or any other refusal, is still a failure.
 */
export function quietSignOut(e: unknown): boolean {
  return e instanceof SignedOutError && e.gone;
}

export type DbError = { message: string; code?: string | null };

/** The profile trigger's 16+ refusal (20261203110000_row_level_security.sql): check_violation with these words. */
export function isUnderAgeRefusal(error: DbError | null | undefined): boolean {
  return error?.code === "23514" && /16 or over/i.test(error.message ?? "");
}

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
  // INTO STRICT's own P0002 and P0003 words.
  /query returned (no|more than one) rows?/i,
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

/**
 * Database refusals with trusted codes whose words were written for us, not for members (apply_plan_week and
 * apply_goal_week raise them as 42501). A member gets our general words instead. No screen shows them today.
 */
const NOT_FOR_MEMBERS: ReadonlySet<string> = new Set(["No generated plan to update", "No event plan to update"]);

/** Our general words, for anything that is not a network failure: it does not blame the connection. */
export const TRY_AGAIN = () => t("errors:member.general");


/** How fetch, supabase-js and React Native say a request never got through. */
const NETWORK = /Network request failed|Failed to fetch|fetch failed|NetworkError|Load failed|Failed to send a request|timed? ?out|offline|ECONNREFUSED|ENOTFOUND/i;

/** Whether an error (thrown, or a Supabase error object) is a network failure rather than a refusal. */
export function isNetworkFailure(e: unknown): boolean {
  if (e instanceof OfflineError) return true;
  if (e instanceof MemberError) return false;
  const words = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message ?? "") : typeof e === "string" ? e : "";
  return NETWORK.test(words);
}

/** The database’s own words for a refusal, when a member may see them, or null. */
export function trustedWords(error: DbError | null | undefined, path: ErrorPath): string | null {
  if (!error?.code || !TRUSTED[path].includes(error.code)) return null;
  const words = (error.message ?? "").trim();
  if (!words || NOT_FOR_MEMBERS.has(words) || TECHNICAL.some((r) => r.test(words))) return null;
  return NEUTRAL[words]?.() ?? words;
}

/**
 * A MemberError for a database or network error: its own words if trusted, else our offline words for a network
 * failure, else our general words.
 */
export function memberErrorFrom(error: DbError, path: ErrorPath): MemberError {
  if (isUnderAgeRefusal(error)) return new UnderAgeError();
  const words = trustedWords(error, path);
  if (words) return new MemberError(words, error.code ?? undefined);
  if (isNetworkFailure(error)) return new OfflineError();
  return new MemberError(TRY_AGAIN(), error.code ?? undefined);
}

/** A MemberError for a call that failed with nothing a member may read: offline, or our general words. */
export function failedCall(e: unknown): MemberError {
  return isNetworkFailure(e) ? new OfflineError() : new MemberError(TRY_AGAIN());
}

/**
 * What to show a member for anything thrown: a MemberError’s words; else our offline words for a network failure; else
 * `fallback` (the screen’s own words, from the language files), or our general words.
 */
export function memberMessage(e: unknown, fallback?: string): string {
  if (e instanceof MemberError && e.message.trim()) return e.message;
  if (isNetworkFailure(e)) return t("errors:member.offline");
  return fallback || TRY_AGAIN();
}

/** The write failed because the value is already taken (a username, an exercise name): SQLSTATE 23505. */
export function isUniqueViolation(e: unknown): boolean {
  return e instanceof MemberError && e.code === "23505";
}
