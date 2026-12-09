// Supabase auth errors in plain words.

/**
 * Where links in auth emails go: a web page that hands over to the app (a universal link once it is
 * installed). Must be in the Supabase auth redirect allow list (packages/api/scripts/auth-config.ts).
 */
export const AUTH_REDIRECT_URL = "https://app.4corefuel.com/auth/confirm";

export function authMessage(error: { message: string } | null | undefined): string {
  const m = error?.message ?? "";
  if (/invalid login credentials/i.test(m)) return "That email and password do not match.";
  if (/email not confirmed/i.test(m)) return "Confirm your email first. Enter the code we sent you.";
  if (/rate limit|too many/i.test(m)) return "Too many tries. Wait a minute and try again.";
  if (/database error saving new user/i.test(m)) return "We could not create your account. Check your date of birth.";
  if (/password should|weak password/i.test(m)) return "Choose a stronger password.";
  if (/expired|invalid.*(link|token|code)|otp/i.test(m)) return "That code is wrong or has expired. Check it, or send a new one.";
  if (/network|fetch|timed out/i.test(m)) return "No connection. Try again.";
  return "Something went wrong. Try again.";
}
