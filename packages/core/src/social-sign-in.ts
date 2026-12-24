// Signing in with Google (and later Apple). Pure: what happens after the provider hands back an ID token.
//
// - An email that already has a 4Core account signs in to it. Supabase links the Google identity to that account
//   (same verified email), so there is never a second account.
// - A new Google account has no date of birth, so it cannot have a profile yet. With onboarding answers on the phone
//   (they include a checked date of birth and the consent), the profile is made from them. Without (Sign in tapped
//   first), the account is kept, signed in, and onboarding finishes the profile: date of birth, the 16+ check and
//   consent. It is deleted only if they are under 16 or cancel onboarding (keepNewAccount).
import { t } from "./i18n.ts";
import { isNetworkFailure, UnderAgeError } from "./member-error.ts";

export type SocialProvider = "google" | "apple";

export type SocialSignInStep =
  /** Signed in to an existing 4Core account. */
  | "signed-in"
  /** New account: make the profile from the onboarding answers, then save them. */
  | "create-profile"
  /** New account with no answers on the phone: kept and signed in, and onboarding finishes its profile. */
  | "finish-profile";

export function socialSignInStep(s: { hasProfile: boolean; hasAnswers: boolean }): SocialSignInStep {
  if (s.hasProfile) return "signed-in";
  return s.hasAnswers ? "create-profile" : "finish-profile";
}

/** The first name a provider gives, tidied to what a profile holds: first word, at most 40 characters. */
export function providerFirstName(givenName: string | null | undefined, fullName?: string | null): string {
  const raw = (givenName ?? "").trim() || (fullName ?? "").trim().split(/\s+/)[0] || "";
  return raw.slice(0, 40);
}

/** Words for the person, by outcome. Null when nothing needs saying. */
export function socialSignInMessage(step: SocialSignInStep, provider: SocialProvider): string | null {
  if (step !== "finish-profile") return null;
  return (provider === "google" ? t("errors:socialSignIn.yourAccountIsNewToGoogle") : t("errors:socialSignIn.yourAccountIsNewToApple"));
}

/** How onboarding ended for an account that has no profile yet. */
export type NewAccountExit = "finished" | "under-16" | "cancelled";

/** Whether a new provider account (no profile yet) is kept. Nothing is kept for an under 16, or for someone who stopped. */
export function keepNewAccount(exit: NewAccountExit): boolean {
  return exit === "finished";
}

/**
 * After a provider sign-in failed part way: whether the account it signed in to must be removed, and why. Only a new
 * account whose profile the server refused as under 16 (an UnderAgeError while making it from the onboarding answers)
 * is removed, the same way as one that onboarding finds under 16. An account that already had a profile, or any other
 * failure, is only signed out on the phone.
 */
export function abandonAfterSignInError(step: SocialSignInStep | null, e: unknown): Exclude<NewAccountExit, "finished"> | null {
  return step === "create-profile" && e instanceof UnderAgeError ? "under-16" : null;
}

const OFFLINE_WORDS = /network|fetch|offline|timed? ?out/i;
const said = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * A friendly message for a provider sign-in that went wrong. The server's 16+ refusal is known by its type
 * (UnderAgeError, from packages/api), never by its words.
 */
export function socialSignInError(e: unknown, provider: SocialProvider): string {
  const name = provider === "google" ? "Google" : "Apple";
  if (providerFailure(provider, errorCode(e)) === "play-services") return t("errors:socialSignIn.needsPlayServices");
  if (e instanceof UnderAgeError) return t("errors:socialSignIn.youMustBe16Or");
  if (isNetworkFailure(e) || OFFLINE_WORDS.test(said(e))) return t("errors:socialSignIn.thatDidnTWorkCheck");
  if (/provider\b.*\bnot enabled|unsupported provider/i.test(said(e))) return t("errors:socialSignIn.signInIsnTSwitched", { name });
  return t("errors:socialSignIn.couldnTSignInWith", { name });
}

/**
 * Finishing a new account's profile went wrong: what to say, and whether it was the server's 16+ check (an
 * UnderAgeError), which removes the account.
 */
