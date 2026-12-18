// Calling the squad edge function, and reading the database's refusals. Shared by groups, chats and challenges; not
// exported from the package.
import type { Db } from "./client";
import { t } from "@4core/core/i18n";

export const TRY_AGAIN = () => t("errors:api.tryAgain");

export async function callSquad<T>(db: Db, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.functions.invoke<T>("squad", { body });
  if (error || !data) throw new Error(TRY_AGAIN());
  return data;
}

/** The database's own words for a refusal ("That group is full..."), or a general one. */
export function said(error: { message: string; code?: string } | null): string | null {
  if (!error) return null;
  return error.code === "P0001" || error.code === "P0002" || error.code === "42501" ? error.message : TRY_AGAIN();
}
