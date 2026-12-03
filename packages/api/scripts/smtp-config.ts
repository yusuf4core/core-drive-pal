// NOT USED. Auth SMTP is set in the Supabase dashboard (Authentication, then SMTP Settings), with sender
// 4Core <hello@app.4corefuel.com>. Running this script would overwrite those settings. Kept for reference only.
//
// Sends Supabase Auth emails (confirmations, password resets, magic links) through Resend instead of the built-in
// test mailer, which only delivers to team members and is heavily rate limited.
//
// Run only once the sending domain app.4corefuel.com shows as Verified in Resend. Until then Resend refuses mail
// from hello@app.4corefuel.com and every sign-up confirmation would fail.
//
// Usage: bun packages/api/scripts/smtp-config.ts --domain-verified
// Env: SUPABASE_PROJECT_REF, SUPABASE_ACCESS_TOKEN, RESEND_API_KEY (a Resend API key with sending access).
import { management } from "./management";

export const SMTP = {
  host: "smtp.resend.com",
  port: 465,
  user: "resend",
  senderName: "4Core",
  senderEmail: "hello@app.4corefuel.com",
} as const;

if (!process.argv.includes("--domain-verified")) {
  console.error("Not changed. Verify app.4corefuel.com in Resend first, then run again with --domain-verified.");
  process.exit(1);
}
const apiKey = process.env["RESEND_API_KEY"];
if (!apiKey || !apiKey.startsWith("re_")) {
  console.error("RESEND_API_KEY is not set, or is not a Resend key (they start with re_). Nothing was changed.");
  process.exit(1);
}

await management("/config/auth", {
  method: "PATCH",
  body: JSON.stringify({
    smtp_host: SMTP.host,
    smtp_port: String(SMTP.port),
    smtp_user: SMTP.user,
    smtp_pass: apiKey,
    smtp_admin_email: SMTP.senderEmail,
    smtp_sender_name: SMTP.senderName,
  }),
});

const after = await management<Record<string, unknown>>("/config/auth");
console.log({
  smtp_host: after["smtp_host"],
  smtp_port: after["smtp_port"],
  smtp_user: after["smtp_user"],
  smtp_admin_email: after["smtp_admin_email"],
  smtp_sender_name: after["smtp_sender_name"],
  smtp_pass_set: Boolean(after["smtp_pass"]),
  rate_limit_email_sent: after["rate_limit_email_sent"],
});
console.log("Auth emails now go through Resend. Send a test sign-up to check delivery.");
