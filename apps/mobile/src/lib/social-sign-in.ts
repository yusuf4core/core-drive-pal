// Google sign-in on the phone, and Sign in with Apple behind FEATURES.appleSignIn. Google's sheet and Apple's sheet on
// iPhone hand back an ID token, which signs in to Supabase directly. Apple on Android has no sheet: Supabase's Apple
// page opens in an auth session and returns to one exact app address with a PKCE code (core APPLE_WEB_REDIRECT). Which
// buttons show, and what happens next, is decided in core (socialButtons, socialSignInStep).
import { appleWebSignInUrl, createFourCoreClient, deleteMyAccount, finishAppleWebSignIn, hasProfile, signInWithIdToken, startProfile } from "@4core/api";
import type { AppleRevokeCredential } from "@4core/core/apple-revoke";
import {
  abandonAfterSignInError,
  APPLE_WEB_REDIRECT,
  appleCallback,
  appleDeletionStep,
  errorCode,
  freshAppleCode,
  keepNewAccount,
  nameToKeep,
  providerFailure,
  providerFirstName,
  socialButtons,
  socialSignInError,
  socialSignInStep,
  type NewAccountExit,
  type Platform as SignInPlatform,
  type SocialProvider,
  type SocialSignInStep,
} from "@4core/core/social-sign-in";
import { GoogleSignin, isErrorWithCode, statusCodes } from "@react-native-google-signin/google-signin";
import * as AppleAuthentication from "expo-apple-authentication";
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { holdAuth } from "./auth";
import { crumb } from "./breadcrumbs";
import { env, services } from "./env";
import { FEATURES } from "./features";
import { t } from "./i18n";
import { db } from "./supabase";

const platform: SignInPlatform = Platform.OS === "ios" || Platform.OS === "android" || Platform.OS === "web" ? Platform.OS : "other";
const buttons = socialButtons({ platform, appleFlag: FEATURES.appleSignIn, googleWebClientId: services.googleWebClientId, googleIosClientId: services.googleIosClientId });

/** The sign-in buttons on this phone, in order. Empty hides the whole block. */
export const socialProviders: readonly SocialProvider[] = buttons.providers;
/** How Apple signs in here: "native" on iPhone, "web" on Android, null while Apple is off. */
export const appleFlow = buttons.appleFlow;
export const googleAvailable = socialProviders.includes("google");
export const appleAvailable = socialProviders.includes("apple");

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

/** What a provider handed back: an ID token (Google, Apple on iPhone), or a PKCE code (Apple on Android). */
type Credential =
  | { kind: "id-token"; token: string; nonce?: string; givenName: string | null; fullName: string | null; appleCode?: string }
  | { kind: "apple-web-code"; code: string };

/**
 * The last Apple credential from this session, kept in memory only, so deleting a brand-new account (under 16, or
 * onboarding stopped) can revoke Apple's token without asking again. Never stored.
 */
let keptApple: { code: string; at: number } | { refreshToken: string } | null = null;

async function googleCredential(): Promise<Credential | null> {
  configureGoogle();
  if (Platform.OS === "android") await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (res.type !== "success") return null;
  if (!res.data.idToken) throw new Error("Google returned no ID token.");
  return { kind: "id-token", token: res.data.idToken, givenName: res.data.user.givenName, fullName: res.data.user.name };
}

/** Apple's sheet on iPhone. Apple signs a hash of the nonce; Supabase checks it against the nonce itself. */
async function appleNativeCredential(scopes: AppleAuthentication.AppleAuthenticationScope[]): Promise<{ cred: AppleAuthentication.AppleAuthenticationCredential; nonce: string }> {
  const nonce = randomUUID();
  const hashed = await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce);
  const cred = await AppleAuthentication.signInAsync({ requestedScopes: scopes, nonce: hashed });
  return { cred, nonce };
}

