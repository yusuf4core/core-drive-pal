// Signing in with an ID token from Google or Apple, and making the profile for a new account. No React.
import type { SocialProvider } from "@4core/core/social-sign-in";
import { isUnderAgeRefusal, UnderAgeError } from "@4core/core/member-error";
import { currentUserId, unwrapMaybe, unwrapRpc, type Db } from "./client";

/**
 * Signs in with a provider's ID token. An email that already has a 4Core account signs in to it: Supabase links the
 * identity to the existing user (same verified email). Returns the user id and email. Apple (iPhone sheet and Android
 * sign-in page alike) passes the raw nonce whose hash Apple signed.
 */
export async function signInWithIdToken(db: Db, provider: SocialProvider, token: string, nonce?: string): Promise<{ id: string; email: string | null }> {
  const { data, error } = await db.auth.signInWithIdToken({ provider, token, ...(nonce ? { nonce } : {}) });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error("No account returned.");
  return { id: data.user.id, email: data.user.email ?? null };
}

/** Whether the signed-in member has a profile. A new Google or Apple account has none until start_profile. */
export async function hasProfile(db: Db): Promise<boolean> {
  const id = await currentUserId(db);
  return unwrapMaybe(await db.from("profiles").select("id").eq("id", id).maybeSingle()) !== null;
}

/**
 * Makes the profile and default rows for a new provider account. The database refuses an under-16 date of birth: that
 * throws an UnderAgeError (core member-error.ts), which sign-up checks for by type and answers by removing the account.
 */
export async function startProfile(db: Db, p: { dateOfBirth: string; firstName: string; marketingConsent: boolean }): Promise<boolean> {
  const result = await db.rpc("start_profile", { p_date_of_birth: p.dateOfBirth, p_first_name: p.firstName, p_marketing_consent: p.marketingConsent });
  if (isUnderAgeRefusal(result.error)) throw new UnderAgeError();
  return unwrapRpc(result);
}
