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

/** How many rows and files an export holds, for the line under the button. */
export function exportSummary(data: { tables: Record<string, readonly unknown[]>; files: readonly unknown[] }): string {
  const rows = Object.values(data.tables).reduce((n, t) => n + t.length, 0);
  const records = `${rows.toLocaleString("en-GB")} ${rows === 1 ? "record" : "records"}`;
  const files = data.files.length === 0 ? "" : ` and ${data.files.length} ${data.files.length === 1 ? "photo" : "photos"}`;
  return `${records}${files}`;
}

export type ConsentKind = "terms" | "privacy" | "health_data" | "marketing";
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
