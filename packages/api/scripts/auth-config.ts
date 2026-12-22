// Applies the auth settings this repo relies on to the linked project, and nothing else.
// supabase config push would also send local-only values (such as the localhost site_url), so it is not used for auth.
//
// Usage: bun packages/api/scripts/auth-config.ts
import { EMAIL_CODE_LENGTH } from "@4core/core/email-code";
import { authRedirectUrls } from "@4core/core/social-sign-in";
import { APP_ORIGIN, authEmailHtml, authEmailSubject } from "../src/email-templates";
import { management } from "./management";

// Auth emails carry only the code, so nothing redirects back to the app: the allow list is empty. The one exception is
// Sign in with Apple on Android, whose web flow returns to fourcore://auth/callback: that single address is added only
// when this script runs with APPLE_SIGN_IN=1, which the owner does once Apple is switched on (WAITING_FOR_YUSUF.md).
// The site URL is the website, for any Supabase email this repo does not template.
export const APP_REDIRECT_URLS: string[] = authRedirectUrls({ appleSignIn: process.env["APPLE_SIGN_IN"] === "1" });

await management("/config/auth", {
  method: "PATCH",
  body: JSON.stringify({
    // Email and password, with a confirmation email before first sign-in.
    external_email_enabled: true,
    mailer_autoconfirm: false,
    disable_signup: false,
    // Google and Apple are switched on in the Supabase dashboard, where their secrets are entered, so this script
    // leaves them as they are (apps/mobile/GOOGLE_SIGN_IN.md).
    site_url: APP_ORIGIN,
    uri_allow_list: APP_REDIRECT_URLS.join(","),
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
  site_url: after["site_url"],
  uri_allow_list: after["uri_allow_list"],
  external_apple_enabled: after["external_apple_enabled"],
  external_google_enabled: after["external_google_enabled"],
  external_google_skip_nonce_check: after["external_google_skip_nonce_check"],
  mailer_otp_length: after["mailer_otp_length"],
  mailer_otp_exp: after["mailer_otp_exp"],
  mailer_subjects_confirmation: after["mailer_subjects_confirmation"],
  mailer_subjects_recovery: after["mailer_subjects_recovery"],
  templates_have_code: [after["mailer_templates_confirmation_content"], after["mailer_templates_recovery_content"]].every((t) => String(t).includes("{{ .Token }}")),
});
