import { createClient, type SupabaseClient, type SupabaseClientOptions } from "@supabase/supabase-js";
import { currentLanguage, LANGUAGE_HEADER, t } from "@4core/core/i18n";
import { MemberError, memberErrorFrom, sessionGoneFromPhone, SignedOutError, TRY_AGAIN } from "@4core/core/member-error";
import type { Database } from "./database.types";

export type { Database } from "./database.types";
// What a member may see of an error (rules in core member-error.ts). The app shows memberMessage(e), never e.message.
export {
  isUniqueViolation,
  MemberError,
  memberMessage,
  OfflineError,
  SignedOutError,
  UnderAgeError,
} from "@4core/core/member-error";
export type Db = SupabaseClient<Database>;
export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Update"];
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];

/**
 * A typed client. Apps pass the publishable key and their own session storage.
 * Only scripts and edge functions may pass the secret key.
 */
export function createFourCoreClient(url: string, key: string, options?: SupabaseClientOptions<"public">): Db {
  const base = options?.global?.fetch ?? fetch;
  // Edge functions answer in the language the app is in (supabase/functions/_shared/i18n.ts).
  const withLanguage = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const target = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!target.includes("/functions/v1/")) return base(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(LANGUAGE_HEADER, currentLanguage());
    return base(input, { ...init, headers });
  };
  const withFetch: SupabaseClientOptions<"public"> = { ...options, global: { ...options?.global, fetch: withLanguage as typeof fetch } };
  return createClient<Database>(url, key, withFetch);
}

type Result<T> = { data: T; error: { message: string; code?: string } | null };

/**
 * Throws a MemberError, or returns the data. Use with table reads and writes that always return data. The error keeps
 * its SQLSTATE (isUniqueViolation), and carries the database's words only for P0001 and P0002: 42501 on a table is row
 * level security itself. For `db.rpc` use unwrapRpc.
 */
export function unwrap<T>(result: Result<T>): NonNullable<T> {
  if (result.error) throw memberErrorFrom(result.error, "table");
  if (result.data === null) throw new MemberError(TRY_AGAIN());
  return result.data as NonNullable<T>;
}

/** As unwrap, for table queries that may find nothing (maybeSingle, or writes without select). */
export function unwrapMaybe<T>(result: Result<T>): T | null {
  if (result.error) throw memberErrorFrom(result.error, "table");
  return result.data;
}

/**
 * As unwrap, for `db.rpc`. Our database functions also raise 42501 with words for members (“Admins only.”, “You can
 * only nudge friends.”, “Sign in first.”), so these are kept too. Postgres's own 42501 words are still refused.
 */
export function unwrapRpc<T>(result: Result<T>): NonNullable<T> {
  if (result.error) throw memberErrorFrom(result.error, "rpc");
  if (result.data === null) throw new MemberError(TRY_AGAIN());
  return result.data as NonNullable<T>;
}

/** As unwrapRpc, for database functions that return nothing. */
export function unwrapRpcMaybe<T>(result: Result<T>): T | null {
  if (result.error) throw memberErrorFrom(result.error, "rpc");
  return result.data;
}

export async function currentUserId(db: Db): Promise<string> {
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) throw new SignedOutError(sessionGoneFromPhone(error));
  return data.user.id;
}
