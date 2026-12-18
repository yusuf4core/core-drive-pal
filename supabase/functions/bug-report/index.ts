// POST with the user's access token: { id }. Emails the support team a summary of the member's own report, once.
// The report and its screenshot are saved by the app first (bug_reports and the private bug-screenshots bucket, where
// the database rate limits them). The email holds a link to the screenshot that works for 7 days.
//
// Secrets: RESEND_API_KEY, SUPPORT_EMAIL for where it goes, SUPPORT_FROM for the sender (until app.4corefuel.com is
// verified in Resend, the default only delivers to the Resend account's own address). Test accounts are logged instead.
import { reportEmail, type ReportKind } from "../../../packages/core/src/bug-report.ts";
import { alertDelivery, isTestData } from "../../../packages/core/src/moderation.ts";
import { adminClient, caller, corsHeaders, json } from "../_shared/http.ts";
import { t, speaks } from "../_shared/i18n.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(speaks(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const me = await caller(req);
  if (!me) return json({ error: t("errors:server.signInReport") }, 401);
  const body = await req.json().catch(() => ({}));
  const id = (body as { id?: unknown }).id;
  if (typeof id !== "string" || !UUID.test(id)) return json({ error: t("errors:server.whichReport") }, 400);

  const admin = adminClient();
  const { data: r, error } = await admin.from("bug_reports").select("*").eq("id", id).eq("user_id", me.id).maybeSingle();
  if (error) return json({ error: t("errors:server.reportUnreadable") }, 500);
  if (!r) return json({ error: t("errors:server.noSuchReport") }, 404);
  if (r.emailed_at) return json({ ok: true, emailed: true });

  let screenshotUrl: string | null = null;
  if (r.screenshot_path && r.screenshot_path.startsWith(`${me.id}/`)) {
    const signed = await admin.storage.from("bug-screenshots").createSignedUrl(r.screenshot_path, 7 * 86_400);
    screenshotUrl = signed.data?.signedUrl ?? null;
  }
  const email = reportEmail({
    id: r.id, kind: r.kind as ReportKind, body: r.body, memberId: me.id, createdAt: r.created_at, screenshotUrl,
    appVersion: r.app_version, build: r.build, device: r.device, os: r.os, screen: r.screen,
  });

  const { data: user } = await admin.auth.admin.getUserById(me.id);
  const testData = isTestData(user.user?.app_metadata);
  if (alertDelivery({ backEndUrl: Deno.env.get("SUPABASE_URL"), testData }) === "log") {
    console.log(`Report ${r.id} not emailed (${testData ? "test data" : "not the live back end"}): ${email.subject}`);
    await admin.from("bug_reports").update({ emailed_at: new Date().toISOString() }).eq("id", r.id);
    return json({ ok: true, emailed: false });
  }
  const key = Deno.env.get("RESEND_API_KEY");
  const to = Deno.env.get("SUPPORT_EMAIL");
  // Saved either way: the team can read it in the table. Only the email waits for set-up.
  if (!key || !to) {
    console.error(`Report ${r.id}: no support email set up.`);
    return json({ ok: true, emailed: false });
  }
  const from = Deno.env.get("SUPPORT_FROM") ?? "4Core support <onboarding@resend.dev>";
  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject: email.subject, text: email.text }),
    signal: AbortSignal.timeout(8000),
  }).catch((e) => (console.error("Report email failed", e), null));
  if (!sent?.ok) {
    if (sent) console.error("Report email failed", sent.status, await sent.text());
    return json({ ok: true, emailed: false });
  }
  await admin.from("bug_reports").update({ emailed_at: new Date().toISOString() }).eq("id", r.id);
  return json({ ok: true, emailed: true });
}));
