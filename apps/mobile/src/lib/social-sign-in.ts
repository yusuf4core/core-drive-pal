// Google sign-in on the phone, and Sign in with Apple behind FEATURES.appleSignIn. Every provider hands back an ID
// token, which signs in to Supabase directly: Google's sheet, Apple's sheet on iPhone, and on Android Apple's own
// sign-in page, opened in an auth session and handed back by 4Core's apple-return function (core apple-web.ts). Nothing
// uses Supabase's redirect allow list, which stays empty. Which buttons show, and what happens next, is decided in core
// (socialButtons, socialSignInStep).
import { deleteMyAccount, hasProfile, signInWithIdToken, startProfile } from "@4core/api";
import { appleSubOf, type AppleRevokeCredential } from "@4core/core/apple-revoke";
import { APPLE_APP_RETURN, appleAuthorizeUrl, appleCallback, appleReturnUrl } from "@4core/core/apple-web";
import {
  abandonAfterSignInError,
  appleDeletionStep,
  errorCode,
  freshAppleCode,
  keepNewAccount,
  nameToKeep,
  providerFailure,
  providerFirstName,
  sameAppleId,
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
const buttons = socialButtons({ platform, appleFlag: FEATURES.appleSignIn, googleWebClientId: services.googleWebClientId, googleIosClientId: services.googleIosClientId, appleServicesId: services.appleServicesId });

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

/** What a provider handed back: an ID token, with Apple's nonce and authorization code. */
type Credential = { token: string; nonce?: string; givenName: string | null; fullName: string | null; apple?: AppleRevokeCredential };

/**
 * The last Apple code from this session, kept in memory only, so deleting a brand-new account (under 16, or
 * onboarding stopped) can revoke Apple's token without asking again. Never stored.
 */
let keptApple: { code: string; at: number; client: AppleRevokeCredential["client"] } | null = null;

async function googleCredential(): Promise<Credential | null> {
  configureGoogle();
  if (Platform.OS === "android") await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (res.type !== "success") return null;
  if (!res.data.idToken) throw new Error("Google returned no ID token.");
  return { token: res.data.idToken, givenName: res.data.user.givenName, fullName: res.data.user.name };
}

/** A fresh nonce and the SHA-256 hash Apple signs. Supabase checks the token's hash against the nonce itself. */
async function nonce(): Promise<{ raw: string; hashed: string }> {
  const raw = randomUUID();
  return { raw, hashed: await digestStringAsync(CryptoDigestAlgorithm.SHA256, raw) };
}

/** Apple's sheet on iPhone. */
async function appleNativeCredential(scopes: AppleAuthentication.AppleAuthenticationScope[]): Promise<{ cred: AppleAuthentication.AppleAuthenticationCredential; nonce: string }> {
  const n = await nonce();
  const cred = await AppleAuthentication.signInAsync({ requestedScopes: scopes, nonce: n.hashed });
  return { cred, nonce: n.raw };
}

async function appleNativeSignIn(): Promise<Credential> {
  const { cred, nonce: raw } = await appleNativeCredential([AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL]);
  if (!cred.identityToken) throw new Error("Apple returned no ID token.");
  return {
    token: cred.identityToken,
    nonce: raw,
    // Apple gives the name only the first time this Apple ID signs in to 4Core.
    givenName: cred.fullName?.givenName ?? null,
    fullName: null,
    ...(cred.authorizationCode ? { apple: { client: "native" as const, authorizationCode: cred.authorizationCode } } : {}),
  };
}

/**
 * Apple's own sign-in page on Android, in an auth session. Apple posts to apple-return, which hands the code and ID
 * token back at APPLE_APP_RETURN with this sign-in's state. No Supabase call is made here, so nothing can sign in or
 * make an account. Null when they closed it.
 */
async function appleWebTokens(askNameAndEmail: boolean): Promise<{ code: string; idToken: string; givenName: string | null; nonce: string } | null> {
  const n = await nonce();
  const state = randomUUID().replace(/-/g, "");
  const url = appleAuthorizeUrl({ servicesId: services.appleServicesId, returnUrl: appleReturnUrl(env.supabaseUrl), state, hashedNonce: n.hashed, askNameAndEmail });
  const res = await WebBrowser.openAuthSessionAsync(url, APPLE_APP_RETURN);
  if (res.type !== "success") return null;
  const back = appleCallback(res.url, state);
  if (back.kind === "cancelled") return null;
  if (back.kind === "tokens") return { code: back.code, idToken: back.idToken, givenName: back.givenName, nonce: n.raw };
  throw new Error(back.kind === "error" ? `Apple: ${back.error}` : "Apple returned nothing.");
}

async function credentialFor(provider: SocialProvider): Promise<Credential | null> {
  if (provider === "google") return googleCredential();
  if (appleFlow === "web") {
    const got = await appleWebTokens(true);
    return got ? { token: got.idToken, nonce: got.nonce, givenName: got.givenName, fullName: null, apple: { client: "web", authorizationCode: got.code } } : null;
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
    const user = await signInWithIdToken(db, provider, cred.token, cred.nonce);
    if (cred.apple) keptApple = { code: cred.apple.authorizationCode, at: Date.now(), client: cred.apple.client };
    step = socialSignInStep({ hasProfile: await hasProfile(db), hasAnswers: Boolean(opts.answers) });
    crumb("social:signed-in", { provider, step });
    if (step === "create-profile" && opts.answers) {
      await startProfile(db, { dateOfBirth: opts.answers.dateOfBirth, firstName: providerFirstName(cred.givenName, cred.fullName), marketingConsent: opts.answers.marketingConsent });
      if (user.email) opts.onNewAccount?.(user.email);
    }
    // "finish-profile": kept, signed in and without a profile. The root layout sends it to onboarding. Apple gives the
    // name only now, so it is saved on the account for finishNewProfile; without one the first name is empty.
    const keep = nameToKeep(step, cred.givenName, cred.fullName);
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

/** The Apple code kept from this session's sign-in, if it can still be used. Never asks Apple. */
function keptAppleCredential(): AppleRevokeCredential | null {
  if (!keptApple || !appleFlow) return null;
  const code = freshAppleCode(keptApple, Date.now());
  return code ? { client: keptApple.client, authorizationCode: code } : null;
}

/** Whether deleting this account asks Apple first (an Apple sign-in, with Apple switched on). */
export function appleAsksOnDeletion(hasAppleIdentity: boolean): boolean {
  return appleDeletionStep({ hasAppleIdentity, appleFlow }) !== "none";
}

export type AppleForDeletion = { kind: "none" } | { kind: "cancelled" } | { kind: "error"; message: string } | { kind: "ready"; credential: AppleRevokeCredential };

/**
 * Before deleting an account that signs in with Apple, Apple asks that its token is revoked. This gets a fresh Apple
 * code for delete-account to revoke: Apple's sheet on iPhone, Apple's sign-in page on Android. Neither signs in to
 * Supabase, so no account can be made or linked here, and the session on the phone is never touched. Apple's answer
 * must name the account's Apple ID (`accountAppleSub`), or it is an error. What happens after a cancel or an error is
 * afterAppleForDeletion in core: deleting never depends on Apple.
 */
export async function appleForDeletion(accountAppleSub: string | null): Promise<AppleForDeletion> {
  const step = appleDeletionStep({ hasAppleIdentity: Boolean(accountAppleSub), appleFlow });
  if (step === "none") return { kind: "none" };
  const kept = keptAppleCredential();
  if (kept) return { kind: "ready", credential: kept };
  try {
    let credential: AppleRevokeCredential;
    let idToken: string | null;
    if (step === "native") {
      const { cred } = await appleNativeCredential([]);
      if (!cred.authorizationCode) throw new Error("Apple returned no code.");
      credential = { client: "native", authorizationCode: cred.authorizationCode };
      idToken = cred.identityToken;
    } else {
      const got = await appleWebTokens(false);
      if (!got) return { kind: "cancelled" };
      credential = { client: "web", authorizationCode: got.code };
      idToken = got.idToken;
    }
    if (!sameAppleId(accountAppleSub, appleSubOf(idToken))) return { kind: "error", message: t("errors:socialSignIn.notTheSameAppleId") };
    return { kind: "ready", credential };
  } catch (e) {
    if (wasCancelled("apple", e)) return { kind: "cancelled" };
    crumb("social:apple-delete-failed", { kind: providerFailure("apple", errorCode(e)) });
    return { kind: "error", message: socialSignInError(e, "apple") };
  }
}

/**
 * Deletes a new Google or Apple account that has no profile yet, and signs out: they are under 16, or stopped
 * onboarding (keepNewAccount in core). Nothing is kept, not even the email. Apple's token is revoked with the
 * code from this sign-in when it is still fresh.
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
