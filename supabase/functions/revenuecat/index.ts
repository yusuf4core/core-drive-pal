// POST from RevenueCat's webhook: one event about a member's 4Core Plus. Not called by the app.
//
// - The Authorization header must match the function secret REVENUECAT_WEBHOOK_AUTH, a value the owner chooses and
//   enters both in RevenueCat (Integrations > Webhooks) and in Supabase. Without the secret this answers 503 “not
//   configured” and writes nothing.
// - The member is RevenueCat's app user id, which the app sets to the Supabase user id (src/lib/purchases.ts).
// - What each event means is planForEvent in packages/core/src/revenuecat-events.ts. apply_plus_event writes the row
//   only if the event is newer than what it holds, so repeats and out-of-order events change nothing.
// - With the RevenueCat secret API key (REVENUECAT_SECRET_KEY, the owner's to set), the row is then checked against
//   RevenueCat's own answer, which wins. In a transfer the old owners lose Plus; a new owner takes the old owner's row
//   only if it is active and in date, and otherwise keeps their own (transferRows in core). Test accounts get a fake
//   RevenueCat (api.ts).
// - Store test purchases (environment SANDBOX) are ignored unless the function setting REVENUECAT_SANDBOX is "allow"
//   (the owner's, for test purchases before launch, removed at launch; the local stack sets it).
// - Every event applied to a member is also kept in plus_events (eventRecord in core), so 4Core can show in a dispute
//   what happened and what the member paid. A repeat of the same event is one row.
// Answers 200 for anything handled or deliberately ignored (so RevenueCat stops retrying), 500 if the write failed
// (so it retries).
import { entitlementFromSubscriber, eventRecord, planForEvent, sandboxAllowed, transferRows, webhookAuth, type MovedRow, type PlusRowWrite, type RevenueCatEvent } from "../../../packages/core/src/revenuecat-events.ts";
import { isTestData } from "../../../packages/core/src/moderation.ts";
import { adminClient, json } from "../_shared/http.ts";
import { fetchSubscriber, restConfigured } from "./api.ts";

type Admin = ReturnType<typeof adminClient>;
type Outcome = "applied" | "older" | "unknown";

async function apply(admin: Admin, r: PlusRowWrite): Promise<Outcome> {
  const { data, error } = await admin.rpc("apply_plus_event", { p_user: r.userId, p_active: r.active, p_product: r.product, p_period_end: r.periodEnd, p_store: r.store, p_event_at: r.eventAt, p_will_renew: r.willRenew });
  if (error) throw new Error(error.message);
  return data as Outcome;
}

/** Keeps the event in plus_events for a member it reached. A repeat (same event id and member) changes nothing. */
async function keep(admin: Admin, e: RevenueCatEvent, userId: string): Promise<void> {
  const { error } = await admin.from("plus_events").upsert(eventRecord(e, userId, Date.now()), { onConflict: "event_id,user_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

/** The fake RevenueCat's answer for a test account (its app_metadata), or null for a real member. */
async function fakeFor(admin: Admin, userId: string): Promise<unknown | null> {
  const { data } = await admin.auth.admin.getUserById(userId);
  const meta = data.user?.app_metadata;
  return isTestData(meta) ? ((meta as Record<string, unknown>)["fake_revenuecat"] ?? "absent") : null;
}

/** After an event: RevenueCat's own answer wins, when there is one (the secret key, or the fake for test accounts). */
async function check(admin: Admin, userId: string, store: PlusRowWrite["store"], after: string): Promise<boolean> {
  const fake = await fakeFor(admin, userId);
  if (fake === null && !restConfigured()) return false;
  const answer = await fetchSubscriber(userId, { fake });
  if (answer === undefined) return false;
  const now = Date.now();
  const ent = entitlementFromSubscriber(answer, now);
  // Dated now, and always after the event it follows (an event's clock can run a little ahead of ours).
  const at = Math.max(now, Date.parse(after) + 1);
  await apply(admin, { userId, active: ent?.active ?? false, product: ent?.product ?? null, periodEnd: ent?.periodEnd ?? null, store, eventAt: new Date(at).toISOString(), willRenew: ent?.willRenew ?? false });
  return true;
}

/**
 * A transfer: the rows transferRows gives (the old owners lose Plus; a new owner takes the old row only if it is live),
 * then RevenueCat's answer for each new owner. Returns each written member with what happened.
 */
async function transfer(admin: Admin, from: string[], to: string[], eventAt: string): Promise<Array<{ userId: string; outcome: Outcome }>> {
  let moved: MovedRow = null;
  if (from.length) {
    const { data, error } = await admin.from("plus_entitlements").select("active, product, period_end, store, will_renew").in("user_id", from).order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    moved = data;
  }
  const out: Array<{ userId: string; outcome: Outcome }> = [];
  for (const row of transferRows(from, to, moved, eventAt, Date.now())) out.push({ userId: row.userId, outcome: await apply(admin, row) });
  for (const id of to) await check(admin, id, (moved?.store ?? null) as PlusRowWrite["store"], eventAt);
  return out;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "Use POST." }, 405);
  const auth = webhookAuth(req.headers.get("Authorization"), Deno.env.get("REVENUECAT_WEBHOOK_AUTH"));
  if (auth === "not-configured") return json({ ok: false, error: "not configured" }, 503);
  if (auth === "denied") return json({ ok: false, error: "not allowed" }, 401);
  const body = (await req.json().catch(() => null)) as { event?: unknown } | null;
  const plan = planForEvent((body?.event ?? null) as Parameters<typeof planForEvent>[0], Date.now(), { sandbox: sandboxAllowed(Deno.env.get("REVENUECAT_SANDBOX")) });
  if (plan.kind === "ignore") return json({ ok: true, ignored: plan.reason }, plan.reason === "bad-event" ? 400 : 200);
  try {
    const admin = adminClient();
    const event = body!.event as RevenueCatEvent;
    if (plan.kind === "transfer") {
      const written = await transfer(admin, plan.from, plan.to, plan.eventAt);
      for (const w of written) if (w.outcome !== "unknown") await keep(admin, event, w.userId);
      return json({ ok: true, outcomes: written.map((w) => w.outcome) });
    }
    const outcomes: Outcome[] = [];
    let checked = false;
    for (const row of plan.rows) {
      const outcome = await apply(admin, row);
      outcomes.push(outcome);
      if (outcome !== "unknown") await keep(admin, event, row.userId);
      if (outcome !== "unknown") checked = (await check(admin, row.userId, row.store, row.eventAt)) || checked;
    }
    return json({ ok: true, outcomes, checked });
  } catch (error) {
    console.error("revenuecat", error);
    return json({ ok: false, error: "Could not save." }, 500);
  }
});
