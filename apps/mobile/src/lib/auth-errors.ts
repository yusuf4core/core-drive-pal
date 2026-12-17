// Supabase auth errors in plain words.
import { t } from "@/lib/i18n";

export function authMessage(error: { message: string } | null | undefined): string {
  const m = error?.message ?? "";
  if (/invalid login credentials/i.test(m)) return t("errors:lib.authErrors.thatEmailAndPasswordDo");
  if (/email not confirmed/i.test(m)) return t("errors:lib.authErrors.confirmYourEmailFirstEnter");
  if (/rate limit|too many/i.test(m)) return t("errors:lib.authErrors.tooManyTriesWaitA");
  if (/database error saving new user/i.test(m)) return t("errors:lib.authErrors.weCouldNotCreateYour");
  if (/password should|weak password/i.test(m)) return t("errors:lib.authErrors.chooseAStrongerPassword");
  if (/expired|invalid.*(link|token|code)|otp/i.test(m)) return t("errors:lib.authErrors.thatCodeIsWrongOr");
  if (/network|fetch|timed out/i.test(m)) return t("errors:lib.authErrors.noConnectionTryAgain");
  return t("errors:lib.authErrors.somethingWentWrongTryAgain");
}
