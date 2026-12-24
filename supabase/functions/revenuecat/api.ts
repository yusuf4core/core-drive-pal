// RevenueCat's REST API, to check a member's Plus straight from RevenueCat after an event (the safer source of truth,
// and the only way to know what a transfer moved). It needs the RevenueCat secret API key as the function secret
// REVENUECAT_SECRET_KEY, which only the owner puts in Supabase. Without it, the webhook works from the events alone.
//
// Test accounts (app_metadata test_data, set only by our scripts with the Supabase secret key) never reach RevenueCat:
// they get fakeRevenueCat below, which answers in RevenueCat's own format from app_metadata.fake_revenuecat (also
// only settable with the secret key). So test:functions runs the checking path with no key and no RevenueCat account.
import { PLUS_ENTITLEMENT_ID } from "../../../packages/core/src/plus.ts";

const KEY = "REVENUECAT_SECRET_KEY";
const BASE = "https://api.revenuecat.com/v1/subscribers/";

export const restConfigured = () => Boolean(Deno.env.get(KEY));

/** RevenueCat's answer for a subscriber, or undefined when there is no answer to go by (no key, an error). */
export async function fetchSubscriber(appUserId: string, opts: { fake: unknown | null }): Promise<unknown | undefined> {
  if (opts.fake !== null) return fakeRevenueCat(appUserId, opts.fake);
  const key = Deno.env.get(KEY);
  if (!key) return undefined;
  try {
    const res = await fetch(BASE + encodeURIComponent(appUserId), { headers: { Authorization: `Bearer ${key}`, Accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) {
      console.error("revenuecat rest", res.status);
      return undefined;
    }
    return await res.json();
  } catch (error) {
    console.error("revenuecat rest", error);
    return undefined;
  }
}

/**
 * The fake, for test accounts. app_metadata.fake_revenuecat: { expires_date, product_identifier } gives that
 * entitlement, "none" gives a subscriber with no Plus, and anything else (or nothing) is no answer, so the event wins.
 */
export function fakeRevenueCat(appUserId: string, fake: unknown): unknown | undefined {
  if (fake === "none") return { subscriber: { original_app_user_id: appUserId, entitlements: {} } };
  if (!fake || typeof fake !== "object") return undefined;
  const f = fake as { expires_date?: string | null; product_identifier?: string };
  return { subscriber: { original_app_user_id: appUserId, entitlements: { [PLUS_ENTITLEMENT_ID]: { expires_date: f.expires_date ?? null, product_identifier: f.product_identifier ?? "plus:monthly" } } } };
}
