// Your data and your account: the rules behind Export my data and Delete account. Pure.

/** The export's file name, dated by the member's own day: 4core-data-2026-12-12.json. */
export function exportFileName(localDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) throw new Error(`Not a date: ${localDate}`);
  return `4core-data-${localDate}.json`;
}

/** What delete-account answers. */
export type DeleteAccountResult = { deleted?: boolean; leftovers?: readonly string[]; error?: string };

/** Deleted only when the server says so and found nothing of theirs left behind. */
export function accountDeleted(result: DeleteAccountResult | null | undefined): boolean {
  return result?.deleted === true && (result.leftovers ?? []).length === 0;
}

/**
 * Deleting an account runs in steps, each safe to run again: files, then the auth user (which cascades to every row),
 * then a check for rows left behind. A second call finishes whatever the first did not.
 */
export type DeletionStep = "caller" | "files" | "auth-user" | "leftovers";

/** Tries per step before the deletion is reported as not finished. */
export const DELETE_ATTEMPTS = 3;

/** Wait before try number `attempt` (2 or 3): long enough for a stalled database to recover, short for the person waiting. */
export function deleteRetryDelayMs(attempt: number): number {
  return attempt <= 1 ? 0 : attempt === 2 ? 500 : 2000;
}

/**
 * What Supabase Auth's answer about the caller's token means for Delete account. Auth checks the token's signature
 * before it looks the user up, so "user not found" means a real token for an account that is already gone: a
 * repeat call that should finish the job. A timeout or server error is not the caller's fault and is worth retrying.
 */
export type DeletionCaller = "signed-in" | "already-deleted" | "unreachable" | "signed-out";
export function deletionCaller(answer: { user: boolean; status?: number; code?: string }): DeletionCaller {
  if (answer.user) return "signed-in";
  if (answer.code === "user_not_found") return "already-deleted";
  if (answer.status === undefined || answer.status >= 500 || answer.status === 0 || answer.code === "request_timeout") return "unreachable";
  return "signed-out";
}

/** What the member sees when a step could not be finished. The team has been alerted and the button can be pressed again. */
export function deletionIncompleteMessage(step: DeletionStep): string {
  if (step === "caller") return "Could not reach 4Core to delete your account. Check your connection and try again.";
  return "Your account is not fully deleted yet. Try again to finish. We have been told and will finish it if it keeps failing.";
}

/** The alert email for a deletion that stopped part way. Holds the account ID only: no name, email or content. */
export function deletionAlertText(x: { userId: string; step: DeletionStep; error: string; filesDeleted: number; authUserGone: boolean }): string {
  return [
    `Deleting account ${x.userId} stopped at the ${x.step} step after ${DELETE_ATTEMPTS} tries.`,
    `Error: ${x.error}`,
    `Done so far: ${x.filesDeleted} ${x.filesDeleted === 1 ? "file" : "files"} deleted; auth user ${x.authUserGone ? "deleted" : "not deleted yet"}.`,
    "",
    "The member was told to try again, which finishes the job. If it keeps failing, finish it by hand:",
    "delete their folders in the avatars, progress-photos and post-photos buckets, then the auth user, then any rows left.",
  ].join("\n");
}

/** How many rows and files an export holds, for the line under the button. */
export function exportSummary(data: { tables: Record<string, readonly unknown[]>; files: readonly unknown[] }): string {
  const rows = Object.values(data.tables).reduce((n, t) => n + t.length, 0);
  const records = `${rows.toLocaleString("en-GB")} ${rows === 1 ? "record" : "records"}`;
  const files = data.files.length === 0 ? "" : ` and ${data.files.length} ${data.files.length === 1 ? "photo" : "photos"}`;
  return `${records}${files}`;
}

export type ConsentKind = "terms" | "privacy" | "health_data" | "marketing" | "analytics";
export type ConsentRecord = { kind: ConsentKind; granted: boolean; created_at: string };

/** Each consent's current answer: the newest record wins. A kind never asked is left out. */
export function currentConsents(records: readonly ConsentRecord[]): Partial<Record<ConsentKind, boolean>> {
  const newest = new Map<ConsentKind, ConsentRecord>();
  for (const r of records) {
    const seen = newest.get(r.kind);
    if (!seen || r.created_at > seen.created_at) newest.set(r.kind, r);
  }
  return Object.fromEntries([...newest].map(([kind, r]) => [kind, r.granted]));
}

/** The Usage analytics switch: its label and the one line under it. */
export const ANALYTICS_CONSENT = {
  label: "Usage analytics",
  detail: "Which screens and features you use, with a random ID. Never your health data.",
} as const;

/**
 * Analytics may run, and may make or keep its random ID, only once the member has turned Usage analytics on.
 * Off until then for everyone, under 18s included: no answer, or an unknown one, is off.
 */
export function analyticsAllowed(consents: Partial<Record<ConsentKind, boolean>> | null | undefined): boolean {
  return consents?.analytics === true;
}
