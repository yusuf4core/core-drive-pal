// Signing in with an ID token from Google or Apple, and making the profile for a new account. No React.
import type { SocialProvider } from "@4core/core/social-sign-in";
import { isUnderAgeRefusal, UnderAgeError } from "@4core/core/member-error";
import { currentUserId, unwrapMaybe, unwrapRpc, type Db } from "./client";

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

/**
 * Apple on Android, step 1: the address of Supabase's Apple page. The client must use PKCE (the app's does): the
 * verifier is kept in its storage and never leaves the phone. Apple returns to `redirectTo`, which must be the one
 * address on Supabase's allow list (APPLE_WEB_REDIRECT in core). Nothing is opened here: the app opens it in an auth
 * session.
 */
export async function appleWebSignInUrl(db: Db, redirectTo: string): Promise<string> {
  const { data, error } = await db.auth.signInWithOAuth({ provider: "apple", options: { redirectTo, skipBrowserRedirect: true, scopes: "name email" } });
  if (error) throw new Error(error.message);
  if (!data.url) throw new Error("No sign-in address returned.");
  return data.url;
}

/**
 * Apple on Android, step 2: swaps the code the auth session came back with for a session. Returns Apple's refresh
 * token too (Supabase passes it on once, here), which delete-account needs to revoke the Apple sign-in.
 */
export async function finishAppleWebSignIn(db: Db, code: string): Promise<{ id: string; email: string | null; appleRefreshToken: string | null; fullName: string | null }> {
  const { data, error } = await db.auth.exchangeCodeForSession(code);
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error("No account returned.");
  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const name = typeof meta["full_name"] === "string" ? meta["full_name"] : typeof meta["name"] === "string" ? meta["name"] : null;
  return { id: data.user.id, email: data.user.email ?? null, appleRefreshToken: data.session?.provider_refresh_token ?? null, fullName: name };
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
