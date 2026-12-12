// Signing in with an ID token from Google or Apple, and making the profile for a new account. No React.
import type { SocialProvider } from "@4core/core/social-sign-in";
import { currentUserId, unwrap, unwrapMaybe, type Db } from "./client";

/**
 * Signs in with a provider's ID token. An email that already has a 4Core account signs in to it: Supabase links the
 * identity to the existing user (same verified email). Returns the user id and email.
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

/** Makes the profile and default rows for a new provider account. The database refuses an under-16 date of birth. */
export async function startProfile(db: Db, p: { dateOfBirth: string; firstName: string; marketingConsent: boolean }): Promise<boolean> {
  return unwrap(await db.rpc("start_profile", { p_date_of_birth: p.dateOfBirth, p_first_name: p.firstName, p_marketing_consent: p.marketingConsent }));
}
