// Google sign-in on the phone (and Apple, behind FEATURES.appleSignIn). The native sheet hands back an ID token, which
// signs in to Supabase directly: no web pop-up. What happens next is decided in core (socialSignInStep).
import { deleteMyAccount, hasProfile, signInWithIdToken, startProfile } from "@4core/api";
import { abandonAfterSignInError, keepNewAccount, providerFirstName, socialSignInError, socialSignInStep, type NewAccountExit, type SocialProvider, type SocialSignInStep } from "@4core/core/social-sign-in";
import { GoogleSignin, isErrorWithCode, statusCodes } from "@react-native-google-signin/google-signin";
import * as AppleAuthentication from "expo-apple-authentication";
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from "expo-crypto";
import { Platform } from "react-native";
import { holdAuth } from "./auth";
import { crumb } from "./breadcrumbs";
import { services } from "./env";
import { FEATURES } from "./features";
import { db } from "./supabase";

/** Google needs the Web client ID everywhere, and the iOS client ID on iPhone. Without them the button is hidden. */
export const googleAvailable = services.googleWebClientId !== "" && (Platform.OS !== "ios" || services.googleIosClientId !== "");
export const appleAvailable = FEATURES.appleSignIn && Platform.OS === "ios";

let configured = false;
function configureGoogle() {
  if (configured) return;
  GoogleSignin.configure({ webClientId: services.googleWebClientId, ...(services.googleIosClientId ? { iosClientId: services.googleIosClientId } : {}) });
  configured = true;
}

/** What onboarding has checked by the save step. Present only when signing up from there. */
export type SignUpAnswers = { dateOfBirth: string; marketingConsent: boolean };

export type SocialResult =
  | { kind: "cancelled" }
  | { kind: "error"; message: string }
  | { kind: "done"; step: SocialSignInStep; email: string | null };

type Token = { token: string; nonce?: string; givenName: string | null; fullName: string | null };

async function googleToken(): Promise<Token | null> {
  configureGoogle();
  if (Platform.OS === "android") await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (res.type !== "success") return null;
  if (!res.data.idToken) throw new Error("Google returned no ID token.");
  return { token: res.data.idToken, givenName: res.data.user.givenName, fullName: res.data.user.name };
}

async function appleToken(): Promise<Token | null> {
  // Apple signs a hash of the nonce; Supabase checks it against the nonce itself.
  const nonce = randomUUID();
  const hashed = await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce);
  try {
    const cred = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL], nonce: hashed });
    if (!cred.identityToken) throw new Error("Apple returned no ID token.");
    return { token: cred.identityToken, nonce, givenName: cred.fullName?.givenName ?? null, fullName: null };
  } catch (e) {
    if ((e as { code?: string }).code === "ERR_REQUEST_CANCELED") return null;
    throw e;
  }
}

/**
 * Signs in with Google or Apple. An existing account (a password account with the same email included) signs in.
 * A new account gets its profile from `answers` (signing up from onboarding). Without answers (Sign in tapped first) it
 * is kept and stays signed in: the root layout sends it through onboarding, which ends in finishNewProfile, or in
 * abandonNewAccount for an under 16 or someone who stops. `onNewAccount` runs before the app sees the session, so the
 * answers on the phone are saved to it (useSaveOnboarding).
 */
export async function continueWith(provider: SocialProvider, opts: { answers?: SignUpAnswers; onNewAccount?: (email: string) => void } = {}): Promise<SocialResult> {
  let token: Token | null;
  try {
    token = provider === "google" ? await googleToken() : await appleToken();
  } catch (e) {
    if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) return { kind: "cancelled" };
    crumb("social:token-failed", { provider });
    return { kind: "error", message: socialSignInError(e, provider) };
  }
  if (!token) return { kind: "cancelled" };

  const release = holdAuth();
  let step: SocialSignInStep | null = null;
  try {
    const user = await signInWithIdToken(db, provider, token.token, token.nonce);
    step = socialSignInStep({ hasProfile: await hasProfile(db), hasAnswers: Boolean(opts.answers) });
    crumb("social:signed-in", { provider, step });
    if (step === "create-profile" && opts.answers) {
      await startProfile(db, { dateOfBirth: opts.answers.dateOfBirth, firstName: providerFirstName(token.givenName, token.fullName), marketingConsent: opts.answers.marketingConsent });
      if (user.email) opts.onNewAccount?.(user.email);
    }
    // "finish-profile": kept, signed in and without a profile. The root layout sends it to onboarding.
    return { kind: "done", step, email: user.email };
  } catch (e) {
    // The server refused a new account's profile as under 16: it is removed, as when onboarding finds them under 16.
    const exit = abandonAfterSignInError(step, e);
    if (exit) await abandonNewAccount(exit);
    else await db.auth.signOut({ scope: "local" }).catch(() => undefined);
    return { kind: "error", message: socialSignInError(e, provider) };
  } finally {
    release();
  }
}

/**
 * Finishes a new Google or Apple account's profile from onboarding: the date of birth checked there (16+) and the
 * consent. Returns the account's email, so the root layout saves the rest of the answers to it.
 */
export async function finishNewProfile(input: { dateOfBirth: string; marketingConsent: boolean }): Promise<string | null> {
  const { data } = await db.auth.getUser();
  const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v : null);
  await startProfile(db, { dateOfBirth: input.dateOfBirth, firstName: providerFirstName(text(meta["given_name"]), text(meta["full_name"]) ?? text(meta["name"])), marketingConsent: input.marketingConsent });
  crumb("social:profile-finished");
  return data.user?.email ?? null;
}

/**
 * Deletes a new Google or Apple account that has no profile yet, and signs out: they are under 16, or stopped
 * onboarding (keepNewAccount in core). Nothing is kept, not even the email.
 */
export async function abandonNewAccount(exit: Exclude<NewAccountExit, "finished">): Promise<void> {
  if (keepNewAccount(exit)) return;
  crumb("social:abandoned", { exit });
  await deleteMyAccount(db).catch(() => undefined);
  await db.auth.signOut({ scope: "local" }).catch(() => undefined);
  await signOutOfProviders();
}

/** Forgets the Google account on the phone too, so the next sign-in can choose another. */
export async function signOutOfProviders(): Promise<void> {
  if (googleAvailable) await GoogleSignin.signOut().catch(() => null);
}
