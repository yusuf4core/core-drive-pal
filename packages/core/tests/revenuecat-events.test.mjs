import { describe, expect, it } from "bun:test";
import { entitlementFromSubscriber, eventRecord, isPlusEvent, memberIds, planForEvent, storeCode, webhookAuth } from "../src/revenuecat-events.ts";

const MEMBER = "6f1c2a10-1b2c-4d3e-8f90-0a1b2c3d4e5f";
const OTHER = "0d9e8f70-6a5b-4c3d-9e2f-1a2b3c4d5e6f";
const T = Date.parse("2027-01-10T12:00:00Z");
const MONTH = 30 * 86_400_000;
const ev = (over = {}) => ({ id: "e1", type: "INITIAL_PURCHASE", app_user_id: MEMBER, product_id: "plus:monthly", entitlement_ids: ["4core_plus"], event_timestamp_ms: T, expiration_at_ms: T + MONTH, store: "PLAY_STORE", ...over });
const row = (plan) => (plan.kind === "write" ? plan.rows[0] : null);

describe("RevenueCat webhook: the Authorization header", () => {
  it("answers not configured without the secret, so nothing is written", () => {
    expect(webhookAuth("anything", undefined)).toBe("not-configured");
    expect(webhookAuth("anything", "  ")).toBe("not-configured");
  });
  it("accepts the exact value, with or without Bearer, and nothing else", () => {
    expect(webhookAuth("s3cret-value", "s3cret-value")).toBe("ok");
    expect(webhookAuth("Bearer s3cret-value", "s3cret-value")).toBe("ok");
    expect(webhookAuth("s3cret-valuX", "s3cret-value")).toBe("denied");
    expect(webhookAuth("s3cret", "s3cret-value")).toBe("denied");
    expect(webhookAuth(null, "s3cret-value")).toBe("denied");
  });
});

describe("RevenueCat webhook: finding the member", () => {
  it("uses the app user id, which the app sets to the Supabase user id", () => {
    expect(memberIds(ev())).toEqual([MEMBER]);
  });
  it("skips anonymous RevenueCat ids, and falls back to an alias", () => {
    expect(memberIds(ev({ app_user_id: "$RCAnonymousID:abc", aliases: ["$RCAnonymousID:abc", OTHER] }))).toEqual([OTHER]);
    expect(planForEvent(ev({ app_user_id: "$RCAnonymousID:abc" }), T)).toEqual({ kind: "ignore", reason: "no-member" });
  });
});

