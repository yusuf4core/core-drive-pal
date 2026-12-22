// 4Core Plus: what the server knows about the member's Plus. Read only: the row is written by the revenuecat webhook
// function alone, never by the app. The rule that turns it into what they have (under 18 is always free) is plusAccess
// in packages/core/src/plus.ts; the AI cap is decided again on the server (ai_daily_cap).
import { plusAccess, type PlusAccess, type PlusServerState } from "@4core/core/plus";
import { currentUserId, unwrap, unwrapMaybe, type Db } from "./client";

export type PlusRow = { active: boolean; product: string | null; periodEnd: string | null; store: string | null; updatedAt: string };

/** The member's own plus_entitlements row, or null if they have never had Plus. */
export async function getPlusRow(db: Db): Promise<PlusRow | null> {
  const id = await currentUserId(db);
  const row = unwrapMaybe(await db.from("plus_entitlements").select("active, product, period_end, store, updated_at").eq("user_id", id).maybeSingle());
  return row ? { active: row.active, product: row.product, periodEnd: row.period_end, store: row.store, updatedAt: row.updated_at } : null;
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
