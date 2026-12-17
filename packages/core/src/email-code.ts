// Email codes: sign-up confirmation and password reset both send a 6-digit code (Supabase email OTP),
// so they work whichever device the email is opened on.

/** Must match mailer_otp_length in packages/api/scripts/auth-config.ts. */
import { t } from "./i18n.ts";
export const EMAIL_CODE_LENGTH = 6;

/** Supabase refuses a second email to the same address within a minute. */
export const RESEND_COOLDOWN_SECONDS = 60;

/**
 * The code from what a person typed or pasted. A pasted line such as "Your 4Core code: 123 456" has
 * other digits in it, so a standalone group of six (one space or dash allowed in the middle) wins.
 * Otherwise the digits are kept, up to the code length.
 */
export function cleanEmailCode(input: string): string {
  const half = EMAIL_CODE_LENGTH / 2;
  const group = new RegExp(`(?<![\\d])(\\d{${half}})[ -]?(\\d{${half}})(?![\\d])`).exec(input);
  if (group) return `${group[1]}${group[2]}`;
  return input.replace(/\D/g, "").slice(0, EMAIL_CODE_LENGTH);
}

export function isCompleteEmailCode(code: string): boolean {
  return new RegExp(`^\\d{${EMAIL_CODE_LENGTH}}$`).test(code);
}

/** Whole seconds until another email may be sent, from when the last one went. Zero when it may. */
export function resendSecondsLeft(sentAtMs: number | null, nowMs: number): number {
  if (sentAtMs === null) return 0;
  const left = RESEND_COOLDOWN_SECONDS - Math.floor((nowMs - sentAtMs) / 1000);
  return Math.max(0, Math.min(RESEND_COOLDOWN_SECONDS, left));
}

export function resendLabel(secondsLeft: number): string {
  return secondsLeft > 0 ? t("errors:emailCode.resendCodeInS", { secondsLeft }) : t("errors:emailCode.resendCode");
}

export function codeSentLine(email: string): string {
  return t("errors:emailCode.weSentADigitCode", { EMAIL_CODE_LENGTH, email });
}