export function finishProfileError(e: unknown): { message: string; underAge: boolean } {
  if (e instanceof UnderAgeError) return { message: t("errors:socialSignIn.youMustBe16Or"), underAge: true };
  if (isNetworkFailure(e) || OFFLINE_WORDS.test(said(e))) return { message: t("errors:socialSignIn.thatDidnTWorkCheck"), underAge: false };
  return { message: t("errors:socialSignIn.couldnTFinishYourAccount"), underAge: false };
}

// ---------------------------------------------------------------------------------------------------------------------
// Which buttons show, and in what order.

export type Platform = "ios" | "android" | "web" | "other";

/** How Apple signs in: Apple's own sheet on iPhone, or Apple's web page in an auth session on Android. */
export type AppleFlow = "native" | "web";

export type SocialButtons = { providers: SocialProvider[]; appleFlow: AppleFlow | null };

/**
 * The sign-in buttons for this phone. Google needs the Web client ID everywhere, and the iOS client ID on iPhone.
 * Apple shows only with its flag on (FEATURES.appleSignIn): natively on iPhone, through the web flow on Android.
 * Apple comes first on iPhone, as Apple asks; Google first on Android. Apple on Android also needs the Services ID
 * (EXPO_PUBLIC_APPLE_SERVICES_ID, public), which Apple's sign-in page is opened for.
 */
export function socialButtons(s: { platform: Platform; appleFlag: boolean; googleWebClientId: string; googleIosClientId: string; appleServicesId?: string }): SocialButtons {
  const google = s.googleWebClientId !== "" && (s.platform !== "ios" || s.googleIosClientId !== "");
  const appleFlow: AppleFlow | null = !s.appleFlag ? null : s.platform === "ios" ? "native" : s.platform === "android" && s.appleServicesId ? "web" : null;
  const providers: SocialProvider[] = [];
  if (s.platform === "ios" && appleFlow) providers.push("apple");
  if (google) providers.push("google");
  if (s.platform !== "ios" && appleFlow) providers.push("apple");
  return { providers, appleFlow };
}

// ---------------------------------------------------------------------------------------------------------------------
// What a failed provider sheet meant.

export type ProviderFailure = "cancelled" | "play-services" | "setup" | "other";

/** The error code a provider library put on its error, if any. */
export function errorCode(e: unknown): string | null {
  if (!e || typeof e !== "object" || !("code" in e)) return null;
  const code = (e as { code: unknown }).code;
  return typeof code === "string" || typeof code === "number" ? String(code) : null;
}

// @react-native-google-signin/google-signin 17: Android rejects with Google Play services' status codes as strings
// (12501 cancelled, 10 DEVELOPER_ERROR: this build's signing key or package is not on a Google Android OAuth client),
// iOS with GIDSignIn's (-5 cancelled). expo-apple-authentication rejects with ERR_REQUEST_CANCELED when closed.
const CANCELLED = new Set(["12501", "-5", "SIGN_IN_CANCELLED", "ASYNC_OP_IN_PROGRESS", "IN_PROGRESS", "ERR_REQUEST_CANCELED"]);
const SETUP = new Set(["10", "DEVELOPER_ERROR", "ERR_INVALID_OPERATION", "ERR_REQUEST_NOT_HANDLED"]);

/**
 * What a provider's error code means. "setup" is the app's own set-up (a signing key missing from Google Cloud, or
 * Apple not switched on for the app): the member hears it did not work, and the crash report gets the kind.
 */
export function providerFailure(provider: SocialProvider, code: string | null | undefined): ProviderFailure {
  if (!code) return "other";
  if (CANCELLED.has(code)) return "cancelled";
  if (provider === "google" && code === "PLAY_SERVICES_NOT_AVAILABLE") return "play-services";
  if (SETUP.has(code)) return "setup";
  return "other";
}

// ---------------------------------------------------------------------------------------------------------------------
// Apple's hidden email and the name it gives once.

/**
 * Apple's private relay address (Hide My Email). A real address: mail sent to it reaches the member, auth codes
 * included, so it is never treated as invalid. Only used to explain it where the email is shown.
 */
export function isPrivateRelayEmail(email: string | null | undefined): boolean {
  return /@privaterelay\.appleid\.com$/i.test((email ?? "").trim());
}

