// Tells the 4Core team at once when something urgent is held: suspected sexual content involving a child, or someone
// who may hurt themself or be struggling with eating. The email never carries the content itself, only that it is waiting in the moderation queue.
//
// Secrets: RESEND_API_KEY, and MODERATION_ALERT_EMAIL for where it goes. MODERATION_ALERT_FROM is the sender; until
// app.4corefuel.com is verified in Resend, its default only delivers to the Resend account's own address.
// With no key or address, the item is still held and marked urgent at the top of the queue.
// Real emails go out only from the live back end, and never for test data (accounts that tests and simulator runs
// make, marked in app_metadata): those alerts are logged instead (alertDelivery in packages/core).

import { alertDelivery, minorsAlertLine, type UrgentFoundBy } from "../../../packages/core/src/moderation.ts";

// Also: an account deletion that stopped part way (kind "deletion"), so none is left half done without anyone knowing.
// A minors alert must say which check found it (foundBy), so the email says truly where the item went. There is no
// default: a missing or unknown source gets the neutral line, which claims nothing about where the item went.
export type Alert =
  | { kind: "minors"; itemId: string; what: string; foundBy: UrgentFoundBy }
  | { kind: "self-harm" | "eating" | "test" | "deletion"; itemId: string; what: string };

/** Which alert secrets this function can see. Only whether each is set, never its value. */
export const alertSetup = () => ({ resendKey: Boolean(Deno.env.get("RESEND_API_KEY")), alertEmail: Boolean(Deno.env.get("MODERATION_ALERT_EMAIL")) });

/** Emails the team, or logs the alert for test data and local runs. True only when an email was sent. */
export async function alertTeam(alert: Alert, opts: { testData: boolean }): Promise<boolean> {
  if (alertDelivery({ backEndUrl: Deno.env.get("SUPABASE_URL"), testData: opts.testData }) === "log") {
    console.log(`Team alert not emailed (${opts.testData ? "test data" : "not the live back end"}): ${alert.kind} ${alert.what}, item ${alert.itemId}.`);
    return false;
  }
  const key = Deno.env.get("RESEND_API_KEY");
  const to = Deno.env.get("MODERATION_ALERT_EMAIL");
  if (!key || !to) {
    console.error(`Team alert for ${alert.itemId} (${alert.kind}): no alert email set up.`);
    return false;
  }
  const from = Deno.env.get("MODERATION_ALERT_FROM") ?? "4Core moderation <onboarding@resend.dev>";
  const subject = alert.kind === "deletion" ? "Account deletion not finished" : alert.kind === "test" ? "Squad: test alert" : alert.kind === "minors" ? "Urgent: content held for possible child safety concern" : "Squad: a member may need support";
  const text = alert.kind === "deletion" ? alert.what : [
    alert.kind === "test"
      ? `A test alert, sent by ${alert.what} from Settings. Nothing is waiting in the queue.`
      : alert.kind === "minors"
      ? minorsAlertLine(alert.what, alert.foundBy)
      : alert.kind === "eating"
        ? `A ${alert.what} suggested someone may be struggling with eating. They were shown Beat and Samaritans.`
        : `A ${alert.what} suggested someone may hurt themself. They were shown UK helplines.`,
    "",
    alert.kind === "test" ? "Real alerts arrive here the same way." : `Open the moderation queue in the app to review item ${alert.itemId}.`,
    alert.kind === "minors" ? "Do not download or forward it. In the UK, report suspected child sexual abuse material to the IWF (report.iwf.org.uk) or CEOP." : "",
  ].join("\n");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("Alert email failed", res.status, await res.text());
    return res.ok;
  } catch (error) {
    console.error("Alert email failed", error);
    return false;
  }
}
