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
  if (e instanceof UnderAgeError) return t("errors:socialSignIn.youMustBe16Or");
  if (isNetworkFailure(e) || OFFLINE_WORDS.test(said(e))) return t("errors:socialSignIn.thatDidnTWorkCheck");
  if (/provider is not enabled|unsupported provider/i.test(said(e))) return t("errors:socialSignIn.signInIsnTSwitched", { name });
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
