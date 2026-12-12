// Signing in with Google (and later Apple). Pure: what happens after the provider hands back an ID token.
//
// - An email that already has a 4Core account signs in to it. Supabase links the Google identity to that account
//   (same verified email), so there is never a second account.
// - A new Google account has no date of birth, so it cannot have a profile yet. With onboarding answers on the phone
//   (they include a checked date of birth and the consent), the profile is made from them. Without, the empty account
//   is deleted and the person goes through onboarding first, as everyone does.

export type SocialProvider = "google" | "apple";

export type SocialSignInStep =
  /** Signed in to an existing 4Core account. */
  | "signed-in"
  /** New account: make the profile from the onboarding answers, then save them. */
  | "create-profile"
  /** New account with no answers on the phone: delete it, sign out and start onboarding. */
  | "needs-onboarding";

export function socialSignInStep(s: { hasProfile: boolean; hasAnswers: boolean }): SocialSignInStep {
  if (s.hasProfile) return "signed-in";
  return s.hasAnswers ? "create-profile" : "needs-onboarding";
}

/** The first name a provider gives, tidied to what a profile holds: first word, at most 40 characters. */
export function providerFirstName(givenName: string | null | undefined, fullName?: string | null): string {
  const raw = (givenName ?? "").trim() || (fullName ?? "").trim().split(/\s+/)[0] || "";
  return raw.slice(0, 40);
}

/** Words for the person, by outcome. Null when nothing needs saying. */
export function socialSignInMessage(step: SocialSignInStep, provider: SocialProvider): string | null {
  if (step !== "needs-onboarding") return null;
  return `There’s no 4Core account for that ${provider === "google" ? "Google" : "Apple"} account yet. Answer a few questions to make one.`;
}

/** A friendly message for a provider sign-in that went wrong, from the error text. */
export function socialSignInError(message: string, provider: SocialProvider): string {
  const name = provider === "google" ? "Google" : "Apple";
  if (/network|fetch|offline|timed? ?out/i.test(message)) return "That didn’t work. Check your connection and try again.";
  if (/provider is not enabled|unsupported provider/i.test(message)) return `${name} sign-in isn’t switched on yet.`;
  if (/16 or over/i.test(message)) return "You must be 16 or over to use 4Core.";
  return `Couldn’t sign in with ${name}. Try again, or use your email.`;
}
