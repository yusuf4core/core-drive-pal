// Export my data and Delete account, through the export-data and delete-account edge functions.
import { accountDeleted, currentConsents, type ConsentKind, type DeleteAccountResult } from "@4core/core/account";
import type { AppleRevokeCredential } from "@4core/core/apple-revoke";
import { MemberError, unwrap, type Db } from "./client";
import { recordConsent } from "./profile";
import { t } from "@4core/core/i18n";
import { failedCall } from "@4core/core/member-error";

export type DataExport = {
  exportedAt: string;
  account: { id: string; email: string | null; createdAt: string | null };
  tables: Record<string, unknown[]>;
  /** Avatar and progress photos, with links that work for one hour. */
  files: Array<{ bucket: string; path: string; url: string | null }>;
};

// Offline, or our general words: never a guess that it was the connection.
const NO_CONNECTION = (error: unknown) => failedCall(error).message;

/** The function's own words when it refused ("Could not delete your files..."), or a general one. */
async function refusal(error: unknown): Promise<string> {
  const context = (error as { context?: { json?: () => Promise<unknown> } } | null)?.context;
  try {
    const body = (await context?.json?.()) as { error?: unknown } | undefined;
    if (typeof body?.error === "string") return body.error;
  } catch {
    // Not JSON: fall through.
  }
  return NO_CONNECTION(error);
}

/** Everything in the member's account, as one JSON object. */
export async function exportMyData(db: Db): Promise<DataExport> {
  const { data, error } = await db.functions.invoke<DataExport>("export-data", { body: {} });
  if (error || !data) throw new MemberError(await refusal(error));
  return data;
}

/**
 * Deletes the member's files, account and every row they own. Throws unless the server confirms it all went. With an
 * Apple sign-in, `apple` is a fresh Apple credential the function revokes first (core apple-revoke.ts).
 */
export async function deleteMyAccount(db: Db, opts: { apple?: AppleRevokeCredential | null } = {}): Promise<void> {
  const { data, error } = await db.functions.invoke<DeleteAccountResult>("delete-account", { body: opts.apple ? { apple: opts.apple } : {} });
  if (error) throw new MemberError(await refusal(error));
  if (!accountDeleted(data)) throw new MemberError(t("errors:api.notAllDeleted"));
}

/** The member's current answer for each consent they were asked. */
export async function getConsents(db: Db): Promise<Partial<Record<ConsentKind, boolean>>> {
  return currentConsents(unwrap(await db.from("consents").select("kind, granted, created_at")));
}

/** Records a new answer. Earlier answers stay, so there is a record of when each was given or withdrawn. */
export async function setConsent(db: Db, kind: ConsentKind, granted: boolean): Promise<void> {
  await recordConsent(db, kind, granted);
}
