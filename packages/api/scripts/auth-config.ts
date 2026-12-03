// Applies the auth settings this repo relies on to the linked project, and nothing else.
// supabase config push would also send local-only values (such as the localhost site_url), so it is not used for auth.
//
// Usage: bun packages/api/scripts/auth-config.ts
import { management } from "./management";

export const APP_REDIRECT_URLS = ["fourcore://auth/callback"];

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
  }),
});

const after = await management<Record<string, unknown>>("/config/auth");
console.log({
  external_email_enabled: after["external_email_enabled"],
  mailer_autoconfirm: after["mailer_autoconfirm"],
  uri_allow_list: after["uri_allow_list"],
  external_apple_enabled: after["external_apple_enabled"],
  external_google_enabled: after["external_google_enabled"],
});
