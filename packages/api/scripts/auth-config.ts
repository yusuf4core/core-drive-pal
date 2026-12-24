// Applies the auth settings this repo relies on to the linked project, and nothing else.
// supabase config push would also send local-only values (such as the localhost site_url), so it is not used for auth.
//
// Usage: bun packages/api/scripts/auth-config.ts
import { EMAIL_CODE_LENGTH } from "@4core/core/email-code";
import { AUTH_REDIRECT_URLS } from "@4core/core/social-sign-in";
import { APP_ORIGIN, authEmailSettings } from "../src/email-templates";
import { management } from "./management";

// Every auth email carries only a code (all six kinds, authEmailSettings), so nothing redirects back to the app, and
// the allow list is empty, with Apple on or off: Apple on Android returns through 4Core's apple-return function, not
// through Supabase Auth (packages/core/src/apple-web.ts). The site URL is the website.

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
    uri_allow_list: AUTH_REDIRECT_URLS.join(","),
    // Every auth email sends a 6-digit code that lasts an hour, in branded emails, with nothing to click.
    mailer_otp_length: EMAIL_CODE_LENGTH,
    mailer_otp_exp: 3600,
    ...authEmailSettings(),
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
  templates_have_code_and_no_link: Object.keys(authEmailSettings()).filter((k) => k.endsWith("_content")).every((k) => String(after[k]).includes("{{ .Token }}") && !/href=|ConfirmationURL|TokenHash|RedirectTo|SiteURL/.test(String(after[k]))),
});
