// Calling the squad edge function, and reading the database's refusals. Shared by groups, chats and challenges; not
// exported from the package.
import type { Db } from "./client";
import { MemberError, TRY_AGAIN, trustedWords } from "@4core/core/member-error";

export { TRY_AGAIN };

export async function callSquad<T>(db: Db, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.functions.invoke<T>("squad", { body });
  if (error || !data) throw new MemberError(TRY_AGAIN());
  return data;
}

/** The database's own words for a refusal ("That group is full..."), or a general one. Rules in core member-error.ts. */
export function said(error: { message: string; code?: string } | null): string | null {
  if (!error) return null;
  return trustedWords(error, "rpc") ?? TRY_AGAIN();
}
