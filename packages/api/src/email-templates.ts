// Branded Supabase Auth emails. The 6-digit code is the main way to confirm, so it works whichever
// device the email is opened on. The button is a second option: it opens /auth/confirm on
// app.4corefuel.com, which hands over to the app (a universal link once it is installed).
//
// {{ .Token }}, {{ .TokenHash }} and {{ .Email }} are Supabase template variables, filled in when
// the email is sent. Applied by packages/api/scripts/auth-config.ts.

export const APP_ORIGIN = "https://app.4corefuel.com";
export const CONFIRM_PATH = "/auth/confirm";
const LOGO_URL = `${APP_ORIGIN}/icon-192.png`;

const BRAND = "#5802ae";
const INK = "#0a0a0a";
const MUTED = "#5c5c5c";
const PAPER = "#f5f5f5";
const FONT = "Saira, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const BODY_FONT = "Geist, 'Helvetica Neue', Helvetica, Arial, sans-serif";

export type AuthEmailKind = "signup" | "recovery";

type Copy = { subject: string; preheader: string; heading: string; intro: string; button: string; ignore: string };

const COPY: Record<AuthEmailKind, Copy> = {
  signup: {
    subject: "Your 4Core code: {{ .Token }}",
    preheader: "Enter this code in 4Core to confirm your email.",
    heading: "Confirm your email",
    intro: "Enter this code in 4Core to finish setting up your account.",
    button: "Confirm on this phone",
    ignore: "Didn’t sign up for 4Core? You can ignore this email.",
  },
  recovery: {
    subject: "Your 4Core reset code: {{ .Token }}",
    preheader: "Enter this code in 4Core to choose a new password.",
    heading: "Reset your password",
    intro: "Enter this code in 4Core to choose a new password.",
    button: "Reset on this phone",
    ignore: "Didn’t ask to reset your password? You can ignore this email. Your password stays the same.",
  },
};

export function authEmailSubject(kind: AuthEmailKind): string {
  return COPY[kind].subject;
}

/** The link in the email. Points at the web page, never the fourcore:// scheme. */
export function confirmLink(kind: AuthEmailKind): string {
  return `${APP_ORIGIN}${CONFIRM_PATH}?token_hash={{ .TokenHash }}&type=${kind}`;
}

export function authEmailHtml(kind: AuthEmailKind): string {
  const copy = COPY[kind];
  return `<!doctype html>
<html lang="en-GB">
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
      <tr><td style="padding:8px 32px 28px;font-family:${BODY_FONT};font-size:14px;line-height:20px;color:${MUTED};text-align:center;">The code works for one hour.</td></tr>
      <tr><td style="padding:0 32px 8px;font-family:${BODY_FONT};font-size:14px;line-height:20px;color:${MUTED};">Reading this on your phone with 4Core installed?</td></tr>
      <tr><td style="padding:0 32px 32px;">
        <a href="${confirmLink(kind)}" style="display:inline-block;padding:12px 20px;border:2px solid ${BRAND};border-radius:999px;font-family:${BODY_FONT};font-size:15px;font-weight:600;color:${BRAND};text-decoration:none;">${copy.button}</a>
      </td></tr>
      <tr><td style="padding:20px 32px 28px;border-top:1px solid #ececec;font-family:${BODY_FONT};font-size:13px;line-height:19px;color:${MUTED};">${copy.ignore}<br>Sent to {{ .Email }}.</td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
`;
}
