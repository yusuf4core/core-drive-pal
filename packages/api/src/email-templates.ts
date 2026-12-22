// Branded Supabase Auth emails. They show the 6-digit code and nothing to click, so they work
// whichever device the email is opened on.
//
// {{ .Token }} and {{ .Email }} are Supabase template variables, filled in when the email is sent.
// Applied by packages/api/scripts/auth-config.ts.

import { FALLBACK_LANGUAGE, isRtl, translate, type LanguageCode } from "@4core/core/i18n";

export const APP_ORIGIN = "https://app.4corefuel.com";
const LOGO_URL = `${APP_ORIGIN}/icon-192.png`;

const BRAND = "#5802ae";
const INK = "#0a0a0a";
const MUTED = "#5c5c5c";
const PAPER = "#f5f5f5";
const FONT = "Saira, Helvetica Neue, Helvetica, Arial, sans-serif";
const BODY_FONT = "Geist, Helvetica Neue, Helvetica, Arial, sans-serif";

/**
 * Every email Supabase Auth can send with a link in its default template. All of them are templated here, code only,
 * so no auth email carries a link or a redirect, whatever is on the redirect allow list (which stays empty). The app
 * uses signup, recovery, email_change and reauthentication; magic_link and invite are not used, and are templated so
 * a request made outside the app still cannot send a link.
 */
export const AUTH_EMAIL_KINDS = ["signup", "recovery", "magic_link", "email_change", "invite", "reauthentication"] as const;
export type AuthEmailKind = (typeof AUTH_EMAIL_KINDS)[number];

/** The Management API's name for each kind's subject and template (mailer_subjects_<name>, mailer_templates_<name>_content). */
const SETTING_NAME: Record<AuthEmailKind, string> = {
  signup: "confirmation",
  recovery: "recovery",
  magic_link: "magic_link",
  email_change: "email_change",
  invite: "invite",
  reauthentication: "reauthentication",
};

// The words are in packages/core/languages/<language>/emails.json. Supabase Auth sends one template for everyone, so
// auth:config applies English (UK); a second language needs its own sender first (docs/languages.md).
// Supabase's own variables go in as values, so the language files use plain {{token}}, {{email}} and {{newEmail}}.
const SUPABASE = { token: "{{ .Token }}", email: "{{ .Email }}", newEmail: "{{ .NewEmail }}" };

/** The only Supabase template variables an auth email may hold. Anything that makes a link is left out on purpose. */
export const ALLOWED_TEMPLATE_VARIABLES = ["{{ .Token }}", "{{ .Email }}", "{{ .NewEmail }}"] as const;

/** Every subject and template auth:config sends, by Management API setting name. */
export function authEmailSettings(lang: LanguageCode = FALLBACK_LANGUAGE): Record<string, string> {
  const out: Record<string, string> = {};
  for (const kind of AUTH_EMAIL_KINDS) {
    out[`mailer_subjects_${SETTING_NAME[kind]}`] = authEmailSubject(kind, lang);
    out[`mailer_templates_${SETTING_NAME[kind]}_content`] = authEmailHtml(kind, lang);
  }
  return out;
}

export function authEmailSubject(kind: AuthEmailKind, lang: LanguageCode = FALLBACK_LANGUAGE): string {
  return translate(lang, `emails:auth.${kind}.subject`, SUPABASE);
}

export function authEmailHtml(kind: AuthEmailKind, lang: LanguageCode = FALLBACK_LANGUAGE): string {
  const say = (key: string) => translate(lang, `emails:auth.${kind}.${key}`, SUPABASE);
  const copy = { preheader: say("preheader"), heading: say("heading"), intro: say("intro"), ignore: say("ignore") };
  const dir = isRtl(lang) ? "rtl" : "ltr";
  // {{ .Email }} is the account's current address. An email change also goes to the new address, where “Sent to” the
  // old one would be wrong, so that email names both addresses in its intro instead.
  const sentTo = kind === "email_change" ? "" : `<br>${translate(lang, "emails:auth.sentTo", SUPABASE)}`;
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${copy.heading}</title>
</head>
<body style="margin:0;padding:0;background:${PAPER};">
<div style="display:none;max-height:0;overflow:hidden;">${copy.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:24px;overflow:hidden;">
      <tr><td style="background:${INK};padding:24px 32px;">
        <img src="${LOGO_URL}" width="40" height="40" alt="4Core" style="display:block;border:0;border-radius:10px;">
      </td></tr>
      <tr><td style="padding:32px 32px 8px;font-family:${FONT};font-size:28px;line-height:32px;font-weight:700;color:${INK};">${copy.heading}</td></tr>
      <tr><td style="padding:0 32px 24px;font-family:${BODY_FONT};font-size:16px;line-height:24px;color:${MUTED};">${copy.intro}</td></tr>
      <tr><td style="padding:0 32px 8px;">
        <div style="background:#f3ecfb;border-radius:16px;padding:20px 12px;text-align:center;font-family:${FONT};font-size:40px;line-height:44px;font-weight:700;letter-spacing:10px;color:${BRAND};">{{ .Token }}</div>
      </td></tr>
      <tr><td style="padding:8px 32px 28px;font-family:${BODY_FONT};font-size:14px;line-height:20px;color:${MUTED};text-align:center;">${translate(lang, "emails:auth.codeWorks")}</td></tr>
      <tr><td style="padding:20px 32px 28px;border-top:1px solid #ececec;font-family:${BODY_FONT};font-size:13px;line-height:19px;color:${MUTED};">${copy.ignore}${sentTo}</td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
`;
}
