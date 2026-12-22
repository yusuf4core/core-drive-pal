// What a RevenueCat webhook event means for a member's plus_entitlements row. Pure, so the revenuecat edge function's
// rules are tested in Bun. Explicit .ts imports so Deno can bundle it.
//
// RevenueCat sends one POST per event, with the Authorization header the owner chose in its dashboard. Events can
// arrive twice and out of order: each carries event_timestamp_ms, and the database keeps only the newest
// (apply_plus_event). The app sets RevenueCat's app user id to the Supabase user id, so that is how a member is found.
import { PLUS_ENTITLEMENT_ID, PLUS_PRODUCT_IDS } from "./plus.ts";

/** The parts of a RevenueCat event this uses (https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields). */
export type RevenueCatEvent = {
  id?: string;
  type?: string;
  app_user_id?: string | null;
  original_app_user_id?: string | null;
  aliases?: string[] | null;
  product_id?: string | null;
  entitlement_ids?: string[] | null;
  expiration_at_ms?: number | null;
  event_timestamp_ms?: number | null;
  store?: string | null;
  cancel_reason?: string | null;
  transferred_from?: string[] | null;
  transferred_to?: string[] | null;
  price_in_purchased_currency?: number | null;
  currency?: string | null;
};

export type StoreCode = "play_store" | "app_store" | "promotional" | "other";

/** One row write: the member, and the row as it should read after this event. */
export type PlusRowWrite = { userId: string; active: boolean; product: string | null; periodEnd: string | null; store: StoreCode | null; eventAt: string };

/** What the webhook does with an event. */
export type EventPlan =
  | { kind: "write"; rows: PlusRowWrite[] }
  /** A transfer: the old owners lose Plus, the new ones take over the row the old owner had (or ask RevenueCat). */
  | { kind: "transfer"; from: string[]; to: string[]; eventAt: string }
  | { kind: "ignore"; reason: "test" | "not-plus" | "no-member" | "unhandled" | "bad-event" };

export type WebhookAuth = "ok" | "not-configured" | "denied";

/** Compares two strings in time that does not depend on where they differ. */
function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/**
 * Checks the Authorization header against the function secret REVENUECAT_WEBHOOK_AUTH. Without the secret the webhook
 * is not configured and writes nothing. The header may carry the value as it is, or after "Bearer ".
 */
export function webhookAuth(header: string | null | undefined, secret: string | null | undefined): WebhookAuth {
  const s = (secret ?? "").trim();
  if (!s) return "not-configured";
  const h = (header ?? "").trim();
  if (!h) return "denied";
  const bare = h.replace(/^Bearer\s+/i, "");
  return sameText(h, s) || sameText(bare, s) ? "ok" : "denied";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isMemberId = (id: unknown): id is string => typeof id === "string" && UUID.test(id);

/** Every Supabase user id the event names, first the app user id. Anonymous RevenueCat ids are left out. */
export function memberIds(e: RevenueCatEvent): string[] {
  const all = [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])].filter(isMemberId).map((id) => id.toLowerCase());
  return [...new Set(all)];
}

export function storeCode(store: string | null | undefined): StoreCode | null {
  if (!store) return null;
  const s = store.toUpperCase();
  if (s === "PLAY_STORE") return "play_store";
  if (s === "APP_STORE" || s === "MAC_APP_STORE") return "app_store";
  if (s === "PROMOTIONAL") return "promotional";
  return "other";
}

/** Whether an event is about Plus: its entitlement, or one of its products. */
export function isPlusEvent(e: RevenueCatEvent): boolean {
  if (e.entitlement_ids?.includes(PLUS_ENTITLEMENT_ID)) return true;
  return Boolean(e.product_id && PLUS_PRODUCT_IDS.includes(e.product_id));
}

/** Events after which the member has Plus until the expiry the event gives. */
const GRANTS = new Set(["INITIAL_PURCHASE", "RENEWAL", "UNCANCELLATION", "PRODUCT_CHANGE", "SUBSCRIPTION_EXTENDED", "TEMPORARY_ENTITLEMENT_GRANT", "REFUND_REVERSED", "NON_RENEWING_PURCHASE"]);
/** Events after which the member keeps Plus only until the expiry: cancelled (not refunded), a billing issue in its grace period, paused. */
const UNTIL_EXPIRY = new Set(["CANCELLATION", "BILLING_ISSUE", "SUBSCRIPTION_PAUSED"]);