async function appleNativeSignIn(): Promise<Credential> {
  const { cred, nonce } = await appleNativeCredential([AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL]);
  if (!cred.identityToken) throw new Error("Apple returned no ID token.");
  return {
    kind: "id-token",
    token: cred.identityToken,
    nonce,
    // Apple gives the name only the first time this Apple ID signs in to 4Core.
    givenName: cred.fullName?.givenName ?? null,
    fullName: null,
    ...(cred.authorizationCode ? { appleCode: cred.authorizationCode } : {}),
  };
}

/** Supabase's Apple page in an auth session (Android). Null when they closed it. */
async function appleWebCode(client = db): Promise<string | null> {
  const url = await appleWebSignInUrl(client, APPLE_WEB_REDIRECT);
  const res = await WebBrowser.openAuthSessionAsync(url, APPLE_WEB_REDIRECT);
  if (res.type !== "success") return null;
  const back = appleCallback(res.url);
  if (back.kind === "code") return back.code;
  if (back.kind === "error" && /cancel|denied/i.test(back.message)) return null;
  throw new Error(back.kind === "error" ? back.message : "Apple returned no code.");
}

async function credentialFor(provider: SocialProvider): Promise<Credential | null> {
  if (provider === "google") return googleCredential();
  if (appleFlow === "web") {
    const code = await appleWebCode();
    return code ? { kind: "apple-web-code", code } : null;
  }
  return appleNativeSignIn();
}

/** True when a provider's sheet was closed rather than failed. */
function wasCancelled(provider: SocialProvider, e: unknown): boolean {
  if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) return true;
  return providerFailure(provider, errorCode(e)) === "cancelled";
}

/**
 * Signs in with Google or Apple. An existing account (a password account with the same email included) signs in.
 * A new account gets its profile from `answers` (signing up from onboarding). Without answers (Sign in tapped first) it
 * is kept and stays signed in: the root layout sends it through onboarding, which ends in finishNewProfile, or in
 * abandonNewAccount for an under 16 or someone who stops. `onNewAccount` runs before the app sees the session, so the
 * answers on the phone are saved to it (useSaveOnboarding).
 */