describe("RevenueCat webhook: what each event writes", () => {
  it("purchase and renewal: Plus until the new expiry", () => {
    for (const type of ["INITIAL_PURCHASE", "RENEWAL", "UNCANCELLATION", "PRODUCT_CHANGE"]) {
      expect(row(planForEvent(ev({ type }), T))).toEqual({ userId: MEMBER, active: true, product: "plus:monthly", periodEnd: new Date(T + MONTH).toISOString(), store: "play_store", eventAt: new Date(T).toISOString() });
    }
  });
  it("cancellation: keeps Plus until the end of the paid-for time", () => {
    expect(row(planForEvent(ev({ type: "CANCELLATION", cancel_reason: "UNSUBSCRIBE" }), T))?.active).toBe(true);
  });
  it("refund: ends Plus at once", () => {
    expect(row(planForEvent(ev({ type: "CANCELLATION", cancel_reason: "CUSTOMER_SUPPORT" }), T))?.active).toBe(false);
  });
  it("billing issue: keeps Plus through the store's grace period, not after", () => {
    expect(row(planForEvent(ev({ type: "BILLING_ISSUE" }), T))?.active).toBe(true);
    expect(row(planForEvent(ev({ type: "BILLING_ISSUE", expiration_at_ms: T - 1 }), T))?.active).toBe(false);
  });
  it("expiry: ends Plus", () => {
    expect(row(planForEvent(ev({ type: "EXPIRATION", expiration_at_ms: T }), T))?.active).toBe(false);
  });
  it("a grant that is already over does not give Plus", () => {
    expect(row(planForEvent(ev({ expiration_at_ms: T - 1000 }), T))?.active).toBe(false);
  });
  it("transfer: names the old and new owners", () => {
    expect(planForEvent(ev({ type: "TRANSFER", transferred_from: [OTHER, "$RCAnonymousID:x"], transferred_to: [MEMBER] }), T)).toEqual({ kind: "transfer", from: [OTHER], to: [MEMBER], eventAt: new Date(T).toISOString() });
  });
  it("ignores test events, other products, unknown types and junk", () => {
    expect(planForEvent(ev({ type: "TEST" }), T)).toEqual({ kind: "ignore", reason: "test" });
    expect(planForEvent(ev({ product_id: "cosmetic_neon", entitlement_ids: ["cosmetic_neon"] }), T)).toEqual({ kind: "ignore", reason: "not-plus" });
    expect(planForEvent(ev({ type: "INVOICE_ISSUANCE" }), T)).toEqual({ kind: "ignore", reason: "unhandled" });
    expect(planForEvent(null, T)).toEqual({ kind: "ignore", reason: "bad-event" });
    expect(planForEvent({}, T)).toEqual({ kind: "ignore", reason: "bad-event" });
  });
  it("knows Plus by its entitlement or its products", () => {
    expect(isPlusEvent({ entitlement_ids: ["4core_plus"] })).toBe(true);
    expect(isPlusEvent({ entitlement_ids: null, product_id: "plus_annual" })).toBe(true);
    expect(isPlusEvent({ entitlement_ids: ["plus"], product_id: "other" })).toBe(false);
  });
  it("uses the event's own time, so the database can keep only the newest", () => {
    expect(row(planForEvent(ev({ event_timestamp_ms: T - 5000 }), T))?.eventAt).toBe(new Date(T - 5000).toISOString());
    expect(row(planForEvent(ev({ event_timestamp_ms: null }), T))?.eventAt).toBe(new Date(T).toISOString());
  });
  it("store codes", () => {
    expect(storeCode("APP_STORE")).toBe("app_store");
    expect(storeCode("PROMOTIONAL")).toBe("promotional");
    expect(storeCode("STRIPE")).toBe("other");
    expect(storeCode(null)).toBeNull();
  });
});

describe("RevenueCat REST answer", () => {
  it("reads the plus entitlement, active until it expires", () => {
    const body = { subscriber: { entitlements: { "4core_plus": { expires_date: new Date(T + MONTH).toISOString(), product_identifier: "plus_annual" } } } };
    expect(entitlementFromSubscriber(body, T)).toEqual({ active: true, product: "plus_annual", periodEnd: new Date(T + MONTH).toISOString() });
    expect(entitlementFromSubscriber(body, T + MONTH + 1)?.active).toBe(false);
    expect(entitlementFromSubscriber({ subscriber: { entitlements: {} } }, T)).toBeNull();
    expect(entitlementFromSubscriber(null, T)).toBeNull();
  });
});

describe("RevenueCat: the record kept of each applied event", () => {
  it("keeps what happened, to what, for how much and when, and nothing else", () => {
    const r = eventRecord(ev({ price_in_purchased_currency: 4.99, currency: "GBP", original_transaction_id: "t-1", subscriber_attributes: { $email: { value: "x" } } }), MEMBER, 0);
    expect(r).toEqual({
      event_id: "e1", user_id: MEMBER, type: "INITIAL_PURCHASE", product: "plus:monthly", store: "play_store", price: 4.99, currency: "GBP",
      period_end: new Date(T + MONTH).toISOString(), event_at: new Date(T).toISOString(),
    });
  });
  it("makes a stable id when RevenueCat sends none, so a repeat is still one row", () => {
    const a = eventRecord(ev({ id: undefined }), MEMBER, 0);
    const b = eventRecord(ev({ id: "  " }), MEMBER, 99);
    expect(a.event_id).toBe(`INITIAL_PURCHASE:${MEMBER}:${T}`);
    expect(b.event_id).toBe(a.event_id);
  });
  it("drops a price or currency it cannot trust", () => {
    const r = eventRecord(ev({ price_in_purchased_currency: Number.NaN, currency: "pounds" }), MEMBER, 0);
    expect([r.price, r.currency]).toEqual([null, null]);
  });
});
