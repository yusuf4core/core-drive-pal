// Applies the auth settings this repo relies on to the linked project, and nothing else.
// supabase config push would also send local-only values (such as the localhost site_url), so it is not used for auth.
//
// Usage: bun packages/api/scripts/auth-config.ts
import { EMAIL_CODE_LENGTH } from "@4core/core/email-code";
import { authEmailHtml, authEmailSubject } from "../src/email-templates";
import { management } from "./management";

// The web confirm page is where email links go now. The scheme stays for links in older emails.
export const APP_REDIRECT_URLS = ["https://app.4corefuel.com/auth/confirm", "fourcore://auth/callback"];

const current = await management<{ uri_allow_list: string | null }>("/config/auth");
const allowList = [...new Set([...(current.uri_allow_list ?? "").split(",").map((s) => s.trim()).filter(Boolean), ...APP_REDIRECT_URLS])];

await management("/config/auth", {
  method: "PATCH",
  body: JSON.stringify({
    // Email and password, with a confirmation email before first sign-in.
    external_email_enabled: true,
    mailer_autoconfirm: false,
    disable_signup: false,
    // Apple and Google come later, once the store accounts are approved.
    external_apple_enabled: false,
    external_google_enabled: false,
    uri_allow_list: allowList.join(","),
    // Sign-up and password reset send a 6-digit code that lasts an hour, in branded emails.
    mailer_otp_length: EMAIL_CODE_LENGTH,
    mailer_otp_exp: 3600,
    mailer_subjects_confirmation: authEmailSubject("signup"),
    mailer_templates_confirmation_content: authEmailHtml("signup"),
    mailer_subjects_recovery: authEmailSubject("recovery"),
    mailer_templates_recovery_content: authEmailHtml("recovery"),
  }),
});

const after = await management<Record<string, unknown>>("/config/auth");
console.log({
  external_email_enabled: after["external_email_enabled"],
  mailer_autoconfirm: after["mailer_autoconfirm"],
  uri_allow_list: after["uri_allow_list"],
  external_apple_enabled: after["external_apple_enabled"],
  external_google_enabled: after["external_google_enabled"],
  mailer_otp_length: after["mailer_otp_length"],
  mailer_otp_exp: after["mailer_otp_exp"],
  mailer_subjects_confirmation: after["mailer_subjects_confirmation"],
  mailer_subjects_recovery: after["mailer_subjects_recovery"],
  templates_have_code: [after["mailer_templates_confirmation_content"], after["mailer_templates_recovery_content"]].every((t) => String(t).includes("{{ .Token }}")),
});
