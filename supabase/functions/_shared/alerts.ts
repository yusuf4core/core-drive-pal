// Tells the 4Core team at once when something urgent is held: suspected sexual content involving a child, or someone
// who may hurt themself or be struggling with eating. The email never carries the content itself, only that it is waiting in the moderation queue.
//
// Secrets: RESEND_API_KEY, and MODERATION_ALERT_EMAIL for where it goes. MODERATION_ALERT_FROM is the sender; until
// app.4corefuel.com is verified in Resend, its default only delivers to the Resend account's own address.
// With no key or address, the item is still held and marked urgent at the top of the queue.

export type Alert = { kind: "minors" | "self-harm" | "eating" | "test"; itemId: string; what: string };

/** Which alert secrets this function can see. Only whether each is set, never its value. */
export const alertSetup = () => ({ resendKey: Boolean(Deno.env.get("RESEND_API_KEY")), alertEmail: Boolean(Deno.env.get("MODERATION_ALERT_EMAIL")) });

export async function alertTeam(alert: Alert): Promise<boolean> {
  const key = Deno.env.get("RESEND_API_KEY");
  const to = Deno.env.get("MODERATION_ALERT_EMAIL");
  if (!key || !to) {
    console.error(`Urgent moderation item ${alert.itemId} (${alert.kind}): no alert email set up.`);
    return false;
  }
  const from = Deno.env.get("MODERATION_ALERT_FROM") ?? "4Core moderation <onboarding@resend.dev>";
  const subject = alert.kind === "test" ? "Squad: test alert" : alert.kind === "minors" ? "Urgent: content held for possible child safety concern" : "Squad: a member may need support";
  const text = [
    alert.kind === "test"
      ? `A test alert, sent by ${alert.what} from Settings. Nothing is waiting in the queue.`
      : alert.kind === "minors"
      ? `A ${alert.what} was held because it may involve sexual content and a child. It was not shown to anyone and was not sent to any other service.`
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