export async function continueWith(provider: SocialProvider, opts: { answers?: SignUpAnswers; onNewAccount?: (email: string) => void } = {}): Promise<SocialResult> {
  let cred: Credential | null;
  try {
    cred = await credentialFor(provider);
  } catch (e) {
    if (wasCancelled(provider, e)) return { kind: "cancelled" };
    // The kind only (a signing key missing from Google Cloud shows as "setup"), never the member's details.
    crumb("social:token-failed", { provider, kind: providerFailure(provider, errorCode(e)), code: errorCode(e) });
    return { kind: "error", message: socialSignInError(e, provider) };
  }
  if (!cred) return { kind: "cancelled" };

  const release = holdAuth();
  let step: SocialSignInStep | null = null;
  try {
    let user: { id: string; email: string | null };
    let givenName: string | null = null;
    let fullName: string | null = null;
    if (cred.kind === "id-token") {
      user = await signInWithIdToken(db, provider, cred.token, cred.nonce);
      givenName = cred.givenName;
      fullName = cred.fullName;
      if (cred.appleCode) keptApple = { code: cred.appleCode, at: Date.now() };
    } else {
      const done = await finishAppleWebSignIn(db, cred.code);
      user = { id: done.id, email: done.email };
      fullName = done.fullName;
      keptApple = done.appleRefreshToken ? { refreshToken: done.appleRefreshToken } : null;
    }
    step = socialSignInStep({ hasProfile: await hasProfile(db), hasAnswers: Boolean(opts.answers) });
    crumb("social:signed-in", { provider, step });
    if (step === "create-profile" && opts.answers) {
      await startProfile(db, { dateOfBirth: opts.answers.dateOfBirth, firstName: providerFirstName(givenName, fullName), marketingConsent: opts.answers.marketingConsent });
      if (user.email) opts.onNewAccount?.(user.email);
    }
    // "finish-profile": kept, signed in and without a profile. The root layout sends it to onboarding. Apple gives the
    // name only now, so it is saved on the account for finishNewProfile; without one the first name is empty.
    const keep = nameToKeep(step, givenName, fullName);
    if (keep) await db.auth.updateUser({ data: keep }).catch(() => undefined);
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

/** The Apple credential kept from this session's sign-in, if it can still be used. Never asks Apple. */
function keptAppleCredential(): AppleRevokeCredential | null {
  if (!keptApple || !appleFlow) return null;
  if ("refreshToken" in keptApple) return { client: "web", refreshToken: keptApple.refreshToken };
  const code = freshAppleCode(keptApple, Date.now());
  return code ? { client: "native", authorizationCode: code } : null;
}

export type AppleForDeletion = { kind: "none" } | { kind: "cancelled" } | { kind: "error"; message: string } | { kind: "ready"; credential: AppleRevokeCredential };

/**
 * Before deleting an account that signs in with Apple, Apple asks that its token is revoked. This gets a fresh Apple
 * credential for delete-account to revoke: Apple's sheet on iPhone, its web page on Android (in a separate client, so
 * the session on the phone is never touched). Cancelling stops the deletion. Nothing to do while Apple is off.
 */
export async function appleForDeletion(hasAppleIdentity: boolean, currentUserId: string): Promise<AppleForDeletion> {
  const step = appleDeletionStep({ hasAppleIdentity, appleFlow });
  if (step === "none") return { kind: "none" };
  const kept = keptAppleCredential();
  if (kept) return { kind: "ready", credential: kept };
  try {
    if (step === "native") {
      const { cred } = await appleNativeCredential([]);
      if (!cred.authorizationCode) throw new Error("Apple returned no code.");
      return { kind: "ready", credential: { client: "native", authorizationCode: cred.authorizationCode } };
    }
    const memory = new Map<string, string>();
    const side = createFourCoreClient(env.supabaseUrl, env.supabasePublishableKey, {
      auth: { flowType: "pkce", persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "apple-delete", storage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v), removeItem: (k) => void memory.delete(k) } },
    });
    const code = await appleWebCode(side);
    if (!code) return { kind: "cancelled" };
    const done = await finishAppleWebSignIn(side, code);
    await side.auth.signOut({ scope: "local" }).catch(() => undefined);
    if (done.id !== currentUserId) return { kind: "error", message: t("errors:socialSignIn.notTheSameAppleId") };
    if (!done.appleRefreshToken) return { kind: "none" };
    return { kind: "ready", credential: { client: "web", refreshToken: done.appleRefreshToken } };
  } catch (e) {
    if (wasCancelled("apple", e)) return { kind: "cancelled" };
    crumb("social:apple-delete-failed", { kind: providerFailure("apple", errorCode(e)) });
    return { kind: "error", message: socialSignInError(e, "apple") };
  }
}

/**
 * Deletes a new Google or Apple account that has no profile yet, and signs out: they are under 16, or stopped
 * onboarding (keepNewAccount in core). Nothing is kept, not even the email. Apple's token is revoked with the
 * credential from this sign-in when it is still fresh.
 */
export async function abandonNewAccount(exit: Exclude<NewAccountExit, "finished">): Promise<void> {
  if (keepNewAccount(exit)) return;
  crumb("social:abandoned", { exit });
  await deleteMyAccount(db, { apple: keptAppleCredential() }).catch(() => undefined);
  await db.auth.signOut({ scope: "local" }).catch(() => undefined);
  await signOutOfProviders({ revoke: true });
}

/**
 * Forgets the Google account on the phone too, so the next sign-in can choose another. On account deletion
 * (`revoke`), Google's grant to 4Core is withdrawn as well. Apple has nothing on the phone to sign out of.
 */
export async function signOutOfProviders(opts: { revoke?: boolean } = {}): Promise<void> {
  keptApple = null;
  if (!googleAvailable) return;
  if (opts.revoke) await GoogleSignin.revokeAccess().catch(() => null);
  await GoogleSignin.signOut().catch(() => null);
}