/** What to write for one event. `now` is only a fallback for an event with no time of its own. */
export function planForEvent(e: RevenueCatEvent | null | undefined, now: number): EventPlan {
  if (!e || typeof e !== "object" || typeof e.type !== "string") return { kind: "ignore", reason: "bad-event" };
  if (e.type === "TEST") return { kind: "ignore", reason: "test" };
  const at = typeof e.event_timestamp_ms === "number" && e.event_timestamp_ms > 0 ? e.event_timestamp_ms : now;
  const eventAt = new Date(at).toISOString();
  if (e.type === "TRANSFER") {
    const from = (e.transferred_from ?? []).filter(isMemberId).map((x) => x.toLowerCase());
    const to = (e.transferred_to ?? []).filter(isMemberId).map((x) => x.toLowerCase());
    if (!from.length && !to.length) return { kind: "ignore", reason: "no-member" };
    return { kind: "transfer", from, to, eventAt };
  }
  if (!isPlusEvent(e)) return { kind: "ignore", reason: "not-plus" };
  const ids = memberIds(e);
  if (!ids.length) return { kind: "ignore", reason: "no-member" };
  const expires = typeof e.expiration_at_ms === "number" && e.expiration_at_ms > 0 ? e.expiration_at_ms : null;
  const periodEnd = expires ? new Date(expires).toISOString() : null;
  let active: boolean;
  if (GRANTS.has(e.type)) active = expires === null || expires > at;
  // A refund (RevenueCat sends it as a cancellation by customer support) ends Plus at once.
  else if (e.type === "CANCELLATION" && e.cancel_reason === "CUSTOMER_SUPPORT") active = false;
  else if (UNTIL_EXPIRY.has(e.type)) active = expires !== null && expires > at;
  else if (e.type === "EXPIRATION") active = false;
  else return { kind: "ignore", reason: "unhandled" };
  const row = { active, product: e.product_id ?? null, periodEnd, store: storeCode(e.store), eventAt };
  // The app user id is the member; the other ids are only a way to find them if it is anonymous.
  return { kind: "write", rows: [{ userId: ids[0]!, ...row }] };
}

/**
 * The plus entitlement in RevenueCat's REST answer (GET /v1/subscribers/{id}), when the webhook can check with the
 * secret key. Null if the member has none.
 */
export function entitlementFromSubscriber(body: unknown, now: number): { active: boolean; product: string | null; periodEnd: string | null } | null {
  const ent = (body as { subscriber?: { entitlements?: Record<string, { expires_date?: string | null; product_identifier?: string | null }> } } | null)?.subscriber?.entitlements?.[PLUS_ENTITLEMENT_ID];
  if (!ent) return null;
  const end = ent.expires_date ?? null;
  return { active: end === null || Date.parse(end) > now, product: ent.product_identifier ?? null, periodEnd: end };
}

/** One applied event as plus_events keeps it, for a dispute: what happened, to what, for how much, and when. */
export type PlusEventRecord = {
  event_id: string;
  user_id: string;
  type: string;
  product: string | null;
  store: StoreCode | null;
  price: number | null;
  currency: string | null;
  period_end: string | null;
  event_at: string;
};

/**
 * The record of an event for one member. RevenueCat's own event id when it sends one (it always does), else one made
 * from the type, the member and the time, so a repeat of the same event is still one row. No receipts, no payment
 * details: only the price and currency the store charged.
 */
export function eventRecord(e: RevenueCatEvent, userId: string, now: number): PlusEventRecord {
  const at = typeof e.event_timestamp_ms === "number" && e.event_timestamp_ms > 0 ? e.event_timestamp_ms : now;
  const expires = typeof e.expiration_at_ms === "number" && e.expiration_at_ms > 0 ? e.expiration_at_ms : null;
  const price = typeof e.price_in_purchased_currency === "number" && Number.isFinite(e.price_in_purchased_currency) ? e.price_in_purchased_currency : null;
  const currency = typeof e.currency === "string" && /^[A-Z]{3}$/.test(e.currency) ? e.currency : null;
  const id = typeof e.id === "string" && e.id.trim() ? e.id.trim().slice(0, 200) : `${e.type ?? "event"}:${userId}:${at}`;
  return {
    event_id: id,
    user_id: userId,
    type: String(e.type ?? "UNKNOWN").slice(0, 60),
    product: e.product_id ? String(e.product_id).slice(0, 100) : null,
    store: storeCode(e.store),
    price,
    currency,
    period_end: expires ? new Date(expires).toISOString() : null,
    event_at: new Date(at).toISOString(),
  };
}