/**
 * Apple gives the name only on the very first sign-in with an app, never again. When a new account is kept for
 * onboarding to finish, the name is saved on the account at once, or it is lost. Returns the metadata to save, or
 * null. Nothing later depends on it: a missing name makes an empty first name, and the username step is unchanged.
 */
export function nameToKeep(step: SocialSignInStep, givenName: string | null | undefined, fullName?: string | null): { given_name: string } | null {
  if (step !== "finish-profile") return null;
  const name = providerFirstName(givenName, fullName);
  return name ? { given_name: name } : null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Supabase Auth's redirect allow list.

/**
 * Empty, with Apple on or off. Every auth email carries only a code (packages/api/src/email-templates.ts), and Apple on
 * Android returns through 4Core's own apple-return function (apple-web.ts), so nothing in Supabase Auth ever redirects
 * to the app. An entry here would be honoured by every Supabase auth flow, PKCE or not, which is why there is none.
 */
export const AUTH_REDIRECT_URLS: readonly string[] = [];

// ---------------------------------------------------------------------------------------------------------------------
// Deleting an account that signs in with Apple: Apple asks that its token is revoked too.

/** What the phone asks Apple for before deleting an account, so delete-account can revoke the Apple token. */
export type AppleDeletionStep = "native" | "web" | "none";

export function appleDeletionStep(s: { hasAppleIdentity: boolean; appleFlow: AppleFlow | null }): AppleDeletionStep {
  if (!s.hasAppleIdentity || !s.appleFlow) return "none";
  return s.appleFlow;
}

/** An Apple authorization code is good for 5 minutes, once. One kept from sign-in is reused only if under 4 minutes old. */
export const APPLE_CODE_FRESH_MS = 4 * 60 * 1000;

export function freshAppleCode(kept: { code: string; at: number } | null, now: number): string | null {
  return kept && now - kept.at >= 0 && now - kept.at < APPLE_CODE_FRESH_MS ? kept.code : null;
}

/** What the phone got from Apple before deleting the account. */
export type AppleForDeletionKind = "none" | "ready" | "cancelled" | "error" | "other-apple-id";

/**
 * What happens next. Deleting an account never depends on Apple. With a fresh Apple code (or no Apple sign-in) it
 * deletes. Otherwise (Apple's sheet or page closed, Apple failing, or Apple answering for another Apple Account) the
 * member is offered to try again or delete anyway, without Apple: delete-account deletes with no credential, and
 * 4Core may then stay listed in their Apple Account until they remove it. A closed page counts too: on Android a
 * member who cannot finish Apple's page (a forgotten Apple password) would otherwise have no way to delete in the app.
 */
export function afterAppleForDeletion(kind: AppleForDeletionKind): "delete" | "offer-delete-anyway" {
  return kind === "none" || kind === "ready" ? "delete" : "offer-delete-anyway";
}

/**
 * The words for "delete anyway": what happened (nothing is deleted yet), then what Delete anyway does and does not do,
 * with where to remove 4Core from the Apple Account on this phone.
 */
export function deleteAnywayWords(kind: Exclude<AppleForDeletionKind, "none" | "ready">, platform: "ios" | "android"): { title: string; body: string } {
  const why = {
    cancelled: { title: t("screens:settings.account.deleteWithoutApple"), lead: t("screens:settings.account.appleClosedNothingDeleted") },
    error: { title: t("screens:settings.account.appleDidNotConfirm"), lead: t("screens:settings.account.appleFailedNothingDeleted") },
    "other-apple-id": { title: t("screens:settings.account.differentAppleAccount"), lead: t("screens:settings.account.otherAppleIdNothingDeleted") },
  }[kind];
  const how = platform === "ios" ? t("screens:settings.account.deleteAnywayIos") : t("screens:settings.account.deleteAnywayAndroid");
  return { title: why.title, body: `${why.lead}\n\n${how}` };
}

/**
 * Whether an Apple ID token (read on the phone, unverified) names the account's Apple ID. Only a courtesy before
 * deleting: delete-account checks again with Apple's own answer and never revokes another Apple ID.
 */
export function sameAppleId(accountSub: string | null | undefined, tokenSub: string | null | undefined): boolean {
  return Boolean(accountSub) && accountSub === tokenSub;
}
