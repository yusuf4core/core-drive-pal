// Calling the squad edge function, and reading the database's refusals. Shared by groups, chats and challenges; not
// exported from the package.
import type { Db } from "./client";
import { failedCall, memberErrorFrom, TRY_AGAIN } from "@4core/core/member-error";

export { TRY_AGAIN };

export async function callSquad<T>(db: Db, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.functions.invoke<T>("squad", { body });
  if (error || !data) throw failedCall(error);
  return data;
}

/**
 * The database's own words for a refusal ("That group is full..."), else offline or general words. Rules in core
 * member-error.ts.
 */
export function said(error: { message: string; code?: string } | null): string | null {
  if (!error) return null;
  return memberErrorFrom(error, "rpc").message;
}
