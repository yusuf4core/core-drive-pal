import { createClient, type SupabaseClient, type SupabaseClientOptions } from "@supabase/supabase-js";
import { currentLanguage, LANGUAGE_HEADER } from "@4core/core/i18n";
import type { Database } from "./database.types";

export type { Database } from "./database.types";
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

/** Throws the Supabase error, or returns the data. Use with queries that always return data. */
export function unwrap<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null) throw new Error("No data returned.");
  return result.data as NonNullable<T>;
}

/** As unwrap, for queries that may find nothing (maybeSingle, or writes without select). */
export function unwrapMaybe<T>(result: { data: T; error: { message: string } | null }): T | null {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export async function currentUserId(db: Db): Promise<string> {
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) throw new Error("Not signed in.");
  return data.user.id;
}
