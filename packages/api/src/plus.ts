// 4Core Plus: what the server knows about the member's Plus. Read only: the row is written by the revenuecat webhook
// function alone, never by the app. The rule that turns it into what they have (under 18 is always free) is plusAccess
// in packages/core/src/plus.ts; the AI cap is decided again on the server (ai_daily_cap).
import { plusAccess, type PlusAccess, type PlusServerState } from "@4core/core/plus";
import { currentUserId, unwrap, unwrapMaybe, type Db } from "./client";

export type PlusRow = { active: boolean; product: string | null; periodEnd: string | null; store: string | null; willRenew: boolean; updatedAt: string };

/** The member's own plus_entitlements row, or null if they have never had Plus. */
export async function getPlusRow(db: Db): Promise<PlusRow | null> {
  const id = await currentUserId(db);
  const row = unwrapMaybe(await db.from("plus_entitlements").select("active, product, period_end, store, will_renew, updated_at").eq("user_id", id).maybeSingle());
  return row ? { active: row.active, product: row.product, periodEnd: row.period_end, store: row.store, willRenew: row.will_renew, updatedAt: row.updated_at } : null;
}

/** What the server says, with the date of birth the rule needs. */
export async function getPlusServerState(db: Db): Promise<PlusServerState> {
  const id = await currentUserId(db);
  const [row, profile] = await Promise.all([getPlusRow(db), db.from("profiles").select("date_of_birth").eq("id", id).single()]);
  const dob = unwrap(profile).date_of_birth as string | null;
  return { active: row?.active ?? false, periodEnd: row?.periodEnd ?? null, dateOfBirth: dob };
}

/** What the member has now. */
export async function getPlusAccess(db: Db, now = Date.now()): Promise<PlusAccess> {
  return plusAccess(await getPlusServerState(db), now);
}

/** What the member was shown when they tapped Subscribe: kept for a dispute (plus_purchase_records). */
export type PurchaseShown = {
  copyVersion: string;
  product: string;
  priceShown: string;
  price: number | null;
  currency: string | null;
  store: "play_store" | "app_store";
};

/**
 * Keeps what the paywall showed, just before the store's own purchase sheet opens. The server takes the member from the
 * session and stamps the time; members can read their own records and never change or delete them.
 */
export async function recordPlusPurchase(db: Db, shown: PurchaseShown): Promise<string> {
  const { data, error } = await db.rpc("record_plus_purchase", {
    p_copy_version: shown.copyVersion,
    p_product: shown.product,
    p_price_shown: shown.priceShown,
    p_price: shown.price as number,
    p_currency: shown.currency as string,
    p_store: shown.store,
  });
  if (error) throw error;
  return data as string;
}
