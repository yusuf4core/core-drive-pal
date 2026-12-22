// Changing the account's email with codes, never links. Supabase sends a code to the new address, and, when Secure
// email change is on (its default), another to the current address. The email changes only once every code it sent
// is in: a correct first code is accepted with no error while the email stays the same. So after each code the app
// reads the account again, and says “Email changed” only when it has.
import { t } from "./i18n.ts";

/** Where the change is: the new address to type, the new address's code, the current address's code, or done. */
export type EmailChangeStep = "enter" | "new-code" | "old-code" | "done";

const same = (a: string | null | undefined, b: string | null | undefined) => Boolean(a) && Boolean(b) && a!.trim().toLowerCase() === b!.trim().toLowerCase();

/**
 * After a code is accepted, from the email the account has now. The new address's code comes first (the app asks for
 * it); if the email has not changed, the current address must confirm too. If it still has not changed after that, the
 * change did not finish ("not-changed"), and is never reported as done.
 */
export function afterEmailChangeCode(s: { step: "new-code" | "old-code"; emailNow: string | null | undefined; newEmail: string }): "done" | "old-code" | "not-changed" {
  if (same(s.emailNow, s.newEmail)) return "done";
  return s.step === "new-code" ? "old-code" : "not-changed";
}

/**
 * The address the code being asked for was sent to. Each code is checked against the address it went to: the new one
 * first, then the current one.
 */
export function emailChangeCodeAddress(step: "new-code" | "old-code", s: { current: string; newEmail: string }): string {
  return step === "new-code" ? s.newEmail : s.current;
}

/** A new code restarts the change: Supabase sends fresh codes to every address, and each must be entered again. */
export function afterEmailChangeResend(): "new-code" {
  return "new-code";
}

/** The line above the code boxes: which inbox to look in. */
export function emailChangeCodeLine(step: "new-code" | "old-code", s: { current: string; newEmail: string }): string {
  return step === "new-code"
    ? t("screens:settings.email.codeSentToNew", { email: s.newEmail })
    : t("screens:settings.email.codeSentToCurrent", { email: s.current, newEmail: s.newEmail });
}
